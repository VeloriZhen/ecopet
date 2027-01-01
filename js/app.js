(function () {
  'use strict';

  var Engine = window.EcoPetEngine;
  var Assist = window.EcoPetAssist;
  var Insights = window.EcoPetInsights;
  var Phase2 = window.EcoPetPhase2;
  var Adapter = window.EcoPetAIAdapter;
  var Data = window.EcoPetData;
  var Store = window.EcoPetStorage;

  var state = Store.loadState();
  var runtimeSaveStatus = { ok: true, errorCode: null, message: '', hasLargeImage: false };
  var runtimeUiOpen = {
    step1Scenario: false,
    step3Assist: false,
    simpleStep3Full: false,
    petExpanded: false,
    petMiniTab: 'dress',
    petInlineMsg: null,
    confirmDeletePkgId: null,
    deletedPkgUndo: null,
    petInteractionReply: null,
    petManualState: null,
    editingInvPhotoTemp: null,
    actionPrefill: null
  };
  var systemPrefState = {
    dark: typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)').matches : false,
    reducedMotion: typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  };

  function ensureDraftAssist() {
    if (!state.draft.assistData) {
      state.draft.assistData = Assist.createEmptyAssistData();
    }
    return state.draft.assistData;
  }

  function ensurePointsLedger() {
    if (!state.pointsLedger || typeof state.pointsLedger !== 'object') {
      state.pointsLedger = Phase2.createEmptyPointsLedger();
    }
    return state.pointsLedger;
  }

  function ensureInventoryDraft() {
    if (!state.inventoryDraft || typeof state.inventoryDraft !== 'object') {
      state.inventoryDraft = Store.createEmptyInventoryDraft();
    }
    return state.inventoryDraft;
  }

  function ensureServiceCandidates() {
    if (!Array.isArray(state.serviceCandidates)) {
      state.serviceCandidates = [];
    }
    return state.serviceCandidates;
  }

  function syncInventoryDraftFromDom() {
    var idraft = ensureInventoryDraft();
    var fields = [
      ['invNewName', 'name'],
      ['invNewCat', 'category'],
      ['invNewSpec', 'spec'],
      ['invNewPurpose', 'purpose'],
      ['invNewQty', 'quantity'],
      ['invNewCond', 'condition'],
      ['invNewHolding', 'holdingStatus'],
      ['invNewDate', 'acquiredDate'],
      ['invNewFollowDays', 'followUpDays'],
      ['invNewPlan', 'plan']
    ];
    for (var i = 0; i < fields.length; i++) {
      var el = document.getElementById(fields[i][0]);
      if (el) idraft[fields[i][1]] = el.value;
    }
    return idraft;
  }

  function ensurePackagingDraft() {
    if (!state.packagingDraft || typeof state.packagingDraft !== 'object') {
      state.packagingDraft = Store.createEmptyPackagingDraft();
    }
    return state.packagingDraft;
  }

  function syncPackagingDraftFromDom() {
    var pd = ensurePackagingDraft();
    var fields = [
      ['pkgDate', 'date'],
      ['pkgLinkedEvent', 'linkedEventId'],
      ['pkgMaterial', 'material'],
      ['pkgCount', 'count'],
      ['pkgWeight', 'weight'],
      ['pkgWeightUnit', 'weightUnit'],
      ['pkgAction', 'action'],
      ['pkgSourceNote', 'sourceOrNote']
    ];
    for (var i = 0; i < fields.length; i++) {
      var el = document.getElementById(fields[i][0]);
      if (el) pd[fields[i][1]] = el.value;
    }
    return pd;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function formatDateTime(iso) {
    if (!iso) return '未標示';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    var tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
    return tw.getUTCFullYear() + '-' +
      String(tw.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(tw.getUTCDate()).padStart(2, '0') + ' ' +
      String(tw.getUTCHours()).padStart(2, '0') + ':' +
      String(tw.getUTCMinutes()).padStart(2, '0');
  }

  function formatPercent(rate) {
    if (rate === null || rate === undefined || isNaN(rate)) return '—';
    return Math.round(rate * 100) + '%';
  }

  function isWeakNetworkActive() {
    var offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return Boolean(state.weakNetworkMode || offline);
  }

  /* ===========================================================
   * 無障礙輔助：即時播報、顯示偏好套用、重繪焦點保留
   * =========================================================== */
  function announceStatus(msg) {
    var el = document.getElementById('srStatusLive');
    if (!el || !msg) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = msg; }, 20);
  }

  function announceAlert(msg) {
    var el = document.getElementById('srAlertLive');
    if (!el || !msg) return;
    el.textContent = '';
    setTimeout(function () { el.textContent = msg; }, 20);
  }

  function syncViewportLayoutMetrics() {
    if (typeof document === 'undefined' || !document.documentElement) return;
    var root = document.documentElement;
    var vw = root.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 0);
    var vh = root.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 0);
    if (typeof window !== 'undefined' && window.visualViewport && window.visualViewport.height) {
      var vvh = Math.floor(window.visualViewport.height);
      if (vvh > 0) vh = vh > 0 ? Math.min(vh, vvh) : vvh;
    }
    if (vw > 0) root.style.setProperty('--ecopet-vw', vw + 'px');
    if (vh > 0) root.style.setProperty('--ecopet-vh', vh + 'px');

    var bar = document.getElementById('instoreStickyBar');
    var barH = 0;
    if (bar && !bar.classList.contains('hidden')) {
      var rect = typeof bar.getBoundingClientRect === 'function' ? bar.getBoundingClientRect() : null;
      barH = Math.ceil((rect && rect.height) ? rect.height : (bar.offsetHeight || 0));
    }
    root.style.setProperty('--ecopet-instore-bar-h', barH + 'px');
  }

  function applyDisplayPreferences() {
    var prefs = Store.sanitizePreferences(state.preferences);
    state.preferences = prefs;
    var root = document.documentElement;
    root.setAttribute('data-font', prefs.fontScale);
    root.setAttribute('data-ui-scale', prefs.uiScale);
    root.setAttribute('data-font-weight', prefs.fontWeight);
    root.setAttribute('data-line-height', prefs.lineHeight);
    root.setAttribute('data-theme', prefs.themeMode);
    root.setAttribute('data-bg', prefs.bgTone);
    root.setAttribute('data-reduce-motion', prefs.reduceMotion);
    root.setAttribute('data-reduce-transparency', prefs.reduceTransparency ? 'on' : 'off');
    root.setAttribute('data-reduce-decoration', prefs.reduceDecoration ? 'on' : 'off');
    root.setAttribute('data-enhanced-borders', prefs.enhancedBorders ? 'on' : 'off');
    root.setAttribute('data-simple-mode', prefs.simpleMode ? 'on' : 'off');

    var simpleBtn = document.getElementById('simpleModeBtn');
    if (simpleBtn) {
      simpleBtn.textContent = prefs.simpleMode ? '簡易模式：開' : '簡易模式：關';
      simpleBtn.setAttribute('aria-pressed', prefs.simpleMode ? 'true' : 'false');
      simpleBtn.classList.toggle('active', Boolean(prefs.simpleMode));
    }
    syncViewportLayoutMetrics();
  }

  function escapeAttrVal(val) {
    return String(val).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function captureFocusDescriptor() {
    var active = document.activeElement;
    if (!active || active === document.body || active === document.documentElement) {
      return null;
    }
    var desc = {
      selector: null,
      selectionStart: null,
      selectionEnd: null
    };
    if (active.id) {
      desc.selector = '#' + active.id;
    } else {
      var attrs = ['data-tab', 'data-action', 'data-mod', 'data-field', 'data-status', 'data-id', 'data-step', 'data-sub', 'data-tone', 'data-species', 'data-accessory', 'data-background', 'data-redeem-id', 'data-compare-id', 'data-pref-key', 'data-pref-val', 'data-event-id', 'data-field-input', 'data-prod-field', 'data-later-date', 'data-later-status', 'data-later-alt-action', 'data-mode', 'data-purpose', 'data-assist-mod', 'data-assist-field', 'data-b-activity', 'data-pet-act', 'data-pet-tab', 'data-pkg-field', 'data-inv-draft', 'data-svc-id', 'data-svc-type'];
      var parts = [];
      for (var i = 0; i < attrs.length; i++) {
        var v = active.getAttribute(attrs[i]);
        if (v !== null) {
          parts.push('[' + attrs[i] + '="' + escapeAttrVal(v) + '"]');
        }
      }
      if (parts.length > 0) {
        desc.selector = parts.join('');
      }
    }
    try {
      if (typeof active.selectionStart === 'number') {
        desc.selectionStart = active.selectionStart;
        desc.selectionEnd = active.selectionEnd;
      }
    } catch (e) {}
    return desc;
  }

  function restoreFocusDescriptor(desc, explicitSelector) {
    var sel = explicitSelector || (desc && desc.selector);
    if (!sel) return;
    try {
      var target = document.querySelector(sel);
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
        if (!explicitSelector && desc && desc.selectionStart !== null && typeof target.setSelectionRange === 'function') {
          target.setSelectionRange(desc.selectionStart, desc.selectionEnd);
        }
      }
    } catch (e) {}
  }

  function persist() {
    var res = Store.saveState(state);
    runtimeSaveStatus = res;
    if (!res.ok) {
      announceAlert(res.message);
    }
    updateNavBadges();
    return res;
  }

  function showNotice(msg, type) {
    state.ui.noticeBanner = msg || '';
    state.ui.noticeType = type || 'info';
    if (msg) {
      if (type === 'danger' || type === 'warn') announceAlert(msg);
      else announceStatus(msg);
    }
  }

  function showSuccessIfSaved(saveRes, okMsg) {
    if (saveRes && saveRes.ok) {
      showNotice(okMsg, 'info');
    } else {
      // 絕不在寫入失敗時報成功
      state.ui.noticeBanner = '';
    }
  }

  function addLog(layer, summary, eventId) {
    state.logs.unshift({
      id: 'LOG-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      time: new Date().toISOString(),
      layer: layer,
      eventId: eventId || (state.draft && state.draft.eventId) || 'LOCAL',
      summary: summary
    });
    if (state.logs.length > 150) state.logs.pop();
  }

  function playGentleToneIfAllowed(isUserTest) {
    if (state.shoppingMode === 'instore') {
      if (isUserTest) {
        announceStatus('店內靜音模式不播放提示音，文字提示不受影響。');
        showNotice('店內靜音模式不播放提示音，文字提醒正常顯示。', 'info');
        renderAll();
      }
      return false;
    }
    if (!state.pet.soundEnabled) {
      if (isUserTest) {
        announceStatus('提示音已關閉，請先開啟提示音再試聽。');
        showNotice('提示音預設關閉（不自動發聲）；請先開啟提示音再試聽。', 'info');
        renderAll();
      }
      return false;
    }
    var vol = typeof state.preferences.soundVolume === 'number' ? state.preferences.soundVolume : 40;
    if (vol <= 0) {
      if (isUserTest) {
        announceStatus('音量為 0%，調高後即可試聽。');
        showNotice('音量為 0%（靜音），調高後即可試聽。', 'info');
        renderAll();
      }
      return false;
    }
    if (!isUserTest && !state.pet.enabled) return false;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) {
        if (isUserTest) {
          showNotice('此瀏覽器不支援提示音，文字提醒仍可正常使用。', 'info');
          renderAll();
        }
        return false;
      }
      var ctx = new Ctx();
      var ctxClosed = false;
      var closeAudioCtx = function () {
        if (ctxClosed) return;
        ctxClosed = true;
        try {
          if (typeof ctx.close === 'function' && ctx.state !== 'closed') {
            var closePromise = ctx.close();
            if (closePromise && typeof closePromise.catch === 'function') {
              closePromise.catch(function () {});
            }
          }
        } catch (closeErr) {}
      };
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      var peak = Math.max(0.004, Math.min(0.12, (vol / 100) * 0.09));
      osc.type = 'sine';
      osc.frequency.value = 528;
      gain.gain.setValueAtTime(peak, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = closeAudioCtx;
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
      setTimeout(closeAudioCtx, 350);
      if (isUserTest) {
        announceStatus('已播放輕柔提示音（音量 ' + vol + '%），文字提示亦會同步呈現。');
      }
      return true;
    } catch (e) {
      if (isUserTest) {
        announceStatus('提示音播放受瀏覽器限制，請依文字提示操作。');
      }
      return false;
    }
  }

  function findEvent(eventId) {
    if (!eventId) return null;
    for (var i = 0; i < state.events.length; i++) {
      if (state.events[i].eventId === eventId) return state.events[i];
    }
    return null;
  }

  function upsertEvent(patch) {
    if (!patch || !patch.eventId) return null;
    var existing = findEvent(patch.eventId);
    var nowIso = new Date().toISOString();
    if (existing) {
      Object.assign(existing, patch, { updatedAt: nowIso });
      return existing;
    }
    var created = Object.assign({
      eventId: patch.eventId,
      type: 'assessment',
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      shoppingMode: state.shoppingMode,
      weakNetwork: isWeakNetworkActive(),
      category: '生活日用',
      productSnapshot: null,
      modulesUsed: [],
      assistData: Assist.createEmptyAssistData(),
      status: 'started',
      hasSkippedFields: false,
      hasSourceGap: false,
      hasFeasibleAlternative: false,
      decision: null,
      decidedAt: null,
      petRewarded: false,
      followUp: null
    }, patch);
    state.events.unshift(created);
    return created;
  }

  function getActiveInventory() {
    return state.inventory.filter(function (item) {
      return !item.holdingStatus || item.holdingStatus === 'active';
    });
  }

  function getHistoricalInventory() {
    return state.inventory.filter(function (item) {
      return item.holdingStatus && item.holdingStatus !== 'active';
    });
  }

  function getMatchingInventory(product) {
    if (!product) return [];
    var cat = product.category || '';
    var nameStr = ((product.brand || '') + ' ' + (product.model || '') + ' ' + (product.name || '')).toLowerCase();
    return getActiveInventory().filter(function (item) {
      if (cat && item.category === cat) return true;
      if (item.purpose && nameStr && item.purpose.toLowerCase().indexOf(nameStr.slice(0, 3)) !== -1) return true;
      if (item.spec && nameStr && item.spec.toLowerCase().indexOf(nameStr.slice(0, 3)) !== -1) return true;
      return false;
    });
  }

  function syncInventoryHoldingForEvent(eventId, outcome) {
    if (!eventId) return;
    for (var i = 0; i < state.inventory.length; i++) {
      var inv = state.inventory[i];
      if (inv.linkedEventId !== eventId) continue;
      if (outcome === 'not_bought') {
        inv.holdingStatus = 'not_acquired';
        inv.condition = '原規劃購買，實際未購入（保留歷史紀錄）';
      } else if (outcome === 'adopted_alternative') {
        inv.holdingStatus = 'replaced_by_alternative';
        inv.condition = '改採既有物品續用／替代方案，未持有此新品（保留歷史紀錄）';
      } else if (outcome === 'bought') {
        inv.holdingStatus = 'active';
        if (inv.condition && inv.condition.indexOf('未購入') !== -1) {
          inv.condition = '已確認購入持有';
        }
      }
    }
  }

  function getAlternativesForCategory(category) {
    return Data.ALTERNATIVE_CATALOG[category] || Data.ALTERNATIVE_CATALOG['其他生活用品'] || [];
  }

  function updateNavBadges() {
    var laterCountEl = document.getElementById('navLaterCount');
    var invCountEl = document.getElementById('navInventoryCount');
    var pendingEl = document.getElementById('navPendingCount');

    var activeLaterCount = state.laterList.filter(function (x) {
      return !x.isSample && x.status === 'still_evaluating';
    }).length;
    if (laterCountEl) laterCountEl.textContent = String(activeLaterCount);
    if (invCountEl) invCountEl.textContent = String(getActiveInventory().length);

    var pendingFollowUps = state.events.filter(function (e) {
      return !e.isSample && e.followUp && e.followUp.invited && e.followUp.status !== 'responded';
    }).length;
    if (pendingEl) {
      pendingEl.textContent = String(pendingFollowUps);
      pendingEl.style.display = pendingFollowUps > 0 ? 'inline-block' : 'none';
    }
  }

  /* ===========================================================
   * 顯示與無障礙設定控制元件（供頂部抽屜與設定頁共用）
   * =========================================================== */
  function buildDisplayPrefsControlsHtml(prefix) {
    var p = Store.sanitizePreferences(state.preferences);
    var pfx = prefix || 'drawer';
    var sysDarkLabel = systemPrefState.dark ? '深色' : '淺色';
    var sysMotionLabel = systemPrefState.reducedMotion ? '已開啟減少動態' : '未開啟減少動態';
    var isLegacyHc = p.themeMode === 'high-contrast';

    function prefButtons(key, list, ariaLabel) {
      return '<div class="chip-list" role="group" aria-label="' + escapeHtml(ariaLabel) + '">' + list.map(function (it) {
        var active = p[key] === it.val;
        return '<button type="button" class="select-chip ' + (active ? 'active' : '') +
          '" data-action="set-pref" data-pref-key="' + key + '" data-pref-val="' + it.val +
          '" aria-pressed="' + (active ? 'true' : 'false') + '">' + escapeHtml(it.label) + '</button>';
      }).join('') + '</div>';
    }

    function boolToggleBtn(key, label) {
      var on = Boolean(p[key]);
      return '<button type="button" class="select-chip ' + (on ? 'active' : '') +
        '" data-action="toggle-pref-bool" data-pref-key="' + key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        escapeHtml(label) + '：' + (on ? '開' : '關') + '</button>';
    }

    var volId = 'soundVolumeRange_' + pfx;
    var volLblId = 'soundVolumeLabel_' + pfx;

    return '<div class="display-prefs-inner">' +
      '<div>' +
        '<div class="pref-group-label">主題（系統：' + sysDarkLabel + '）</div>' +
        prefButtons('themeMode', [
          { val: 'system', label: '跟隨系統' },
          { val: 'light', label: '淺色' },
          { val: 'dark', label: '深色' },
          { val: 'high-contrast', label: '高對比' },
          { val: 'light-high-contrast', label: '淺色高對比' },
          { val: 'dark-high-contrast', label: '深色高對比' }
        ], '全站主題模式') +
        (isLegacyHc ? '<div class="small-note">此為黑白高對比；偏好青綠色可選深色高對比。</div>' : '') +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">背景色調</div>' +
        prefButtons('bgTone', [
          { val: 'rice', label: '米白' },
          { val: 'sage', label: '淡青綠' },
          { val: 'pure', label: '純白' },
          { val: 'warm', label: '暖沙' }
        ], '背景色調') +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">文字大小（最高 200%）</div>' +
        prefButtons('fontScale', [
          { val: 'standard', label: '100%' },
          { val: 'large', label: '115%' },
          { val: 'xlarge', label: '130%' },
          { val: 'xxlarge', label: '150%' },
          { val: 'max200', label: '200%' }
        ], '文字大小') +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">按鈕與間距（放大不裁切）</div>' +
        prefButtons('uiScale', [
          { val: 'standard', label: '標準' },
          { val: 'comfortable', label: '舒適' },
          { val: 'spacious', label: '寬鬆' }
        ], '介面縮放') +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">字重與行距</div>' +
        prefButtons('fontWeight', [
          { val: 'normal', label: '標準字重' },
          { val: 'medium', label: '中等' },
          { val: 'bold', label: '加粗' }
        ], '字重設定') +
        prefButtons('lineHeight', [
          { val: 'standard', label: '標準行距' },
          { val: 'relaxed', label: '寬鬆' },
          { val: 'loose', label: '加寬' }
        ], '行距設定') +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">視覺輔助與簡易模式</div>' +
        '<div class="chip-list" role="group" aria-label="視覺輔助與簡易模式開關">' +
          boolToggleBtn('simpleMode', '簡易模式') +
          boolToggleBtn('reduceTransparency', '減透明') +
          boolToggleBtn('reduceDecoration', '減陰影') +
          boolToggleBtn('enhancedBorders', '粗邊框') +
        '</div>' +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">動態效果（系統：' + sysMotionLabel + '）</div>' +
        prefButtons('reduceMotion', [
          { val: 'system', label: '跟隨系統' },
          { val: 'on', label: '減少動態' },
          { val: 'off', label: '溫和動態' }
        ], '減少動態偏好') +
        '<div class="chip-list">' +
          '<button type="button" class="select-chip ' + (!state.pet.animationsEnabled ? 'active' : '') + '" data-action="toggle-pet-anim" aria-pressed="' + (state.pet.animationsEnabled ? 'false' : 'true') + '">' +
            (state.pet.animationsEnabled ? '暫停夥伴動畫' : '恢復夥伴動畫') + '</button>' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<div class="pref-group-label">提示音與音量（預設關閉、店內靜音）</div>' +
        '<div class="chip-list">' +
          '<button type="button" class="select-chip ' + (state.pet.soundEnabled ? 'active' : '') + '" data-action="toggle-pet-sound" aria-pressed="' + (state.pet.soundEnabled ? 'true' : 'false') + '">提示音：' + (state.pet.soundEnabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="test-sound-tone">試聽</button>' +
        '</div>' +
        '<div class="range-row">' +
          '<label for="' + volId + '" class="small-note" style="font-weight:600;">音量：<span id="' + volLblId + '" data-volume-display="true">' + p.soundVolume + '%</span></label>' +
          '<input type="range" id="' + volId + '" min="0" max="100" step="5" value="' + p.soundVolume + '" data-volume-slider="true" aria-label="提示音音量百分比" />' +
        '</div>' +
        '<div class="small-note">無聲時所有提示皆以文字呈現。</div>' +
      '</div>' +
    '</div>';
  }

  function bindDisplayPrefsSliders(container) {
    if (!container) return;
    container.querySelectorAll('[data-volume-slider]').forEach(function (slider) {
      if (slider.getAttribute('data-vol-bound') === '1') return;
      slider.setAttribute('data-vol-bound', '1');
      slider.addEventListener('input', function () {
        var val = Math.max(0, Math.min(100, parseInt(slider.value, 10) || 0));
        state.preferences.soundVolume = val;
        // 同步所有音量文字與其他滑桿，絕不呼叫 renderAll() 以免滑動或鍵盤調整失焦
        document.querySelectorAll('[data-volume-display]').forEach(function (lbl) {
          lbl.textContent = val + '%';
        });
        document.querySelectorAll('[data-volume-slider]').forEach(function (other) {
          if (other !== slider) other.value = String(val);
        });
        var res = persist();
        if (!res.ok) renderAll();
      });
    });
  }

  function renderDisplayPrefsDrawer() {
    var panel = document.getElementById('displayPrefsPanel');
    var trigger = document.getElementById('displayPrefsBtn');
    if (!panel || !trigger) return;
    var open = Boolean(state.ui.showDisplayPanel);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    panel.classList.toggle('hidden', !open);
    if (!open) {
      panel.innerHTML = '';
      return;
    }
    panel.innerHTML = buildDisplayPrefsControlsHtml('drawer') +
      '<div class="display-prefs-inner" style="margin-top:0.45rem;">' +
        '<div class="small-note">設定自動儲存於本機（不改系統設定）；支援鍵盤與高對比色彩。</div>' +
        '<div style="text-align:right;"><button type="button" class="btn btn-sm" data-action="close-display-panel">收合</button></div>' +
      '</div>';
    bindDisplayPrefsSliders(panel);
  }

  function renderSaveFailureBanner() {
    if (runtimeSaveStatus.ok) return '';
    return '<div class="notice danger" role="alert" id="saveErrorBanner">' +
      '<strong>本機儲存失敗：變更尚未儲存</strong>' +
      '<div class="small-note" style="margin:0.35rem 0 0.65rem;">' + escapeHtml(runtimeSaveStatus.message) + '</div>' +
      '<div class="flex-row">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="export-json">匯出備份（JSON）</button>' +
        '<button type="button" class="btn btn-sm" data-action="retry-save">重試儲存</button>' +
        (runtimeSaveStatus.hasLargeImage
          ? '<button type="button" class="btn btn-danger btn-sm" data-action="remove-image-and-retry-save">移除草稿圖片再試</button>'
          : '') +
      '</div>' +
    '</div>';
  }

  /* ===========================================================
   * EcoPet 夥伴側欄
   * =========================================================== */
  function getGrowthStage(points) {
    if (points >= 90) return { label: '穩健生活家', level: 4, nextAt: null };
    if (points >= 45) return { label: '思考小樹', level: 3, nextAt: 90 };
    if (points >= 15) return { label: '萌芽練習中', level: 2, nextAt: 45 };
    return { label: '剛起步夥伴', level: 1, nextAt: 15 };
  }

  function getWildlifeInfo(speciesId) {
    var list = Data.WILDLIFE_SPECIES || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === speciesId) return list[i];
    }
    return list[0] || { id: 'leopard_cat', name: '臺灣石虎', statusTag: '瀕臨絕種保育類', habitat: '淺山丘陵', note: '' };
  }

  function buildAccessorySvg(accessory) {
    if (accessory === 'leaf_hat') {
      return '<g aria-hidden="true">' +
        '<path d="M64 26 C52 14, 42 25, 55 31 C49 33, 55 38, 64 35 C73 38, 79 33, 73 31 C86 25, 76 14, 64 26 Z" fill="#15803d" stroke="#0b4f26" stroke-width="1.6"/>' +
        '<path d="M64 22 V35" stroke="#bbf7d0" stroke-width="1.4" stroke-linecap="round"/></g>';
    }
    if (accessory === 'scarf') {
      return '<g aria-hidden="true">' +
        '<path d="M40 84 Q64 94 88 84 L85 93 Q64 102 43 93 Z" fill="#0d9488" stroke="#0b5d57" stroke-width="1.6"/>' +
        '<rect x="70" y="88" width="11" height="17" rx="4" fill="#14b8a6" stroke="#0b5d57" stroke-width="1.5"/></g>';
    }
    if (accessory === 'tote') {
      return '<g aria-hidden="true">' +
        '<path d="M95 79 C95 72, 107 72, 107 79" fill="none" stroke="#0f766e" stroke-width="2.2"/>' +
        '<rect x="91" y="79" width="20" height="22" rx="4" fill="#efe9d8" stroke="#0f766e" stroke-width="1.8"/>' +
        '<path d="M101 85 C98 88, 99 93, 101 94 C103 93, 104 88, 101 85 Z" fill="#0f766e"/></g>';
    }
    if (accessory === 'flower') {
      return '<g aria-hidden="true">' +
        '<circle cx="88" cy="40" r="4" fill="#fde047"/><circle cx="95" cy="43" r="4" fill="#fde047"/>' +
        '<circle cx="93" cy="50" r="4" fill="#fde047"/><circle cx="85" cy="48" r="4" fill="#fde047"/>' +
        '<circle cx="90" cy="45" r="3.2" fill="#d97706"/></g>';
    }
    if (accessory === 'acc_bamboo_hat') {
      return '<g aria-hidden="true">' +
        '<path d="M36 39 L64 17 L92 39 Q64 44 36 39 Z" fill="#d4be87" stroke="#6b5828" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<path d="M46 35 Q64 38 82 35" fill="none" stroke="#0d6b63" stroke-width="2.4" stroke-linecap="round"/></g>';
    }
    if (accessory === 'acc_explorer_bag') {
      return '<g aria-hidden="true">' +
        '<path d="M44 74 L84 95" stroke="#5b4631" stroke-width="2.6" stroke-linecap="round"/>' +
        '<rect x="78" y="84" width="22" height="17" rx="4" fill="#c9a875" stroke="#5b4631" stroke-width="1.8"/>' +
        '<path d="M78 90 H100" stroke="#5b4631" stroke-width="1.5"/>' +
        '<circle cx="89" cy="92" r="2" fill="#0d6b63"/></g>';
    }
    if (accessory === 'acc_lantern') {
      return '<g aria-hidden="true">' +
        '<path d="M97 72 V80" stroke="#475569" stroke-width="2"/>' +
        '<rect x="91" y="80" width="12" height="16" rx="4" fill="#fde68a" stroke="#92400e" stroke-width="1.8"/>' +
        '<circle cx="97" cy="88" r="3" fill="#f59e0b"/></g>';
    }
    return '';
  }

  function getPetStageBgClass(bgId) {
    if (bgId === 'bg_mist_forest') return 'pet-bg-mist_forest';
    if (bgId === 'bg_wetland_breeze') return 'pet-bg-wetland_breeze';
    if (bgId === 'bg_starry_ridge') return 'pet-bg-starry_ridge';
    return 'pet-bg-default';
  }

  /**
   * 臺灣保育類野生動物夥伴 SVG（石虎／臺灣黑熊／臺灣穿山甲／黑面琵鷺）
   * 造型溫和健康，絕不出現受傷、飢餓或施壓表情。
   */
  function buildWildlifeSvg(species, accessory, mood) {
    var sp = species || 'leopard_cat';
    var acc = buildAccessorySvg(accessory || 'none');
    var info = getWildlifeInfo(sp);
    var happyEyes = '<path d="M47 64 Q52 59 57 64" stroke="#1f2937" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M71 64 Q76 59 81 64" stroke="#1f2937" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    var normalEyes = '<circle cx="52" cy="63" r="3.4" fill="#1f2937"/><circle cx="76" cy="63" r="3.4" fill="#1f2937"/><circle cx="53" cy="61.8" r="1.1" fill="#ffffff"/><circle cx="77" cy="61.8" r="1.1" fill="#ffffff"/>';
    var eyes = mood === 'happy' ? happyEyes : normalEyes;
    var mouth = mood === 'thinking'
      ? '<path d="M59 75 H69" stroke="#3b2f24" stroke-width="2.2" stroke-linecap="round"/>'
      : '<path d="M58 73 Q64 78 70 73" stroke="#3b2f24" stroke-width="2.2" fill="none" stroke-linecap="round"/>';

    var body = '';
    if (sp === 'black_bear') {
      // 臺灣黑熊：圓耳、深褐黑毛色與招牌胸前白色 V 字紋
      body =
        '<circle cx="42" cy="41" r="11" fill="#2d3136" stroke="#181b1e" stroke-width="2"/>' +
        '<circle cx="42" cy="41" r="5.5" fill="#6b5b4d"/>' +
        '<circle cx="86" cy="41" r="11" fill="#2d3136" stroke="#181b1e" stroke-width="2"/>' +
        '<circle cx="86" cy="41" r="5.5" fill="#6b5b4d"/>' +
        '<ellipse cx="64" cy="91" rx="28" ry="18" fill="#2d3136" stroke="#181b1e" stroke-width="2"/>' +
        '<path d="M50 85 L64 99 L78 85" fill="none" stroke="#f8fafc" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="64" cy="62" r="27" fill="#32373d" stroke="#181b1e" stroke-width="2.2"/>' +
        '<ellipse cx="64" cy="70" rx="13" ry="10" fill="#d8c3a5"/>' +
        '<ellipse cx="64" cy="66" rx="4.5" ry="3.2" fill="#181b1e"/>' +
        (mood === 'happy'
          ? '<path d="M48 61 Q52 57 56 61" stroke="#f8fafc" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M72 61 Q76 57 80 61" stroke="#f8fafc" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
          : '<circle cx="52" cy="60" r="3.2" fill="#f8fafc"/><circle cx="76" cy="60" r="3.2" fill="#f8fafc"/><circle cx="52" cy="60" r="1.6" fill="#111827"/><circle cx="76" cy="60" r="1.6" fill="#111827"/>') +
        mouth;
    } else if (sp === 'pangolin') {
      // 臺灣穿山甲：溫潤茶褐層疊鱗片與圓潤小耳、長吻部
      body =
        '<ellipse cx="64" cy="86" rx="31" ry="20" fill="#a67449" stroke="#6b4526" stroke-width="2"/>' +
        '<path d="M42 82 L50 76 L58 82 L66 76 L74 82 L82 76 L88 82" fill="none" stroke="#7c502c" stroke-width="2"/>' +
        '<path d="M46 92 L54 86 L62 92 L70 86 L78 92 L84 88" fill="none" stroke="#7c502c" stroke-width="2"/>' +
        '<ellipse cx="64" cy="95" rx="16" ry="9" fill="#eedbc3"/>' +
        '<circle cx="43" cy="52" r="7" fill="#b88456" stroke="#6b4526" stroke-width="1.8"/>' +
        '<circle cx="85" cy="52" r="7" fill="#b88456" stroke="#6b4526" stroke-width="1.8"/>' +
        '<ellipse cx="64" cy="61" rx="26" ry="23" fill="#c49060" stroke="#6b4526" stroke-width="2.2"/>' +
        '<path d="M48 48 L56 43 L64 48 L72 43 L80 48" fill="none" stroke="#85552f" stroke-width="2"/>' +
        '<ellipse cx="64" cy="70" rx="13" ry="9" fill="#f3e5d2"/>' +
        '<circle cx="64" cy="69" r="3.2" fill="#4a2e19"/>' +
        '<ellipse cx="46" cy="69" rx="4.5" ry="2.6" fill="#f5a39b" opacity="0.6"/>' +
        '<ellipse cx="82" cy="69" rx="4.5" ry="2.6" fill="#f5a39b" opacity="0.6"/>' +
        eyes +
        mouth;
    } else if (sp === 'spoonbill') {
      // 黑面琵鷺：潔白羽身、冠羽、黑色臉部與扁平匙狀嘴喙
      body =
        '<path d="M52 38 Q44 30 37 37 Q46 39 50 43 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.4"/>' +
        '<path d="M56 36 Q50 26 44 31 Q51 34 55 39 Z" fill="#ffffff" stroke="#64748b" stroke-width="1.4"/>' +
        '<ellipse cx="64" cy="88" rx="28" ry="18" fill="#ffffff" stroke="#64748b" stroke-width="2"/>' +
        '<path d="M44 86 Q56 80 64 92 Q72 80 84 86" fill="none" stroke="#cbd5e1" stroke-width="2"/>' +
        '<circle cx="64" cy="59" r="24" fill="#ffffff" stroke="#64748b" stroke-width="2"/>' +
        '<ellipse cx="64" cy="63" rx="18" ry="11" fill="#1e293b"/>' +
        (mood === 'happy'
          ? '<path d="M52 61 Q55 58 58 61" stroke="#fde047" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M70 61 Q73 58 76 61" stroke="#fde047" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
          : '<circle cx="55" cy="61" r="2.8" fill="#fde047"/><circle cx="73" cy="61" r="2.8" fill="#fde047"/><circle cx="55" cy="61" r="1.2" fill="#0f172a"/><circle cx="73" cy="61" r="1.2" fill="#0f172a"/>') +
        '<path d="M59 68 H69 L73 84 C73 90, 55 90, 55 84 Z" fill="#334155" stroke="#0f172a" stroke-width="1.8"/>' +
        '<path d="M58 83 Q64 86 70 83" fill="none" stroke="#94a3b8" stroke-width="1.4"/>';
    } else {
      // 臺灣石虎（預設）：耳後白斑、額頭雙白紋、溫潤琥珀毛色與柔和斑點
      body =
        '<path d="M38 48 L35 28 L54 38 Z" fill="#d99a4e" stroke="#7c4f1d" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="43" cy="37" r="4" fill="#ffffff"/>' +
        '<path d="M90 48 L93 28 L74 38 Z" fill="#d99a4e" stroke="#7c4f1d" stroke-width="2" stroke-linejoin="round"/>' +
        '<circle cx="85" cy="37" r="4" fill="#ffffff"/>' +
        '<ellipse cx="64" cy="91" rx="26" ry="17" fill="#e5ad63" stroke="#7c4f1d" stroke-width="2"/>' +
        '<ellipse cx="64" cy="94" rx="14" ry="10" fill="#fbf3e4"/>' +
        '<circle cx="49" cy="90" r="2.6" fill="#8c5820"/><circle cx="79" cy="90" r="2.6" fill="#8c5820"/>' +
        '<circle cx="64" cy="62" r="26" fill="#e7b269" stroke="#7c4f1d" stroke-width="2.2"/>' +
        // 石虎招牌額頭雙白條紋
        '<path d="M57 42 V54 M71 42 V54" stroke="#ffffff" stroke-width="3.6" stroke-linecap="round"/>' +
        '<path d="M64 41 V52" stroke="#7c4f1d" stroke-width="2" stroke-linecap="round"/>' +
        // 臉頰小斑點與暖白嘴吻
        '<circle cx="44" cy="64" r="2.2" fill="#8c5820"/><circle cx="84" cy="64" r="2.2" fill="#8c5820"/>' +
        '<ellipse cx="64" cy="72" rx="11" ry="8" fill="#fbf3e4"/>' +
        '<polygon points="64,67 60,71 68,71" fill="#b45309"/>' +
        '<ellipse cx="47" cy="71" rx="4.5" ry="2.6" fill="#f59e96" opacity="0.55"/>' +
        '<ellipse cx="81" cy="71" rx="4.5" ry="2.6" fill="#f59e96" opacity="0.55"/>' +
        eyes +
        mouth;
    }

    return '<svg viewBox="0 0 128 128" width="96" height="96" role="img" aria-label="EcoPet 保育類動物夥伴：' + escapeHtml(info.name) + '">' +
      '<ellipse cx="64" cy="110" rx="34" ry="7" fill="#9dbdb4" opacity="0.45"/>' +
      '<g class="pet-body">' +
      body +
      acc +
      '</g></svg>';
  }

  function renderEcoTipSlot() {
    if (state.pet.ecoTipsEnabled === false) return '';
    var tips = Data.ECO_TIPS || [];
    if (tips.length === 0) return '';
    var idx = typeof state.ui.ecoTipIndex === 'number' && state.ui.ecoTipIndex >= 0 && state.ui.ecoTipIndex < tips.length
      ? state.ui.ecoTipIndex
      : 0;
    var tip = tips[idx];
    return '<section class="eco-tip-slot" id="ecoTipCard" aria-label="隨機環保小提醒">' +
      '<div class="eco-tip-head">' +
        '<div class="flex-row">' +
          '<strong style="font-size:0.84rem;">環保小提醒</strong>' +
          '<span class="tag fact">' + escapeHtml(tip.category) + '</span>' +
        '</div>' +
        '<div class="flex-row">' +
          '<button type="button" class="btn-ghost" data-action="next-eco-tip" style="min-height:32px;padding:0.2rem 0.55rem;">換一則</button>' +
          '<button type="button" class="btn-ghost" data-action="toggle-eco-tips" style="min-height:32px;padding:0.2rem 0.45rem;" aria-label="隱藏環保小提醒">隱藏</button>' +
        '</div>' +
      '</div>' +
      '<p class="eco-tip-text">' + escapeHtml(tip.text) + '</p>' +
    '</section>';
  }

  function getPetStage() {
    if (state.activeTab === 'inventory') return 'continuation';
    if (state.activeTab !== 'assess') return 'welcome';
    var d = state.draft;
    if (d.step === 4 && d.assessment) {
      if (d.assessment.userDecision === 'buy') return 'decision_buy';
      if (d.assessment.userDecision === 'defer') return 'decision_defer';
      if (d.assessment.userDecision === 'abandon') return 'decision_abandon';
      return 'step4';
    }
    if (d.step === 3) return 'step3';
    if (d.step === 2) return 'step2';
    if (d.product) return 'step1';
    return 'welcome';
  }

  function renderPetSidebar() {
    var shell = document.getElementById('mainShell');
    var aside = document.getElementById('petSidebar');
    if (!shell || !aside) return;

    if (!state.pet.enabled) {
      shell.classList.add('no-pet');
      aside.classList.add('hidden');
      aside.innerHTML = '';
      return;
    }

    shell.classList.remove('no-pet');
    aside.classList.remove('hidden');

    var speciesInfo = getWildlifeInfo(state.pet.species);
    var ledger = ensurePointsLedger();
    var activeBg = Phase2.isCosmeticUnlocked('background', state.pet.background, ledger) ? (state.pet.background || 'bg_default') : 'bg_default';
    var activeAcc = Phase2.isCosmeticUnlocked('accessory', state.pet.accessory, ledger) ? (state.pet.accessory || 'none') : 'none';
    state.pet.background = activeBg;
    state.pet.accessory = activeAcc;
    var bgClass = getPetStageBgClass(activeBg);
    var bgInfo = Phase2.getBackgroundInfo(activeBg);

    var growth = getGrowthStage(state.pet.recordPoints);
    var pct = growth.nextAt ? Math.min(100, Math.round((state.pet.recordPoints / growth.nextAt) * 100)) : 100;
    var p = state.draft.product;
    var pName = p ? [p.brand, p.model || p.name].filter(Boolean).join(' ').trim() : '';
    var pendingCount = state.draft.assessment ? state.draft.assessment.sections.pendingItems.length : 0;

    var stage = getPetStage();
    var msg = Engine.formatPetMessage(
      state.pet.tone,
      stage,
      { productName: pName, pendingCount: pendingCount },
      state.pet
    );

    var todayStr = Store.todayStr();
    var dueLaterCount = state.laterList.filter(function (it) {
      if (!it || it.isSample || it.status !== 'still_evaluating') return false;
      var cst = Insights.computeCoolingStatus(it.reviewDate, todayStr);
      return cst.state === 'due_today' || cst.state === 'overdue';
    }).length;
    var dueFollowUpCount = state.events.filter(function (ev) {
      return ev && !ev.isSample && ev.followUp && ev.followUp.invited &&
        ev.followUp.status !== 'responded' && ev.followUp.status !== 'no_reply' &&
        ev.followUp.dueDate && ev.followUp.dueDate <= todayStr;
    }).length;

    var petStateObj = Insights.resolvePetState({
      stage: stage,
      dueLaterCount: dueLaterCount,
      dueFollowUpCount: dueFollowUpCount,
      manualState: runtimeUiOpen.petManualState
    });
    var activeReply = runtimeUiOpen.petInteractionReply;
    var effectiveMood = activeReply && activeReply.state ? activeReply.state.mood : (petStateObj ? petStateObj.mood : msg.mood);
    var bubbleText = activeReply ? activeReply.text : msg.text;
    var bubbleHeader = activeReply
      ? '<div class="flex-between" style="margin-bottom:0.35rem;"><span class="tag rule">' + escapeHtml(activeReply.modeLabel) + '</span>' +
          '<button type="button" class="btn-ghost" data-action="clear-pet-reply" style="min-height:28px;padding:0.1rem 0.4rem;">返回步驟提示</button></div>'
      : '';

    var animOn = state.pet.animationsEnabled &&
      state.preferences.reduceMotion !== 'on' &&
      !(state.preferences.reduceMotion === 'system' && systemPrefState.reducedMotion);

    var isOpen = Boolean(runtimeUiOpen.petExpanded);
    var orbAriaLabel = (isOpen ? '收合 ' : '開啟 ') + speciesInfo.name + ' 夥伴與換裝視窗（目前點數 ' + ledger.balance + ' 點）';
    var orbTitle = speciesInfo.name + '・點數 ' + ledger.balance + ' 點（點擊' + (isOpen ? '收合' : '開啟夥伴與換裝') + '）';
    var orbButtonHtml =
      '<button type="button" class="pet-orb-btn ' + bgClass + (isOpen ? ' is-open' : '') + (animOn ? ' pet-animate' : '') + '"' +
        ' id="petDockToggle" data-action="toggle-pet-expanded"' +
        ' aria-expanded="' + (isOpen ? 'true' : 'false') + '" aria-controls="petStudioDrawer"' +
        ' aria-label="' + escapeHtml(orbAriaLabel) + '" title="' + escapeHtml(orbTitle) + '">' +
        buildWildlifeSvg(state.pet.species, activeAcc, effectiveMood) +
      '</button>';

    // 預設收合為側邊小圓形按鈕（56–64px），圓圈外無矩形框、名稱、點數長條或環保卡；
    // #petStudioDrawer 保持於 DOM（hidden），確保 aria-controls 永遠對應有效元素。
    if (!isOpen) {
      aside.innerHTML =
        '<div class="pet-orb-dock" id="petOrbDock">' +
          '<div class="pet-mini-popover hidden" id="petStudioDrawer" role="region" aria-label="EcoPet 迷你夥伴與換裝視窗" hidden></div>' +
          orbButtonHtml +
        '</div>';
      syncViewportLayoutMetrics();
      return;
    }

    var activeMiniTab = (runtimeUiOpen.petMiniTab === 'chat' || runtimeUiOpen.petMiniTab === 'settings')
      ? runtimeUiOpen.petMiniTab
      : 'dress';
    runtimeUiOpen.petMiniTab = activeMiniTab;

    var tones = [
      { id: 'rational', label: '理性' },
      { id: 'lively', label: '活潑' },
      { id: 'gentle', label: '溫柔' },
      { id: 'curious', label: '探索' }
    ];

    var speciesBtns = (Data.WILDLIFE_SPECIES || []).map(function (sp) {
      var active = (state.pet.species || 'leopard_cat') === sp.id;
      var shortLabel = sp.name.replace(/^臺灣/, '');
      return '<button type="button" class="tone-pill ' + (active ? 'active' : '') +
        '" data-action="set-pet-species" data-species="' + sp.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        escapeHtml(shortLabel) + '</button>';
    }).join('');

    var freeAccBtns = (Data.PET_ACCESSORIES || []).map(function (ac) {
      var active = activeAcc === ac.id;
      return '<button type="button" class="tone-pill ' + (active ? 'active' : '') +
        '" data-action="set-pet-accessory" data-accessory="' + ac.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        escapeHtml(ac.name) + '</button>';
    }).join('');

    var freeBgBtn = '<button type="button" class="tone-pill ' + (activeBg === 'bg_default' ? 'active' : '') +
      '" data-action="set-pet-background" data-background="bg_default" aria-pressed="' + (activeBg === 'bg_default' ? 'true' : 'false') + '">淺山米白</button>';

    var redeemCardsHtml = Phase2.REDEEMABLE_ITEMS.map(function (it) {
      var unlocked = ledger.unlockedItems.indexOf(it.id) !== -1;
      var equipped = (it.kind === 'background' && activeBg === it.id) || (it.kind === 'accessory' && activeAcc === it.id);
      var kindLabel = it.kind === 'background' ? '背景' : '配件';
      var actionBtn = '';
      if (unlocked) {
        var actName = it.kind === 'background' ? 'set-pet-background' : 'set-pet-accessory';
        var attrName = it.kind === 'background' ? 'data-background' : 'data-accessory';
        actionBtn = '<button type="button" class="btn btn-sm ' + (equipped ? 'btn-primary' : '') + '" data-action="' + actName + '" ' + attrName + '="' + it.id + '" aria-pressed="' + (equipped ? 'true' : 'false') + '">' +
          (equipped ? '使用中' : '套用') + '</button>';
      } else {
        var shortage = Math.max(0, it.cost - ledger.balance);
        actionBtn = '<button type="button" class="btn btn-sm ' + (shortage === 0 ? 'btn-primary' : '') + '" data-action="redeem-pet-item" data-redeem-id="' + it.id + '">' +
          (shortage === 0 ? it.cost + ' 點兌換套用' : it.cost + ' 點（差 ' + shortage + '）') + '</button>';
      }
      return '<div class="redeem-card ' + (unlocked ? 'unlocked' : '') + '">' +
        '<div class="flex-between"><strong>' + escapeHtml(it.name) + '</strong><span class="tag ' + (unlocked ? 'fact' : '') + '">' + kindLabel + '・' + (unlocked ? '已解鎖' : it.cost + ' 點') + '</span></div>' +
        '<div class="flex-between"><span class="small-note">' + escapeHtml(it.desc) + '</span>' + actionBtn + '</div>' +
      '</div>';
    }).join('');

    var ledgerEntriesHtml = ledger.entries.length === 0
      ? '<div class="small-note">尚無點數異動。完成真實新評估分析 +5、首次記錄自主決定 +5（買與不買同等、無到期日）。</div>'
      : '<ul class="ledger-list">' + ledger.entries.slice(0, 8).map(function (e) {
          var sign = e.amount > 0 ? '+' + e.amount : String(e.amount);
          return '<li><span>' + escapeHtml(e.reason) + '</span><span><strong>' + sign + '</strong>・' + formatDateTime(e.at).slice(5) + '</span></li>';
        }).join('') + '</ul>';

    var inlineNoticeHtml = runtimeUiOpen.petInlineMsg && runtimeUiOpen.petInlineMsg.text
      ? '<div class="pet-mini-inline-msg ' + (runtimeUiOpen.petInlineMsg.type === 'warn' ? 'warn' : '') + '" role="status">' +
          escapeHtml(runtimeUiOpen.petInlineMsg.text) +
        '</div>'
      : '';

    var tabBodyHtml = '';
    if (activeMiniTab === 'dress') {
      tabBodyHtml =
        '<div class="pref-group-label">保育夥伴（永久免費）</div>' +
        '<div class="tone-pills" role="group" aria-label="切換臺灣保育類動物夥伴">' + speciesBtns + '</div>' +
        '<div class="pref-group-label">免費配件與背景（原 5 款配件永久免費）</div>' +
        '<div class="tone-pills" role="group" aria-label="免費配件與背景">' + freeAccBtns + freeBgBtn + '</div>' +
        '<details class="pet-mini-details" open>' +
          '<summary>50 點解鎖新配件／背景（餘額 ' + ledger.balance + ' 點）</summary>' +
          '<div class="pet-mini-details-body"><div class="pet-mini-redeem-list">' + redeemCardsHtml + '</div></div>' +
        '</details>' +
        '<details class="pet-mini-details">' +
          '<summary>點數明細（獲得 ' + ledger.totalEarned + '・已兌 ' + ledger.totalSpent + '）</summary>' +
          '<div class="pet-mini-details-body">' +
            '<div class="small-note" style="margin-bottom:0.35rem;">本帳本獨立於思考里程與外部 AI 額度，不強迫花點。</div>' +
            ledgerEntriesHtml +
          '</div>' +
        '</details>';
    } else if (activeMiniTab === 'chat') {
      var ecoSlotInPopover = state.pet.ecoTipsEnabled !== false
        ? renderEcoTipSlot()
        : '<div class="small-note flex-between"><span>環保小提醒目前為隱藏狀態</span><button type="button" class="btn btn-sm" data-action="toggle-eco-tips">顯示提醒</button></div>';
      tabBodyHtml =
        '<div class="flex-row" style="margin-bottom:0.45rem;">' +
          '<span class="tag self">狀態：' + escapeHtml(petStateObj.label) + '</span>' +
          '<span class="tag fact">' + escapeHtml(speciesInfo.statusTag) + '</span>' +
        '</div>' +
        '<div class="pet-bubble" aria-live="polite">' + bubbleHeader + escapeHtml(bubbleText) + '</div>' +
        '<div class="pref-group-label">快速互動（本機規則，非外部 AI）</div>' +
        '<div class="pet-quick-actions" role="group" aria-label="本機規則快速互動">' +
          '<button type="button" class="btn btn-sm" data-action="pet-interact" data-pet-act="check_purpose">核對用途</button>' +
          '<button type="button" class="btn btn-sm" data-action="pet-interact" data-pet-act="check_cooling">看冷靜期</button>' +
          '<button type="button" class="btn btn-sm" data-action="pet-interact" data-pet-act="check_inventory">盤點現品</button>' +
          '<button type="button" class="btn btn-sm" data-action="pet-interact" data-pet-act="encourage_me">給我鼓勵</button>' +
        '</div>' +
        '<details class="pet-mini-details">' +
          '<summary>互動語氣（不影響評估）</summary>' +
          '<div class="pet-mini-details-body"><div class="tone-pills" role="group" aria-label="切換夥伴語氣（不影響評估結論）">' +
            tones.map(function (t) {
              var active = state.pet.tone === t.id;
              return '<button type="button" class="tone-pill ' + (active ? 'active' : '') +
                '" data-action="set-pet-tone" data-tone="' + t.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + t.label + '</button>';
            }).join('') +
          '</div></div>' +
        '</details>' +
        '<details class="pet-mini-details" open>' +
          '<summary>環保小提醒</summary>' +
          '<div class="pet-mini-details-body">' + ecoSlotInPopover + '</div>' +
        '</details>';
    } else {
      tabBodyHtml =
        '<div class="pref-group-label">顯示與動作偏好</div>' +
        '<div class="flex-row" style="margin-bottom:0.6rem;">' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-anim" aria-pressed="' + (state.pet.animationsEnabled ? 'true' : 'false') + '">動畫：' + (state.pet.animationsEnabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-prompts" aria-pressed="' + (state.pet.promptsEnabled ? 'true' : 'false') + '">文字提示：' + (state.pet.promptsEnabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-length" aria-pressed="' + (state.pet.textLength === 'concise' ? 'true' : 'false') + '">句長：' + (state.pet.textLength === 'concise' ? '精簡' : '標準') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-eco-tips" aria-pressed="' + (state.pet.ecoTipsEnabled !== false ? 'true' : 'false') + '">環保提醒：' + (state.pet.ecoTipsEnabled !== false ? '開' : '關') + '</button>' +
        '</div>' +
        '<div style="margin-bottom:0.6rem;">' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-enabled">隱藏桌寵（安靜模式）</button>' +
        '</div>' +
        '<div class="small-note">隱藏後可於頁頂提示列或「使用回顧 → 資料與設定」重新開啟。造型僅作陪伴提醒，不代表捐款或減碳；絕不以受傷或飢餓施壓。</div>';
    }

    var stageBlockHtml =
      '<div class="pet-mini-stage ' + bgClass + '">' +
        '<div class="pet-mini-svg ' + (animOn ? 'pet-animate' : '') + '">' +
          buildWildlifeSvg(state.pet.species, activeAcc, effectiveMood) +
        '</div>' +
        '<div class="pet-mini-stage-meta">' +
          '<div class="small-note"><strong>背景：</strong>' + escapeHtml(bgInfo.name) + '</div>' +
          '<details class="pet-mini-stage-details">' +
            '<summary>' + escapeHtml(growth.label) + '・里程 ' + state.pet.recordPoints + '</summary>' +
            '<div style="margin-top:0.25rem;">' +
              '<div class="progress-bar-bg" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="思考里程進度">' +
                '<div class="progress-bar-fill" style="width:' + pct + '%"></div>' +
              '</div>' +
              '<div class="small-note" style="margin-top:0.2rem;">思考里程非可花點數・已完成 ' + state.pet.thoughtCount + ' 次紀錄</div>' +
            '</div>' +
          '</details>' +
        '</div>' +
      '</div>';

    var tabsBlockHtml =
      '<div class="pet-mini-tabs" role="group" aria-label="夥伴視窗分區">' +
        '<button type="button" class="pet-mini-tab-btn ' + (activeMiniTab === 'dress' ? 'active' : '') + '" data-action="set-pet-mini-tab" data-pet-tab="dress" aria-pressed="' + (activeMiniTab === 'dress' ? 'true' : 'false') + '">外觀・點數</button>' +
        '<button type="button" class="pet-mini-tab-btn ' + (activeMiniTab === 'chat' ? 'active' : '') + '" data-action="set-pet-mini-tab" data-pet-tab="chat" aria-pressed="' + (activeMiniTab === 'chat' ? 'true' : 'false') + '">互動・提醒</button>' +
        '<button type="button" class="pet-mini-tab-btn ' + (activeMiniTab === 'settings' ? 'active' : '') + '" data-action="set-pet-mini-tab" data-pet-tab="settings" aria-pressed="' + (activeMiniTab === 'settings' ? 'true' : 'false') + '">設定</button>' +
      '</div>';

    aside.innerHTML =
      '<div class="pet-orb-dock" id="petOrbDock">' +
        '<div class="pet-mini-popover" id="petStudioDrawer" role="region" aria-label="EcoPet 迷你夥伴與換裝視窗">' +
          '<div class="pet-popover-head">' +
            '<div class="pet-popover-title">' +
              '<strong>' + escapeHtml(speciesInfo.name) + '</strong>' +
              '<span class="tag fact">' + ledger.balance + ' 點</span>' +
            '</div>' +
            '<button type="button" class="btn btn-sm" id="petStudioCloseBtn" data-action="close-pet-expanded" aria-label="關閉夥伴視窗（Esc）" style="min-height:32px;padding:0.2rem 0.55rem;">關閉</button>' +
          '</div>' +
          '<div class="pet-popover-body">' +
            tabsBlockHtml +
            stageBlockHtml +
            inlineNoticeHtml +
            tabBodyHtml +
          '</div>' +
        '</div>' +
        orbButtonHtml +
      '</div>';
    syncViewportLayoutMetrics();
  }

  /* ===========================================================
   * 生活需要資料庫（非強制：可選建立 / 略過 / 修改 / 刪除）
   * =========================================================== */
  function renderNeedsOnboardingBanner() {
    if (state.needsProfile.status !== 'unasked' && !state.ui.showProfileEditor) {
      return '';
    }
    if (state.ui.showProfileEditor) {
      return renderNeedsProfileEditorCard(true);
    }
    return '<div class="card warm" id="needsOnboardingCard">' +
      '<div class="card-header" style="margin-bottom:0.65rem;">' +
        '<div>' +
          '<h2 class="card-title">建立「生活資料庫」（選填）</h2>' +
          '<p class="card-subtitle">記下生活與購買習慣方便購前對照；與「物品資料庫（我的物品）」分開保存，不需收入或帳號，可隨時略過、修改或刪除。</p>' +
        '</div>' +
        '<span class="tag self">生活資料庫・選填</span>' +
      '</div>' +
      '<div class="flex-row">' +
        '<button type="button" class="btn btn-primary" data-action="open-profile-editor">開始建立</button>' +
        '<button type="button" class="btn" data-action="skip-profile">先略過</button>' +
      '</div>' +
    '</div>';
  }

  function renderNeedsProfileEditorCard(inlineModal) {
    var prof = state.needsProfile;
    var selectedPurposes = Array.isArray(prof.commonPurposes) ? prof.commonPurposes : [];
    var purposeChips = Data.COMMON_PURPOSE_PRESETS.map(function (p) {
      var active = selectedPurposes.indexOf(p) !== -1;
      return '<button type="button" class="select-chip ' + (active ? 'active' : '') +
        '" data-action="toggle-profile-purpose" data-purpose="' + escapeHtml(p) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        (active ? '✓ ' : '+ ') + escapeHtml(p) + '</button>';
    }).join('');

    return '<div class="card warm" id="needsProfileFormCard">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">生活資料庫（生活與購買習慣・選填）</h2>' +
          '<p class="card-subtitle">僅記生活情境、預算與購買習慣，與「物品資料庫（我的物品）」分開保存；全本機存放，所有欄位可留空或刪除。</p>' +
        '</div>' +
        (inlineModal ? '<button type="button" class="btn btn-sm" data-action="close-profile-editor">收合</button>' : '<button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="inventory">前往物品資料庫 →</button>') +
      '</div>' +
      '<div class="form-grid">' +
        '<div class="form-field full">' +
          '<label for="profLifeContexts">生活情境與習慣（選填）</label>' +
          '<input type="text" id="profLifeContexts" placeholder="例：每日通勤、自備飲水、租屋空間小" value="' + escapeHtml(prof.lifeContexts) + '" />' +
        '</div>' +
        '<div class="form-field full">' +
          '<span class="pref-group-label">常見日常需要（可複選）</span>' +
          '<div class="chip-list" role="group" aria-label="常見日常需要類型">' + purposeChips + '</div>' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="profBudgetMin">單筆預算下限（NT$，選填）</label>' +
          '<input type="number" min="0" id="profBudgetMin" placeholder="例：300" value="' + escapeHtml(prof.budgetRangeMin) + '" />' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="profBudgetMax">單筆預算上限（NT$，選填）</label>' +
          '<input type="number" min="0" id="profBudgetMax" placeholder="例：1500" value="' + escapeHtml(prof.budgetRangeMax) + '" />' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="profIntervention">提醒強度</label>' +
          '<select id="profIntervention">' +
            '<option value="light"' + (prof.interventionLevel === 'light' ? ' selected' : '') + '>輕提醒（快速核對核心）</option>' +
            '<option value="standard"' + (prof.interventionLevel === 'standard' ? ' selected' : '') + '>標準（完整核對來源與情境）</option>' +
            '<option value="deep"' + (prof.interventionLevel === 'deep' ? ' selected' : '') + '>深入（強化現品與替代比較）</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-field">' +
          '<label for="profNotes">購買習慣與備忘（選填）</label>' +
          '<input type="text" id="profNotes" placeholder="例：常因免運加購；超過 1,000 元先想 3 天" value="' + escapeHtml(prof.notes) + '" />' +
        '</div>' +
      '</div>' +
      '<div class="primary-action-footer">' +
        '<div class="flex-row">' +
          (prof.status === 'saved'
            ? '<button type="button" class="btn btn-danger btn-sm" data-action="delete-profile">刪除資料庫</button>'
            : '<button type="button" class="btn btn-sm" data-action="skip-profile">先略過</button>') +
        '</div>' +
        '<button type="button" class="btn btn-primary" data-action="save-profile">儲存設定</button>' +
      '</div>' +
    '</div>';
  }

  /* ===========================================================
   * Tab 1: 購前評估
   * =========================================================== */
  function renderAssessModeBar() {
    var weak = isWeakNetworkActive();
    var instore = state.shoppingMode === 'instore';
    return '<div class="mode-bar">' +
      '<div class="segmented" role="group" aria-label="購物情境切換">' +
        '<button type="button" class="seg-btn ' + (!instore ? 'active' : '') + '" data-action="set-shopping-mode" data-mode="online" aria-pressed="' + (!instore ? 'true' : 'false') + '">網購</button>' +
        '<button type="button" class="seg-btn ' + (instore ? 'active' : '') + '" data-action="set-shopping-mode" data-mode="instore" aria-pressed="' + (instore ? 'true' : 'false') + '">店內（短流程）</button>' +
      '</div>' +
      '<div class="flex-row">' +
        '<button type="button" class="btn btn-sm ' + (weak ? 'btn-danger' : '') + '" data-action="toggle-weak-network" aria-pressed="' + (weak ? 'true' : 'false') + '">' +
          (weak ? '離線中（恢復）' : '模擬離線') +
        '</button>' +
        (state.draft.eventId
          ? '<button type="button" class="btn-ghost" data-action="exit-assessment">退出</button>'
          : '') +
      '</div>' +
    '</div>';
  }

  function renderInStoreBanners() {
    var html = '';
    if (state.shoppingMode === 'instore') {
      html += '<div class="notice warm">' +
        '<strong>店內靜音短流程</strong>：預設靜音、單手可操作，隨時可暫存或退出。' +
      '</div>';
    }
    if (isWeakNetworkActive()) {
      html += '<div class="notice warn">' +
        '<strong>弱網／離線</strong>：未查詢外部資料，仍可手動評估與暫存，不以其他型號代填。' +
      '</div>';
    }
    if (state.draft.isSample) {
      html += '<div class="notice sample-banner flex-between">' +
        '<div><strong>虛構示例演練</strong>：預寫虛構資料（非即時 AI／RAG），不計入個人統計。</div>' +
        '<button type="button" class="btn btn-sm" data-action="start-fresh-real">改評估真實商品</button>' +
      '</div>';
    }
    return html;
  }

  function renderAssessStepper() {
    var step = state.draft.step;
    var instore = state.shoppingMode === 'instore';
    var steps = [
      { id: 1, title: '1. 確認商品' },
      { id: 2, title: instore ? '2. 來源紀錄（可略）' : '2. 來源與限制' },
      { id: 3, title: instore ? '3. 快速需要檢核' : '3. 情境與需要' },
      { id: 4, title: '4. 評估與決定' }
    ];
    return '<div class="stepper" role="group" aria-label="評估步驟">' + steps.map(function (s) {
      var cls = 'step-item';
      if (step === s.id) cls += ' active';
      else if (step > s.id) cls += ' done';
      var disabled = s.id > 1 && !state.draft.product;
      return '<button type="button" class="' + cls + '" data-action="goto-step" data-step="' + s.id + '"' +
        (step === s.id ? ' aria-current="step"' : '') +
        (disabled ? ' disabled style="opacity:0.55;cursor:not-allowed;"' : '') + '>' +
        '<span class="step-num" aria-hidden="true">' + (step > s.id ? '✓' : s.id) + '</span>' +
        '<strong>' + s.title + '</strong></button>';
    }).join('') + '</div>';
  }

  /* ===========================================================
   * 行為情境與選用協助模組 UI 輔助（A–E 純計算委派給 EcoPetAssist）
   * =========================================================== */
  function renderStep1ScenarioPicker(d) {
    var selSummary = d.selectedModules.length > 0
      ? '已選 ' + d.selectedModules.map(function (id) { return id + ' ' + Engine.MODULES[id].name; }).join('、')
      : '未選（一般檢核）';

    var cardsHtml = Engine.MODULE_IDS.map(function (id) {
      var ov = Assist.ASSIST_OVERVIEW[id];
      var active = d.selectedModules.indexOf(id) !== -1;
      return '<button type="button" class="assist-overview-card ' + (active ? 'active' : '') +
        '" data-action="toggle-module" data-mod="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<div class="module-chip-head"><span>' + id + '・' + escapeHtml(ov.name) + '</span><span aria-hidden="true">' + (active ? '✓ 已選' : '+ 選用') + '</span></div>' +
        '<div class="small-note"><strong>適用情境：</strong>' + escapeHtml(ov.when) + '</div>' +
        '<div class="small-note"><strong>選用協助：</strong>' + escapeHtml(ov.toolName) + ' — ' + escapeHtml(ov.toolSummary) + '</div>' +
      '</button>';
    }).join('');

    return '<details class="disclosure-box" id="step1ScenarioDisclosure"' + (runtimeUiOpen.step1Scenario ? ' open' : '') + '>' +
      '<summary>購買情境與協助工具（選用：' + escapeHtml(selSummary) + '）</summary>' +
      '<div class="disclosure-content">' +
        '<div class="flex-between" style="margin-bottom:0.6rem;">' +
          '<span class="small-note">可複選、全選或略過；不強制填寫，隨時可取消。</span>' +
          '<div class="flex-row">' +
            '<button type="button" class="btn btn-sm" data-action="select-all-modules">全選 A–E</button>' +
            '<button type="button" class="btn btn-sm" data-action="clear-all-modules">不選</button>' +
          '</div>' +
        '</div>' +
        '<div class="module-grid" role="group" aria-label="商品入口選擇行為情境與協助模組">' + cardsHtml + '</div>' +
      '</div>' +
    '</details>';
  }

  function renderAssistLiveHtml(modId, assistData) {
    var ad = assistData || ensureDraftAssist();
    if (modId === 'A') {
      var resA = Assist.calculatePromoCompare(ad.A);
      if (!resA.hasAnyInput) {
        return '<span class="muted">尚未填入金額（空白代表未知，不當作 0）；可留空直接略過。</span>';
      }
      var linesA = [];
      if (resA.singleTotal !== null) {
        linesA.push('<div><span class="tag calc">數學試算</span> <strong>單件總支出：NT$' + resA.singleTotal + '</strong>（' + (resA.singleIncludesShipping ? '含填寫之運費／附加費' : '未填運費，僅計單件標價') + '）</div>');
      }
      if (resA.bundleTotal !== null) {
        var bUnitHtml = (resA.bundleQty !== null && resA.bundleAvgUnitPrice !== null)
          ? '｜共 ' + resA.bundleQty + ' 件，平均每件 <strong>NT$' + resA.bundleAvgUnitPrice + '</strong>'
          : (resA.bundleQty !== null ? '｜共 ' + resA.bundleQty + ' 件（平均單價超出可安全試算範圍）' : '');
        linesA.push('<div><span class="tag calc">數學試算</span> <strong>組合總支出：NT$' + resA.bundleTotal + '</strong>（' + (resA.bundleIncludesShipping ? '含填寫之運費／附加費' : '未填運費，僅計組合標價') + '）' + bUnitHtml + '</div>');
      }
      if (resA.totalOutlayDiff !== null) {
        var diffLabel = resA.totalOutlayDiff > 0
          ? '組合方案本次須多支出 NT$' + resA.totalOutlayDiff
          : (resA.totalOutlayDiff < 0 ? '組合方案總支出比單件低 NT$' + Math.abs(resA.totalOutlayDiff) : '兩方案總支出相同');
        linesA.push('<div><span class="tag calc">數學試算</span> 總支出差額：' + escapeHtml(diffLabel) + '</div>');
      }
      resA.notes.forEach(function (n) { linesA.push('<div class="small-note">• ' + escapeHtml(n) + '</div>'); });
      resA.errors.forEach(function (e) { linesA.push('<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(e) + '</div>'); });
      return linesA.join('');
    }

    if (modId === 'B') {
      var resB = Assist.evaluateMoodPlan(ad.B, Data.NON_SHOPPING_ACTIVITIES);
      if (!resB.hasAnyInput) {
        return '<span class="muted">尚未勾選舒緩活動或填寫暫緩備忘；可留空略過，或直接點「一鍵暫存至稍後想想」。</span>';
      }
      var linesB = [];
      if (resB.plannedActivities.length > 0) {
        linesB.push('<div><span class="tag plan">' + escapeHtml(resB.statusLabel) + '</span> ' + escapeHtml(resB.plannedActivities.join('；')) + '</div>');
      }
      if (resB.plannedPauseNote) {
        linesB.push('<div><span class="tag self">本人輸入</span> 暫緩重看備忘：' + escapeHtml(resB.plannedPauseNote) + '</div>');
      }
      linesB.push('<div class="small-note">提醒：以上僅為個人行動計畫（尚未驗證執行），絕不計入「替代採納」或個人環境責任成果。</div>');
      return linesB.join('');
    }

    if (modId === 'C') {
      var resC = Assist.evaluateSocialCheck(ad.C, Engine.validateSafeHttpUrl);
      if (!resC.hasAnyInput) {
        return '<span class="muted">可留空；來源不足仍可繼續手動評估，系統不自動推論自費或合作。</span>';
      }
      var linesC = [];
      linesC.push('<div><span class="tag self">本人輸入</span> 合作揭露：' + escapeHtml(resC.disclosureLabel) +
        (resC.authorOrChannel ? '｜推薦者／頻道：' + escapeHtml(resC.authorOrChannel) : '') + '</div>');
      if (resC.urlState === 'valid') {
        linesC.push('<div><span class="tag fact">安全連結・未連線核驗</span> <a href="' + escapeHtml(resC.safeUrl) + '" target="_blank" rel="noopener noreferrer">開啟推薦原文連結（外部網頁）</a>（本機未連線核驗內容）</div>');
      } else if (resC.urlState === 'invalid') {
        linesC.push('<div class="small-note" style="color:var(--danger);">⚠ 原文網址未通過安全格式檢核（' + escapeHtml(resC.urlError) + '），不提供點擊，亦不納入安全連結。</div>');
      } else {
        linesC.push('<div class="small-note">尚未填入原文網址（僅為本人筆記，未連線核驗；仍可繼續評估）。</div>');
      }
      return linesC.join('');
    }

    if (modId === 'D') {
      var resD = Assist.calculateUpgradeCompare(ad.D);
      if (!resD.hasAnyInput) {
        return '<span class="muted">尚未填入報價或維修可行性（空白代表未知，不預設可維修或新品必要）。</span>';
      }
      var linesD = [];
      linesD.push('<div><span class="tag self">本人輸入</span> 維修可行性：' + escapeHtml(resD.repairFeasibilityLabel) + '</div>');
      if (resD.repairCost !== null && resD.netNewCost !== null) {
        linesD.push('<div><span class="tag calc">數學試算</span> 維修報價 <strong>NT$' + resD.repairCost + '</strong> vs 換新淨支出 <strong>NT$' + resD.netNewCost + '</strong>' +
          (resD.netIncludesResale && resD.tradeInOrResale !== null ? '（已扣折抵 NT$' + resD.tradeInOrResale + '）' : '（未計舊品折抵）') +
          (resD.spendDiff !== null ? '｜差額 NT$' + resD.spendDiff : '') +
          (resD.repairSharePct !== null ? '（維修約占換新 ' + resD.repairSharePct + '%）' : '') + '</div>');
      } else if (resD.repairCost !== null) {
        linesD.push('<div><span class="tag self">本人輸入</span> 已記維修報價 NT$' + resD.repairCost + '（尚缺換新支出可並排對照）。</div>');
      } else if (resD.netNewCost !== null) {
        linesD.push('<div><span class="tag calc">數學試算</span> 換新淨支出估計 NT$' + resD.netNewCost +
          (resD.netIncludesResale && resD.tradeInOrResale !== null ? '（已扣折抵 NT$' + resD.tradeInOrResale + '）' : '') + '。</div>');
      }
      resD.notes.forEach(function (n) { linesD.push('<div class="small-note">• ' + escapeHtml(n) + '</div>'); });
      resD.errors.forEach(function (e) { linesD.push('<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(e) + '</div>'); });
      return linesD.join('');
    }

    if (modId === 'E') {
      var resE = Assist.calculateStockpileEstimate(ad.E);
      if (!resE.hasAnyInput) {
        return '<span class="muted">尚未填入盤點數字（空白、0 或負值不會推算時間，亦不武斷判定過量）。</span>';
      }
      var linesE = [];
      if (resE.totalQty !== null) {
        linesE.push('<div><span class="tag calc">數學試算</span> <strong>總計數量：' + resE.totalQty + ' ' + escapeHtml(resE.unitLabel) + '</strong>' +
          (resE.totalIncludesExisting && resE.existingStock !== null && resE.plannedBuyQty !== null
            ? '（現有 ' + resE.existingStock + ' + 欲買 ' + resE.plannedBuyQty + '）'
            : '（僅計本次欲買，現有庫存未填）') + '</div>');
      }
      if (resE.existingDuration !== null) {
        linesE.push('<div><span class="tag calc">數學試算</span> 現有庫存預估仍可用約 <strong>' + resE.existingDuration + ' ' + escapeHtml(resE.timeLabel) + '</strong></div>');
      }
      if (resE.estimatedDuration !== null && resE.consumptionRate !== null) {
        linesE.push('<div><span class="tag calc">數學試算</span> 加計本次欲買後，總量預估可用約 <strong>' + resE.estimatedDuration + ' ' + escapeHtml(resE.timeLabel) + '</strong>（每' + escapeHtml(resE.timeLabel) + '消耗 ' + resE.consumptionRate + ' ' + escapeHtml(resE.unitLabel) + '）</div>');
      }
      if (resE.avgUnitSpend !== null && resE.bundleTotalSpend !== null) {
        linesE.push('<div><span class="tag calc">數學試算</span> 本次總支出 NT$' + resE.bundleTotalSpend + '，平均每' + escapeHtml(resE.unitLabel) + ' NT$' + resE.avgUnitSpend + '</div>');
      } else if (resE.bundleTotalSpend !== null) {
        linesE.push('<div><span class="tag self">本人輸入</span> 本次總支出 NT$' + resE.bundleTotalSpend + '</div>');
      }
      resE.notes.forEach(function (n) { linesE.push('<div class="small-note">• ' + escapeHtml(n) + '</div>'); });
      resE.errors.forEach(function (e) { linesE.push('<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(e) + '</div>'); });
      return linesE.join('');
    }
    return '';
  }

  function updateAssistLiveBox(modId) {
    var box = document.getElementById('assistLive_' + modId);
    if (box) {
      box.innerHTML = renderAssistLiveHtml(modId, ensureDraftAssist());
    }
    if (modId === 'E') {
      var adE = ensureDraftAssist().E;
      var tLabel = Assist.TIME_UNIT_LABELS[adE.timeUnit] || '個月';
      var rateHint = document.getElementById('assistE_rateUnitHint');
      var shelfHint = document.getElementById('assistE_shelfUnitHint');
      if (rateHint) rateHint.textContent = tLabel;
      if (shelfHint) shelfHint.textContent = tLabel;
    }
  }

  function renderStep3AssistTools(d) {
    if (!d.selectedModules || d.selectedModules.length === 0) return '';
    var ad = ensureDraftAssist();
    var panels = [];

    if (d.selectedModules.indexOf('A') !== -1) {
      panels.push(
        '<div class="assist-tool-box" id="assistPanel_A">' +
          '<div class="assist-tool-head">' +
            '<strong>A・限時促銷｜單件／組合總支出比較</strong>' +
            '<span class="tag calc">數學試算</span>' +
          '</div>' +
          '<div class="small-note" style="margin-bottom:0.6rem;">空白代表未知（不當 0）；數量不同只列總支出與均價，不捏造省下金額。</div>' +
          '<div class="form-grid">' +
            '<div class="form-field"><label for="assistA_singlePrice">單件標價（NT$，選填）</label><input type="number" min="0" step="any" id="assistA_singlePrice" data-assist-mod="A" data-assist-field="singlePrice" placeholder="未知留空" value="' + escapeHtml(ad.A.singlePrice) + '" /></div>' +
            '<div class="form-field"><label for="assistA_singleShipping">單件運費（NT$，未知留空）</label><input type="number" min="0" step="any" id="assistA_singleShipping" data-assist-mod="A" data-assist-field="singleShipping" placeholder="例：60 或免運填 0" value="' + escapeHtml(ad.A.singleShipping) + '" /></div>' +
            '<div class="form-field"><label for="assistA_bundleTotalPrice">組合總標價（NT$，選填）</label><input type="number" min="0" step="any" id="assistA_bundleTotalPrice" data-assist-mod="A" data-assist-field="bundleTotalPrice" placeholder="未知留空" value="' + escapeHtml(ad.A.bundleTotalPrice) + '" /></div>' +
            '<div class="form-field"><label for="assistA_bundleShipping">組合運費（NT$，未知留空）</label><input type="number" min="0" step="any" id="assistA_bundleShipping" data-assist-mod="A" data-assist-field="bundleShipping" placeholder="例：0 或 80" value="' + escapeHtml(ad.A.bundleShipping) + '" /></div>' +
            '<div class="form-field"><label for="assistA_bundleQty">組合件數（大於 0）</label><input type="number" min="1" step="any" id="assistA_bundleQty" data-assist-mod="A" data-assist-field="bundleQty" placeholder="例：2、3" value="' + escapeHtml(ad.A.bundleQty) + '" /></div>' +
            '<div class="form-field"><label for="assistA_conditionNote">促銷門檻備註（選填）</label><input type="text" id="assistA_conditionNote" data-assist-mod="A" data-assist-field="conditionNote" placeholder="例：滿 1500 免運" value="' + escapeHtml(ad.A.conditionNote) + '" /></div>' +
          '</div>' +
          '<div class="assist-summary-live" id="assistLive_A" aria-live="polite">' + renderAssistLiveHtml('A', ad) + '</div>' +
        '</div>'
      );
    }

    if (d.selectedModules.indexOf('B') !== -1) {
      var bSelected = Array.isArray(ad.B.selectedActivities) ? ad.B.selectedActivities : [];
      var actChecks = Data.NON_SHOPPING_ACTIVITIES.map(function (act, idx) {
        var checked = bSelected.indexOf(idx) !== -1;
        var cid = 'bAct_' + idx;
        return '<label for="' + cid + '" style="display:flex;align-items:center;gap:0.5rem;font-size:0.86rem;margin-bottom:0.35rem;cursor:pointer;">' +
          '<input type="checkbox" id="' + cid + '" data-b-activity="' + idx + '"' + (checked ? ' checked' : '') + ' /> ' +
          escapeHtml(act) + '</label>';
      }).join('');

      panels.push(
        '<div class="assist-tool-box" id="assistPanel_B">' +
          '<div class="assist-tool-head">' +
            '<strong>B・情緒性購物｜舒緩活動計畫與暫存</strong>' +
            '<span class="tag plan">計畫・未執行</span>' +
          '</div>' +
          '<div class="small-note" style="margin-bottom:0.6rem;">不做心理推斷；勾選活動僅為計畫（尚未執行），不算替代或環境成果。</div>' +
          '<div style="margin-bottom:0.65rem;">' + actChecks + '</div>' +
          '<div class="form-grid">' +
            '<div class="form-field"><label for="assistB_customActivity">自訂舒緩活動（選填）</label><input type="text" id="assistB_customActivity" data-assist-mod="B" data-assist-field="customActivity" placeholder="例：洗熱水澡、聽音樂" value="' + escapeHtml(ad.B.customActivity) + '" /></div>' +
            '<div class="form-field"><label for="assistB_plannedPauseNote">暫緩備忘（選填）</label><input type="text" id="assistB_plannedPauseNote" data-assist-mod="B" data-assist-field="plannedPauseNote" placeholder="例：明天再看是否想買" value="' + escapeHtml(ad.B.plannedPauseNote) + '" /></div>' +
          '</div>' +
          '<div class="assist-summary-live" id="assistLive_B" aria-live="polite">' + renderAssistLiveHtml('B', ad) + '</div>' +
          '<div class="flex-row" style="margin-top:0.65rem;">' +
            '<button type="button" class="btn btn-sm btn-primary" data-action="quick-defer-from-b">暫存至稍後想想</button>' +
            '<span class="small-note">完整保留商品、回答與計畫，隨時可重評。</span>' +
          '</div>' +
        '</div>'
      );
    }

    if (d.selectedModules.indexOf('C') !== -1) {
      panels.push(
        '<div class="assist-tool-box" id="assistPanel_C">' +
          '<div class="assist-tool-head">' +
            '<strong>C・社群推薦｜來源網址、合作揭露與情境比對</strong>' +
            '<span class="tag self">未連線核驗</span>' +
          '</div>' +
          '<div class="small-note" style="margin-bottom:0.6rem;">網址可留空，資料不足仍可評估；僅接受 http/https，未見揭露不推論自費。</div>' +
          '<div class="form-grid">' +
            '<div class="form-field full"><label for="assistC_sourceUrl">推薦原文網址（選填，http/https）</label><input type="url" id="assistC_sourceUrl" data-assist-mod="C" data-assist-field="sourceUrl" placeholder="https://..." value="' + escapeHtml(ad.C.sourceUrl) + '" /></div>' +
            '<div class="form-field"><label for="assistC_authorOrChannel">推薦者／頻道（選填）</label><input type="text" id="assistC_authorOrChannel" data-assist-mod="C" data-assist-field="authorOrChannel" placeholder="例：論壇貼文、朋友" value="' + escapeHtml(ad.C.authorOrChannel) + '" /></div>' +
            '<div class="form-field"><label for="assistC_disclosure">合作揭露（不預選）</label><select id="assistC_disclosure" data-assist-mod="C" data-assist-field="disclosure">' +
              '<option value=""' + (ad.C.disclosure === '' ? ' selected' : '') + '>-- 尚未確認 --</option>' +
              '<option value="unknown"' + (ad.C.disclosure === 'unknown' ? ' selected' : '') + '>不知道是否有合作／業配</option>' +
              '<option value="disclosed"' + (ad.C.disclosure === 'disclosed' ? ' selected' : '') + '>有標示合作／業配／公關品</option>' +
              '<option value="not_seen"' + (ad.C.disclosure === 'not_seen' ? ' selected' : '') + '>未見揭露（不推論自費）</option>' +
            '</select></div>' +
            '<div class="form-field"><label for="assistC_fitNotes">與自身情境相符處（選填）</label><input type="text" id="assistC_fitNotes" data-assist-mod="C" data-assist-field="fitNotes" placeholder="例：同樣每天通勤" value="' + escapeHtml(ad.C.fitNotes) + '" /></div>' +
            '<div class="form-field"><label for="assistC_diffNotes">與自身情境差異處（選填）</label><input type="text" id="assistC_diffNotes" data-assist-mod="C" data-assist-field="diffNotes" placeholder="例：對方用洗碗機、我手洗" value="' + escapeHtml(ad.C.diffNotes) + '" /></div>' +
          '</div>' +
          '<div class="assist-summary-live" id="assistLive_C" aria-live="polite">' + renderAssistLiveHtml('C', ad) + '</div>' +
        '</div>'
      );
    }

    if (d.selectedModules.indexOf('D') !== -1) {
      panels.push(
        '<div class="assist-tool-box" id="assistPanel_D">' +
          '<div class="assist-tool-head">' +
            '<strong>D・升級換代｜維修與換新支出對照</strong>' +
            '<span class="tag calc">報價比較</span>' +
          '</div>' +
          '<div class="small-note" style="margin-bottom:0.6rem;">空白代表未知（不當 0）；不預設可維修或必須換新。</div>' +
          '<div class="form-grid">' +
            '<div class="form-field"><label for="assistD_repairFeasibility">維修可行性（不預選）</label><select id="assistD_repairFeasibility" data-assist-mod="D" data-assist-field="repairFeasibility">' +
              '<option value=""' + (ad.D.repairFeasibility === '' ? ' selected' : '') + '>-- 尚未確認 --</option>' +
              '<option value="unknown"' + (ad.D.repairFeasibility === 'unknown' ? ' selected' : '') + '>不知道／未詢價</option>' +
              '<option value="feasible"' + (ad.D.repairFeasibility === 'feasible' ? ' selected' : '') + '>已確認可維修／換零件</option>' +
              '<option value="not_feasible"' + (ad.D.repairFeasibility === 'not_feasible' ? ' selected' : '') + '>已確認無法維修</option>' +
            '</select></div>' +
            '<div class="form-field"><label for="assistD_repairCost">維修報價（NT$，未知留空）</label><input type="number" min="0" step="any" id="assistD_repairCost" data-assist-mod="D" data-assist-field="repairCost" placeholder="未知留空" value="' + escapeHtml(ad.D.repairCost) + '" /></div>' +
            '<div class="form-field"><label for="assistD_newProductPrice">換新支出（NT$，未知留空）</label><input type="number" min="0" step="any" id="assistD_newProductPrice" data-assist-mod="D" data-assist-field="newProductPrice" placeholder="未知留空" value="' + escapeHtml(ad.D.newProductPrice) + '" /></div>' +
            '<div class="form-field"><label for="assistD_tradeInOrResale">舊品折抵（NT$，選填）</label><input type="number" min="0" step="any" id="assistD_tradeInOrResale" data-assist-mod="D" data-assist-field="tradeInOrResale" placeholder="未知留空" value="' + escapeHtml(ad.D.tradeInOrResale) + '" /></div>' +
            '<div class="form-field full"><label for="assistD_keyDiffNeeded">新品與現品差異（選填）</label><input type="text" id="assistD_keyDiffNeeded" data-assist-mod="D" data-assist-field="keyDiffNeeded" placeholder="例：新款改通用充電孔，但舊機電池可單換" value="' + escapeHtml(ad.D.keyDiffNeeded) + '" /></div>' +
          '</div>' +
          '<div class="assist-summary-live" id="assistLive_D" aria-live="polite">' + renderAssistLiveHtml('D', ad) + '</div>' +
        '</div>'
      );
    }

    if (d.selectedModules.indexOf('E') !== -1) {
      var tLabel = Assist.TIME_UNIT_LABELS[ad.E.timeUnit] || '個月';
      panels.push(
        '<div class="assist-tool-box" id="assistPanel_E">' +
          '<div class="assist-tool-head">' +
            '<strong>E・備用囤購｜庫存、消耗與期限試算</strong>' +
            '<span class="tag calc">同單位試算</span>' +
          '</div>' +
          '<div class="small-note" style="margin-bottom:0.6rem;">請用同一數量單位；空白、0 或負值不推算時間，也不武斷判過量。</div>' +
          '<div class="form-grid">' +
            '<div class="form-field"><label for="assistE_unitName">數量單位（選填）</label><input type="text" id="assistE_unitName" data-assist-mod="E" data-assist-field="unitName" placeholder="例：瓶、包、捲、ml" value="' + escapeHtml(ad.E.unitName) + '" /></div>' +
            '<div class="form-field"><label for="assistE_timeUnit">時間單位</label><select id="assistE_timeUnit" data-assist-mod="E" data-assist-field="timeUnit">' +
              '<option value="month"' + (ad.E.timeUnit === 'month' ? ' selected' : '') + '>個月（每月消耗）</option>' +
              '<option value="week"' + (ad.E.timeUnit === 'week' ? ' selected' : '') + '>週（每週消耗）</option>' +
              '<option value="day"' + (ad.E.timeUnit === 'day' ? ' selected' : '') + '>天（每天消耗）</option>' +
            '</select></div>' +
            '<div class="form-field"><label for="assistE_existingStock">現有庫存（同單位，未知留空）</label><input type="number" min="0" step="any" id="assistE_existingStock" data-assist-mod="E" data-assist-field="existingStock" placeholder="例：1 或 0" value="' + escapeHtml(ad.E.existingStock) + '" /></div>' +
            '<div class="form-field"><label for="assistE_plannedBuyQty">預計購買量（大於 0）</label><input type="number" min="0" step="any" id="assistE_plannedBuyQty" data-assist-mod="E" data-assist-field="plannedBuyQty" placeholder="例：3" value="' + escapeHtml(ad.E.plannedBuyQty) + '" /></div>' +
            '<div class="form-field"><label for="assistE_consumptionRate">每<span id="assistE_rateUnitHint">' + escapeHtml(tLabel) + '</span>消耗量（大於 0）</label><input type="number" min="0" step="any" id="assistE_consumptionRate" data-assist-mod="E" data-assist-field="consumptionRate" placeholder="未知留空" value="' + escapeHtml(ad.E.consumptionRate) + '" /></div>' +
            '<div class="form-field"><label for="assistE_shelfLifeValue">保存期限（<span id="assistE_shelfUnitHint">' + escapeHtml(tLabel) + '</span>，選填）</label><input type="number" min="0" step="any" id="assistE_shelfLifeValue" data-assist-mod="E" data-assist-field="shelfLifeValue" placeholder="未知留空" value="' + escapeHtml(ad.E.shelfLifeValue) + '" /></div>' +
            '<div class="form-field full"><label for="assistE_bundleTotalSpend">本次總支出（NT$，選填）</label><input type="number" min="0" step="any" id="assistE_bundleTotalSpend" data-assist-mod="E" data-assist-field="bundleTotalSpend" placeholder="未知留空" value="' + escapeHtml(ad.E.bundleTotalSpend) + '" /></div>' +
          '</div>' +
          '<div class="assist-summary-live" id="assistLive_E" aria-live="polite">' + renderAssistLiveHtml('E', ad) + '</div>' +
        '</div>'
      );
    }

    var activeLabels = d.selectedModules.map(function (id) {
      return id + ' ' + Engine.MODULES[id].name;
    }).join('、');

    return '<details class="disclosure-box" id="step3AssistToolsDisclosure" style="margin-top:0.85rem;"' + (runtimeUiOpen.step3Assist ? ' open' : '') + '>' +
      '<summary>選用協助工具（' + escapeHtml(activeLabels) + '・可略過）</summary>' +
      '<div class="disclosure-content">' + panels.join('') + '</div>' +
    '</details>';
  }

  function renderStep4AssistSummary(asm) {
    if (!asm || !asm.moduleAssists || !asm.moduleAssists.byModule) return '';
    var byMod = asm.moduleAssists.byModule;
    var activeKeys = (asm.modulesUsed || []).filter(function (id) {
      return byMod[id] && byMod[id].hasAnyInput;
    });
    if (activeKeys.length === 0) return '';

    var cards = activeKeys.map(function (id) {
      var ov = Assist.ASSIST_OVERVIEW[id];
      var r = byMod[id];
      var body = '';
      if (id === 'A') {
        var step4AUnit = (r.bundleQty !== null && r.bundleAvgUnitPrice !== null)
          ? '／共 ' + r.bundleQty + ' 件，平均單價 NT$' + r.bundleAvgUnitPrice
          : (r.bundleQty !== null ? '／共 ' + r.bundleQty + ' 件（平均單價超出可安全試算範圍）' : '');
        body = (r.singleTotal !== null ? '<div><span class="tag calc">數學試算</span> 單件總支出 NT$' + r.singleTotal + (r.singleIncludesShipping ? '（含運費）' : '（未計運費）') + '</div>' : '') +
          (r.bundleTotal !== null ? '<div><span class="tag calc">數學試算</span> 組合總支出 NT$' + r.bundleTotal + (r.bundleIncludesShipping ? '（含運費）' : '（未計運費）') + step4AUnit + '</div>' : '') +
          (r.totalOutlayDiff !== null ? '<div class="small-note">總支出差額：' + (r.totalOutlayDiff > 0 ? '組合多支出 NT$' + r.totalOutlayDiff : 'NT$' + r.totalOutlayDiff) + (r.differentQuantities ? '（數量不同不捏造省下金額）' : '') + '</div>' : '') +
          (r.conditionNote ? '<div class="small-note"><span class="tag self">本人輸入</span> 促銷條件：' + escapeHtml(r.conditionNote) + '</div>' : '') +
          (r.errors && r.errors.length ? r.errors.map(function (er) { return '<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(er) + '</div>'; }).join('') : '');
      } else if (id === 'B') {
        body = (r.plannedActivities.length > 0 ? '<div><span class="tag plan">行動計畫・未驗證執行</span> ' + escapeHtml(r.plannedActivities.join('；')) + '</div>' : '') +
          (r.plannedPauseNote ? '<div class="small-note"><span class="tag self">本人輸入</span> 暫緩備忘：' + escapeHtml(r.plannedPauseNote) + '</div>' : '') +
          '<div class="small-note">此計畫尚未驗證執行，不計入替代採納或環境責任成果。</div>';
      } else if (id === 'C') {
        body = '<div><span class="tag self">本人輸入</span> ' + escapeHtml(r.disclosureLabel) + (r.authorOrChannel ? '｜來源：' + escapeHtml(r.authorOrChannel) : '') + '</div>' +
          (r.urlState === 'valid'
            ? '<div style="margin-top:0.2rem;"><span class="tag fact">安全連結・未連線核驗</span> <a href="' + escapeHtml(r.safeUrl) + '" target="_blank" rel="noopener noreferrer">開啟推薦原文網址（外部網頁）</a></div>'
            : (r.urlState === 'invalid' ? '<div class="small-note" style="color:var(--danger);">不安全連結已排除：' + escapeHtml(r.urlError) + '</div>' : '<div class="small-note">未附原文連結（資料不足仍可評估）。</div>')) +
          (r.fitNotes ? '<div class="small-note">相符處：' + escapeHtml(r.fitNotes) + '</div>' : '') +
          (r.diffNotes ? '<div class="small-note">差異處：' + escapeHtml(r.diffNotes) + '</div>' : '');
      } else if (id === 'D') {
        body = '<div><span class="tag self">本人輸入</span> 維修可行性：' + escapeHtml(r.repairFeasibilityLabel) + '</div>' +
          (r.repairCost !== null && r.netNewCost !== null
            ? '<div><span class="tag calc">數學試算</span> 維修 NT$' + r.repairCost + ' vs 換新淨支出 NT$' + r.netNewCost +
                (r.spendDiff !== null ? '（差額 NT$' + r.spendDiff + (r.repairSharePct !== null ? '，維修占換新 ' + r.repairSharePct + '%' : '') + '）' : '') + '</div>'
            : (r.netNewCost !== null
              ? '<div><span class="tag calc">數學試算</span> 換新淨支出 NT$' + r.netNewCost + '</div>'
              : (r.repairCost !== null ? '<div><span class="tag self">本人輸入</span> 維修報價 NT$' + r.repairCost + '</div>' : ''))) +
          (r.keyDiffNeeded ? '<div class="small-note">新品差異筆記：' + escapeHtml(r.keyDiffNeeded) + '</div>' : '') +
          (r.errors && r.errors.length ? r.errors.map(function (er) { return '<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(er) + '</div>'; }).join('') : '');
      } else if (id === 'E') {
        body = (r.totalQty !== null
          ? '<div><span class="tag calc">數學試算</span> 總計 ' + r.totalQty + ' ' + escapeHtml(r.unitLabel) +
              (r.estimatedDuration !== null ? '｜預估可用約 ' + r.estimatedDuration + ' ' + escapeHtml(r.timeLabel) : '｜消耗速度未填或超出試算範圍，暫不推算時間') +
              (r.avgUnitSpend !== null ? '｜平均每' + escapeHtml(r.unitLabel) + ' NT$' + r.avgUnitSpend : '') + '</div>'
          : (r.existingDuration !== null ? '<div><span class="tag calc">數學試算</span> 既有庫存預估可用約 ' + r.existingDuration + ' ' + escapeHtml(r.timeLabel) + '</div>' : '')) +
          (r.notes && r.notes.length ? '<div class="small-note">' + escapeHtml(r.notes[0]) + '</div>' : '') +
          (r.errors && r.errors.length ? r.errors.map(function (er) { return '<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(er) + '</div>'; }).join('') : '');
      }
      return '<div class="assist-tool-box" style="margin-bottom:0.55rem;">' +
        '<div style="font-weight:700;font-size:0.86rem;margin-bottom:0.25rem;">' + id + '・' + escapeHtml(ov.name) + '（' + escapeHtml(ov.toolName) + '）</div>' +
        body +
      '</div>';
    }).join('');

    return '<div class="box-panel soft">' +
      '<h4>已選情境協助整理（不含已取消情境）</h4>' +
      cards +
    '</div>';
  }

  function renderStep1() {
    var d = state.draft;
    var f = d.formInput;
    var p = d.product;
    var instore = state.shoppingMode === 'instore';

    var mismatchBox = '';
    if (p && (!p.modelConfirmed || p.modelMismatch)) {
      var alts = (p.alternateModels || []).map(function (m) {
        return '<button type="button" class="btn btn-sm btn-primary" data-action="confirm-alt-model" data-model="' + escapeHtml(m) + '">選用：' + escapeHtml(m) + '</button>';
      }).join('');
      mismatchBox = '<div class="notice danger" role="alert">' +
        '<strong>型號未確認或疑似錯配（不混用其他版本規格）</strong>' +
        '<div class="small-note" style="margin:0.25rem 0 0.5rem;">請點選正確型號，或在下方修正後勾選確認。</div>' +
        '<div class="flex-row">' + alts +
          '<button type="button" class="btn btn-sm" data-action="manual-confirm-model">確認目前型號</button>' +
        '</div>' +
      '</div>';
    }

    var imagePreviewHtml = '';
    if (f.imageDataUrl) {
      imagePreviewHtml =
        '<div class="image-preview-wrap">' +
          '<img class="image-preview-thumb" id="selectedProductPreviewImg" src="' + escapeHtml(f.imageDataUrl) + '" alt="已選商品本機預覽圖片" />' +
          '<div style="flex:1;min-width:190px;">' +
            '<div><strong>已載入本機預覽</strong> <span class="tag warn">未做 OCR</span></div>' +
            '<div class="small-note" style="margin:0.25rem 0 0.5rem;">檔名：' + escapeHtml(f.imageFileName || '本機圖片') + '。不自動辨識照片文字，請本人核對型號與價格。</div>' +
            '<div class="flex-row">' +
              '<button type="button" class="btn btn-sm" data-action="toggle-photo-mask" aria-pressed="' + (state.ui.showPhotoMaskTool ? 'true' : 'false') + '">' + (state.ui.showPhotoMaskTool ? '收合遮蔽' : '遮蔽個資') + '</button>' +
              '<button type="button" class="btn btn-sm btn-danger" data-action="remove-product-image">移除照片</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (state.ui.showPhotoMaskTool
          ? '<div class="mask-canvas-wrap">' +
              '<div class="flex-between" style="margin-bottom:0.4rem;"><strong style="font-size:0.84rem;">點按圖片遮蔽旁人人臉或收據個資</strong>' +
              '<button type="button" class="btn btn-sm" data-action="clear-photo-mask-points">重設</button></div>' +
              '<canvas id="productMaskCanvas" width="360" height="220" aria-label="商品圖片隱私遮蔽畫布" style="max-width:100%;border:1px solid var(--border);border-radius:8px;cursor:crosshair;"></canvas>' +
            '</div>'
          : '');
    }

    var categoryOptions = Data.CATEGORIES.map(function (c) {
      return '<option value="' + escapeHtml(c) + '"' + (f.category === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>';
    }).join('');

    var sampleCards = Data.SAMPLE_PRODUCTS.map(function (sp) {
      var cls = 'sample-card' + (!sp.modelConfirmed ? ' exception' : '');
      return '<button type="button" class="' + cls + '" data-action="pick-sample" data-id="' + sp.id + '">' +
        '<div class="sample-icon" aria-hidden="true">' + sp.imageBadge + '</div>' +
        '<div style="min-width:0;flex:1;">' +
          '<div style="margin-bottom:0.25rem;"><span class="tag sample">虛構示例</span> ' +
            (!sp.modelConfirmed ? '<span class="tag warn">型號待確認</span>' : '<span class="tag">' + escapeHtml(sp.category) + '</span>') +
          '</div>' +
          '<div style="font-weight:700;font-size:0.88rem;">' + escapeHtml(sp.brand + ' ' + sp.model) + '</div>' +
          '<div class="small-note">NT$' + sp.price + '｜' + escapeHtml(sp.sampleLabel) + '</div>' +
        '</div>' +
      '</button>';
    }).join('');

    var simpleMode = Boolean(state.preferences.simpleMode);
    var priceCategoryFields =
      '<div class="form-field">' +
        '<label for="inputProdPrice">價格（NT$，選填）</label>' +
        '<input type="number" min="0" id="inputProdPrice" data-prod-field="price" placeholder="例：890" value="' + escapeHtml(f.price) + '" />' +
      '</div>' +
      '<div class="form-field">' +
        '<label for="inputProdCategory">品類（選填）</label>' +
        '<select id="inputProdCategory" data-prod-field="category">' + categoryOptions + '</select>' +
      '</div>';

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">' + (instore ? '店內快速開始' : '開始評估商品') + '</h2>' +
          '<p class="card-subtitle">提供照片、網址或品名即可，其餘選填。</p>' +
        '</div>' +
        '<span class="tag">' + (instore ? '店內模式' : '網購模式') + '</span>' +
      '</div>' +

      mismatchBox +

      '<div class="quick-entry-box">' +
        '<div class="form-field">' +
          '<label for="inputProdModel">' + (instore ? '商品名稱或型號（有照片可留空）' : '商品網址、名稱或型號（有照片可留空）') + '</label>' +
          '<input type="text" id="inputProdModel" data-prod-field="model" placeholder="' + (instore ? '例：雙層保溫杯 500ml' : '貼上 https://... 或輸入品名／型號') + '" value="' + escapeHtml(f.model) + '" />' +
        '</div>' +
        (!simpleMode ? '<div class="form-grid" style="margin-top:0.65rem;">' + priceCategoryFields + '</div>' : '') +
      '</div>' +

      '<div class="upload-box" id="productUploadBox">' +
        '<div class="flex-between">' +
          '<div>' +
            '<strong>商品照片（選填）</strong>' +
            '<div class="small-note">' +
              (instore
                ? '先確認店家規範，避免拍到旁人或個資；未做 OCR，不自動辨識文字。'
                : '拖曳或選擇本機照片預覽；未做 OCR，不自動辨識文字。') +
            '</div>' +
          '</div>' +
          '<label class="btn btn-sm" for="productImageFile" style="cursor:pointer;">選擇照片</label>' +
          '<input type="file" id="productImageFile" accept="image/*" class="sr-only" />' +
        '</div>' +
        imagePreviewHtml +
      '</div>' +

      '<details class="disclosure-box"' + ((f.brand || f.spec || f.url || (p && p.modelMismatch)) ? ' open' : '') + '>' +
        '<summary>' + (simpleMode ? '選填：價格、品類、品牌、規格與網址' : '補充品牌、規格與網址（選填）') + '</summary>' +
        '<div class="disclosure-content">' +
          '<div class="form-grid">' +
            (simpleMode ? priceCategoryFields : '') +
            '<div class="form-field">' +
              '<label for="inputProdBrand">品牌（選填）</label>' +
              '<input type="text" id="inputProdBrand" data-prod-field="brand" placeholder="例：某日用或家電品牌" value="' + escapeHtml(f.brand) + '" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label for="inputProdSpec">規格／版本（選填）</label>' +
              '<input type="text" id="inputProdSpec" data-prod-field="spec" placeholder="例：500ml、2入組" value="' + escapeHtml(f.spec) + '" />' +
            '</div>' +
            (!instore
              ? '<div class="form-field full">' +
                  '<label for="inputProdUrl">商品連結（選填，http/https，不自動抓頁）</label>' +
                  '<input type="url" id="inputProdUrl" data-prod-field="url" placeholder="https://example.com/product" value="' + escapeHtml(f.url) + '" />' +
                '</div>'
              : '') +
          '</div>' +
          '<div style="margin-top:0.65rem;">' +
            '<label class="checkbox-row" for="confirmModelCheck">' +
              '<input type="checkbox" id="confirmModelCheck"' + (f.modelConfirmed ? ' checked' : '') + ' />' +
              '<span><strong>本人已核對型號、規格與價格</strong></span>' +
            '</label>' +
          '</div>' +
        '</div>' +
      '</details>' +

      renderStep1ScenarioPicker(d) +

      '<div class="primary-action-footer">' +
        '<span class="small-note">照片、網址或品名任填一項即可。</span>' +
        '<button type="button" class="btn btn-primary btn-lg" data-action="confirm-step1-next">' +
          (instore ? '開始快速檢核 →' : '開始評估 →') +
        '</button>' +
      '</div>' +
    '</div>' +

    '<details class="disclosure-box" ' + (d.isSample ? 'open' : '') + '>' +
      '<summary>試看虛構示例（不計入個人紀錄）</summary>' +
      '<div class="disclosure-content">' +
        '<div class="small-note" style="margin-bottom:0.65rem;">皆為虛構品牌與規格，僅供體驗（非即時 AI／RAG），不計入個人統計。</div>' +
        '<div class="sample-grid">' + sampleCards + '</div>' +
      '</div>' +
    '</details>';
  }

  function renderStep2() {
    var p = state.draft.product;
    if (!p) return '<div class="card">請先在步驟 1 確認商品。</div>';
    var audit = Engine.validateProductSources(p, { weakNetwork: isWeakNetworkActive() });
    var displayName = [p.brand, p.model || p.name].filter(Boolean).join(' ').trim();
    var adapter = Adapter.getAdapter();

    var modelGate = !audit.passed
      ? '<div class="notice danger flex-between" role="alert">' +
          '<div><strong>需先處理：</strong>' + escapeHtml(audit.blockers.join('；')) + '</div>' +
          '<button type="button" class="btn btn-sm" data-action="goto-step" data-step="1">回步驟 1 修正</button>' +
        '</div>'
      : '';

    // 1. 附安全 http/https URL 之來源筆記（明示未連線核驗，不稱已驗證第三方事實）
    var linkedHtml = audit.linkedSources.length === 0
      ? '<div class="notice warm">' +
          '<strong>尚無公開網址來源（資訊不足已標示）</strong>' +
          '<div class="small-note" style="margin-top:0.25rem;">' + escapeHtml(adapter.boundaryNote) + ' 可於下方補記來源或現場觀察，也可直接下一步。</div>' +
        '</div>'
      : '<div class="box-panel">' +
          '<h4>' + (p.isSample ? '虛構示例來源（' + audit.linkedSources.length + ' 筆）' : '本人來源筆記（' + audit.linkedSources.length + ' 筆・未連線核驗）') + '</h4>' +
          (!p.isSample
            ? '<div class="small-note" style="margin-bottom:0.5rem;">本機未自動查證原網頁，請自行點開核對。</div>'
            : '') +
          '<ul class="report-list">' +
          audit.linkedSources.map(function (f) {
            var safeLink = f.sourceUrl && !p.isSample
              ? '｜<a href="' + escapeHtml(f.sourceUrl) + '" target="_blank" rel="noopener noreferrer">開啟來源網頁</a>'
              : (f.sourceUrl ? '｜<span class="small-note">示意網址：' + escapeHtml(f.sourceUrl) + '</span>' : '');
            return '<li>' +
              '<div><span class="tag fact">' + (p.isSample ? '虛構示例' : '來源筆記（未核驗）') + '</span> <strong>' + escapeHtml(f.text) + '</strong></div>' +
              '<div class="small-note" style="margin-top:0.2rem;">出處：' + escapeHtml(f.sourceName) +
                '｜發布日：' + escapeHtml(f.publishedDate || '未知') +
                '｜查閱日：' + escapeHtml(f.checkedDate) + safeLink +
                '<br>摘錄：' + escapeHtml(f.excerpt) +
              '</div>' +
            '</li>';
          }).join('') +
          '</ul>' +
        '</div>';

    // 2. 缺 URL 之現場觀察（門市標示／包裝文字）
    var obsHtml = audit.personalObservations.length > 0
      ? '<div class="box-panel warm">' +
          '<h4>現場觀察／無網址紀錄（' + audit.personalObservations.length + ' 筆）</h4>' +
          '<div class="small-note" style="margin-bottom:0.5rem;">未附公開網址（如門市價牌），僅為本人觀察，不等於第三方查證。</div>' +
          '<ul class="report-list">' +
          audit.personalObservations.map(function (o) {
            return '<li>' +
              '<div><span class="tag self">現場觀察（無網址）</span> <strong>' + escapeHtml(o.text) + '</strong></div>' +
              '<div class="small-note">來源：' + escapeHtml(o.sourceName) +
                '｜發布日：' + escapeHtml(o.publishedDate || '未知') +
                '｜查閱日：' + escapeHtml(o.checkedDate) +
                '<br>摘錄：' + escapeHtml(o.excerpt) + '</div>' +
            '</li>';
          }).join('') +
          '</ul>' +
        '</div>'
      : '';

    // 3. 依標記或欄位不足未納入結論項目（不假稱系統自動偵測）
    var removedHtml = audit.removedClaims.length > 0
      ? '<div class="notice warn">' +
          '<strong>未納入結論的紀錄（' + audit.removedClaims.length + ' 筆）</strong>' +
          '<ul class="report-list" style="margin-top:0.4rem;">' +
          audit.removedClaims.map(function (rc) {
            return '<li>' + escapeHtml(rc.text) + ' <span class="tag danger">' + escapeHtml(rc.reason) + '</span></li>';
          }).join('') +
          '</ul>' +
        '</div>'
      : '';

    // 4. 來源差異（誠實說明未自動比對外部來源）
    var conflictHtml = audit.conflicts.length > 0
      ? '<div class="notice warn">' +
          '<strong>已記錄之來源說法差異（並列供判斷）</strong>' +
          audit.conflicts.map(function (c) {
            return '<div style="margin-top:0.45rem;"><strong>' + escapeHtml(c.topic) + '</strong>' +
              '<div class="small-note">• ' + escapeHtml(c.sideA) + '<br>• ' + escapeHtml(c.sideB) + '</div></div>';
          }).join('') +
        '</div>'
      : '<div class="small-note" style="margin-bottom:0.75rem;">尚未記錄來源差異（本機未自動比對外部評價，不代表無不同意見）。</div>';

    var prosConsHtml = ((p.pros && p.pros.length) || (p.cons && p.cons.length) || (p.missingInfo && p.missingInfo.length))
      ? '<div class="split-grid" style="margin-bottom:0.75rem;">' +
          '<div class="box-panel soft">' +
            '<h4>已知特色</h4>' +
            (p.pros && p.pros.length
              ? '<ul class="report-list">' + p.pros.map(function (x) { return '<li>• ' + escapeHtml(x) + '</li>'; }).join('') + '</ul>'
              : '<div class="muted">尚無紀錄。</div>') +
          '</div>' +
          '<div class="box-panel warm">' +
            '<h4>已知限制與缺漏</h4>' +
            '<ul class="report-list">' +
              (p.cons || []).map(function (x) { return '<li>• ' + escapeHtml(x) + '</li>'; }).join('') +
              (p.missingInfo || []).map(function (x) { return '<li><span class="tag warn">限制</span> ' + escapeHtml(x) + '</li>'; }).join('') +
            '</ul>' +
          '</div>' +
        '</div>'
      : '';

    var reviewsHtml = '<details class="disclosure-box">' +
      '<summary>評價與合作揭露（' + (p.reviews ? p.reviews.length : 0) + ' 筆・' + (audit.reviewDisplay.canShowRatio ? '已附條件' : '不顯示比例') + '）</summary>' +
      '<div class="disclosure-content">' +
        '<div class="small-note" style="margin-bottom:0.5rem;">' + escapeHtml(audit.reviewDisplay.reason) + '</div>' +
        (p.reviews && p.reviews.length > 0
          ? '<ul class="report-list">' + p.reviews.map(function (rv) {
              var spTag = rv.sponsorship === 'disclosed'
                ? '<span class="tag warn">標示合作／業配</span>'
                : '<span class="tag">未見揭露（不推斷自費）</span>';
              return '<li>' + spTag + ' <strong>' + escapeHtml(rv.author) + '</strong>（' + escapeHtml(rv.date) + '）：' + escapeHtml(rv.summary) + '</li>';
            }).join('') + '</ul>'
          : '<div class="muted">尚無公開評價紀錄。</div>') +
      '</div>' +
    '</details>';

    var manualSourceForm = '<details class="disclosure-box">' +
      '<summary>+ 補充來源網址或門市觀察（離線可用）</summary>' +
      '<div class="disclosure-content">' +
        '<div class="small-note" style="margin-bottom:0.65rem;">填 http/https 網址記為「來源筆記（未核驗）」；無網址請留空，記為「現場觀察」。</div>' +
        '<div class="form-grid">' +
          '<div class="form-field full">' +
            '<label for="srcFactText">規格或資訊摘要 *</label>' +
            '<input type="text" id="srcFactText" placeholder="例：容量 500ml、墊圈可單購" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="srcName">來源名稱／門市位置 *</label>' +
            '<input type="text" id="srcName" placeholder="例：品牌官網／門市價牌" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="srcUrl">來源網址（選填，http/https）</label>' +
            '<input type="url" id="srcUrl" placeholder="https://...（現場觀察請留空）" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="srcPublishedDate">發布日期（未知留空）</label>' +
            '<input type="date" id="srcPublishedDate" value="" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="srcCheckedDate">查閱日期（臺灣）*</label>' +
            '<input type="date" id="srcCheckedDate" value="' + Store.todayStr() + '" />' +
          '</div>' +
          '<div class="form-field full">' +
            '<label for="srcExcerpt">原文或標示摘錄 *</label>' +
            '<input type="text" id="srcExcerpt" placeholder="例：「墊圈零件可單獨購買」" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="checkbox-row" for="srcMarkedBroken">' +
              '<input type="checkbox" id="srcMarkedBroken" />' +
              '<span>標記連結已失效（不納入結論）</span>' +
            '</label>' +
          '</div>' +
          '<div class="form-field">' +
            '<label class="checkbox-row" for="srcMarkedUnverifiable">' +
              '<input type="checkbox" id="srcMarkedUnverifiable" />' +
              '<span>標記無法查核（排除）</span>' +
            '</label>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:0.7rem;">' +
          '<button type="button" class="btn btn-sm btn-primary" data-action="add-manual-source">加入來源</button>' +
        '</div>' +
      '</div>' +
    '</details>';

    var prodUrlHtml = '';
    if (p.url) {
      var prodUrlChk = Engine.validateSafeHttpUrl(p.url);
      if (prodUrlChk.valid) {
        prodUrlHtml = '｜<a href="' + escapeHtml(prodUrlChk.normalized) + '" target="_blank" rel="noopener noreferrer">開啟商品頁</a>';
      }
    }

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">' + escapeHtml(displayName) + '</h2>' +
          '<p class="card-subtitle">' + escapeHtml(p.category || '生活日用') +
            (p.spec ? '｜' + escapeHtml(p.spec) : '') +
            (p.price !== '' && p.price !== null && p.price !== undefined ? '｜NT$' + p.price : '｜價格未填') +
            prodUrlHtml +
          '</p>' +
        '</div>' +
        '<span class="tag ' + (p.isSample ? 'sample' : 'self') + '">' + (p.isSample ? '虛構示例' : '手動紀錄') + '</span>' +
      '</div>' +
      modelGate +
      linkedHtml +
      obsHtml +
      prosConsHtml +
      conflictHtml +
      removedHtml +
      reviewsHtml +
      manualSourceForm +
      '<div class="primary-action-footer">' +
        '<button type="button" class="btn" data-action="goto-step" data-step="1">← 修改商品</button>' +
        '<button type="button" class="btn btn-primary btn-lg" data-action="goto-step" data-step="3">下一步：核對需要 →</button>' +
      '</div>' +
    '</div>';
  }

  function renderStep3() {
    var d = state.draft;
    var p = d.product;
    if (!p) return '<div class="card">請先在步驟 1 確認商品。</div>';

    var instore = state.shoppingMode === 'instore';
    var simpleMode = Boolean(state.preferences.simpleMode);
    var showAll = (!instore || state.instoreExpandAllFields) && (!simpleMode || runtimeUiOpen.simpleStep3Full);
    var merged = Engine.buildMergedChecklist(d.selectedModules, d.answers);
    var matchingInv = getMatchingInventory(p);
    var budgetHint = state.needsProfile.status === 'saved' && state.needsProfile.budgetRangeMax
      ? state.needsProfile.budgetRangeMax
      : '';

    var modGridHtml = '<div class="module-grid" role="group" aria-label="購買情境模組（可複選）">' + Engine.MODULE_IDS.map(function (id) {
      var m = Engine.MODULES[id];
      var active = d.selectedModules.indexOf(id) !== -1;
      return '<button type="button" class="module-chip ' + (active ? 'active' : '') +
        '" data-action="toggle-module" data-mod="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        '<div class="module-chip-head"><span>' + id + '・' + escapeHtml(m.name) + '</span><span aria-hidden="true">' + (active ? '✓' : '+') + '</span></div>' +
        '<small>' + escapeHtml(m.shortDesc) + '</small>' +
      '</button>';
    }).join('') + '</div>';

    var invBanner = matchingInv.length > 0
      ? '<div class="notice flex-between">' +
          '<div><strong>你的「我的物品」目前持有同類或相關物品：</strong>' +
            matchingInv.map(function (x) {
              return escapeHtml(x.name + (x.purpose ? '（用途：' + x.purpose + '）' : '') + '・' + x.quantity);
            }).join('；') +
          '</div>' +
          '<button type="button" class="btn btn-sm" data-action="prefill-existing-inv">帶入現有同類物品</button>' +
        '</div>'
      : '';

    var budgetHintBanner = budgetHint && (!d.answers.budget || d.answers.budget.status !== 'answered')
      ? '<div class="notice warm flex-between">' +
          '<div><strong>生活需要資料庫預算參考：</strong>平常單筆上限約 NT$' + escapeHtml(budgetHint) + '</div>' +
          '<button type="button" class="btn btn-sm" data-action="prefill-profile-budget" data-budget="' + escapeHtml(budgetHint) + '">帶入此預算</button>' +
        '</div>'
      : '';

    var assistToolsBox = showAll ? renderStep3AssistTools(d) : '';

    var fieldsToRender = showAll
      ? merged.fields
      : merged.fields.filter(function (f) { return f.coreInStore; });

    var fieldsHtml = fieldsToRender.map(function (f) {
      var statusBadge = f.status === 'answered'
        ? '<span class="tag fact">已回答</span>'
        : f.status === 'not_applicable'
          ? '<span class="tag">不適用</span>'
          : f.status === 'skipped'
            ? '<span class="tag warn">已跳過</span>'
            : '<span class="tag">未回答</span>';

      var itemCls = 'field-item' +
        (f.status === 'not_applicable' ? ' status-na' : '') +
        (f.status === 'skipped' ? ' status-skipped' : '');
      var inputId = 'chkField_' + f.id;

      var inputControl = '';
      if (f.status === 'not_applicable') {
        inputControl = '<div class="small-note">已標「不適用」（不列缺漏，可恢復）。</div>';
      } else if (f.status === 'skipped') {
        inputControl = '<div class="small-note">已標「跳過」（與不適用分開記錄，可恢復）。</div>';
      } else if (f.type === 'select') {
        inputControl = '<select id="' + inputId + '" data-field-input="' + f.id + '">' +
          '<option value="">-- 請選擇（可留白或跳過） --</option>' +
          f.options.map(function (opt) {
            return '<option value="' + escapeHtml(opt) + '"' + (f.value === opt ? ' selected' : '') + '>' + escapeHtml(opt) + '</option>';
          }).join('') +
        '</select>';
      } else if (f.type === 'number') {
        inputControl = '<input type="number" min="0" id="' + inputId + '" data-field-input="' + f.id + '" placeholder="' + escapeHtml(f.placeholder) + '" value="' + escapeHtml(f.value) + '" />';
      } else {
        inputControl = '<input type="text" id="' + inputId + '" data-field-input="' + f.id + '" placeholder="' + escapeHtml(f.placeholder) + '" value="' + escapeHtml(f.value) + '" />';
      }

      var fieldLabelHtml = (f.status === 'not_applicable' || f.status === 'skipped')
        ? '<strong>' + escapeHtml(f.label) + '</strong>'
        : '<label for="' + inputId + '" style="font-weight:700;">' + escapeHtml(f.label) + '</label>';

      return '<div class="' + itemCls + '">' +
        '<div class="field-header">' +
          '<div class="flex-row">' + fieldLabelHtml + ' <span class="tag self">' + escapeHtml(f.scope) + '</span> ' + statusBadge + '</div>' +
          '<div class="flex-row">' +
            '<button type="button" class="btn-ghost ' + (f.status === 'not_applicable' ? 'active-state' : '') + '" data-action="set-field-status" data-field="' + f.id + '" data-status="not_applicable" aria-pressed="' + (f.status === 'not_applicable' ? 'true' : 'false') + '">' +
              (f.status === 'not_applicable' ? '恢復' : '不適用') + '</button>' +
            '<button type="button" class="btn-ghost ' + (f.status === 'skipped' ? 'active-state' : '') + '" data-action="set-field-status" data-field="' + f.id + '" data-status="skipped" aria-pressed="' + (f.status === 'skipped' ? 'true' : 'false') + '">' +
              (f.status === 'skipped' ? '恢復' : '跳過') + '</button>' +
            (f.status === 'answered'
              ? '<button type="button" class="btn-ghost" data-action="clear-field" data-field="' + f.id + '">清除</button>'
              : '') +
          '</div>' +
        '</div>' +
        '<div class="field-question">' + escapeHtml(f.question) + '</div>' +
        inputControl +
      '</div>';
    }).join('');

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">' + (instore && !showAll ? '先看 3 個核心問題' : '選擇情境並核對需要') + '</h2>' +
          '<p class="card-subtitle">針對本次消費核對，不做人格診斷；全部選填，可跳過或退出。</p>' +
        '</div>' +
        (showAll
          ? '<div class="flex-row">' +
              '<button type="button" class="btn btn-sm" data-action="select-all-modules">全選 A–E</button>' +
              '<button type="button" class="btn btn-sm" data-action="clear-all-modules">不選</button>' +
            '</div>'
          : '') +
      '</div>' +

      (showAll
        ? modGridHtml +
          '<div class="notice warm" style="padding:0.6rem 0.85rem;">' +
            '自動去重：共用 <strong>' + merged.sharedCount + '</strong> + 專屬 <strong>' + merged.exclusiveCount + '</strong> = 共 <strong>' + merged.totalCount + '</strong> 欄（最多 10 欄）' +
            '｜已答 ' + merged.statusCounts.answered + '・不適用 ' + merged.statusCounts.not_applicable + '・跳過 ' + merged.statusCounts.skipped + '・未答 ' + merged.statusCounts.unanswered +
          '</div>'
        : '<div class="notice warm flex-between">' +
            '<span>' + (simpleMode && !instore
              ? '簡易模式：先看用途、現品與預算 3 欄，可展開全部情境與工具。'
              : '店內短流程：先看用途、現品與預算 3 欄。') + '</span>' +
            '<button type="button" class="btn btn-sm" data-action="' + (simpleMode && !instore ? 'toggle-simple-step3-full' : 'toggle-instore-expand') + '">展開全部情境與工具</button>' +
          '</div>') +

      invBanner +
      budgetHintBanner +
      fieldsHtml +
      assistToolsBox +

      (instore && showAll
        ? '<div style="margin-top:0.5rem;"><button type="button" class="btn-ghost" data-action="toggle-instore-expand">收合回 3 欄短流程</button></div>'
        : (simpleMode && !instore && showAll
          ? '<div style="margin-top:0.5rem;"><button type="button" class="btn-ghost" data-action="toggle-simple-step3-full">收合回 3 欄簡易檢核</button></div>'
          : '')) +

      '<div class="primary-action-footer">' +
        '<div class="flex-row">' +
          '<button type="button" class="btn" data-action="goto-step" data-step="' + (instore ? '1' : '2') + '">← 上一步</button>' +
          (instore ? '<button type="button" class="btn btn-sm" data-action="goto-step" data-step="2">補充來源</button>' : '') +
          '<button type="button" class="btn-ghost" data-action="exit-assessment">退出</button>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-lg" data-action="generate-assessment">產生整合評估 →</button>' +
      '</div>' +
    '</div>';
  }

  function renderProvenanceList(items, emptyText) {
    if (!items || items.length === 0) {
      return '<div class="muted">' + escapeHtml(emptyText) + '</div>';
    }
    return '<ul class="report-list">' + items.map(function (item) {
      if (typeof item === 'string') return '<li>• ' + escapeHtml(item) + '</li>';
      var cls = item.provenance === 'fact' ? 'fact'
        : item.provenance === 'calc' ? 'calc'
        : item.provenance === 'plan' ? 'plan'
        : item.provenance === 'rule' ? 'rule'
        : 'self';
      return '<li><span class="tag ' + cls + '">' + escapeHtml(item.tag || '說明') + '</span> ' + escapeHtml(item.text) + '</li>';
    }).join('') + '</ul>';
  }

  function renderCurrentConsumptionAnalysisHtml(analysis, compact) {
    if (!analysis) return '';
    var insufficientHtml = analysis.hasInsufficientData
      ? '<div class="notice warn">' + escapeHtml(analysis.insufficientDataNotice) + '</div>'
      : '';

    var basisHtml = analysis.userBasis.length === 0
      ? '<div class="muted">尚未填入檢核回答（僅勾選情境標籤不構成分析依據）。</div>'
      : '<ul class="report-list">' + analysis.userBasis.map(function (b) {
          return '<li><span class="tag self">' + escapeHtml(b.scope) + '</span> <strong>' + escapeHtml(b.label) + '：</strong>' + escapeHtml(b.value) + '</li>';
        }).join('') + '</ul>';

    var situationsHtml = analysis.situationDetails.length === 0
      ? '<div class="small-note">本次未勾選特定 A–E 情境（採一般生活需要檢核）。</div>'
      : '<ul class="report-list">' + analysis.situationDetails.map(function (s) {
          return '<li><span class="tag ' + (s.hasSubstantiveInput ? 'fact' : 'warn') + '">' + escapeHtml(s.moduleId + '・' + s.name) + '</span> ' + escapeHtml(s.evidenceText) + '</li>';
        }).join('') + '</ul>';

    var actionsHtml = '<ul class="report-list">' + analysis.actionableNextSteps.map(function (a) {
      return '<li>• ' + escapeHtml(a) + '</li>';
    }).join('') + '</ul>';

    var gapsHtml = analysis.missingOrSkipped.length === 0
      ? '<div class="small-note">目前檢核欄位皆已處理（標記「不適用」項目不列為缺漏）。</div>'
      : '<ul class="report-list">' + analysis.missingOrSkipped.map(function (g) {
          return '<li><span class="tag ' + (g.status === 'skipped' ? 'warn' : '') + '">' + (g.status === 'skipped' ? '已跳過' : '未回答') + '</span> ' + escapeHtml(g.text) + '</li>';
        }).join('') + '</ul>';

    var reasonsSplitHtml = compact
      ? '<div class="split-grid" style="margin-top:0.65rem;">' +
          '<div><div class="pref-group-label">支持購買理由</div>' + renderProvenanceList(analysis.reasonsToBuy, '尚無明確項目。') + '</div>' +
          '<div><div class="pref-group-label">支持暫緩理由</div>' + renderProvenanceList(analysis.reasonsToPause, '尚無明確項目。') + '</div>' +
        '</div>'
      : '';

    return '<div class="box-panel soft" id="consumptionAnalysisPanel">' +
      '<div class="flex-between" style="margin-bottom:0.45rem;">' +
        '<h4 style="margin:0;">消費情境分析（非人格或心理量表）</h4>' +
        '<span class="tag rule">單次情境分析・無分數</span>' +
      '</div>' +
      '<div class="small-note" style="margin-bottom:0.55rem;">' + escapeHtml(analysis.framingNotice) + '</div>' +
      insufficientHtml +
      '<div class="split-grid">' +
        '<div><div class="pref-group-label">本人填答依據</div>' + basisHtml +
          '<div class="pref-group-label" style="margin-top:0.55rem;">已選情境拆解</div>' + situationsHtml +
        '</div>' +
        '<div><div class="pref-group-label">可做行動</div>' + actionsHtml +
          '<div class="pref-group-label" style="margin-top:0.55rem;">缺漏與待補充</div>' + gapsHtml +
          (analysis.notApplicableList.length > 0
            ? '<div class="small-note" style="margin-top:0.35rem;">已標不適用（不當缺漏）：' + escapeHtml(analysis.notApplicableList.map(function (x) { return x.label; }).join('、')) + '</div>'
            : '') +
        '</div>' +
      '</div>' +
      reasonsSplitHtml +
      (!compact
        ? '<div class="flex-row" style="margin-top:0.65rem;"><button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="review" data-open-sub="analysis">查看完整歷史消費情境傾向 →</button></div>'
        : '') +
    '</div>';
  }

  function renderStep4() {
    var d = state.draft;
    if (!d.product) return '<div class="card">請先選擇或輸入商品。</div>';
    if (!d.assessment) {
      var curAssist = ensureDraftAssist();
      d.assessment = Adapter.getAdapter().summarizeAssessment(Engine, {
        product: d.product,
        selectedModules: d.selectedModules,
        answers: d.answers,
        assistData: curAssist,
        selectedBActivities: curAssist.B.selectedActivities,
        activityCatalog: Data.NON_SHOPPING_ACTIVITIES,
        inventoryItems: getMatchingInventory(d.product),
        alternatives: getAlternativesForCategory(d.product.category),
        needsProfile: state.needsProfile,
        weakNetwork: isWeakNetworkActive()
      });
    }

    var asm = d.assessment;
    var currentAnalysis = Phase2.analyzeCurrentEvent({
      product: d.product,
      selectedModules: d.selectedModules,
      answers: d.answers,
      assistData: ensureDraftAssist(),
      assessment: asm
    });
    var sec = asm.sections;
    var altHtml = sec.availableAlternatives.length === 0
      ? '<div class="muted">此品類目前無預設公開替代建議，可先盤點手邊既有物品。</div>'
      : '<ul class="report-list">' + sec.availableAlternatives.map(function (alt) {
          var tagCls = alt.sourceType === 'inventory' ? 'fact' : alt.isPartner ? 'warn' : 'self';
          return '<li><span class="tag ' + tagCls + '">' + escapeHtml(alt.type) + '</span> <strong>' + escapeHtml(alt.title) + '</strong>' +
            '<div class="small-note" style="margin-top:0.15rem;">' + escapeHtml(alt.condition) +
            (alt.disclosure ? '｜' + escapeHtml(alt.disclosure) : '') + '</div></li>';
        }).join('') + '</ul>';

    var chosenBanner = '';
    if (asm.userDecision) {
      var mapLabel = {
        buy: '決定購買（看清用途與預算的合理購買也值得肯定）',
        defer: '暫緩／找替代（已存入「稍後想想」並保留所有回答）',
        abandon: '決定放棄（已記錄本次思考）'
      };
      chosenBanner = '<div class="notice">' +
        '<strong>已記錄你的決定：</strong>' + escapeHtml(mapLabel[asm.userDecision]) +
        '<div class="flex-row" style="margin-top:0.6rem;">' +
          (asm.userDecision === 'defer' ? '<button type="button" class="btn btn-sm btn-primary" data-action="goto-tab" data-tab="later">看稍後想想</button>' : '') +
          (asm.userDecision === 'buy' ? '<button type="button" class="btn btn-sm btn-primary" data-action="goto-tab" data-tab="inventory">看我的物品</button>' : '') +
          '<button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="review">看使用回顧</button>' +
          '<button type="button" class="btn btn-sm" data-action="start-fresh-real">評估下一件</button>' +
        '</div>' +
      '</div>';
    }

    var simpleMode = Boolean(state.preferences.simpleMode);
    var detailBlocksHtml =
      renderStep4AssistSummary(asm) +
      '<div class="box-panel"><h4>1. 已確認需求與商品資訊</h4>' + renderProvenanceList(sec.confirmedNeeds, '尚未填入明確需求。') + '</div>' +
      '<div class="box-panel"><h4>4. 可行替代方式（現品／維修／借用／二手）</h4>' + altHtml + '</div>' +
      '<div class="box-panel warm"><h4>5. 待確認與資訊限制（' + sec.pendingItems.length + ' 項）</h4>' + renderProvenanceList(sec.pendingItems, '目前無待確認項目。') + '</div>';

    var bodySectionsHtml = simpleMode
      ? '<div class="split-grid">' +
          '<div class="box-panel"><h4>支持購買</h4>' + renderProvenanceList(sec.reasonsToBuy, '尚無明確項目。') + '</div>' +
          '<div class="box-panel"><h4>支持暫緩</h4>' + renderProvenanceList(sec.reasonsToPause, '尚無明確項目。') + '</div>' +
        '</div>' +
        '<details class="disclosure-box">' +
          '<summary>展開完整細節（需求、替代、試算與 ' + sec.pendingItems.length + ' 項待確認）</summary>' +
          '<div class="disclosure-content">' + detailBlocksHtml + '</div>' +
        '</details>'
      : renderStep4AssistSummary(asm) +
        '<div class="box-panel"><h4>1. 已確認需求與商品資訊</h4>' + renderProvenanceList(sec.confirmedNeeds, '尚未填入明確需求。') + '</div>' +
        '<div class="split-grid">' +
          '<div class="box-panel"><h4>2. 支持購買的理由</h4>' + renderProvenanceList(sec.reasonsToBuy, '尚無明確項目。') + '</div>' +
          '<div class="box-panel"><h4>3. 支持暫緩的理由</h4>' + renderProvenanceList(sec.reasonsToPause, '尚無明確項目。') + '</div>' +
        '</div>' +
        '<div class="box-panel"><h4>4. 可行替代方式（現品／維修／借用／二手）</h4>' + altHtml + '</div>' +
        '<div class="box-panel warm"><h4>5. 待確認與資訊限制（' + sec.pendingItems.length + ' 項）</h4>' + renderProvenanceList(sec.pendingItems, '目前無待確認項目。') + '</div>';

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">整合評估：' + escapeHtml(asm.productName) + '</h2>' +
          '<p class="card-subtitle">' + escapeHtml(asm.adapterMeta.label) + '｜無必要性分數・無人格診斷・由你決定</p>' +
        '</div>' +
        '<div class="flex-row">' +
          '<span class="tag">已答 ' + asm.checklistSummary.answeredCount + '／' + asm.checklistSummary.totalFields + '</span>' +
          (asm.checklistSummary.skippedCount > 0 ? '<span class="tag warn">跳過 ' + asm.checklistSummary.skippedCount + '</span>' : '') +
          (asm.checklistSummary.notApplicableCount > 0 ? '<span class="tag">不適用 ' + asm.checklistSummary.notApplicableCount + '</span>' : '') +
        '</div>' +
      '</div>' +

      '<div class="small-note" style="margin-bottom:0.75rem;">圖例：<span class="tag fact">來源（未核驗）</span> <span class="tag self">本人自述</span> <span class="tag calc">數學試算</span> <span class="tag plan">計畫（未執行）</span> <span class="tag rule">規則整理</span></div>' +

      renderCurrentConsumptionAnalysisHtml(currentAnalysis, false) +

      bodySectionsHtml +

      chosenBanner +

      '<div class="box-panel soft" style="margin-top:0.85rem;">' +
        '<h4>你的決定（三項平等，也可直接退出）</h4>' +
        '<div class="form-grid" style="margin-bottom:0.65rem;">' +
          '<div class="form-field">' +
            '<label for="coolingDraftDate">選「暫緩」時的回顧日期</label>' +
            '<input type="date" id="coolingDraftDate" value="' + escapeHtml(d.coolingDraftDate) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="purchaseFollowUpDays">選「購買」時的自願回顧期限</label>' +
            '<select id="purchaseFollowUpDays">' +
              Data.REVIEW_WINDOW_OPTIONS.map(function (o) {
                return '<option value="' + o.days + '"' + (Number(d.purchaseFollowUpDays) === o.days ? ' selected' : '') + '>' + escapeHtml(o.label) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-field full">' +
            '<label for="coolingDraftNote">筆記或替代想法（選填）</label>' +
            '<input type="text" id="coolingDraftNote" placeholder="例：先問換零件費用、先用完現有這瓶" value="' + escapeHtml(d.coolingDraftNote) + '" />' +
          '</div>' +
        '</div>' +
        '<label class="checkbox-row" for="purchaseAddToInvCheck" style="margin-bottom:0.65rem;">' +
          '<input type="checkbox" id="purchaseAddToInvCheck"' + (d.purchaseAddToInventory ? ' checked' : '') + ' />' +
          '<span>若購買，同時加入「我的物品」（若實際未買，後續追蹤會自動改列歷史）</span>' +
        '</label>' +
        '<div class="decision-grid">' +
          '<button type="button" class="decision-btn ' + (asm.userDecision === 'buy' ? 'chosen' : '') + '" data-action="decide" data-decision="buy" aria-pressed="' + (asm.userDecision === 'buy' ? 'true' : 'false') + '">' +
            '<strong>決定購買</strong>' +
            '<span>符合用途與預算，之後可自願回顧</span>' +
          '</button>' +
          '<button type="button" class="decision-btn ' + (asm.userDecision === 'defer' ? 'chosen' : '') + '" data-action="decide" data-decision="defer" aria-pressed="' + (asm.userDecision === 'defer' ? 'true' : 'false') + '">' +
            '<strong>暫緩／找替代</strong>' +
            '<span>存入「稍後想想」，保留所有回答</span>' +
          '</button>' +
          '<button type="button" class="decision-btn ' + (asm.userDecision === 'abandon' ? 'chosen' : '') + '" data-action="decide" data-decision="abandon" aria-pressed="' + (asm.userDecision === 'abandon' ? 'true' : 'false') + '">' +
            '<strong>決定放棄</strong>' +
            '<span>目前不需要，結束本次評估</span>' +
          '</button>' +
        '</div>' +
      '</div>' +

      '<div class="primary-action-footer">' +
        '<button type="button" class="btn" data-action="goto-step" data-step="3">← 修改回答</button>' +
        '<button type="button" class="btn-ghost" data-action="exit-assessment">退出</button>' +
      '</div>' +
    '</div>';
  }

  /* ===========================================================
   * Tab 2: 稍後想想
   * =========================================================== */
  function renderLaterTab() {
    var statusLabels = {
      still_evaluating: '仍評估中',
      bought: '已購買',
      used_alternative: '改採續用／替代',
      not_bought: '未購買／放棄',
      bought_other: '改買其他商品',
      no_reply: '暫未回覆'
    };
    var altActionLabels = {
      continued_existing: '既有物品續用',
      repaired: '維修現有物品',
      borrowed: '借用／短期共用',
      secondhand_or_gift: '二手／轉贈取得',
      other_alternative: '其他替代方式',
      unknown: '不確定／尚未歸類'
    };

    var addManualForm = '<details class="disclosure-box" style="margin-bottom:1rem;">' +
      '<summary>+ 手動新增一筆「稍後想想」項目</summary>' +
      '<div class="disclosure-content">' +
        '<div class="form-grid">' +
          '<div class="form-field">' +
            '<label for="newLaterName">商品名稱 *</label>' +
            '<input type="text" id="newLaterName" placeholder="例如：折疊吹風機" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="newLaterCat">品類</label>' +
            '<select id="newLaterCat">' + Data.CATEGORIES.map(function (c) { return '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>'; }).join('') + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="newLaterPrice">參考價格（NT$，選填）</label>' +
            '<input type="number" min="0" id="newLaterPrice" placeholder="例如：1200" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="newLaterDate">回顧日期</label>' +
            '<input type="date" id="newLaterDate" value="' + Store.addDaysStr(7) + '" />' +
          '</div>' +
          '<div class="form-field full">' +
            '<label for="newLaterNote">暫緩原因或想試的替代方式（選填）</label>' +
            '<input type="text" id="newLaterNote" placeholder="例如：先看看舊的那支清潔濾網後是否恢復風量" />' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:0.75rem;">' +
          '<button type="button" class="btn btn-primary" data-action="add-manual-later">加入稍後想想</button>' +
        '</div>' +
      '</div>' +
    '</details>';

    var listHtml = '';
    if (state.laterList.length === 0) {
      listHtml = '<div class="empty-state">' +
        '<div class="empty-state-icon" aria-hidden="true">🌿</div>' +
        '<h3>目前沒有暫存商品</h3>' +
        '<p>評估時選「暫緩」，或手動新增的項目會存在這裡，隨時可改日期或沿用重評。</p>' +
        '<button type="button" class="btn btn-primary" data-action="goto-tab" data-tab="assess">去評估商品</button>' +
      '</div>';
    } else {
      listHtml = state.laterList.map(function (item) {
        if (state.ui.editingLaterId === item.id) {
          return '<div class="box-panel warm">' +
            '<h4>編輯暫緩項目</h4>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label for="editLaterName">商品名稱</label><input type="text" id="editLaterName" value="' + escapeHtml(item.productName) + '" /></div>' +
              '<div class="form-field"><label for="editLaterPrice">參考價格（NT$）</label><input type="number" min="0" id="editLaterPrice" value="' + escapeHtml(item.price !== null && item.price !== undefined ? item.price : '') + '" /></div>' +
              '<div class="form-field"><label for="editLaterCat">品類</label><select id="editLaterCat">' +
                Data.CATEGORIES.map(function (c) { return '<option value="' + escapeHtml(c) + '"' + (item.category === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="form-field"><label for="editLaterDate">回顧日期</label><input type="date" id="editLaterDate" value="' + escapeHtml(item.reviewDate) + '" /></div>' +
              '<div class="form-field full"><label for="editLaterNote">思考筆記／替代方案</label><input type="text" id="editLaterNote" value="' + escapeHtml(item.userNote || '') + '" /></div>' +
            '</div>' +
            '<div class="flex-row" style="margin-top:0.75rem;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="save-later-edit" data-id="' + item.id + '">儲存修改</button>' +
              '<button type="button" class="btn btn-sm" data-action="cancel-later-edit">取消</button>' +
            '</div>' +
          '</div>';
        }

        var dateId = 'laterDate_' + item.id;
        var statusId = 'laterStatus_' + item.id;
        var altId = 'laterAlt_' + item.id;

        var altPicker = item.status === 'used_alternative'
          ? '<div class="form-field">' +
              '<label for="' + altId + '">實際採納的替代行動（由本人自選）</label>' +
              '<select id="' + altId + '" data-later-alt-action="' + item.id + '">' +
                '<option value="">-- 請由本人選擇（尚未選擇） --</option>' +
                Object.keys(altActionLabels).map(function (k) {
                  return '<option value="' + k + '"' + (item.alternativeAction === k ? ' selected' : '') + '>' + altActionLabels[k] + '</option>';
                }).join('') +
              '</select>' +
            '</div>'
          : '';

        var laterAssistNote = '';
        if (item.assistData) {
          var laSan = Assist.sanitizeAssistData(item.assistData, item.selectedBActivities);
          var laParts = [];
          if (Array.isArray(item.modulesUsed) && item.modulesUsed.indexOf('B') !== -1) {
            var bPlan = Assist.evaluateMoodPlan(laSan.B, Data.NON_SHOPPING_ACTIVITIES);
            if (bPlan.plannedActivities.length > 0) {
              laParts.push('<span class="tag plan">舒緩計畫（未驗證執行）</span> ' + escapeHtml(bPlan.plannedActivities.join('、')));
            }
          }
          var otherFilled = ['A', 'C', 'D', 'E'].filter(function (mid) {
            if (!Array.isArray(item.modulesUsed) || item.modulesUsed.indexOf(mid) === -1) return false;
            var res = mid === 'A' ? Assist.calculatePromoCompare(laSan.A)
              : mid === 'C' ? Assist.evaluateSocialCheck(laSan.C, Engine.validateSafeHttpUrl)
              : mid === 'D' ? Assist.calculateUpgradeCompare(laSan.D)
              : Assist.calculateStockpileEstimate(laSan.E);
            return res.hasAnyInput;
          });
          if (otherFilled.length > 0) {
            laParts.push('<span class="tag calc">已保留協助工具草稿</span> ' + otherFilled.map(function (mid) { return mid + ' ' + Engine.MODULES[mid].name; }).join('、'));
          }
          if (laParts.length > 0) {
            laterAssistNote = '<div class="small-note" style="margin-top:0.35rem;">' + laParts.join(' ｜ ') + '</div>';
          }
        }

        var coolingInfo = Insights.computeCoolingStatus(item.reviewDate, Store.todayStr());
        var coolingBadgeCls = coolingInfo.state === 'overdue' || coolingInfo.state === 'due_today'
          ? 'warn'
          : (coolingInfo.state === 'upcoming' ? 'fact' : '');
        var coolingBadgeHtml = '<span class="tag ' + coolingBadgeCls + '">' + escapeHtml(coolingInfo.label) + '</span>';

        return '<div class="box-panel">' +
          '<div class="flex-between">' +
            '<div>' +
              (item.isSample ? '<span class="tag sample">虛構示例演練</span> ' : '') +
              '<strong>' + escapeHtml(item.productName) + '</strong> ' +
              '<span class="tag">' + escapeHtml(item.category || '生活日用') + '</span> ' +
              (item.price !== '' && item.price !== null && item.price !== undefined ? '<span class="tag">NT$' + item.price + '</span>' : '') +
            '</div>' +
            '<div class="flex-row">' +
              (item.status === 'still_evaluating' ? coolingBadgeHtml : '') +
              '<span class="tag self">' + escapeHtml(statusLabels[item.status] || item.status) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="small-note" style="margin-top:0.25rem;">暫存：' + formatDateTime(item.savedAt) +
            '｜情境：' + (item.modulesUsed && item.modulesUsed.length ? item.modulesUsed.join(' + ') : '一般檢核') +
            '｜回顧日（臺灣）：' + escapeHtml(item.reviewDate || '未設') +
            '（不鎖購買）' +
          '</div>' +
          (item.userNote ? '<div style="font-size:0.86rem;margin-top:0.35rem;">備註：' + escapeHtml(item.userNote) + '</div>' : '') +
          laterAssistNote +
          '<div class="form-grid" style="margin-top:0.65rem;">' +
            '<div class="form-field">' +
              '<label for="' + dateId + '">回顧日期</label>' +
              '<input type="date" id="' + dateId + '" value="' + escapeHtml(item.reviewDate) + '" data-later-date="' + item.id + '" />' +
            '</div>' +
            '<div class="form-field">' +
              '<label for="' + statusId + '">狀態</label>' +
              '<select id="' + statusId + '" data-later-status="' + item.id + '">' +
                Object.keys(statusLabels).map(function (k) {
                  return '<option value="' + k + '"' + (item.status === k ? ' selected' : '') + '>' + statusLabels[k] + '</option>';
                }).join('') +
              '</select>' +
            '</div>' +
            altPicker +
          '</div>' +
          '<div class="flex-row" style="margin-top:0.75rem;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="reenter-later" data-id="' + item.id + '">沿用重評</button>' +
            (item.status === 'bought' && !item.isSample
              ? '<button type="button" class="btn btn-sm" data-action="later-to-inventory" data-id="' + item.id + '">加入我的物品</button>'
              : '') +
            '<button type="button" class="btn btn-sm" data-action="edit-later" data-id="' + item.id + '">修改</button>' +
            '<button type="button" class="btn-ghost" data-action="delete-later" data-id="' + item.id + '">移除</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">稍後想想</h2>' +
          '<p class="card-subtitle">暫緩不代表放棄；可隨時改日期、記替代結果或沿用重評。</p>' +
        '</div>' +
        '<span class="tag">共 ' + state.laterList.length + ' 筆</span>' +
      '</div>' +
      addManualForm +
      listHtml +
    '</div>';
  }

  /* ===========================================================
   * Tab 3: 我的物品（真實 CRUD、用途庫存、延續紀錄、持有狀態歷史分離）
   * =========================================================== */
  function renderInventoryTab() {
    var actionTypeLabels = {
      use: '使用紀錄',
      maintain: '清潔保養',
      repair: '維修',
      borrow: '借用／出借',
      donate: '轉贈／二手釋出'
    };
    var usageLabels = {
      frequent: '經常使用',
      occasional: '偶爾使用',
      low_frequency: '低頻使用',
      unused: '尚未使用',
      idle: '已閒置',
      unknown: '不確定／尚難估算'
    };
    var fitLabels = {
      match: '符合事前用途',
      partial: '部分符合用途',
      mismatch: '不符合事前用途',
      unknown: '不確定／尚難判斷'
    };
    var holdingLabels = {
      active: '持有中',
      not_acquired: '實際未購入（歷史）',
      replaced_by_alternative: '改採替代，未持有（歷史）',
      transferred: '已轉贈／釋出（歷史）'
    };

    var activeItems = getActiveInventory();
    var historicalItems = getHistoricalInventory();
    var idraft = ensureInventoryDraft();
    var hasDraftContent = Boolean(idraft.name || idraft.spec || idraft.purpose || idraft.photoDataUrl);
    var draftPhotoPreview = idraft.photoDataUrl
      ? '<div class="flex-row" style="margin-top:0.55rem;align-items:flex-start;">' +
          '<img class="inv-thumb" src="' + escapeHtml(idraft.photoDataUrl) + '" alt="物品草稿照片預覽" />' +
          '<div>' +
            '<div class="small-note"><strong>' + escapeHtml(idraft.photoFileName || '已選擇本機照片') + '</strong></div>' +
            '<div style="margin-top:0.25rem;"><span class="tag self">本機預覽・未做 OCR・不上傳雲端</span></div>' +
            '<div class="flex-row" style="margin-top:0.4rem;">' +
              '<label class="btn btn-sm" for="invPhotoFile" style="cursor:pointer;">替換照片</label>' +
              '<button type="button" class="btn-ghost" data-action="remove-inv-draft-photo">移除照片</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      : '<div class="small-note" style="margin-top:0.35rem;">支援 JPG、PNG、WebP（上限 5 MB）；僅存本機，未做 OCR、不上傳雲端。</div>';

    var createForm = '<details class="disclosure-box" id="invCreateDisclosure" style="margin-bottom:1rem;" ' + ((activeItems.length === 0 && historicalItems.length === 0) || hasDraftContent ? 'open' : '') + '>' +
      '<summary>+ 新增物品至物品資料庫（可附本機照片／手機相機，選填）</summary>' +
      '<div class="disclosure-content">' +
        '<div class="form-grid">' +
          '<div class="form-field">' +
            '<label for="invNewName">物品名稱 *</label>' +
            '<input type="text" id="invNewName" data-inv-draft="name" placeholder="例如：銀色不鏽鋼保溫杯 480ml" value="' + escapeHtml(idraft.name || '') + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewCat">品類</label>' +
            '<select id="invNewCat" data-inv-draft="category">' + Data.CATEGORIES.map(function (c) { return '<option value="' + escapeHtml(c) + '"' + ((idraft.category || '生活日用') === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>'; }).join('') + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewSpec">規格／型號（選填）</label>' +
            '<input type="text" id="invNewSpec" data-inv-draft="spec" placeholder="例如：480ml、USB-C、M 號" value="' + escapeHtml(idraft.spec || '') + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewHolding">持有狀態</label>' +
            '<select id="invNewHolding" data-inv-draft="holdingStatus">' +
              Object.keys(holdingLabels).map(function (k) {
                var curH = idraft.holdingStatus || 'active';
                return '<option value="' + k + '"' + (curH === k ? ' selected' : '') + '>' + holdingLabels[k] + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewQty">數量／餘量</label>' +
            '<input type="text" id="invNewQty" data-inv-draft="quantity" placeholder="例如：1 個、約剩 1/2 瓶" value="' + escapeHtml(idraft.quantity || '') + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewCond">目前物況</label>' +
            '<input type="text" id="invNewCond" data-inv-draft="condition" placeholder="例如：良好、僅墊圈老化可更換" value="' + escapeHtml(idraft.condition || '') + '" />' +
          '</div>' +
          '<div class="form-field full">' +
            '<label for="invNewPurpose">主要用途（用途庫存，選填）</label>' +
            '<input type="text" id="invNewPurpose" data-inv-draft="purpose" placeholder="例如：每天通勤裝熱水與咖啡，減少一次性容器" value="' + escapeHtml(idraft.purpose || '') + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewDate">取得／購入日期</label>' +
            '<input type="date" id="invNewDate" data-inv-draft="acquiredDate" value="' + escapeHtml(idraft.acquiredDate || Store.todayStr()) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="invNewFollowDays">自願使用追蹤期限（非強制）</label>' +
            '<select id="invNewFollowDays" data-inv-draft="followUpDays">' +
              '<option value="0"' + (String(idraft.followUpDays) === '0' ? ' selected' : '') + '>不啟用追蹤提醒</option>' +
              Data.REVIEW_WINDOW_OPTIONS.map(function (o) {
                return '<option value="' + o.days + '"' + (String(idraft.followUpDays || '30') === String(o.days) ? ' selected' : '') + '>' + escapeHtml(o.label) + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
          '<div class="form-field full">' +
            '<label for="invNewPlan">延續使用／保養計畫（選填）</label>' +
            '<input type="text" id="invNewPlan" data-inv-draft="plan" placeholder="例如：用完再補貨、優先更換零件而非整組重買" value="' + escapeHtml(idraft.plan || '') + '" />' +
          '</div>' +
        '</div>' +
        '<div class="upload-box" style="margin-top:0.75rem;margin-bottom:0.75rem;">' +
          '<div class="flex-between">' +
            '<strong>物品照片（選填・本機／手機相機）</strong>' +
            '<div class="flex-row">' +
              '<label class="btn btn-sm" for="invPhotoFile" style="cursor:pointer;">' + (idraft.photoDataUrl ? '替換本機照片' : '選擇本機照片') + '</label>' +
              '<input type="file" id="invPhotoFile" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif" class="sr-only" />' +
              '<label class="btn btn-sm" for="invCameraFile" style="cursor:pointer;">手機相機拍攝</label>' +
              '<input type="file" id="invCameraFile" accept="image/*" capture="environment" class="sr-only" />' +
            '</div>' +
          '</div>' +
          draftPhotoPreview +
        '</div>' +
        '<div class="flex-row">' +
          '<button type="button" class="btn btn-primary" data-action="create-inv">新增至物品資料庫</button>' +
          '<button type="button" class="btn btn-sm" data-action="reset-inv-draft">清空草稿</button>' +
        '</div>' +
      '</div>' +
    '</details>';

    function renderInvCard(item, isHistory) {
      if (state.ui.editingInventoryId === item.id) {
        var editPhotoObj = (runtimeUiOpen.editingInvPhotoTemp && runtimeUiOpen.editingInvPhotoTemp.id === item.id)
          ? runtimeUiOpen.editingInvPhotoTemp
          : { photoDataUrl: item.photoDataUrl || '', photoFileName: item.photoFileName || '' };
        var editPhotoHtml = editPhotoObj.photoDataUrl
          ? '<div class="flex-row" style="margin-top:0.45rem;align-items:flex-start;">' +
              '<img class="inv-thumb" src="' + escapeHtml(editPhotoObj.photoDataUrl) + '" alt="編輯中物品照片預覽" />' +
              '<div>' +
                '<div class="small-note">' + escapeHtml(editPhotoObj.photoFileName || '已附加本機照片') + '（未做 OCR、不上傳雲端）</div>' +
                '<button type="button" class="btn-ghost" data-action="remove-edit-inv-photo">移除照片</button>' +
              '</div>' +
            '</div>'
          : '<div class="small-note" style="margin-top:0.3rem;">目前未附照片（選填，JPG／PNG／WebP，上限 5 MB）。</div>';
        return '<div class="box-panel warm">' +
          '<h4>編輯物品資訊</h4>' +
          '<div class="form-grid">' +
            '<div class="form-field"><label for="editInvName">物品名稱</label><input type="text" id="editInvName" value="' + escapeHtml(item.name) + '" /></div>' +
            '<div class="form-field"><label for="editInvCat">品類</label><select id="editInvCat">' +
              Data.CATEGORIES.map(function (c) { return '<option value="' + escapeHtml(c) + '"' + (item.category === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="form-field"><label for="editInvSpec">規格／型號（選填）</label><input type="text" id="editInvSpec" value="' + escapeHtml(item.spec || '') + '" /></div>' +
            '<div class="form-field"><label for="editInvHolding">持有狀態</label><select id="editInvHolding">' +
              Object.keys(holdingLabels).map(function (k) {
                var curH = item.holdingStatus || 'active';
                return '<option value="' + k + '"' + (curH === k ? ' selected' : '') + '>' + holdingLabels[k] + '</option>';
              }).join('') +
            '</select></div>' +
            '<div class="form-field full"><label for="editInvPurpose">主要用途</label><input type="text" id="editInvPurpose" value="' + escapeHtml(item.purpose || '') + '" /></div>' +
            '<div class="form-field"><label for="editInvQty">數量／餘量</label><input type="text" id="editInvQty" value="' + escapeHtml(item.quantity || '') + '" /></div>' +
            '<div class="form-field"><label for="editInvCond">目前物況</label><input type="text" id="editInvCond" value="' + escapeHtml(item.condition || '') + '" /></div>' +
            '<div class="form-field"><label for="editInvDueDate">自願追蹤期限（回顧日期）</label><input type="date" id="editInvDueDate" value="' + escapeHtml((item.followUpConfig && item.followUpConfig.dueDate) || '') + '" /></div>' +
            '<div class="form-field full"><label for="editInvPlan">延續使用計畫</label><input type="text" id="editInvPlan" value="' + escapeHtml(item.plan || '') + '" /></div>' +
          '</div>' +
          '<div class="upload-box" style="margin-top:0.65rem;margin-bottom:0.65rem;">' +
            '<div class="flex-between">' +
              '<strong>物品照片（本機／手機相機）</strong>' +
              '<div class="flex-row">' +
                '<label class="btn btn-sm" for="editInvPhotoFile" style="cursor:pointer;">' + (editPhotoObj.photoDataUrl ? '替換照片' : '選擇照片') + '</label>' +
                '<input type="file" id="editInvPhotoFile" accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif" class="sr-only" />' +
                '<label class="btn btn-sm" for="editInvCameraFile" style="cursor:pointer;">手機相機拍攝</label>' +
                '<input type="file" id="editInvCameraFile" accept="image/*" capture="environment" class="sr-only" />' +
              '</div>' +
            '</div>' +
            editPhotoHtml +
          '</div>' +
          '<div class="flex-row" style="margin-top:0.75rem;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-action="save-inv-edit" data-id="' + item.id + '">儲存修改</button>' +
            '<button type="button" class="btn btn-sm" data-action="cancel-inv-edit">取消</button>' +
          '</div>' +
        '</div>';
      }

      var logsHtml = (item.actionLogs && item.actionLogs.length > 0)
        ? '<ul class="report-list" style="margin-top:0.5rem;">' + item.actionLogs.map(function (lg) {
            var isPlan = Phase2.isPlannedActionLog(lg);
            return '<li class="flex-between">' +
              '<span>' +
                (isPlan
                  ? '<span class="tag plan">計畫・未完成（不算成果）</span> <span class="tag">' + escapeHtml(actionTypeLabels[lg.type] || lg.type) + '</span> '
                  : '<span class="tag fact">' + escapeHtml(actionTypeLabels[lg.type] || lg.type) + '</span> ') +
                escapeHtml(lg.date) + ' — ' + escapeHtml(lg.note) +
                (lg.cost ? ' <span class="tag">費用 NT$' + escapeHtml(lg.cost) + '</span>' : '') +
              '</span>' +
              (isPlan && lg.id
                ? '<button type="button" class="btn-ghost" data-action="delete-inv-action" data-inv-id="' + escapeHtml(item.id) + '" data-log-id="' + escapeHtml(lg.id) + '" style="min-height:30px;padding:0.1rem 0.45rem;">移除計畫</button>'
                : '') +
            '</li>';
          }).join('') + '</ul>'
        : '';

      var prefillAct = (runtimeUiOpen.actionPrefill && runtimeUiOpen.actionPrefill.invId === item.id)
        ? runtimeUiOpen.actionPrefill
        : null;
      var defaultExecStatus = (prefillAct && prefillAct.executionStatus === 'planned') ? 'planned' : 'completed';
      var addActionBox = state.ui.addingActionInventoryId === item.id
        ? '<div class="box-panel soft" style="margin-top:0.65rem;">' +
            '<h4>' + (defaultExecStatus === 'planned' ? '新增物品服務計畫／詢價備忘（未完成・不算成果）' : '新增使用／維修／借用／轉贈紀錄') + '</h4>' +
            '<div class="small-note" style="margin-bottom:0.55rem;">若只是收藏候選廠商、詢價或選服務，請保持「計畫／詢價（未完成）」：不會變更持有狀態，也不計入已完成維修／轉售成果。</div>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label for="actLogExecStatus">紀錄性質</label><select id="actLogExecStatus">' +
                '<option value="planned"' + (defaultExecStatus === 'planned' ? ' selected' : '') + '>計畫／詢價／選服務（未完成，不算成果）</option>' +
                '<option value="completed"' + (defaultExecStatus === 'completed' ? ' selected' : '') + '>本人已實際完成此行動</option>' +
              '</select></div>' +
              '<div class="form-field"><label for="actLogType">行動類型</label><select id="actLogType">' +
                Object.keys(actionTypeLabels).map(function (k) { return '<option value="' + k + '"' + (prefillAct && prefillAct.type === k ? ' selected' : '') + '>' + actionTypeLabels[k] + '</option>'; }).join('') +
              '</select></div>' +
              '<div class="form-field"><label for="actLogDate">日期</label><input type="date" id="actLogDate" value="' + Store.todayStr() + '" /></div>' +
              '<div class="form-field"><label for="actLogCost">相關花費或預估備註（選填）</label><input type="text" id="actLogCost" placeholder="例如：60（選填）" /></div>' +
              '<div class="form-field full"><label for="actLogNote">紀錄說明 *</label><input type="text" id="actLogNote" placeholder="例如：詢問墊圈更換報價、或實際完成清潔保養" value="' + escapeHtml(prefillAct ? prefillAct.note : '') + '" /></div>' +
            '</div>' +
            '<div class="flex-row" style="margin-top:0.65rem;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="save-inv-action" data-id="' + item.id + '">儲存紀錄</button>' +
              '<button type="button" class="btn btn-sm" data-action="cancel-inv-action">取消</button>' +
            '</div>' +
          '</div>'
        : '';

      var rev = item.usageReview;
      var reviewSummary = rev
        ? '<div class="notice warm" style="margin-top:0.5rem;margin-bottom:0;">' +
            '<strong>自願購後使用回顧</strong>（' + formatDateTime(rev.updatedAt) + '）：' +
            (rev.matchesPurpose ? '<span class="tag self">' + escapeHtml(fitLabels[rev.matchesPurpose] || rev.matchesPurpose) + '</span> ' : '<span class="tag">用途未填</span> ') +
            (rev.actualUsage ? '<span class="tag ' + (rev.actualUsage === 'idle' || rev.actualUsage === 'unused' ? 'warn' : 'fact') + '">' +
              escapeHtml(usageLabels[rev.actualUsage] || rev.actualUsage) + '</span>' : '<span class="tag">頻率未填</span>') +
            (rev.idleReason ? '<div class="small-note" style="margin-top:0.25rem;">低頻／閒置原因：' + escapeHtml(rev.idleReason) + '</div>' : '') +
          '</div>'
        : '';

      // 首次開啟不預選 match/frequent；更新已存在回覆則保留真選值
      var savedUsage = (rev && rev.actualUsage) ? rev.actualUsage : '';
      var savedFit = (rev && rev.matchesPurpose) ? rev.matchesPurpose : '';
      var savedEvLayer = (rev && rev.evidenceLayer) ? rev.evidenceLayer : 'self_report';

      var reviewFormBox = state.ui.reviewingInventoryId === item.id
        ? '<div class="box-panel soft" style="margin-top:0.65rem;">' +
            '<h4>使用回顧（不預選，可選不確定或取消）</h4>' +
            '<div class="form-grid">' +
              '<div class="form-field"><label for="invRevUsage">實際使用狀況</label><select id="invRevUsage">' +
                '<option value="">-- 請選擇 --</option>' +
                Object.keys(usageLabels).map(function (k) {
                  return '<option value="' + k + '"' + (savedUsage === k ? ' selected' : '') + '>' + usageLabels[k] + '</option>';
                }).join('') +
              '</select></div>' +
              '<div class="form-field"><label for="invRevFit">是否符合原用途</label><select id="invRevFit">' +
                '<option value="">-- 請選擇 --</option>' +
                Object.keys(fitLabels).map(function (k) {
                  return '<option value="' + k + '"' + (savedFit === k ? ' selected' : '') + '>' + fitLabels[k] + '</option>';
                }).join('') +
              '</select></div>' +
              '<div class="form-field"><label for="invRevWindow">回顧天數</label><input type="number" min="1" id="invRevWindow" value="' + escapeHtml((item.followUpConfig && item.followUpConfig.reviewWindowDays) || 30) + '" /></div>' +
              '<div class="form-field"><label for="invRevEvidence">紀錄來源</label><select id="invRevEvidence">' +
                '<option value="self_report"' + (savedEvLayer !== 'corroborated' ? ' selected' : '') + '>本人自述</option>' +
                '<option value="corroborated"' + (savedEvLayer === 'corroborated' ? ' selected' : '') + '>本人自述＋佐證備註</option>' +
              '</select></div>' +
              '<div class="form-field full"><label for="invRevIdleReason">低頻／閒置原因（選填）</label><input type="text" id="invRevIdleReason" placeholder="例：清洗麻煩、與現品重疊" value="' + escapeHtml((rev && rev.idleReason) || '') + '" /></div>' +
            '</div>' +
            '<div class="flex-row" style="margin-top:0.65rem;">' +
              '<button type="button" class="btn btn-primary btn-sm" data-action="save-inv-review" data-id="' + item.id + '">儲存回顧</button>' +
              '<button type="button" class="btn btn-sm" data-action="cancel-inv-review">取消</button>' +
            '</div>' +
          '</div>'
        : '';

      var draftBox = state.ui.draftSecondHandId === item.id
        ? '<div class="notice warm" style="margin-top:0.65rem;">' +
            '<label for="shDraft_' + item.id + '"><strong>二手／轉贈說明草稿（請確認物況後自行發布）：</strong></label>' +
            '<textarea id="shDraft_' + item.id + '" rows="3" style="margin-top:0.35rem;">【物品轉贈／二手交流】' + escapeHtml(item.name) +
            '｜用途：' + escapeHtml(item.purpose || '日常使用') +
            '｜取得日：' + escapeHtml(item.acquiredDate || '待補') +
            '｜物況：' + escapeHtml(item.condition || '請現場確認') +
            '｜說明：希望延續物品使用生命，可約面交確認實況。</textarea>' +
          '</div>'
        : '';

      var itemPhotoHtml = item.photoDataUrl
        ? '<img class="inv-thumb" src="' + escapeHtml(item.photoDataUrl) + '" alt="' + escapeHtml(item.name) + ' 物品照片" />'
        : '';

      return '<div class="box-panel ' + (isHistory ? 'warm' : '') + '">' +
        '<div class="flex-between" style="align-items:flex-start;">' +
          '<div class="flex-row" style="align-items:flex-start;">' +
            itemPhotoHtml +
            '<div>' +
              '<div class="flex-row"><strong>' + escapeHtml(item.name) + '</strong> <span class="tag">' + escapeHtml(item.category) + '</span> ' +
                (item.spec ? '<span class="tag">' + escapeHtml(item.spec) + '</span> ' : '') +
                (isHistory
                  ? '<span class="tag warn">' + escapeHtml(holdingLabels[item.holdingStatus] || '歷史紀錄') + '</span>'
                  : '<span class="tag self">本人自述・持有中</span>') +
              '</div>' +
              '<div style="font-size:0.86rem;margin-top:0.3rem;"><strong>主要用途：</strong>' + escapeHtml(item.purpose || '未填寫') + '</div>' +
              '<div class="small-note" style="margin-top:0.2rem;">數量／餘量：' + escapeHtml(item.quantity || '1 件') +
                '｜物況：' + escapeHtml(item.condition || '良好') +
                '｜取得日：' + escapeHtml(item.acquiredDate || '未填') +
                (item.followUpConfig && item.followUpConfig.dueDate ? '｜追蹤回顧日：' + escapeHtml(item.followUpConfig.dueDate) : '') +
              '</div>' +
              (item.plan ? '<div class="small-note" style="margin-top:0.15rem;">延續計畫：' + escapeHtml(item.plan) + '</div>' : '') +
            '</div>' +
          '</div>' +
          '<div class="flex-row">' +
            '<button type="button" class="btn-ghost" data-action="edit-inv" data-id="' + item.id + '">編輯</button>' +
            '<button type="button" class="btn-ghost" data-action="delete-inv" data-id="' + item.id + '">刪除</button>' +
          '</div>' +
        '</div>' +
        reviewSummary +
        logsHtml +
        (!isHistory
          ? '<div class="flex-row" style="margin-top:0.65rem;">' +
              '<button type="button" class="btn btn-sm" data-action="open-inv-action" data-id="' + item.id + '">+ 記使用／維修／借用／轉贈</button>' +
              '<button type="button" class="btn btn-sm" data-action="open-inv-review" data-id="' + item.id + '">填寫回顧</button>' +
              '<button type="button" class="btn btn-sm" data-action="toggle-secondhand-draft" data-id="' + item.id + '">轉贈草稿</button>' +
            '</div>'
          : '') +
        addActionBox +
        reviewFormBox +
        draftBox +
      '</div>';
    }

    var activeHtml = activeItems.length === 0
      ? '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">📦</div>' +
          '<h3>尚無持有物品紀錄</h3>' +
          '<p>可自願記下常用品、規格與本機照片，購前就能先帶入同類現品對照。</p>' +
        '</div>'
      : activeItems.map(function (it) { return renderInvCard(it, false); }).join('');

    var historySection = historicalItems.length > 0
      ? '<details class="disclosure-box" style="margin-top:1rem;">' +
          '<summary>歷史紀錄：未購入／改採替代／已轉贈（' + historicalItems.length + ' 筆・不計持有中）</summary>' +
          '<div class="disclosure-content">' +
            '<div class="small-note" style="margin-bottom:0.6rem;">以下保留作歷史紀錄，絕不計為目前持有物品，亦不自動刪除。</div>' +
            historicalItems.map(function (it) { return renderInvCard(it, true); }).join('') +
          '</div>' +
        '</details>'
      : '';

    return '<div class="card">' +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">物品資料庫（我的物品）</h2>' +
          '<p class="card-subtitle">記錄你目前持有的物品與本機照片，與「生活資料庫（生活與購買習慣）」分開保存；同類現品可帶入檢核。</p>' +
        '</div>' +
        '<div class="flex-row">' +
          '<span class="tag">持有 ' + activeItems.length + ' 項' + (historicalItems.length ? '・歷史 ' + historicalItems.length + ' 筆' : '') + '</span>' +
          '<button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="review" data-open-sub="profile">生活資料庫</button>' +
          '<button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="review" data-open-sub="plans">循環服務目錄</button>' +
        '</div>' +
      '</div>' +
      createForm +
      activeHtml +
      historySection +
    '</div>';
  }

  function renderAnalysisSubTab(subNav) {
    var hist = Phase2.analyzeHistoricalTendencies(state.events);
    var d = state.draft;
    var activeEventHtml = '';
    if (d && d.product && !d.isSample) {
      var asm = d.assessment || Adapter.getAdapter().summarizeAssessment(Engine, {
        product: d.product,
        selectedModules: d.selectedModules,
        answers: d.answers,
        assistData: ensureDraftAssist(),
        selectedBActivities: ensureDraftAssist().B.selectedActivities,
        activityCatalog: Data.NON_SHOPPING_ACTIVITIES,
        inventoryItems: getMatchingInventory(d.product),
        alternatives: getAlternativesForCategory(d.product.category),
        needsProfile: state.needsProfile,
        weakNetwork: isWeakNetworkActive()
      });
      var curAn = Phase2.analyzeCurrentEvent({
        product: d.product,
        selectedModules: d.selectedModules,
        answers: d.answers,
        assistData: ensureDraftAssist(),
        assessment: asm
      });
      activeEventHtml = '<div class="card">' +
        '<div class="flex-between" style="margin-bottom:0.55rem;">' +
          '<h3 class="section-heading" style="margin:0;">目前進行中事件的消費分析：' + escapeHtml(curAn.productName) + '</h3>' +
          '<button type="button" class="btn btn-sm" data-action="goto-tab" data-tab="assess">回到評估頁</button>' +
        '</div>' +
        renderCurrentConsumptionAnalysisHtml(curAn, true) +
      '</div>';
    }

    var histBody = '';
    if (hist.isEmpty) {
      histBody = '<div class="empty-state">' +
        '<div class="empty-state-icon" aria-hidden="true">🧭</div>' +
        '<h3>尚無真實非示例紀錄</h3>' +
        '<p>完成真實商品的購前評估後，這裡會依唯一事件統計 A–E 情境出現次數與決定分布；空資料絕不造分數或貼人格標籤。</p>' +
        '<button type="button" class="btn btn-primary" data-action="goto-tab" data-tab="assess">開始評估商品</button>' +
      '</div>';
    } else {
      var maxCnt = 1;
      Engine.MODULE_IDS.forEach(function (id) {
        if (hist.moduleCounts[id] > maxCnt) maxCnt = hist.moduleCounts[id];
      });
      var bars = Engine.MODULE_IDS.map(function (id) {
        var c = hist.moduleCounts[id];
        var pct = Math.round((c / maxCnt) * 100);
        return '<div class="trend-bar-row">' +
          '<span>' + id + '・' + escapeHtml(Engine.MODULES[id].name) + '</span>' +
          '<div class="trend-bar-track" aria-hidden="true">' + (c > 0 ? '<div class="trend-bar-fill c1" style="width:' + Math.max(4, pct) + '%"></div>' : '') + '</div>' +
          '<strong>' + c + ' 次</strong>' +
        '</div>';
      }).join('');

      histBody = '<div class="notice warm">' + escapeHtml(hist.tendencySummary) + '</div>' +
        '<div class="metric-grid">' +
          '<div class="metric-box"><div class="num">' + hist.uniqueRealEventCount + ' 件</div><div class="lbl">真實唯一評估事件</div><div class="meta">一般檢核（未選 A–E）：' + hist.generalOnlyCount + ' 件' + (hist.sampleExcludedCount > 0 ? '・已排除虛構示例 ' + hist.sampleExcludedCount + ' 件' : '') + '</div></div>' +
          '<div class="metric-box"><div class="num">買 ' + hist.decisions.buy + ' / 緩 ' + hist.decisions.defer + ' / 棄 ' + hist.decisions.abandon + '</div><div class="lbl">歷次自主決定分布</div><div class="meta">未決定／進行中：' + hist.decisions.undecided + ' 件（合理購買與暫緩放棄皆同等尊重）</div></div>' +
        '</div>' +
        '<div class="trend-chart-wrap" role="region" aria-label="歷史 A 至 E 情境出現次數">' +
          '<div style="font-weight:700;font-size:0.86rem;margin-bottom:0.25rem;">A–E 情境歷史計次（可複選，非固定人格）</div>' +
          '<div class="small-note" style="margin-bottom:0.45rem;">單次事件可複選多情境，次數合計（' + hist.totalSelections + '）可能高於事件數（' + hist.uniqueRealEventCount + '）。</div>' +
          bars +
        '</div>';
    }

    return activeEventHtml +
      '<div class="card">' + subNav +
        '<div class="card-header">' +
          '<div>' +
            '<h2 class="card-title">消費情境分析與歷史傾向</h2>' +
            '<p class="card-subtitle">A 促銷、B 情緒、C 社群、D 升級、E 囤購為單次購物情境，不是固定人格或科學量表；不生成必要性分數。</p>' +
          '</div>' +
          '<span class="tag rule">情境計次・非人格測驗</span>' +
        '</div>' +
        histBody +
      '</div>';
  }

  /* ===========================================================
   * Tab 4: 使用回顧
   * =========================================================== */
  function renderReviewTab() {
    var subTabs = [
      { id: 'report', label: '個人責任報告' },
      { id: 'analysis', label: '消費分析' },
      { id: 'followups', label: '待回顧追蹤' },
      { id: 'tasks', label: '任務與成就' },
      { id: 'packaging', label: '包裝紀錄' },
      { id: 'profile', label: '生活資料庫' },
      { id: 'plans', label: '方案與額度' },
      { id: 'settings', label: '資料與設定' }
    ];
    var activeSub = subTabs.some(function (t) { return t.id === state.reviewSubTab; }) ? state.reviewSubTab : 'report';
    var subNav = '<div class="subtabs" role="tablist" aria-label="使用回顧分頁（可使用左右方向鍵、Home／End 切換）">' + subTabs.map(function (st) {
      var active = activeSub === st.id;
      return '<button type="button" class="subtab-btn ' + (active ? 'active' : '') +
        '" id="reviewTab_' + st.id + '" data-action="set-review-subtab" data-sub="' + st.id +
        '" role="tab" aria-selected="' + (active ? 'true' : 'false') +
        '" aria-controls="reviewPanel_' + st.id + '" tabindex="' + (active ? '0' : '-1') + '">' + st.label + '</button>';
    }).join('') + '</div>';

    function wrapReviewPanel(panelInnerHtml) {
      return '<div class="card" style="padding-bottom:0.65rem;">' + subNav + '</div>' +
        subTabs.filter(function (st) { return st.id !== activeSub; }).map(function (st) {
          return '<div hidden id="reviewPanel_' + st.id + '" role="tabpanel" aria-labelledby="reviewTab_' + st.id + '"></div>';
        }).join('') +
        '<div id="reviewPanel_' + activeSub + '" role="tabpanel" aria-labelledby="reviewTab_' + activeSub + '" tabindex="0">' +
          panelInnerHtml +
        '</div>';
    }

    if (activeSub === 'analysis') {
      return wrapReviewPanel(renderAnalysisSubTab(''));
    }

    if (activeSub === 'tasks') {
      return wrapReviewPanel(renderTasksSubTab(''));
    }
    if (activeSub === 'packaging') {
      return wrapReviewPanel(renderPackagingSubTab(''));
    }
    if (activeSub === 'profile') {
      return wrapReviewPanel(renderNeedsProfileEditorCard(false));
    }
    if (activeSub === 'plans') {
      return wrapReviewPanel(renderPlansSubTab(''));
    }
    if (activeSub === 'settings') {
      return wrapReviewPanel(renderSettingsSubTab(''));
    }
    if (activeSub === 'followups') {
      return wrapReviewPanel(renderFollowUpsSubTab(''));
    }

    var report = Engine.computePersonalReport(state.events, {
      nowDate: Store.todayStr(),
      category: state.ui.reportCategoryFilter,
      reviewWindowDays: state.ui.reportWindowFilter
    });

    if (report.isEmpty) {
      return wrapReviewPanel('<div class="card">' +
        '<div class="empty-state">' +
          '<div class="empty-state-icon" aria-hidden="true">📊</div>' +
          '<h3>尚無個人真實紀錄</h3>' +
          '<p>完成真實評估或使用回顧後，將依唯一事件統計完成率、回覆率、替代採納與用途符合；不預填數字，不換算減碳或種樹。</p>' +
          (report.sampleExcludedCount > 0
            ? '<p class="small-note">（已排除 ' + report.sampleExcludedCount + ' 筆虛構示例紀錄）</p>'
            : '') +
          '<button type="button" class="btn btn-primary" data-action="goto-tab" data-tab="assess">開始評估商品</button>' +
        '</div>' +
      '</div>');
    }

    var ov = report.overall;
    var catOpts = '<option value="ALL">全部品類</option>' +
      report.filters.availableCategories.map(function (c) {
        return '<option value="' + escapeHtml(c) + '"' + (state.ui.reportCategoryFilter === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>';
      }).join('');
    var winOpts = '<option value="ALL">全部回顧時點</option>' +
      report.filters.availableWindows.map(function (w) {
        return '<option value="' + escapeHtml(w) + '"' + (String(state.ui.reportWindowFilter) === String(w) ? ' selected' : '') + '>' + escapeHtml(w) + ' 天回顧</option>';
      }).join('');

    var cohortRows = report.cohorts.length === 0
      ? '<tr><td colspan="7" class="muted">尚無已邀請追蹤之同品類同時點比較案件。</td></tr>'
      : report.cohorts.map(function (ch) {
          var s = ch.summary;
          return '<tr>' +
            '<td><strong>' + escapeHtml(ch.category) + '</strong></td>' +
            '<td>' + escapeHtml(ch.reviewWindowDays) + ' 天</td>' +
            '<td>' + s.followUp.responded + ' / ' + s.followUp.invited + '（未到期 ' + s.followUp.notDue + '・未回覆 ' + s.followUp.unreplied + '）</td>' +
            '<td>' + s.alternativeAdoption.adopted + ' / ' + s.alternativeAdoption.denominator + '</td>' +
            '<td>' + s.purposeAndIdle.purposeMatch + ' / ' + s.purposeAndIdle.denominator + '</td>' +
            '<td>未使用 ' + s.purposeAndIdle.unused + '・低頻 ' + s.purposeAndIdle.lowFrequency + '・閒置 ' + s.purposeAndIdle.idle + '</td>' +
            '<td>自述 ' + s.evidenceCounts.self_report + '・佐證 ' + s.evidenceCounts.corroborated + '</td>' +
          '</tr>';
        }).join('');

    var idleReasonsHtml = ov.purposeAndIdle.idleReasons.length === 0
      ? ''
      : '<div class="box-panel warm" style="margin-top:0.75rem;">' +
          '<h4>已記錄之低頻／閒置原因（供下次採購修正參考）</h4>' +
          '<ul class="report-list">' +
          ov.purposeAndIdle.idleReasons.map(function (ir) {
            return '<li><strong>' + escapeHtml(ir.productName) + '</strong>（' + escapeHtml(ir.category) + '）：' + escapeHtml(ir.reason) + '</li>';
          }).join('') +
          '</ul>' +
        '</div>';

    var logsRows = state.logs.slice(0, 12).map(function (lg) {
      var cls = lg.layer === '系統操作' ? 'fact' : lg.layer === '可佐證備註' ? 'warn' : 'self';
      return '<tr><td>' + formatDateTime(lg.time) + '</td><td><span class="tag ' + cls + '">' + escapeHtml(lg.layer) + '</span></td><td>' + escapeHtml(lg.summary) + '</td></tr>';
    }).join('');

    return wrapReviewPanel('<div class="card">' +
      '<div class="flex-between" style="margin-bottom:0.85rem;">' +
        '<div>' +
          '<h2 class="card-title">個人責任報告</h2>' +
          '<p class="card-subtitle">依唯一事件與臺灣日期（' + escapeHtml(report.nowDate) + '）統計；實際回報優先，未到期與未回覆不算改善，不換算減碳或種樹。</p>' +
        '</div>' +
        '<div class="flex-row">' +
          '<label for="reportCatFilter" class="sr-only">篩選品類</label>' +
          '<select id="reportCatFilter" style="width:auto;min-width:130px;">' + catOpts + '</select>' +
          '<label for="reportWinFilter" class="sr-only">篩選回顧時點</label>' +
          '<select id="reportWinFilter" style="width:auto;min-width:130px;">' + winOpts + '</select>' +
        '</div>' +
      '</div>' +

      (report.sampleExcludedCount > 0
        ? '<div class="notice sample-banner" style="padding:0.6rem 0.9rem;">已自動排除 ' + report.sampleExcludedCount + ' 筆「虛構示例演練」紀錄，以下全數為你的真實本機事件。</div>'
        : '') +

      '<div class="metric-grid">' +
        '<div class="metric-box">' +
          '<div class="num">' + formatPercent(ov.completion.rate) + '</div>' +
          '<div class="lbl">評估完成率（完成／開始事件）</div>' +
          '<div class="meta">' + ov.completion.completed + ' / ' + ov.completion.started + ' 唯一事件（網購 ' + ov.modeCounts.online + '・店內 ' + ov.modeCounts.instore + '）<br>提早離開：' + ov.completion.exitedEarly + '・含跳過欄位：' + ov.completion.withSkipped + '・資訊限制：' + ov.completion.withSourceGap + '</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="num">' + formatPercent(ov.followUp.rate) + '</div>' +
          '<div class="lbl">追蹤回覆率（已回覆／已邀請）</div>' +
          '<div class="meta">' + ov.followUp.responded + ' / ' + ov.followUp.invited + ' 事件<br>未到期：' + ov.followUp.notDue + '・已到期未回覆：' + ov.followUp.unreplied + '（均不算改善）</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="num">' + (ov.alternativeAdoption.denominator > 0 ? formatPercent(ov.alternativeAdoption.rate) : '尚無案件') + '</div>' +
          '<div class="lbl">既有物品續用／替代採納</div>' +
          '<div class="meta">分母（完成追蹤且有可行替代）：' + ov.alternativeAdoption.denominator + ' 件，實際採納：' + ov.alternativeAdoption.adopted + ' 件<br>' +
            '續用 ' + ov.alternativeAdoption.breakdown.continued_existing + '・維修 ' + ov.alternativeAdoption.breakdown.repaired + '・借用 ' + ov.alternativeAdoption.breakdown.borrowed + '・二手／轉贈 ' + ov.alternativeAdoption.breakdown.secondhand_or_gift +
            (ov.alternativeAdoption.breakdown.unspecified > 0 ? '・未指定 ' + ov.alternativeAdoption.breakdown.unspecified : '') + '</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="num">' + (ov.purposeAndIdle.denominator > 0 ? formatPercent(ov.purposeAndIdle.purposeMatchRate) : '尚無案件') + '</div>' +
          '<div class="lbl">用途符合與閒置情形</div>' +
          '<div class="meta">分母（實際已購且完成追蹤）：' + ov.purposeAndIdle.denominator + ' 件<br>' +
            '用途符合 ' + ov.purposeAndIdle.purposeMatch + '（部分 ' + ov.purposeAndIdle.purposePartial + '／不符 ' + ov.purposeAndIdle.purposeMismatch + '／未填或不確定 ' + ov.purposeAndIdle.purposeUnknownOrUnanswered + '）<br>' +
            '未使用 ' + ov.purposeAndIdle.unused + '・低頻 ' + ov.purposeAndIdle.lowFrequency + '・已閒置 ' + ov.purposeAndIdle.idle + '（未填或不確定 ' + ov.purposeAndIdle.usageUnknownOrUnanswered + '）</div>' +
        '</div>' +
      '</div>' +

      idleReasonsHtml +

      '<h3 class="section-heading">同品類、同時點比較</h3>' +
      '<div class="table-scroll" tabindex="0" aria-label="同品類同時點比較表，可左右捲動">' +
        '<table class="clean-table">' +
          '<thead><tr><th>品類</th><th>回顧時點</th><th>追蹤回覆（另列未到期／未回覆）</th><th>續用／替代採納</th><th>用途符合</th><th>未使用／低頻／閒置</th><th>證據層級</th></tr></thead>' +
          '<tbody>' + cohortRows + '</tbody>' +
        '</table>' +
      '</div>' +

      renderTrendsSectionHtml(Insights.computeRealMonthlyTrends(state.events)) +

      '<h3 class="section-heading">近期操作紀錄</h3>' +
      '<div class="table-scroll">' +
        '<table class="clean-table compact-table">' +
          '<thead><tr><th style="width:28%;">時間</th><th style="width:22%;">紀錄來源</th><th>摘要</th></tr></thead>' +
          '<tbody>' + (logsRows || '<tr><td colspan="3" class="muted">尚無紀錄。</td></tr>') + '</tbody>' +
        '</table>' +
      '</div>' +
    '</div>');
  }

  function renderTrendsSectionHtml(trends) {
    if (!trends || trends.isEmpty) {
      return '<h3 class="section-heading">真實年月趨勢與 A–E 統計</h3>' +
        '<div class="box-panel warm"><div class="small-note">尚無真實事件可繪製趨勢（不含示例）。</div></div>';
    }
    var allGroups = trends.months.slice();
    if (trends.unknownDateBucket) {
      allGroups.push(trends.unknownDateBucket);
    }

    var maxMonthly = 1;
    allGroups.forEach(function (m) {
      var peak = Math.max(m.assessments, m.preDecisionDefer, m.actualBought, m.actualNotBought, m.unrepliedOrPending, m.unknownOutcome);
      if (peak > maxMonthly) maxMonthly = peak;
    });

    function barRow(label, count, maxVal, colorCls) {
      var pct = maxVal > 0 ? Math.round((count / maxVal) * 100) : 0;
      return '<div class="trend-bar-row">' +
        '<span>' + escapeHtml(label) + '</span>' +
        '<div class="trend-bar-track" aria-hidden="true">' +
          (count > 0 ? '<div class="trend-bar-fill ' + colorCls + '" style="width:' + Math.max(4, pct) + '%"></div>' : '') +
        '</div>' +
        '<strong>' + count + ' 件</strong>' +
      '</div>';
    }

    var monthChartsHtml = allGroups.map(function (m) {
      var heading = m.label || m.month;
      return '<div class="trend-group">' +
        '<div style="font-weight:700;font-size:0.86rem;">' + escapeHtml(heading) + '（唯一真實事件 ' + m.uniqueEvents + ' 件）</div>' +
        barRow('完成／開始評估', m.assessments, maxMonthly, 'c1') +
        barRow('事前決定暫緩', m.preDecisionDefer, maxMonthly, 'c2') +
        barRow('實際回報已買', m.actualBought, maxMonthly, 'c3') +
        barRow('實際未買／採替代', m.actualNotBought, maxMonthly, 'c1') +
        barRow('未回覆／待追蹤', m.unrepliedOrPending, maxMonthly, 'c4') +
        (m.unknownOutcome > 0 ? barRow('實際結果未知（不歸取消）', m.unknownOutcome, maxMonthly, 'c2') : '') +
      '</div>';
    }).join('');

    var monthTableRows = allGroups.map(function (m) {
      var heading = m.label || m.month;
      return '<tr>' +
        '<td><strong>' + escapeHtml(heading) + '</strong></td>' +
        '<td>' + m.assessments + '</td>' +
        '<td>' + m.preDecisionDefer + '</td>' +
        '<td>' + m.actualBought + '</td>' +
        '<td>' + m.actualNotBought + '（未買 ' + m.actualNotBoughtOnly + '／替代 ' + m.actualAdoptedAlternative + '）</td>' +
        '<td>' + m.unrepliedOrPending + '</td>' +
        '<td>' + m.unknownOutcome + '</td>' +
      '</tr>';
    }).join('');

    var unknownDateWarn = trends.unknownDateEventCount > 0
      ? '<div class="notice warn">有 ' + trends.unknownDateEventCount + ' 筆事件缺少或含無效起始日期，已單獨列計，不猜測歸入任何月份。</div>'
      : '';

    var maxMod = 1;
    Engine.MODULE_IDS.forEach(function (id) {
      if (trends.moduleCounts[id] > maxMod) maxMod = trends.moduleCounts[id];
    });
    var modBarsHtml = Engine.MODULE_IDS.map(function (id) {
      return barRow(id + '・' + Engine.MODULES[id].name, trends.moduleCounts[id], maxMod, id === 'A' || id === 'E' ? 'c3' : id === 'B' ? 'c4' : 'c1');
    }).join('');

    return '<h3 class="section-heading">真實年月趨勢與 A–E 統計</h3>' +
      '<div class="small-note" style="margin-bottom:0.55rem;">' + escapeHtml(trends.groupingNote) + ' 皆附文字與數值；「未知」單獨列計，不歸取消。</div>' +
      unknownDateWarn +
      '<div class="trend-chart-wrap" role="region" aria-label="按事件起始臺灣年月彙整之真實事件趨勢圖表">' + monthChartsHtml + '</div>' +
      '<div class="table-scroll" tabindex="0" aria-label="真實年月趨勢等效資料表" style="margin-bottom:0.85rem;">' +
        '<table class="clean-table">' +
          '<thead><tr><th>起始年月（臺灣）</th><th>評估事件</th><th>事前暫緩</th><th>實際已買</th><th>實際未買／替代</th><th>未回覆／待追蹤</th><th>未知（不歸取消）</th></tr></thead>' +
          '<tbody>' + monthTableRows + '</tbody>' +
        '</table>' +
      '</div>' +
      '<div class="trend-chart-wrap" role="region" aria-label="A至E購買情境複選次數統計">' +
        '<div style="font-weight:700;font-size:0.86rem;margin-bottom:0.25rem;">A–E 情境選用次數（可複選）</div>' +
        '<div class="small-note" style="margin-bottom:0.45rem;">' + escapeHtml(trends.multiSelectNote) + '</div>' +
        modBarsHtml +
      '</div>';
  }

  function renderTasksSubTab(subNav) {
    var data = Insights.computeTasksAndAchievements({
      events: state.events,
      inventory: state.inventory,
      packagingRecords: state.packagingRecords
    });

    var emptyNotice = data.isEmpty
      ? '<div class="notice warm">尚無真實紀錄，目前皆為 0（不含示例，無每日打卡壓力）。</div>'
      : '';

    var tasksHtml = '<div class="task-list">' + data.tasks.map(function (t) {
      return '<div class="task-card ' + (t.completed ? 'done' : '') + '">' +
        '<div class="flex-between" style="margin-bottom:0.35rem;">' +
          '<strong>' + escapeHtml(t.title) + '</strong>' +
          '<span class="tag ' + (t.completed ? 'fact' : '') + '">' + (t.completed ? '已達成' : '進行中') + '（' + t.current + ' / ' + t.target + '）</span>' +
        '</div>' +
        '<div class="small-note" style="margin-bottom:0.45rem;">' + escapeHtml(t.desc) + '</div>' +
        '<div class="progress-bar-bg" role="progressbar" aria-valuenow="' + t.percent + '" aria-valuemin="0" aria-valuemax="100" aria-label="' + escapeHtml(t.title) + ' 進度 ' + t.percent + '%">' +
          '<div class="progress-bar-fill" style="width:' + t.percent + '%"></div>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';

    var achHtml = '<div class="achievement-grid">' + data.achievements.map(function (a) {
      return '<div class="box-panel ' + (a.unlocked ? 'soft' : 'warm') + '" style="margin-bottom:0;">' +
        '<div class="flex-between" style="margin-bottom:0.3rem;">' +
          '<strong>' + escapeHtml(a.title) + '</strong>' +
          '<span class="tag ' + (a.unlocked ? 'fact' : '') + '">' + (a.unlocked ? '已解鎖' : '待累積') + ' ' + escapeHtml(a.progressText) + '</span>' +
        '</div>' +
        '<div class="small-note">' + escapeHtml(a.desc) + '</div>' +
      '</div>';
    }).join('') + '</div>';

    return '<div class="card">' + subNav +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">任務與成就</h2>' +
          '<p class="card-subtitle">依真實紀錄計算；買與不買同等肯定，無每日打卡或付費壓力，未執行的 B 計畫不算完成。</p>' +
        '</div>' +
        '<span class="tag self">已解鎖 ' + data.unlockedCount + ' / ' + data.totalAchievements + '</span>' +
      '</div>' +
      emptyNotice +
      '<h3 class="section-heading">階段任務</h3>' +
      tasksHtml +
      '<h3 class="section-heading">里程碑成就</h3>' +
      achHtml +
    '</div>';
  }

  function renderPackagingSubTab(subNav) {
    var records = Array.isArray(state.packagingRecords) ? state.packagingRecords : [];
    var summary = Insights.summarizePackagingRecords(records);
    var validRecords = records.filter(function (r) {
      return r && !r.isSample && !r.needsCorrection && r.observedByUser !== false;
    });
    var needsFixRecords = records.filter(function (r) {
      return r && !r.isSample && (r.needsCorrection || r.observedByUser === false);
    });
    var realEvents = state.events.filter(function (e) { return e && !e.isSample; });
    var pd = ensurePackagingDraft();
    var editingRec = pd.editingId ? records.find(function (r) { return r && r.id === pd.editingId; }) : null;
    if (pd.editingId && !editingRec) {
      pd.editingId = null;
    }
    var isEditing = Boolean(editingRec);

    var curMat = pd.material || '';
    var curAct = pd.action || '';
    var curUnit = pd.weightUnit || '';
    var curGuide = Insights.getPackagingGuidance(curMat);

    var undoBanner = runtimeUiOpen.deletedPkgUndo
      ? '<div class="notice warn flex-between" role="status">' +
          '<span>已刪除 1 筆包裝觀察紀錄（' + escapeHtml(Insights.getMaterialLabel(runtimeUiOpen.deletedPkgUndo.record.material)) + '）。</span>' +
          '<button type="button" class="btn btn-sm btn-primary" data-action="undo-delete-pkg">復原剛刪除的紀錄</button>' +
        '</div>'
      : '';

    var eventOpts = '<option value="">-- 不關聯特定事件（選填） --</option>' +
      realEvents.map(function (ev) {
        var nm = (ev.productSnapshot && (ev.productSnapshot.model || ev.productSnapshot.name)) || ev.eventId;
        var sel = pd.linkedEventId === ev.eventId ? ' selected' : '';
        return '<option value="' + escapeHtml(ev.eventId) + '"' + sel + '>' + escapeHtml(nm + '（' + ev.eventId + '）') + '</option>';
      }).join('');

    var hasValidMat = Insights.PACKAGING_MATERIALS.some(function (m) { return m.id === curMat; });
    var matOpts = '<option value=""' + (curMat === '' ? ' selected' : '') + '>-- 請選擇包材材質 --</option>' +
      (curMat !== '' && !hasValidMat
        ? '<option value="' + escapeHtml(curMat) + '" selected>舊資料未辨識（' + escapeHtml(curMat) + '，請重選）</option>'
        : '') +
      Insights.PACKAGING_MATERIALS.map(function (m) {
        return '<option value="' + m.id + '"' + (curMat === m.id ? ' selected' : '') + '>' + escapeHtml(m.label) + '</option>';
      }).join('');

    var hasValidAct = Insights.PACKAGING_ACTIONS.some(function (a) { return a.id === curAct; });
    var actOpts = '<option value=""' + (curAct === '' ? ' selected' : '') + '>-- 請選擇處理行動 --</option>' +
      (curAct !== '' && !hasValidAct
        ? '<option value="' + escapeHtml(curAct) + '" selected>舊資料未辨識（' + escapeHtml(curAct) + '，請重選）</option>'
        : '') +
      Insights.PACKAGING_ACTIONS.map(function (a) {
        return '<option value="' + a.id + '"' + (curAct === a.id ? ' selected' : '') + '>' + escapeHtml(a.label) + '</option>';
      }).join('');

    var unitOpts = '<option value=""' + (curUnit === '' ? ' selected' : '') + '>-- 填重時請選 g 或 kg --</option>' +
      (curUnit !== '' && curUnit !== 'g' && curUnit !== 'kg'
        ? '<option value="' + escapeHtml(curUnit) + '" selected>無效單位（' + escapeHtml(curUnit) + '，請改選）</option>'
        : '') +
      '<option value="g"' + (curUnit === 'g' ? ' selected' : '') + '>公克 (g)</option>' +
      '<option value="kg"' + (curUnit === 'kg' ? ' selected' : '') + '>公斤 (kg)</option>';

    var formHtml = '<div class="box-panel ' + (isEditing ? 'warm' : 'soft') + '">' +
      '<h4>' + (isEditing ? '編輯包裝觀察' : '+ 新增包裝觀察') + '</h4>' +
      '<div class="small-note" style="margin-bottom:0.65rem;">僅記本人實際觀察；材質、件數與行動請自行填選，空表無法儲存；重量選填不預設 0，有填須選 g 或 kg。草稿自動暫存並隨 JSON 匯出。</div>' +
      '<div class="form-grid">' +
        '<div class="form-field"><label for="pkgDate">觀察日期（臺灣）*</label><input type="date" id="pkgDate" data-pkg-field="date" value="' + escapeHtml(pd.date || '') + '" /></div>' +
        '<div class="form-field"><label for="pkgLinkedEvent">關聯事件（選填）</label><select id="pkgLinkedEvent" data-pkg-field="linkedEventId">' + eventOpts + '</select></div>' +
        '<div class="form-field full"><label for="pkgMaterial">包材材質／分類 *</label><select id="pkgMaterial" data-pkg-field="material">' + matOpts + '</select></div>' +
        '<div class="form-field"><label for="pkgCount">件數（正整數）*</label><input type="number" min="1" max="10000" step="1" id="pkgCount" data-pkg-field="count" placeholder="例：1" value="' + escapeHtml(pd.count === undefined || pd.count === null ? '' : String(pd.count)) + '" /></div>' +
        '<div class="form-field"><label for="pkgAction">實際處理行動 *</label><select id="pkgAction" data-pkg-field="action">' + actOpts + '</select></div>' +
        '<div class="form-field"><label for="pkgWeight">合計實測重量（本筆全部包材，未測留空）</label><input type="number" min="0" step="any" id="pkgWeight" data-pkg-field="weight" placeholder="整筆合計重量，未測留空" value="' + escapeHtml(pd.weight === undefined || pd.weight === null ? '' : String(pd.weight)) + '" /></div>' +
        '<div class="form-field"><label for="pkgWeightUnit">重量單位（有填重量時必填）</label><select id="pkgWeightUnit" data-pkg-field="weightUnit">' + unitOpts + '</select></div>' +
        '<div class="form-field full"><label for="pkgSourceNote">來源或備註（選填）</label><input type="text" id="pkgSourceNote" data-pkg-field="sourceOrNote" placeholder="例：乾淨紙箱留作寄物用" value="' + escapeHtml(pd.sourceOrNote || '') + '" /></div>' +
      '</div>' +
      '<div class="assist-summary-live" id="pkgGuidanceLive" aria-live="polite">' +
        '<div><span class="tag self">清潔與分類參考</span> ' + escapeHtml(curGuide.conditionalTip) + '</div>' +
        '<div class="small-note" style="margin-top:0.25rem;">' + escapeHtml(curGuide.safetyRule) + '</div>' +
      '</div>' +
      '<div class="flex-row" style="margin-top:0.75rem;">' +
        (isEditing
          ? '<button type="button" class="btn btn-primary btn-sm" data-action="save-pkg-edit" data-id="' + escapeHtml(editingRec.id) + '">儲存修改</button>' +
            '<button type="button" class="btn btn-sm" data-action="cancel-pkg-edit">取消</button>'
          : '<button type="button" class="btn btn-primary btn-sm" data-action="create-pkg">加入紀錄</button>' +
            '<button type="button" class="btn btn-sm" data-action="reset-pkg-draft">清空草稿</button>') +
      '</div>' +
    '</div>';

    function renderPkgCard(r, isFixMode) {
      var confirming = runtimeUiOpen.confirmDeletePkgId === r.id;
      var hasMeasuredWeight = typeof r.weight === 'number' && Number.isFinite(r.weight) && r.weight > 0 && (r.weightUnit === 'g' || r.weightUnit === 'kg');
      return '<div class="box-panel ' + (isFixMode ? 'warm' : '') + '">' +
        '<div class="flex-between">' +
          '<div class="flex-row">' +
            '<strong>' + escapeHtml(Insights.getMaterialLabel(r.material)) + (r.material && Insights.getMaterialLabel(r.material) === '未分類材質' ? '（' + escapeHtml(r.material) + '）' : '') + '</strong>' +
            (isFixMode ? '<span class="tag warn">待修正（排除統計）</span>' : '') +
            '<span class="tag fact">' + escapeHtml(r.count !== undefined && r.count !== null && r.count !== '' ? String(r.count) + ' 件' : '件數待補') + '</span>' +
            '<span class="tag self">' + escapeHtml(Insights.getActionLabel(r.action)) + '</span>' +
            (hasMeasuredWeight
              ? '<span class="tag">' + escapeHtml(String(r.weight)) + ' ' + escapeHtml(r.weightUnit) + '</span>'
              : (r.weight !== undefined && r.weight !== null && r.weight !== ''
                ? '<span class="tag warn">重量／單位待修正（' + escapeHtml(String(r.weight)) + ' ' + escapeHtml(String(r.weightUnit || '未填單位')) + '）</span>'
                : '<span class="tag">重量未測量</span>')) +
          '</div>' +
          '<div class="flex-row">' +
            '<button type="button" class="btn-ghost" data-action="edit-pkg" data-id="' + escapeHtml(r.id) + '">' + (isFixMode ? '檢視並修正' : '編輯') + '</button>' +
            '<button type="button" class="btn-ghost" data-action="ask-delete-pkg" data-id="' + escapeHtml(r.id) + '">刪除</button>' +
          '</div>' +
        '</div>' +
        '<div class="small-note" style="margin-top:0.25rem;">觀察日期：' + escapeHtml(r.date || '未填或無效') +
          (r.linkedEventId ? '｜關聯事件：' + escapeHtml(r.linkedEventId) : '') +
          (r.sourceOrNote ? '｜備註：' + escapeHtml(r.sourceOrNote) : '') +
        '</div>' +
        (isFixMode && Array.isArray(r.validationErrors) && r.validationErrors.length
          ? '<div class="small-note" style="margin-top:0.3rem;color:var(--danger);">待修正原因：' + escapeHtml(r.validationErrors.join(' ')) + '</div>'
          : '') +
        (confirming
          ? '<div class="notice danger flex-between" role="alert" style="margin-top:0.55rem;margin-bottom:0;">' +
              '<span>確定刪除此筆紀錄？（刪除儲存後可立即復原）</span>' +
              '<div class="flex-row">' +
                '<button type="button" class="btn btn-danger-solid btn-sm" data-action="confirm-delete-pkg" data-id="' + escapeHtml(r.id) + '">確認刪除</button>' +
                '<button type="button" class="btn btn-sm" data-action="cancel-delete-pkg">取消</button>' +
              '</div>' +
            '</div>'
          : '') +
      '</div>';
    }

    var weightDisplayText = summary.weightOverflow
      ? '超出加總上限'
      : (summary.measuredWeightGrams !== null ? String(summary.measuredWeightGrams) + ' g' : '尚無實測重量');

    var summaryHtml = summary.isEmpty
      ? '<div class="empty-state"><div class="empty-state-icon" aria-hidden="true">📦</div><h3>尚無有效包裝紀錄</h3><p>收到包材時可自願記錄；未填重量保留未知，不假造重量或減碳。</p></div>'
      : '<div class="metric-grid">' +
          '<div class="metric-box"><div class="num">' + summary.recordCount + ' 筆</div><div class="lbl">本人觀察紀錄</div><div class="meta">累計 ' + summary.totalPieces + ' 件（僅計本人實際填寫）</div></div>' +
          '<div class="metric-box"><div class="num">' + escapeHtml(weightDisplayText) + '</div><div class="lbl">已實測重量加總</div><div class="meta">已測 ' + summary.recordsWithWeight + ' 筆・未測留空 ' + summary.recordsWithoutWeight + ' 筆（未測不當 0）</div></div>' +
        '</div>' +
        validRecords.map(function (r) { return renderPkgCard(r, false); }).join('');

    var needsFixHtml = needsFixRecords.length > 0
      ? '<h3 class="section-heading">待修正歷史紀錄（未刪原資料・不計統計）</h3>' +
        '<div class="small-note" style="margin-bottom:0.5rem;">以下紀錄因缺漏、無效或未標本人觀察而排除統計，可點「修正」補齊或刪除。</div>' +
        needsFixRecords.map(function (r) { return renderPkgCard(r, true); }).join('')
      : '';

    var moenvHtml = '<details class="disclosure-box" style="margin-top:0.85rem;">' +
      '<summary>環境部官方分類參考與安全須知（查證 2026-12-14）</summary>' +
      '<div class="disclosure-content">' +
        '<ul class="report-list">' +
          '<li><strong>分類與安全原則：</strong>(1) 紙容器／鋁箔包須與一般廢紙分開，先清殘渣並擦拭或沖洗；(2) 並非所有塑膠與袋膜皆可同類回收，勿單憑編號推定，請依用途與地方清潔隊規定核對；(3) <strong>溶劑、農藥、油漆、氣罐等危險物容器嚴禁再利用</strong>，一般容器再利用請依原廠用途與耐熱標示；(4) 不推算減碳量或物品壽命。</li>' +
          Insights.MOENV_RESOURCES.map(function (res) {
            return '<li><a href="' + escapeHtml(res.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(res.title) + '</a><div class="small-note">' + escapeHtml(res.note) + '（查證：' + escapeHtml(res.verifiedDate || '2026-12-14') + '）</div></li>';
          }).join('') +
        '</ul>' +
      '</div>' +
    '</details>';

    var countBadge = '有效 ' + summary.recordCount + ' 筆' + (needsFixRecords.length > 0 ? '・待修正 ' + needsFixRecords.length + ' 筆' : '');

    return '<div class="card">' + subNav +
      '<div class="card-header">' +
        '<div>' +
          '<h2 class="card-title">包裝觀察紀錄</h2>' +
          '<p class="card-subtitle">記下實際收到的包材處理，隨 JSON 匯出（含草稿）；不預設減量，取消購買不生成減碳數字。</p>' +
        '</div>' +
        '<span class="tag">' + escapeHtml(countBadge) + '</span>' +
      '</div>' +
      undoBanner +
      formHtml +
      summaryHtml +
      needsFixHtml +
      moenvHtml +
    '</div>';
  }

  function renderFollowUpsSubTab(subNav) {
    var today = Store.todayStr();
    var invitedEvents = state.events.filter(function (e) {
      return !e.isSample && e.followUp && e.followUp.invited;
    });

    var listHtml = '';
    if (invitedEvents.length === 0) {
      listHtml = '<div class="empty-state">' +
        '<div class="empty-state-icon" aria-hidden="true">🗓️</div>' +
        '<h3>尚無待回顧案件</h3>' +
        '<p>完成真實評估或啟用物品追蹤後，回顧卡片會顯示在這裡。</p>' +
      '</div>';
    } else {
      listHtml = invitedEvents.map(function (ev) {
        var fu = ev.followUp;
        var pName = (ev.productSnapshot && [ev.productSnapshot.brand, ev.productSnapshot.model || ev.productSnapshot.name].filter(Boolean).join(' ').trim()) || '未命名商品';
        var isDue = fu.dueDate && fu.dueDate <= today;
        var badge = fu.status === 'responded'
          ? '<span class="tag fact">已完成回覆</span>'
          : fu.status === 'no_reply'
            ? '<span class="tag warn">標記暫不回覆（不算改善）</span>'
            : isDue
              ? '<span class="tag warn">已到期待回覆</span>'
              : '<span class="tag">未到期（回顧日 ' + escapeHtml(fu.dueDate) + '）</span>';

        // 首次追蹤所有選項均為未選（""），更新已存在回覆時才還原真正選擇過的值！
        var hasSavedReply = fu.status === 'responded';
        var curOutcome = hasSavedReply && fu.outcome ? fu.outcome : '';
        var curAltAction = hasSavedReply && fu.alternativeAction ? fu.alternativeAction : '';
        var curFit = hasSavedReply && fu.matchesPurpose ? fu.matchesPurpose : '';
        var curUsage = hasSavedReply && fu.actualUsage ? fu.actualUsage : '';
        var curEvLayer = (fu.evidenceLayer === 'corroborated') ? 'corroborated' : 'self_report';

        var isOpen = state.ui.respondingEventId === ev.eventId;
        var formHtml = isOpen
          ? '<div class="box-panel soft" style="margin-top:0.65rem;">' +
              '<h4>填寫追蹤結果（不預選，可選不知道或取消）</h4>' +
              '<div class="form-grid">' +
                '<div class="form-field"><label for="fuOutcome">實際最終結果</label><select id="fuOutcome">' +
                  '<option value="">-- 請選擇 --</option>' +
                  '<option value="bought"' + (curOutcome === 'bought' ? ' selected' : '') + '>確實已購買</option>' +
                  '<option value="adopted_alternative"' + (curOutcome === 'adopted_alternative' ? ' selected' : '') + '>未買，改續用或替代</option>' +
                  '<option value="not_bought"' + (curOutcome === 'not_bought' ? ' selected' : '') + '>未購買（確認不需要）</option>' +
                  '<option value="still_evaluating"' + (curOutcome === 'still_evaluating' ? ' selected' : '') + '>仍在考慮中</option>' +
                  '<option value="unknown"' + (curOutcome === 'unknown' ? ' selected' : '') + '>不知道／記不清</option>' +
                '</select></div>' +
                '<div class="form-field"><label for="fuAltAction">若改採替代，方式為？（選填）</label><select id="fuAltAction">' +
                  '<option value="">-- 請選擇 --</option>' +
                  '<option value="continued_existing"' + (curAltAction === 'continued_existing' ? ' selected' : '') + '>既有物品續用</option>' +
                  '<option value="repaired"' + (curAltAction === 'repaired' ? ' selected' : '') + '>維修現有物品</option>' +
                  '<option value="borrowed"' + (curAltAction === 'borrowed' ? ' selected' : '') + '>借用／共用</option>' +
                  '<option value="secondhand_or_gift"' + (curAltAction === 'secondhand_or_gift' ? ' selected' : '') + '>二手／轉贈</option>' +
                  '<option value="other_alternative"' + (curAltAction === 'other_alternative' ? ' selected' : '') + '>其他替代方式</option>' +
                  '<option value="unknown"' + (curAltAction === 'unknown' ? ' selected' : '') + '>不知道</option>' +
                '</select></div>' +
                '<div class="form-field"><label for="fuMatchesPurpose">若已買：是否符合原用途？</label><select id="fuMatchesPurpose">' +
                  '<option value="">-- 請選擇 --</option>' +
                  '<option value="match"' + (curFit === 'match' ? ' selected' : '') + '>符合原用途</option>' +
                  '<option value="partial"' + (curFit === 'partial' ? ' selected' : '') + '>部分符合</option>' +
                  '<option value="mismatch"' + (curFit === 'mismatch' ? ' selected' : '') + '>不符合</option>' +
                  '<option value="unknown"' + (curFit === 'unknown' ? ' selected' : '') + '>不知道</option>' +
                '</select></div>' +
                '<div class="form-field"><label for="fuActualUsage">若已買：實際使用頻率</label><select id="fuActualUsage">' +
                  '<option value="">-- 請選擇 --</option>' +
                  '<option value="frequent"' + (curUsage === 'frequent' ? ' selected' : '') + '>經常使用</option>' +
                  '<option value="occasional"' + (curUsage === 'occasional' ? ' selected' : '') + '>偶爾使用</option>' +
                  '<option value="low_frequency"' + (curUsage === 'low_frequency' ? ' selected' : '') + '>低頻使用</option>' +
                  '<option value="unused"' + (curUsage === 'unused' ? ' selected' : '') + '>尚未使用</option>' +
                  '<option value="idle"' + (curUsage === 'idle' ? ' selected' : '') + '>已閒置</option>' +
                  '<option value="unknown"' + (curUsage === 'unknown' ? ' selected' : '') + '>不知道</option>' +
                '</select></div>' +
                '<div class="form-field"><label for="fuWindowDays">回顧天數</label><input type="number" min="1" id="fuWindowDays" value="' + escapeHtml(fu.reviewWindowDays || 30) + '" /></div>' +
                '<div class="form-field"><label for="fuEvidenceLayer">紀錄來源</label><select id="fuEvidenceLayer">' +
                  '<option value="self_report"' + (curEvLayer !== 'corroborated' ? ' selected' : '') + '>本人自述</option>' +
                  '<option value="corroborated"' + (curEvLayer === 'corroborated' ? ' selected' : '') + '>附佐證備註（收據／維修）</option>' +
                '</select></div>' +
                '<div class="form-field full"><label for="fuIdleReason">閒置原因或心得（選填）</label><input type="text" id="fuIdleReason" placeholder="例：家裡已有替代品、實際用很順手" value="' + escapeHtml(fu.idleReason || fu.userNote || '') + '" /></div>' +
              '</div>' +
              '<div class="flex-row" style="margin-top:0.65rem;">' +
                '<button type="button" class="btn btn-primary btn-sm" data-action="save-event-followup" data-event-id="' + ev.eventId + '">儲存回覆</button>' +
                '<button type="button" class="btn btn-sm" data-action="cancel-event-followup">稍後回覆</button>' +
                '<button type="button" class="btn btn-sm" data-action="mark-event-noreply" data-event-id="' + ev.eventId + '">暫不回覆</button>' +
                '<button type="button" class="btn-ghost" data-action="cancel-event-followup">取消</button>' +
              '</div>' +
            '</div>'
          : '';

        return '<div class="box-panel">' +
          '<div class="flex-between">' +
            '<div class="flex-row"><strong>' + escapeHtml(pName) + '</strong> <span class="tag">' + escapeHtml(ev.category) + '</span> <span class="tag">' + escapeHtml(fu.reviewWindowDays || 30) + ' 天回顧</span></div>' +
            badge +
          '</div>' +
          '<div class="small-note" style="margin-top:0.25rem;">事件 ID：' + escapeHtml(ev.eventId) + '｜原意向：' + escapeHtml(ev.decision || '購後追蹤') + '｜回顧日：' + escapeHtml(fu.dueDate || '自訂') + '</div>' +
          '<div class="flex-row" style="margin-top:0.65rem;">' +
            '<button type="button" class="btn btn-sm btn-primary" data-action="open-event-followup" data-event-id="' + ev.eventId + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '">' +
              (fu.status === 'responded' ? '更新回覆' : '填寫回覆') + '</button>' +
          '</div>' +
          formHtml +
        '</div>';
      }).join('');
    }

    return '<div class="card">' + subNav +
      '<h2 class="card-title" style="margin-bottom:0.35rem;">待回顧追蹤</h2>' +
      '<p class="card-subtitle" style="margin-bottom:1rem;">完全自願且不預選；以實際回報為準，未到期與未回覆不算改善。</p>' +
      listHtml +
    '</div>';
  }

  function renderQuotaCalcLiveHtml(balanceStr, costStr) {
    var bVal = balanceStr !== undefined && balanceStr !== null && String(balanceStr).trim() !== ''
      ? String(balanceStr).trim()
      : String(ensurePointsLedger().balance);
    var cVal = costStr !== undefined && costStr !== null && String(costStr).trim() !== ''
      ? String(costStr).trim()
      : '10';
    var qRes = Phase2.calculateQuotaEstimate(bVal, cVal);
    if (!qRes.ok) {
      return '<div class="small-note" style="color:var(--danger);">⚠ ' + escapeHtml(qRes.errors.join(' ')) + '</div>';
    }
    return '<div><span class="tag calc">規劃試算（非實際 AI 服務）</span> <strong>' + qRes.balance + ' 點</strong>以每次 <strong>' + qRes.pointsPerUse + ' 點</strong>試算，約可兌換 <strong>' + qRes.usableTimes + ' 次</strong>（剩餘 ' + qRes.remainderPoints + ' 點；再多 ' + qRes.shortfallForNext + ' 點可多兌 1 次）。</div>' +
      '<div class="small-note" style="margin-top:0.25rem;">外部 AI 服務目前尚未啟用，本試算不會扣點；本機免費規則分析永久不扣點，亦非「免費額度已用完」。</div>';
  }

  function renderCircularDirectoryResultsHtml() {
    var typeFilter = state.ui.serviceTypeFilter || 'ALL';
    var catFilter = state.ui.serviceCategoryFilter || 'ALL';
    var query = state.ui.serviceSearchQuery || '';
    var matches = Phase2.filterCircularDirectory({
      serviceType: typeFilter,
      category: catFilter,
      query: query
    });
    var candList = ensureServiceCandidates();
    var savedIds = {};
    candList.forEach(function (c) { savedIds[c.serviceId] = true; });

    if (matches.length === 0) {
      return '<div class="small-note">找不到符合條件的虛構示範項目，請放寬篩選條件或關鍵字。</div>';
    }
    return '<div class="service-dir-grid">' + matches.map(function (entry) {
      var isSaved = Boolean(savedIds[entry.id]);
      return '<div class="service-card">' +
        '<div>' +
          '<div class="flex-between" style="margin-bottom:0.25rem;">' +
            '<strong>' + escapeHtml(entry.name) + '</strong>' +
            '<span class="tag">' + escapeHtml(entry.serviceTypeLabel) + '</span>' +
          '</div>' +
          '<div style="margin-bottom:0.35rem;"><span class="tag sample">' + escapeHtml(entry.disclosureBadge) + '</span></div>' +
          '<div class="small-note"><strong>適用品類：</strong>' + escapeHtml(entry.categories.join('、')) + '</div>' +
          '<div class="small-note" style="margin-top:0.2rem;"><strong>服務範圍：</strong>' + escapeHtml(entry.serviceScope) + '</div>' +
          '<div class="small-note" style="margin-top:0.2rem;"><strong>假設參考價：</strong>' + escapeHtml(entry.hypotheticalPriceRange) + '（不計入事實或成果）</div>' +
          '<div class="small-note" style="margin-top:0.2rem;">' + escapeHtml(entry.conditionNote) + '</div>' +
        '</div>' +
        '<div style="margin-top:0.55rem;">' +
          '<button type="button" class="btn btn-sm ' + (isSaved ? 'btn-primary' : '') + '" data-action="toggle-service-candidate" data-svc-id="' + escapeHtml(entry.id) + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '">' +
            (isSaved ? '✓ 已存候選（點擊移除）' : '+ 加入候選清單') +
          '</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function renderPlansSubTab(subNav) {
    var ledger = ensurePointsLedger();
    var bundles = Phase2.analyzePointBundles();
    var curQuotaBal = (state.ui.quotaCalcBalance !== undefined && state.ui.quotaCalcBalance !== null && state.ui.quotaCalcBalance !== '')
      ? String(state.ui.quotaCalcBalance)
      : String(ledger.balance);
    var curQuotaCost = state.ui.quotaCalcCost || '10';

    var bundleCardsHtml = bundles.map(function (b) {
      var badgeHtml = b.isMoreExpensiveThanBaseline
        ? '<span class="tag danger">較基準貴 ' + Math.abs(b.diffPctVsBaseline).toFixed(1) + '%・不可稱優惠</span>'
        : b.canClaimDiscount
          ? '<span class="tag fact">較基準便宜 ' + Math.abs(b.diffPctVsBaseline).toFixed(1) + '%・優惠規劃</span>'
          : '<span class="tag self">基準單價</span>';
      return '<div class="bundle-card ' + (b.isMoreExpensiveThanBaseline ? 'warn-price' : '') + '">' +
        '<div>' +
          '<div class="flex-between" style="margin-bottom:0.25rem;">' +
            '<strong>' + b.points + ' 點／NT$' + b.priceTwd + '</strong>' +
            '<span class="tag warn">尚未開放購買</span>' +
          '</div>' +
          '<div style="margin-bottom:0.35rem;">' + badgeHtml + '</div>' +
          '<div class="small-note">' + escapeHtml(b.comparisonNote) + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" disabled aria-disabled="true" style="margin-top:0.55rem;opacity:0.65;cursor:not-allowed;">尚未開放購買</button>' +
      '</div>';
    }).join('');

    var storePolicyLinksHtml = Phase2.STORE_POLICY_SOURCES.map(function (src) {
      return '<li><strong>' + escapeHtml(src.platform) + '：</strong><a href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(src.title) + '</a></li>';
    }).join('');

    var storeLimitsHtml = Phase2.STORE_BILLING_LIMITATIONS.map(function (lim) {
      return '<li>• ' + escapeHtml(lim) + '</li>';
    }).join('');

    var activeInvForLink = getActiveInventory();
    var candList = ensureServiceCandidates();
    var candHtml = candList.length === 0
      ? '<div class="small-note">尚未收藏候選服務；收藏候選廠商、詢價或選擇服務皆僅為計畫（尚未完成，不計入維修／轉售成果）。</div>'
      : candList.map(function (c) {
          var invSelectHtml = activeInvForLink.length > 0
            ? '<label for="candInvSel_' + escapeHtml(c.serviceId) + '" class="sr-only">選擇要建立計畫備忘的現有持有物品</label>' +
              '<select id="candInvSel_' + escapeHtml(c.serviceId) + '" style="width:auto;min-width:150px;">' +
                activeInvForLink.map(function (inv) {
                  return '<option value="' + escapeHtml(inv.id) + '"' + (c.linkedInventoryId === inv.id ? ' selected' : '') + '>' + escapeHtml(inv.name) + '</option>';
                }).join('') +
              '</select>' +
              '<button type="button" class="btn btn-sm btn-primary" data-action="link-candidate-to-inv" data-svc-id="' + escapeHtml(c.serviceId) + '">帶入物品計畫／詢價（未完成）</button>'
            : '<span class="small-note">尚無持有中物品可連結（未購入／替代歷史不列入）</span>';
          return '<div class="box-panel soft" style="margin-bottom:0.55rem;">' +
            '<div class="flex-between">' +
              '<div class="flex-row">' +
                '<strong>' + escapeHtml(c.name) + '</strong>' +
                '<span class="tag">' + escapeHtml(c.serviceTypeLabel) + '</span>' +
                '<span class="tag plan">計畫・未完成（不算成果）</span>' +
                '<span class="tag sample">' + escapeHtml(c.disclosureBadge) + '</span>' +
              '</div>' +
              '<button type="button" class="btn-ghost" data-action="remove-service-candidate" data-svc-id="' + escapeHtml(c.serviceId) + '">移除候選</button>' +
            '</div>' +
            '<div class="form-field" style="margin-top:0.45rem;">' +
              '<label for="candNote_' + escapeHtml(c.serviceId) + '">詢價／選擇服務計畫備忘（選填，僅作計畫不算完成）</label>' +
              '<input type="text" id="candNote_' + escapeHtml(c.serviceId) + '" data-cand-note="' + escapeHtml(c.serviceId) + '" placeholder="例：預計週末致電真實店家比價、確認是否可單換電池" value="' + escapeHtml(c.inquiryNote || c.note || '') + '" />' +
            '</div>' +
            '<div class="flex-row" style="margin-top:0.5rem;">' + invSelectHtml + '</div>' +
          '</div>';
        }).join('');

    var svcTypeButtonsHtml = Phase2.SERVICE_TYPES.map(function (st) {
      var active = (state.ui.serviceTypeFilter || 'ALL') === st.id;
      return '<button type="button" class="select-chip ' + (active ? 'active' : '') +
        '" data-action="set-svc-type" data-svc-type="' + st.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        escapeHtml(st.label) + '</button>';
    }).join('');

    var svcCatOpts = '<option value="ALL">全部品類</option>' +
      Data.CATEGORIES.map(function (cat) {
        return '<option value="' + escapeHtml(cat) + '"' + ((state.ui.serviceCategoryFilter || 'ALL') === cat ? ' selected' : '') + '>' + escapeHtml(cat) + '</option>';
      }).join('');

    var plansHtml = (Data.SERVICE_PLANS || []).map(function (pl) {
      return '<div class="box-panel" style="margin-bottom:0;">' +
        '<div class="flex-between" style="margin-bottom:0.4rem;">' +
          '<h4 style="margin:0;">' + escapeHtml(pl.title) + '</h4>' +
          '<span class="tag ' + (pl.id === 'free_core' ? 'fact' : pl.id === 'cosmetics' ? 'self' : 'warn') + '">' + escapeHtml(pl.badge) + '</span>' +
        '</div>' +
        '<div class="small-note" style="margin-bottom:0.45rem;"><strong>定價與邊界：</strong>' + escapeHtml(pl.priceNote) + '</div>' +
        '<ul class="report-list">' +
          pl.highlights.map(function (h) { return '<li>• ' + escapeHtml(h) + '</li>'; }).join('') +
        '</ul>' +
        '<div class="small-note" style="margin-top:0.5rem;">' + escapeHtml(pl.boundary) + '</div>' +
      '</div>';
    }).join('');

    // 本機多商品並列比較示範（來源：使用者稍後想想清單 + 可選虛構示例，絕無付費牆與評分代選）
    var candidates = [];
    state.laterList.forEach(function (it) {
      candidates.push({
        id: it.id,
        productName: it.productName,
        category: it.category,
        price: it.price,
        answers: it.answers,
        modulesUsed: it.modulesUsed,
        userNote: it.userNote,
        isSample: Boolean(it.isSample),
        originLabel: it.isSample ? '虛構示例暫存' : '我的稍後想想'
      });
    });
    Data.SAMPLE_PRODUCTS.slice(0, 3).forEach(function (sp) {
      candidates.push({
        id: sp.id,
        productName: sp.brand + ' ' + sp.model,
        category: sp.category,
        price: sp.price,
        purpose: sp.sampleLabel,
        modulesUsed: sp.defaultModules,
        userNote: sp.promoCondition || '',
        isSample: true,
        originLabel: '虛構示例'
      });
    });

    var selIds = Array.isArray(state.ui.compareSelectedIds) ? state.ui.compareSelectedIds : [];
    var pickerChips = candidates.map(function (c) {
      var active = selIds.indexOf(c.id) !== -1;
      return '<button type="button" class="select-chip ' + (active ? 'active' : '') +
        '" data-action="toggle-compare-item" data-compare-id="' + escapeHtml(c.id) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        (active ? '✓ ' : '+ ') + escapeHtml(c.productName) + '（' + escapeHtml(c.originLabel) + '）</button>';
    }).join('');

    var selectedItems = candidates.filter(function (c) { return selIds.indexOf(c.id) !== -1; });
    var cmpResult = selectedItems.length >= 2
      ? Engine.buildMultiProductComparison(selectedItems, getActiveInventory())
      : null;

    var cmpTableHtml = cmpResult
      ? '<div class="small-note" style="margin:0.5rem 0;">' + escapeHtml(cmpResult.note) +
          (cmpResult.priceRange ? ' 價格區間：NT$' + cmpResult.priceRange.min + ' – NT$' + cmpResult.priceRange.max + '（價差 NT$' + cmpResult.priceRange.spread + '）。' : '') +
        '</div>' +
        '<div class="table-scroll"><table class="clean-table">' +
          '<thead><tr><th>商品</th><th>品類</th><th>參考價</th><th>預計用途／背景</th><th>家中同類現品</th><th>備註／條件</th></tr></thead>' +
          '<tbody>' + cmpResult.rows.map(function (r) {
            return '<tr>' +
              '<td>' + (r.isSample ? '<span class="tag sample">虛構示例</span> ' : '') + '<strong>' + escapeHtml(r.name) + '</strong></td>' +
              '<td>' + escapeHtml(r.category) + '</td>' +
              '<td>' + (r.price !== null ? 'NT$' + r.price : '未填') + '</td>' +
              '<td>' + escapeHtml(r.purpose) + '</td>' +
              '<td>' + (r.matchingInventoryCount > 0 ? r.matchingInventoryCount + ' 項（' + escapeHtml(r.matchingInventoryNames.join('、')) + '）' : '目前無同類紀錄') + '</td>' +
              '<td>' + escapeHtml(r.userNote || '—') + '</td>' +
            '</tr>';
          }).join('') + '</tbody>' +
        '</table></div>'
      : '<div class="small-note" style="margin-top:0.5rem;">請點選至少 2 件商品（最多 4 件），即可在本機直接並列比較價格、用途與家中同類現品。</div>';

    var speciesCards = (Data.WILDLIFE_SPECIES || []).map(function (sp) {
      var active = (state.pet.species || 'leopard_cat') === sp.id;
      return '<div class="box-panel ' + (active ? 'soft' : '') + '" style="margin-bottom:0;text-align:center;">' +
        '<div style="display:grid;place-items:center;margin-bottom:0.35rem;">' + buildWildlifeSvg(sp.id, state.pet.accessory, 'happy') + '</div>' +
        '<div><strong>' + escapeHtml(sp.name) + '</strong> <span class="tag fact">' + escapeHtml(sp.statusTag) + '</span></div>' +
        '<div class="small-note" style="margin:0.3rem 0 0.6rem;">棲地：' + escapeHtml(sp.habitat) + '。' + escapeHtml(sp.note) + '</div>' +
        '<button type="button" class="btn btn-sm ' + (active ? 'btn-primary' : '') + '" data-action="set-pet-species" data-species="' + sp.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
          (active ? '目前陪伴中' : '切換為此保育夥伴') + '</button>' +
      '</div>';
    }).join('');

    var accPills = (Data.PET_ACCESSORIES || []).map(function (ac) {
      var active = (state.pet.accessory || 'none') === ac.id;
      return '<button type="button" class="select-chip ' + (active ? 'active' : '') +
        '" data-action="set-pet-accessory" data-accessory="' + ac.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
        escapeHtml(ac.name) + '（免費）</button>';
    }).join('');

    var circularHtml = Object.keys(Data.ALTERNATIVE_CATALOG).map(function (cat) {
      return '<div style="margin-bottom:0.65rem;">' +
        '<strong>' + escapeHtml(cat) + '</strong>' +
        '<ul class="report-list">' +
          Data.ALTERNATIVE_CATALOG[cat].map(function (a) {
            return '<li><span class="tag">' + escapeHtml(a.category) + '</span> <strong>' + escapeHtml(a.title) + '</strong><div class="small-note">' + escapeHtml(a.condition) + '（非合作公開選項）</div></li>';
          }).join('') +
        '</ul></div>';
    }).join('');

    return '<div class="card">' + subNav +
      '<h2 class="card-title" style="margin-bottom:0.3rem;">方案、額度與循環服務</h2>' +
      '<p class="card-subtitle" style="margin-bottom:1rem;">明確分清本機免費分析、裝飾可花點數與外部 AI 額度；未串接金流與虛構服務皆如實標示。</p>' +

      '<div class="metric-grid">' +
        '<div class="metric-box">' +
          '<div class="num">免費・無上限</div>' +
          '<div class="lbl">1. 本機免費規則分析</div>' +
          '<div class="meta">購前核對、消費情境分析、稍後想想與物品管理皆免費，不扣點、不鎖功能。</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="num">' + ledger.balance + ' 點</div>' +
          '<div class="lbl">2. 裝飾可花點數（獨立帳本）</div>' +
          '<div class="meta">新事件完成分析 +5、首次決定 +5（買與不買同等）；50 點兌換外觀／背景，無到期日。</div>' +
        '</div>' +
        '<div class="metric-box">' +
          '<div class="num"><span class="tag warn">🔒 尚未啟用</span></div>' +
          '<div class="lbl">3. 外部 AI 分析額度</div>' +
          '<div class="meta">尚未串接外部 AI 後端；不顯示假剩餘次數、不扣次，絕非「免費額度已用完」。</div>' +
        '</div>' +
      '</div>' +

      '<div class="box-panel soft" id="quotaCalcSection">' +
        '<div class="flex-between" style="margin-bottom:0.45rem;">' +
          '<h4 style="margin:0;">外部 AI 額度規劃試算器（非實際 AI 服務）</h4>' +
          '<button type="button" class="btn btn-sm" data-action="fill-quota-balance">帶入目前點數（' + ledger.balance + ' 點）</button>' +
        '</div>' +
        '<div class="form-grid">' +
          '<div class="form-field">' +
            '<label for="quotaCalcBalance">試算點數餘額（整數）</label>' +
            '<input type="number" min="0" step="1" id="quotaCalcBalance" value="' + escapeHtml(curQuotaBal) + '" />' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="quotaCalcCost">規劃每次耗點（例如 10 點／次）</label>' +
            '<input type="number" min="1" step="1" id="quotaCalcCost" value="' + escapeHtml(curQuotaCost) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="assist-summary-live" id="quotaCalcResult" aria-live="polite">' + renderQuotaCalcLiveHtml(curQuotaBal, curQuotaCost) + '</div>' +
      '</div>' +

      '<div class="box-panel" id="commercialBundlesSection">' +
        '<div class="flex-between" style="margin-bottom:0.45rem;">' +
          '<h4 style="margin:0;">購點方案規劃與每點單價對照（尚未開放購買）</h4>' +
          '<span class="tag warn">🔒 未串接商店金流</span>' +
        '</div>' +
        '<div class="small-note" style="margin-bottom:0.65rem;">以 100 點／NT$30（每點 NT$0.30）為基準比較；150 點／NT$50 每點較貴 11.1% 不可稱優惠，200 點／NT$50 每點便宜 16.7% 列為優惠規劃。全部僅供試算，不能充值或購買。</div>' +
        '<div class="bundle-grid">' + bundleCardsHtml + '</div>' +
        '<details class="disclosure-box" style="margin-top:0.75rem;margin-bottom:0;">' +
          '<summary>正式商店定價與目前未串接限制（含 Apple／Google 官方政策連結）</summary>' +
          '<div class="disclosure-content">' +
            '<ul class="report-list" style="margin-bottom:0.55rem;">' + storeLimitsHtml + '</ul>' +
            '<div class="pref-group-label">平台內購政策參考來源</div>' +
            '<ul class="report-list">' + storePolicyLinksHtml + '</ul>' +
          '</div>' +
        '</details>' +
      '</div>' +

      '<div class="box-panel" id="circularDirectorySection">' +
        '<div class="flex-between" style="margin-bottom:0.45rem;">' +
          '<h4 style="margin:0;">循環服務目錄（授權虛構示範・維修／借用／二手／轉售／轉贈）</h4>' +
          '<span class="tag sample">虛構示例・未合作・非真實報價</span>' +
        '</div>' +
        '<div class="small-note" style="margin-bottom:0.65rem;">以下廠商皆為全虛構名稱，無真實地址、電話、外部連結、評分或保證；假設價目不計入評估事實或個人成果，但可存候選並帶入現有物品行動紀錄。</div>' +
        '<div class="chip-list" role="group" aria-label="篩選循環服務類型" style="margin-bottom:0.55rem;">' + svcTypeButtonsHtml + '</div>' +
        '<div class="form-grid" style="margin-bottom:0.65rem;">' +
          '<div class="form-field">' +
            '<label for="svcCategoryFilter">篩選品類</label>' +
            '<select id="svcCategoryFilter">' + svcCatOpts + '</select>' +
          '</div>' +
          '<div class="form-field">' +
            '<label for="svcSearchInput">關鍵字搜尋</label>' +
            '<input type="search" id="svcSearchInput" placeholder="搜尋維修、借用、二手、寄賣或品項…" value="' + escapeHtml(state.ui.serviceSearchQuery || '') + '" />' +
          '</div>' +
        '</div>' +
        '<div id="svcDirResults">' + renderCircularDirectoryResultsHtml() + '</div>' +
        '<div style="margin-top:0.85rem;" id="serviceCandidatesBox">' +
          '<div class="pref-group-label">我的候選服務計畫清單（' + candList.length + ' 筆・僅作計畫，不算已完成維修／轉售成果）</div>' +
          candHtml +
        '</div>' +
      '</div>' +

      '<details class="disclosure-box">' +
        '<summary>原有公開非合作循環選項（真實一般管道參考・尚未簽約）</summary>' +
        '<div class="disclosure-content">' +
          '<div class="small-note" style="margin-bottom:0.65rem;">以下為真實公開非合作替代途徑（非虛構廠商）；未來若有合作將明確揭露且不影響評估。</div>' +
          circularHtml +
        '</div>' +
      '</details>' +

      '<details class="disclosure-box">' +
        '<summary>多商品並列比較（本機免費・不評分不代選）</summary>' +
        '<div class="disclosure-content">' +
          '<div class="chip-list" role="group" aria-label="選擇要並列比較的商品">' + pickerChips + '</div>' +
          cmpTableHtml +
        '</div>' +
      '</details>' +

      '<details class="disclosure-box">' +
        '<summary>保育夥伴與商業架構總覽（免費核心與消保透明原則）</summary>' +
        '<div class="disclosure-content">' +
          '<div class="plan-grid">' + plansHtml + '</div>' +
          '<div class="plan-grid" style="margin-bottom:0.75rem;">' + speciesCards + '</div>' +
          '<div class="pref-group-label">原有免費自然配件（永久免費，不影響評估結果）</div>' +
          '<div class="chip-list" role="group" aria-label="選擇免費外觀配件" style="margin-bottom:0.75rem;">' + accPills + '</div>' +
          '<div class="box-panel warm" style="margin-bottom:0;">' +
            '<h4>消保與個資透明原則</h4>' +
            '<ul class="report-list">' +
              '<li><strong>定價與退費（消保法）：</strong>正式收費前須明示含稅總價、額度、失敗退點與申訴管道，不一律禁退。</li>' +
              '<li><strong>個資五項權利（個資法）：</strong>你完整擁有閱覽、更正、匯出（JSON）、停止利用與刪除權；不填選填欄不影響使用。</li>' +
            '</ul>' +
          '</div>' +
        '</div>' +
      '</details>' +
    '</div>';
  }

  function renderSettingsSubTab(subNav) {
    var adapter = Adapter.getAdapter();
    var confirmBox = state.ui.confirmClearOpen
      ? '<div class="notice danger" role="alert" style="margin-top:0.75rem;">' +
          '<strong>再次確認清除</strong>' +
          '<div class="small-note" style="margin:0.25rem 0 0.5rem;">此操作會一次清空本機評估、稍後想想、物品資料庫、包裝、點數帳本、候選服務與生活資料庫紀錄（保留顯示設定；建議先匯出 JSON）。請輸入「<strong>清除</strong>」確認：</div>' +
          '<div class="flex-row">' +
            '<label for="clearConfirmInput" class="sr-only">請輸入確認字詞「清除」</label>' +
            '<input type="text" id="clearConfirmInput" placeholder="請輸入：清除" value="' + escapeHtml(state.ui.clearConfirmInput) + '" style="max-width:200px;" />' +
            '<button type="button" class="btn btn-danger-solid btn-sm" data-action="confirm-clear-all">確認清除</button>' +
            '<button type="button" class="btn btn-sm" data-action="cancel-clear-all">取消</button>' +
          '</div>' +
        '</div>'
      : '';

    return '<div class="card">' + subNav +
      '<h2 class="card-title" style="margin-bottom:0.85rem;">顯示設定與本機資料</h2>' +

      '<div class="box-panel">' +
        '<h4>顯示、主題與無障礙（自動儲存）</h4>' +
        buildDisplayPrefsControlsHtml('settings') +
        '<p class="small-note" style="margin-top:0.65rem;margin-bottom:0;">提供五種主題與跟隨系統、最高 200% 文字、放大不裁切、簡易模式與音量設定；設計參考 W3C WCAG 2.2 AA 原則（尚未完成外部認證）。</p>' +
      '</div>' +

      '<div class="box-panel">' +
        '<h4>EcoPet 夥伴設定</h4>' +
        '<div class="flex-row">' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-enabled" aria-pressed="' + (state.pet.enabled ? 'true' : 'false') + '">桌寵：' + (state.pet.enabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-prompts" aria-pressed="' + (state.pet.promptsEnabled ? 'true' : 'false') + '">文字提示：' + (state.pet.promptsEnabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-eco-tips" aria-pressed="' + (state.pet.ecoTipsEnabled !== false ? 'true' : 'false') + '">環保小提醒：' + (state.pet.ecoTipsEnabled !== false ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-anim" aria-pressed="' + (state.pet.animationsEnabled ? 'true' : 'false') + '">動畫：' + (state.pet.animationsEnabled ? '開' : '關') + '</button>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-pet-sound" aria-pressed="' + (state.pet.soundEnabled ? 'true' : 'false') + '">提示音：' + (state.pet.soundEnabled ? '開' : '關') + '</button>' +
        '</div>' +
      '</div>' +

      '<div class="box-panel">' +
        '<h4>匯出與清除本機資料</h4>' +
        '<p class="small-note" style="margin-top:0;">所有紀錄僅存在這台裝置的瀏覽器，不上傳雲端、不鎖定資料。</p>' +
        '<div class="flex-row">' +
          '<button type="button" class="btn btn-primary" data-action="export-json">匯出紀錄（JSON）</button>' +
          '<button type="button" class="btn btn-danger" data-action="open-clear-confirm">清除全部紀錄…</button>' +
        '</div>' +
        confirmBox +
      '</div>' +

      '<div class="box-panel warm">' +
        '<h4>目前功能範圍與未來規劃</h4>' +
        '<ul class="report-list">' +
          '<li><span class="tag fact">本機已實作</span> <strong>規則整理：</strong>' + escapeHtml(adapter.label) + '。' + escapeHtml(adapter.boundaryNote) + '</li>' +
          '<li><span class="tag warn">🔒 缺後端／API 服務</span> <strong>外部 AI 與 RAG：</strong>尚未串接 AI 後端或付費模型，不索取金鑰；桌寵為本機規則互動，非外部 AI 對話。</li>' +
          '<li><span class="tag sample">虛構示例</span> <strong>示例商品：</strong>皆為虛構品牌與規格，僅供體驗（非即時 AI／RAG），不計入個人統計。</li>' +
          '<li><span class="tag">未來規劃</span> <strong>語音與 AI 眼鏡：</strong>屬未來規劃；本版預設不錄音、不錄影，不攔截結帳。</li>' +
        '</ul>' +
      '</div>' +
    '</div>';
  }

  function renderInStoreStickyBar() {
    var bar = document.getElementById('instoreStickyBar');
    if (!bar) return;
    var active = state.activeTab === 'assess' && state.shoppingMode === 'instore';
    document.body.classList.toggle('instore-active', active);

    if (!active) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      syncViewportLayoutMetrics();
      return;
    }

    bar.classList.remove('hidden');
    var step = state.draft.step;
    var primaryBtn = '';
    if (step === 1) {
      primaryBtn = '<button type="button" class="btn btn-primary" data-action="confirm-step1-next">確認商品，快速檢核 →</button>';
    } else if (step === 2) {
      primaryBtn = '<button type="button" class="btn btn-primary" data-action="goto-step" data-step="3">進入快速檢核 →</button>';
    } else if (step === 3) {
      primaryBtn = '<button type="button" class="btn btn-primary" data-action="generate-assessment">查看整合評估 →</button>';
    } else {
      primaryBtn =
        '<button type="button" class="btn btn-sm" data-action="decide" data-decision="buy" style="flex:1;">購買</button>' +
        '<button type="button" class="btn btn-sm" data-action="decide" data-decision="defer" style="flex:1;">暫緩</button>' +
        '<button type="button" class="btn btn-sm" data-action="decide" data-decision="abandon" style="flex:1;">放棄</button>';
    }

    bar.innerHTML = '<div class="instore-sticky-inner">' +
      '<button type="button" class="btn" data-action="exit-assessment">退出</button>' +
      primaryBtn +
    '</div>';
    syncViewportLayoutMetrics();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(syncViewportLayoutMetrics);
    }
  }

  function renderWorkspace() {
    var main = document.getElementById('workspaceMain');
    if (!main) return;

    var saveFailHtml = renderSaveFailureBanner();
    var noticeCls = state.ui.noticeType === 'danger' ? 'notice danger' : state.ui.noticeType === 'warn' ? 'notice warn' : 'notice';
    var noticeRole = (state.ui.noticeType === 'danger' || state.ui.noticeType === 'warn') ? 'alert' : 'status';
    var noticeHtml = state.ui.noticeBanner
      ? '<div class="' + noticeCls + ' flex-between" role="' + noticeRole + '"><span>' + escapeHtml(state.ui.noticeBanner) + '</span>' +
        '<button type="button" class="btn-ghost" data-action="dismiss-notice">關閉</button></div>'
      : '';

    var simpleBar = state.preferences.simpleMode
      ? '<div class="notice warm flex-between" id="simpleModeBanner">' +
          '<span><strong>簡易模式</strong>：先顯示核心操作，進階項目可隨時展開，不會隱藏資料。</span>' +
          '<button type="button" class="btn btn-sm" data-action="toggle-simple-mode">切回完整模式</button>' +
        '</div>'
      : '';

    var noPetBar = !state.pet.enabled
      ? '<div class="notice warm flex-between"><span>目前為無桌寵安靜模式（評估規則相同）</span>' +
        '<button type="button" class="btn btn-sm" data-action="toggle-pet-enabled">開啟桌寵</button></div>'
      : '';

    var content = '';
    if (state.activeTab === 'assess') {
      var stepView = '';
      if (state.draft.step === 1) stepView = renderStep1();
      else if (state.draft.step === 2) stepView = renderStep2();
      else if (state.draft.step === 3) stepView = renderStep3();
      else stepView = renderStep4();

      content = renderNeedsOnboardingBanner() +
        renderAssessModeBar() +
        renderInStoreBanners() +
        renderAssessStepper() +
        stepView;
    } else if (state.activeTab === 'later') {
      content = renderLaterTab();
    } else if (state.activeTab === 'inventory') {
      content = renderInventoryTab();
    } else {
      content = renderReviewTab();
    }

    var quietEcoTipHtml = !state.pet.enabled ? renderEcoTipSlot() : '';
    main.innerHTML = saveFailHtml + noticeHtml + simpleBar + noPetBar + content + quietEcoTipHtml;
    bindDynamicControls();
    bindDisplayPrefsSliders(main);
  }

  function renderAll(options) {
    var opts = options || {};
    var prevFocus = opts.preserveFocus === false ? null : captureFocusDescriptor();

    applyDisplayPreferences();
    updateNavBadges();
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      var isAct = btn.getAttribute('data-tab') === state.activeTab;
      btn.classList.toggle('active', isAct);
      if (isAct) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });
    renderDisplayPrefsDrawer();
    renderWorkspace();
    renderPetSidebar();
    renderInStoreStickyBar();

    restoreFocusDescriptor(prevFocus, opts.focusSelector || null);
  }

  function drawProductMaskCanvas() {
    var canvas = document.getElementById('productMaskCanvas');
    if (!canvas || !state.draft.formInput.imageDataUrl) return;
    var ctx = canvas.getContext('2d');
    var img = new Image();
    img.onload = function () {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      (state.ui.photoMaskPoints || []).forEach(function (pt) {
        ctx.fillStyle = 'rgba(13, 107, 99, 0.92)';
        ctx.fillRect(pt.x - 32, pt.y - 16, 64, 32);
        ctx.fillStyle = '#ffffff';
        ctx.font = '11px sans-serif';
        ctx.fillText('已遮蔽', pt.x - 18, pt.y + 4);
      });
    };
    img.src = state.draft.formInput.imageDataUrl;
  }

  function handleSelectedImageFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function (ev) {
      var rawDataUrl = ev.target.result;
      var img = new Image();
      img.onload = function () {
        var maxDim = 480;
        var w = img.width || 320;
        var h = img.height || 240;
        if (w > maxDim || h > maxDim) {
          var scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        try {
          var c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          state.draft.formInput.imageDataUrl = c.toDataURL('image/jpeg', 0.82);
        } catch (err) {
          state.draft.formInput.imageDataUrl = rawDataUrl;
        }
        state.draft.formInput.imageFileName = file.name;
        state.draft.formInput.modelConfirmed = false;
        state.ui.photoMaskPoints = [];
        var saveRes = persist();
        showSuccessIfSaved(saveRes, '已載入照片預覽（未做 OCR，其餘欄位可選填）。');
        renderAll();
      };
      img.onerror = function () {
        state.draft.formInput.imageDataUrl = rawDataUrl;
        state.draft.formInput.imageFileName = file.name;
        state.draft.formInput.modelConfirmed = false;
        var saveRes = persist();
        showSuccessIfSaved(saveRes, '已載入照片預覽（未做 OCR，其餘欄位可選填）。');
        renderAll();
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function handleInventoryPhotoSelected(file, mode) {
    if (!file) return;
    if (mode === 'draft') syncInventoryDraftFromDom();
    var check = Phase2.validateInventoryImageFile({ name: file.name, type: file.type, size: file.size });
    if (!check.ok) {
      if (mode === 'draft') persist();
      showNotice(check.error, 'danger');
      renderAll();
      return;
    }
    var reader = new FileReader();
    reader.onload = function (ev) {
      var rawDataUrl = ev.target.result;
      var applyPhoto = function (finalUrl) {
        if (mode === 'edit') {
          var eid = state.ui.editingInventoryId;
          runtimeUiOpen.editingInvPhotoTemp = {
            id: eid,
            photoDataUrl: finalUrl,
            photoFileName: file.name
          };
          showNotice('已載入新照片預覽（點「儲存修改」後保存；未做 OCR、不上傳雲端）。', 'info');
          renderAll();
        } else {
          var idraft = ensureInventoryDraft();
          idraft.photoDataUrl = finalUrl;
          idraft.photoFileName = file.name;
          var saveRes = persist();
          showSuccessIfSaved(saveRes, '已載入物品照片預覽（未做 OCR、不上傳雲端；儲存物品後併入匯出）。');
          renderAll();
        }
      };
      var img = new Image();
      img.onload = function () {
        var maxDim = 480;
        var w = img.width || 320;
        var h = img.height || 240;
        if (w > maxDim || h > maxDim) {
          var scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        try {
          var c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          applyPhoto(c.toDataURL('image/jpeg', 0.82));
        } catch (err) {
          applyPhoto(rawDataUrl);
        }
      };
      img.onerror = function () { applyPhoto(rawDataUrl); };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  }

  function bindDynamicControls() {
    var uploadBox = document.getElementById('productUploadBox');
    if (uploadBox) {
      uploadBox.addEventListener('dragover', function (e) { e.preventDefault(); uploadBox.classList.add('dragover'); });
      uploadBox.addEventListener('dragleave', function () { uploadBox.classList.remove('dragover'); });
      uploadBox.addEventListener('drop', function (e) {
        e.preventDefault();
        uploadBox.classList.remove('dragover');
        var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleSelectedImageFile(file);
      });
    }

    var fileInput = document.getElementById('productImageFile');
    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleSelectedImageFile(e.target.files[0]);
      });
    }

    var maskCanvas = document.getElementById('productMaskCanvas');
    if (maskCanvas) {
      drawProductMaskCanvas();
      maskCanvas.addEventListener('click', function (e) {
        var rect = maskCanvas.getBoundingClientRect();
        var x = (e.clientX - rect.left) * (maskCanvas.width / rect.width);
        var y = (e.clientY - rect.top) * (maskCanvas.height / rect.height);
        state.ui.photoMaskPoints.push({ x: x, y: y });
        drawProductMaskCanvas();
      });
    }

    document.querySelectorAll('[data-prod-field]').forEach(function (el) {
      var evName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evName, function () {
        var key = el.getAttribute('data-prod-field');
        state.draft.formInput[key] = el.value;
        if (state.draft.product) {
          state.draft.product[key] = key === 'price' && el.value !== '' ? Number(el.value) : el.value;
          state.draft.assessment = null;
        }
        var res = persist();
        if (!res.ok) renderAll();
      });
    });

    var confirmCheck = document.getElementById('confirmModelCheck');
    if (confirmCheck) {
      confirmCheck.addEventListener('change', function () {
        state.draft.formInput.modelConfirmed = confirmCheck.checked;
        if (state.draft.product) {
          state.draft.product.modelConfirmed = confirmCheck.checked;
          if (confirmCheck.checked) state.draft.product.modelMismatch = false;
        }
        var res = persist();
        if (!res.ok) renderAll();
      });
    }

    document.querySelectorAll('[data-field-input]').forEach(function (el) {
      var evName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evName, function () {
        var fid = el.getAttribute('data-field-input');
        state.draft.answers[fid] = {
          status: el.value.trim() ? 'answered' : 'unanswered',
          value: el.value
        };
        state.draft.assessment = null;
        var res = persist();
        if (!res.ok) renderAll();
      });
    });

    var s1Disc = document.getElementById('step1ScenarioDisclosure');
    if (s1Disc) {
      s1Disc.addEventListener('toggle', function () {
        runtimeUiOpen.step1Scenario = Boolean(s1Disc.open);
      });
    }

    var s3Disc = document.getElementById('step3AssistToolsDisclosure');
    if (s3Disc) {
      s3Disc.addEventListener('toggle', function () {
        runtimeUiOpen.step3Assist = Boolean(s3Disc.open);
      });
    }

    document.querySelectorAll('[data-assist-mod][data-assist-field]').forEach(function (el) {
      var evName = el.tagName === 'SELECT' ? 'change' : 'input';
      el.addEventListener(evName, function () {
        var modId = el.getAttribute('data-assist-mod');
        var fieldKey = el.getAttribute('data-assist-field');
        var ad = ensureDraftAssist();
        if (ad[modId]) {
          ad[modId][fieldKey] = el.value;
          state.draft.assessment = null;
          updateAssistLiveBox(modId);
          var res = persist();
          if (!res.ok) renderAll();
        }
      });
    });

    document.querySelectorAll('[data-b-activity]').forEach(function (el) {
      el.addEventListener('change', function () {
        var idx = parseInt(el.getAttribute('data-b-activity'), 10);
        var ad = ensureDraftAssist();
        var arr = ad.B.selectedActivities;
        var pos = arr.indexOf(idx);
        if (el.checked && pos === -1) arr.push(idx);
        else if (!el.checked && pos !== -1) arr.splice(pos, 1);
        state.draft.selectedBActivities = arr.slice();
        state.draft.assessment = null;
        updateAssistLiveBox('B');
        var res = persist();
        if (!res.ok) renderAll();
      });
    });

    var coolingDate = document.getElementById('coolingDraftDate');
    if (coolingDate) coolingDate.addEventListener('change', function () { state.draft.coolingDraftDate = coolingDate.value; persist(); });
    var coolingNote = document.getElementById('coolingDraftNote');
    if (coolingNote) coolingNote.addEventListener('input', function () { state.draft.coolingDraftNote = coolingNote.value; persist(); });
    var fuDaysSel = document.getElementById('purchaseFollowUpDays');
    if (fuDaysSel) {
      fuDaysSel.addEventListener('change', function () {
        state.draft.purchaseFollowUpDays = parseInt(fuDaysSel.value, 10) || 30;
        state.draft.purchaseCustomDueDate = Store.addDaysStr(state.draft.purchaseFollowUpDays);
        persist();
      });
    }
    var addInvChk = document.getElementById('purchaseAddToInvCheck');
    if (addInvChk) addInvChk.addEventListener('change', function () { state.draft.purchaseAddToInventory = addInvChk.checked; persist(); });

    document.querySelectorAll('[data-later-date]').forEach(function (el) {
      el.addEventListener('change', function () {
        var id = el.getAttribute('data-later-date');
        var item = state.laterList.find(function (x) { return x.id === id; });
        if (!item) return;
        item.reviewDate = el.value;
        var ev = findEvent(item.eventId);
        if (ev && ev.followUp) ev.followUp.dueDate = el.value;
        addLog('系統操作', '調整「' + item.productName + '」回顧日期為 ' + el.value, item.eventId);
        persist();
        renderAll();
      });
    });

    document.querySelectorAll('[data-later-status]').forEach(function (el) {
      el.addEventListener('change', function () {
        var id = el.getAttribute('data-later-status');
        var item = state.laterList.find(function (x) { return x.id === id; });
        if (!item) return;
        item.status = el.value;
        // 絕不自動預填 continued_existing，保持由本人自選
        if (el.value !== 'used_alternative') {
          item.alternativeAction = '';
        }
        syncLaterStatusToEvent(item);
        addLog('本人自述', '更新稍後想想「' + item.productName + '」狀態為：' + el.value, item.eventId);
        persist();
        renderAll();
      });
    });

    document.querySelectorAll('[data-later-alt-action]').forEach(function (el) {
      el.addEventListener('change', function () {
        var id = el.getAttribute('data-later-alt-action');
        var item = state.laterList.find(function (x) { return x.id === id; });
        if (!item) return;
        item.alternativeAction = el.value;
        syncLaterStatusToEvent(item);
        var res = persist();
        if (!res.ok) renderAll();
      });
    });

    var catFilter = document.getElementById('reportCatFilter');
    if (catFilter) catFilter.addEventListener('change', function () { state.ui.reportCategoryFilter = catFilter.value; persist(); renderAll(); });
    var winFilter = document.getElementById('reportWinFilter');
    if (winFilter) winFilter.addEventListener('change', function () { state.ui.reportWindowFilter = winFilter.value; persist(); renderAll(); });

    document.querySelectorAll('[data-pkg-field]').forEach(function (el) {
      var field = el.getAttribute('data-pkg-field');
      var evtName = (el.tagName === 'SELECT' || el.type === 'date') ? 'change' : 'input';
      var syncPkgField = function () {
        var pd = ensurePackagingDraft();
        pd[field] = el.value;
        if (field === 'material') {
          var guide = Insights.getPackagingGuidance(el.value);
          var box = document.getElementById('pkgGuidanceLive');
          if (box) {
            box.innerHTML = '<div><span class="tag self">條件式清潔與分類參考</span> ' + escapeHtml(guide.conditionalTip) + '</div>' +
              '<div class="small-note" style="margin-top:0.25rem;">' + escapeHtml(guide.safetyRule) + '</div>';
          }
        }
        var res = persist();
        if (!res.ok) renderAll();
      };
      el.addEventListener(evtName, syncPkgField);
      if (evtName === 'input') {
        el.addEventListener('change', syncPkgField);
      }
    });

    var clearInput = document.getElementById('clearConfirmInput');
    if (clearInput) clearInput.addEventListener('input', function () { state.ui.clearConfirmInput = clearInput.value; });

    document.querySelectorAll('[data-inv-draft]').forEach(function (el) {
      var field = el.getAttribute('data-inv-draft');
      var evtName = (el.tagName === 'SELECT' || el.type === 'date') ? 'change' : 'input';
      var syncInv = function () {
        var idraft = ensureInventoryDraft();
        idraft[field] = el.value;
        var res = persist();
        if (!res.ok) renderAll();
      };
      el.addEventListener(evtName, syncInv);
      if (evtName === 'input') el.addEventListener('change', syncInv);
    });

    var invPhotoEl = document.getElementById('invPhotoFile');
    if (invPhotoEl) {
      invPhotoEl.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleInventoryPhotoSelected(e.target.files[0], 'draft');
      });
    }
    var invCamEl = document.getElementById('invCameraFile');
    if (invCamEl) {
      invCamEl.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleInventoryPhotoSelected(e.target.files[0], 'draft');
      });
    }
    var editInvPhotoEl = document.getElementById('editInvPhotoFile');
    if (editInvPhotoEl) {
      editInvPhotoEl.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleInventoryPhotoSelected(e.target.files[0], 'edit');
      });
    }
    var editInvCamEl = document.getElementById('editInvCameraFile');
    if (editInvCamEl) {
      editInvCamEl.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) handleInventoryPhotoSelected(e.target.files[0], 'edit');
      });
    }

    var qBalEl = document.getElementById('quotaCalcBalance');
    var qCostEl = document.getElementById('quotaCalcCost');
    var updateQuotaLive = function () {
      var bStr = qBalEl ? qBalEl.value : String(ensurePointsLedger().balance);
      var cStr = qCostEl ? qCostEl.value : '10';
      state.ui.quotaCalcBalance = bStr;
      state.ui.quotaCalcCost = cStr;
      var box = document.getElementById('quotaCalcResult');
      if (box) box.innerHTML = renderQuotaCalcLiveHtml(bStr, cStr);
      persist();
    };
    if (qBalEl) qBalEl.addEventListener('input', updateQuotaLive);
    if (qCostEl) qCostEl.addEventListener('input', updateQuotaLive);

    var svcCatEl = document.getElementById('svcCategoryFilter');
    if (svcCatEl) {
      svcCatEl.addEventListener('change', function () {
        state.ui.serviceCategoryFilter = svcCatEl.value;
        var resBox = document.getElementById('svcDirResults');
        if (resBox) resBox.innerHTML = renderCircularDirectoryResultsHtml();
        persist();
      });
    }
    var svcSearchEl = document.getElementById('svcSearchInput');
    if (svcSearchEl) {
      svcSearchEl.addEventListener('input', function () {
        state.ui.serviceSearchQuery = svcSearchEl.value;
        var resBox = document.getElementById('svcDirResults');
        if (resBox) resBox.innerHTML = renderCircularDirectoryResultsHtml();
        persist();
      });
    }

    document.querySelectorAll('[data-cand-note]').forEach(function (el) {
      el.addEventListener('input', function () {
        var cid = el.getAttribute('data-cand-note');
        var cand = ensureServiceCandidates().find(function (c) { return c.serviceId === cid; });
        if (cand) {
          cand.inquiryNote = el.value;
          cand.note = el.value;
          cand.planStatus = 'planned';
          cand.countsAsCompletedOutcome = false;
          persist();
        }
      });
    });
  }

  function syncLaterStatusToEvent(item) {
    if (!item || !item.eventId) return;
    var ev = findEvent(item.eventId);
    if (!ev) return;
    if (!ev.followUp) {
      ev.followUp = {
        invited: true,
        invitedAt: item.savedAt || new Date().toISOString(),
        reviewWindowDays: item.reviewWindowDays || 7,
        dueDate: item.reviewDate || Store.addDaysStr(7),
        status: 'pending'
      };
    }
    if (item.status === 'used_alternative') {
      ev.followUp.status = 'responded';
      ev.followUp.respondedAt = new Date().toISOString();
      ev.followUp.outcome = 'adopted_alternative';
      ev.followUp.alternativeAction = item.alternativeAction || '';
      ev.followUp.evidenceLayer = 'self_report';
      ev.hasFeasibleAlternative = true;
      syncInventoryHoldingForEvent(item.eventId, 'adopted_alternative');
    } else if (item.status === 'not_bought') {
      ev.followUp.status = 'responded';
      ev.followUp.respondedAt = new Date().toISOString();
      ev.followUp.outcome = 'not_bought';
      ev.followUp.alternativeAction = null;
      ev.followUp.evidenceLayer = 'self_report';
      syncInventoryHoldingForEvent(item.eventId, 'not_bought');
    } else if (item.status === 'bought') {
      ev.followUp.outcome = 'bought';
      syncInventoryHoldingForEvent(item.eventId, 'bought');
    } else if (item.status === 'no_reply') {
      ev.followUp.status = 'no_reply';
    } else {
      ev.followUp.status = 'pending';
    }
  }

  function startSampleAssessment(sampleProd) {
    var clone = deepClone(sampleProd);
    var evId = 'EVT-SAMPLE-' + Date.now();
    state.draft = Store.createEmptyDraft();
    state.draft.eventId = evId;
    state.draft.isSample = true;
    state.draft.product = clone;
    state.draft.formInput = {
      name: clone.model,
      brand: clone.brand,
      model: clone.model,
      spec: clone.spec || '',
      price: clone.price !== null && clone.price !== undefined ? String(clone.price) : '',
      category: clone.category || '生活日用',
      url: '',
      imageDataUrl: '',
      imageFileName: '',
      modelConfirmed: Boolean(clone.modelConfirmed && !clone.modelMismatch)
    };
    state.draft.selectedModules = deepClone(clone.defaultModules || []);
    state.draft.step = clone.modelConfirmed && !clone.modelMismatch ? 2 : 1;

    upsertEvent({
      eventId: evId,
      isSample: true,
      category: clone.category,
      productSnapshot: deepClone(clone),
      modulesUsed: deepClone(state.draft.selectedModules),
      status: 'started'
    });
    var saveRes = persist();
    showSuccessIfSaved(saveRes, clone.modelConfirmed
      ? '已載入虛構示例商品（演練模式，不計入個人統計）。'
      : '已載入虛構例外示例：此商品型號尚未確認，請先選擇或修正型號。');
    renderAll({ focusSelector: '#workspaceMain' });
  }

  function handleStep1Confirm() {
    var f = state.draft.formInput;
    var parsed = Engine.parseQuickProductInput(f.model, f.url, Boolean(f.imageDataUrl));
    if (!parsed.ok) {
      showNotice(parsed.error, 'warn');
      renderAll({ focusSelector: '#inputProdModel' });
      return;
    }

    if (state.draft.product && state.draft.product.modelMismatch && !f.modelConfirmed) {
      showNotice('此商品尚有型號錯配警示，請先選擇正確型號或勾選「本人已核對商品型號、規格與價格」。', 'danger');
      renderAll({ focusSelector: '#confirmModelCheck' });
      return;
    }

    var finalModel = parsed.modelName || parsed.displayLabel;
    var urlStr = parsed.safeUrl || '';
    if (urlStr) f.url = urlStr;
    var isExplicitlyNamed = parsed.hasExplicitModel;
    f.modelConfirmed = Boolean(isExplicitlyNamed);

    var priceVal = f.price !== '' && f.price !== null && f.price !== undefined ? Number(f.price) : null;
    if (!state.draft.product) {
      state.draft.product = {
        id: 'prod-real-' + Date.now(),
        isSample: false,
        entryMode: parsed.entryMode,
        category: f.category || '生活日用',
        brand: String(f.brand || '').trim(),
        model: finalModel,
        spec: String(f.spec || '').trim(),
        price: priceVal,
        url: urlStr,
        imageDataUrl: f.imageDataUrl || '',
        imageAttached: Boolean(f.imageDataUrl),
        ocrVerified: false,
        modelConfirmed: isExplicitlyNamed,
        modelMismatch: false,
        pros: [],
        cons: [],
        missingInfo: [
          parsed.entryMode === 'photo_only'
            ? '以圖片快速開始（本機未啟用 OCR，確切型號與價格選填待補）'
            : parsed.entryMode === 'url_only'
              ? '已保留商品連結（本機未連線抓取原網頁，確切型號與價格選填待補）'
              : '本機未連線外部即時檢索，可於下一步補充附網址之來源筆記或現場觀察'
        ],
        facts: [],
        conflicts: [],
        reviews: [],
        reviewMeta: {
          scope: '本機手動紀錄（無外部即時爬蟲）',
          timeWindow: Store.todayStr(),
          sampleDefined: false,
          minSampleForRatio: 10
        }
      };
    } else {
      state.draft.product.entryMode = parsed.entryMode;
      state.draft.product.brand = String(f.brand || '').trim();
      state.draft.product.model = finalModel;
      state.draft.product.spec = String(f.spec || '').trim();
      state.draft.product.category = f.category || '生活日用';
      state.draft.product.price = priceVal;
      state.draft.product.url = urlStr;
      state.draft.product.imageDataUrl = f.imageDataUrl || '';
      state.draft.product.imageAttached = Boolean(f.imageDataUrl);
      state.draft.product.modelConfirmed = isExplicitlyNamed;
      state.draft.product.modelMismatch = false;
    }

    if (!state.draft.eventId) {
      state.draft.eventId = 'EVT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    }

    upsertEvent({
      eventId: state.draft.eventId,
      isSample: Boolean(state.draft.isSample),
      shoppingMode: state.shoppingMode,
      weakNetwork: isWeakNetworkActive(),
      category: state.draft.product.category,
      productSnapshot: deepClone(state.draft.product),
      modulesUsed: deepClone(state.draft.selectedModules),
      assistData: deepClone(ensureDraftAssist()),
      selectedBActivities: ensureDraftAssist().B.selectedActivities.slice(),
      status: 'started'
    });

    addLog('本人自述', '確認商品資訊：' + [state.draft.product.brand, state.draft.product.model].filter(Boolean).join(' '), state.draft.eventId);

    state.draft.step = (state.shoppingMode === 'instore' || isWeakNetworkActive()) ? 3 : 2;
    state.draft.assessment = null;
    showNotice('');
    persist();
    renderAll({ focusSelector: '#workspaceMain' });
  }

  function handleQuickDeferFromB() {
    var d = state.draft;
    if (!d.product) return;
    var ad = ensureDraftAssist();
    if (!d.eventId) {
      d.eventId = 'EVT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    }
    var nowIso = new Date().toISOString();
    var prodTitle = [d.product.brand, d.product.model || d.product.name].filter(Boolean).join(' ').trim() || '未命名商品';
    var deferDate = d.coolingDraftDate || Store.addDaysStr(7);
    var todayParts = Store.todayStr().split('-');
    var defParts = deferDate.split('-');
    var deferDays = 7;
    if (defParts.length === 3 && todayParts.length === 3) {
      var diff = Math.round((Date.UTC(+defParts[0], +defParts[1] - 1, +defParts[2]) - Date.UTC(+todayParts[0], +todayParts[1] - 1, +todayParts[2])) / 86400000);
      deferDays = Math.max(1, diff || 7);
    }
    var bPlan = Assist.evaluateMoodPlan(ad.B, Data.NON_SHOPPING_ACTIVITIES);
    var combinedNote = ad.B.plannedPauseNote.trim() || d.coolingDraftNote || '';
    if (!combinedNote && bPlan.plannedActivities.length > 0) {
      combinedNote = '情緒性購物先暫緩（計畫試試：' + bPlan.plannedActivities.join('、') + '；尚未驗證執行）';
    }

    var matchingInv = getMatchingInventory(d.product);
    var alts = getAlternativesForCategory(d.product.category);
    var hasAlt = matchingInv.length > 0 || alts.length > 0;

    var followUpObj = {
      invited: true,
      invitedAt: nowIso,
      reviewWindowDays: deferDays,
      dueDate: deferDate,
      status: 'pending',
      respondedAt: null,
      outcome: null, // 計畫未驗證執行，絕不預填為 adopted_alternative
      alternativeAction: null,
      matchesPurpose: null,
      actualUsage: null,
      idleReason: '',
      evidenceLayer: 'self_report',
      userNote: combinedNote
    };

    var existingLater = state.laterList.find(function (x) { return x.eventId === d.eventId; });
    if (existingLater) {
      existingLater.reviewDate = deferDate;
      existingLater.reviewWindowDays = deferDays;
      existingLater.userNote = combinedNote;
      existingLater.answers = deepClone(d.answers);
      existingLater.modulesUsed = deepClone(d.selectedModules);
      existingLater.assistData = deepClone(ad);
      existingLater.selectedBActivities = ad.B.selectedActivities.slice();
      existingLater.status = 'still_evaluating';
    } else {
      state.laterList.unshift({
        id: 'LAT-' + Date.now(),
        eventId: d.eventId,
        isSample: Boolean(d.isSample),
        productSnapshot: deepClone(d.product),
        category: d.product.category || '生活日用',
        productName: prodTitle,
        price: d.product.price,
        savedAt: nowIso,
        reviewDate: deferDate,
        reviewWindowDays: deferDays,
        modulesUsed: deepClone(d.selectedModules),
        answers: deepClone(d.answers),
        assistData: deepClone(ad),
        selectedBActivities: ad.B.selectedActivities.slice(),
        hasFeasibleAlternative: hasAlt,
        status: 'still_evaluating',
        alternativeAction: '',
        userNote: combinedNote
      });
    }

    upsertEvent({
      eventId: d.eventId,
      isSample: Boolean(d.isSample),
      shoppingMode: state.shoppingMode,
      weakNetwork: isWeakNetworkActive(),
      category: d.product.category || '生活日用',
      productSnapshot: deepClone(d.product),
      modulesUsed: deepClone(d.selectedModules),
      assistData: deepClone(ad),
      selectedBActivities: ad.B.selectedActivities.slice(),
      hasFeasibleAlternative: hasAlt,
      decision: 'defer',
      decidedAt: nowIso,
      followUp: followUpObj
    });

    var prevLedgerB = deepClone(ensurePointsLedger());
    var awardB = Phase2.awardPointsForEvent(ensurePointsLedger(), findEvent(d.eventId), 'decide', nowIso);
    if (awardB.awarded) state.pointsLedger = awardB.ledger;

    addLog('系統操作', '從情緒性購物模組一鍵暫存「' + prodTitle + '」至稍後想想（計畫尚未驗證執行，不計入成果）', d.eventId);
    state.activeTab = 'later';
    var qdRes = persist();
    if (!qdRes.ok) {
      state.pointsLedger = prevLedgerB;
    }
    showSuccessIfSaved(qdRes, '已暫存至「稍後想想」（舒緩計畫尚未執行，不算成果；隨時可沿用重評）' + (awardB.awarded ? '，獲得 +5 可花點數。' : '。'));
    renderAll({ focusSelector: '#workspaceMain' });
  }

  function handleGenerateAssessment() {
    var d = state.draft;
    if (!d.product) return;

    var curAssist = ensureDraftAssist();
    var matchingInv = getMatchingInventory(d.product);
    var alts = getAlternativesForCategory(d.product.category);
    var asm = Adapter.getAdapter().summarizeAssessment(Engine, {
      product: d.product,
      selectedModules: d.selectedModules,
      answers: d.answers,
      assistData: curAssist,
      selectedBActivities: curAssist.B.selectedActivities,
      activityCatalog: Data.NON_SHOPPING_ACTIVITIES,
      inventoryItems: matchingInv,
      alternatives: alts,
      needsProfile: state.needsProfile,
      weakNetwork: isWeakNetworkActive()
    });

    d.assessment = asm;
    d.step = 4;

    if (!d.eventId) {
      d.eventId = 'EVT-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    }

    upsertEvent({
      eventId: d.eventId,
      isSample: Boolean(d.isSample),
      shoppingMode: state.shoppingMode,
      weakNetwork: isWeakNetworkActive(),
      category: d.product.category,
      productSnapshot: deepClone(d.product),
      modulesUsed: deepClone(d.selectedModules),
      assistData: deepClone(curAssist),
      selectedBActivities: curAssist.B.selectedActivities.slice(),
      status: 'completed',
      hasSkippedFields: asm.checklistSummary.skippedCount > 0,
      hasSourceGap: Boolean(asm.sourceAudit.hasSourceGap),
      hasFeasibleAlternative: Boolean(asm.hasFeasibleAlternative)
    });

    var prevLedgerAssess = deepClone(ensurePointsLedger());
    var awardAssess = Phase2.awardPointsForEvent(ensurePointsLedger(), findEvent(d.eventId), 'assess');
    if (awardAssess.awarded) {
      state.pointsLedger = awardAssess.ledger;
    }

    addLog('系統操作', '完成單一整合評估：' + asm.productName + '（情境：' + (d.selectedModules.join('+') || '一般檢核') + '）', d.eventId);
    playGentleToneIfAllowed();
    var genSave = persist();
    if (!genSave.ok) {
      state.pointsLedger = prevLedgerAssess;
    } else if (awardAssess.awarded) {
      showNotice('已完成分析，獲得 +5 可花點數（目前餘額 ' + state.pointsLedger.balance + ' 點）。', 'info');
    }
    renderAll({ focusSelector: '#workspaceMain' });
  }

  function handleDecision(dec) {
    var d = state.draft;
    if (!d.assessment || !d.product) return;

    var noteEl = document.getElementById('coolingDraftNote');
    var dateEl = document.getElementById('coolingDraftDate');
    var fuEl = document.getElementById('purchaseFollowUpDays');
    var addInvEl = document.getElementById('purchaseAddToInvCheck');
    if (noteEl) d.coolingDraftNote = noteEl.value;
    if (dateEl) d.coolingDraftDate = dateEl.value;
    if (fuEl) d.purchaseFollowUpDays = parseInt(fuEl.value, 10) || 30;
    if (addInvEl) d.purchaseAddToInventory = addInvEl.checked;

    d.assessment.userDecision = dec;
    var ev = findEvent(d.eventId);
    var prodTitle = [d.product.brand, d.product.model || d.product.name].filter(Boolean).join(' ').trim();

    if (ev && !ev.petRewarded && !d.isSample) {
      ev.petRewarded = true;
      state.pet.thoughtCount += 1;
      state.pet.recordPoints += 15;
    }

    var nowIso = new Date().toISOString();
    var followUpObj = null;

    if (dec === 'buy') {
      var winDays = Number(d.purchaseFollowUpDays) || 30;
      var dueDate = Store.addDaysStr(winDays);
      followUpObj = {
        invited: true,
        invitedAt: nowIso,
        reviewWindowDays: winDays,
        dueDate: dueDate,
        status: 'pending',
        respondedAt: null,
        outcome: null, // 不預填實際結果，待本人自願回報
        alternativeAction: null,
        matchesPurpose: null,
        actualUsage: null,
        idleReason: '',
        evidenceLayer: 'self_report',
        userNote: d.coolingDraftNote || ''
      };
      if (d.purchaseAddToInventory && !d.isSample) {
        var existingInv = state.inventory.find(function (x) { return x.linkedEventId === d.eventId; });
        if (existingInv) {
          existingInv.holdingStatus = 'active';
        } else {
          var purposeVal = (d.answers.purpose && d.answers.purpose.status === 'answered')
            ? d.answers.purpose.value
            : '已通過購前評估之日常使用';
          state.inventory.unshift({
            id: 'INV-' + Date.now(),
            linkedEventId: d.eventId,
            holdingStatus: 'active',
            isSample: false,
            name: prodTitle,
            category: d.product.category || '生活日用',
            purpose: purposeVal,
            quantity: '1 件',
            condition: '新購入',
            acquiredDate: Store.todayStr(),
            plan: d.coolingDraftNote || '於 ' + dueDate + ' 自願回顧實際使用與用途相符度',
            evidenceTag: '本人自述',
            followUpConfig: { enabled: true, reviewWindowDays: winDays, dueDate: dueDate },
            usageReview: null,
            actionLogs: []
          });
        }
      }
      addLog('系統操作', '自主決定購買「' + prodTitle + '」（已安排 ' + winDays + ' 天自願使用回顧）', d.eventId);
      var linkedLaterBuy = state.laterList.find(function (x) { return x.eventId === d.eventId; });
      if (linkedLaterBuy) {
        linkedLaterBuy.status = 'bought';
        if (d.coolingDraftNote) linkedLaterBuy.userNote = d.coolingDraftNote;
      }
    } else if (dec === 'defer') {
      var deferDate = d.coolingDraftDate || Store.addDaysStr(7);
      var todayParts = Store.todayStr().split('-');
      var defParts = deferDate.split('-');
      var deferDays = 7;
      if (defParts.length === 3 && todayParts.length === 3) {
        var diff = Math.round((Date.UTC(+defParts[0], +defParts[1] - 1, +defParts[2]) - Date.UTC(+todayParts[0], +todayParts[1] - 1, +todayParts[2])) / 86400000);
        deferDays = Math.max(1, diff || 7);
      }
      followUpObj = {
        invited: true,
        invitedAt: nowIso,
        reviewWindowDays: deferDays,
        dueDate: deferDate,
        status: 'pending',
        respondedAt: null,
        outcome: null,
        alternativeAction: null,
        matchesPurpose: null,
        actualUsage: null,
        idleReason: '',
        evidenceLayer: 'self_report',
        userNote: d.coolingDraftNote || ''
      };
      var existingLater = state.laterList.find(function (x) { return x.eventId === d.eventId; });
      var deferAssist = deepClone(ensureDraftAssist());
      if (existingLater) {
        existingLater.reviewDate = deferDate;
        existingLater.reviewWindowDays = deferDays;
        existingLater.userNote = d.coolingDraftNote || '';
        existingLater.answers = deepClone(d.answers);
        existingLater.modulesUsed = deepClone(d.selectedModules);
        existingLater.assistData = deferAssist;
        existingLater.selectedBActivities = deferAssist.B.selectedActivities.slice();
        existingLater.status = 'still_evaluating';
      } else {
        state.laterList.unshift({
          id: 'LAT-' + Date.now(),
          eventId: d.eventId,
          isSample: Boolean(d.isSample),
          productSnapshot: deepClone(d.product),
          category: d.product.category || '生活日用',
          productName: prodTitle,
          price: d.product.price,
          savedAt: nowIso,
          reviewDate: deferDate,
          reviewWindowDays: deferDays,
          modulesUsed: deepClone(d.selectedModules),
          answers: deepClone(d.answers),
          assistData: deferAssist,
          selectedBActivities: deferAssist.B.selectedActivities.slice(),
          hasFeasibleAlternative: Boolean(d.assessment.hasFeasibleAlternative),
          status: 'still_evaluating',
          alternativeAction: '',
          userNote: d.coolingDraftNote || ''
        });
      }
      addLog('系統操作', '自主決定暫緩「' + prodTitle + '」並加入稍後想想（回顧日：' + deferDate + '）', d.eventId);
      syncInventoryHoldingForEvent(d.eventId, 'not_bought');
    } else {
      addLog('系統操作', '自主決定放棄購買「' + prodTitle + '」', d.eventId);
      var linkedLaterAbandon = state.laterList.find(function (x) { return x.eventId === d.eventId; });
      if (linkedLaterAbandon) {
        linkedLaterAbandon.status = 'not_bought';
      }
      syncInventoryHoldingForEvent(d.eventId, 'not_bought');
    }

    var decAssist = deepClone(ensureDraftAssist());
    upsertEvent({
      eventId: d.eventId,
      decision: dec,
      decidedAt: nowIso,
      assistData: decAssist,
      selectedBActivities: decAssist.B.selectedActivities.slice(),
      followUp: followUpObj || (ev ? ev.followUp : null)
    });

    var prevLedgerDec = deepClone(ensurePointsLedger());
    var awardDec = Phase2.awardPointsForEvent(ensurePointsLedger(), findEvent(d.eventId), 'decide', nowIso);
    if (awardDec.awarded) {
      state.pointsLedger = awardDec.ledger;
    }

    playGentleToneIfAllowed();
    var decSave = persist();
    if (!decSave.ok) {
      state.pointsLedger = prevLedgerDec;
    } else if (awardDec.awarded) {
      showNotice('已記錄你的自主決定，獲得 +5 可花點數（目前餘額 ' + state.pointsLedger.balance + ' 點）。', 'info');
    }
    renderAll();
  }

  function syncProfileInputsFromDom() {
    var ctx = document.getElementById('profLifeContexts');
    var bmin = document.getElementById('profBudgetMin');
    var bmax = document.getElementById('profBudgetMax');
    var intv = document.getElementById('profIntervention');
    var note = document.getElementById('profNotes');
    if (ctx) state.needsProfile.lifeContexts = ctx.value.trim();
    if (bmin) state.needsProfile.budgetRangeMin = bmin.value.trim();
    if (bmax) state.needsProfile.budgetRangeMax = bmax.value.trim();
    if (intv) state.needsProfile.interventionLevel = intv.value;
    if (note) state.needsProfile.notes = note.value.trim();
  }

  /* ===========================================================
   * Global Click & Keyboard Handling
   * =========================================================== */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (runtimeUiOpen.petExpanded) {
        runtimeUiOpen.petExpanded = false;
        runtimeUiOpen.petInlineMsg = null;
        renderPetSidebar();
        restoreFocusDescriptor(null, '#petDockToggle');
      } else if (state.ui.showDisplayPanel) {
        state.ui.showDisplayPanel = false;
        renderAll({ focusSelector: '#displayPrefsBtn' });
      } else if (state.ui.confirmClearOpen) {
        state.ui.confirmClearOpen = false;
        state.ui.clearConfirmInput = '';
        renderAll({ focusSelector: '[data-action="open-clear-confirm"]' });
      }
      return;
    }

    var tabEl = e.target && e.target.closest ? e.target.closest('[role="tab"][data-action="set-review-subtab"]') : null;
    if (tabEl) {
      var tabOrder = ['report', 'analysis', 'followups', 'tasks', 'packaging', 'profile', 'plans', 'settings'];
      var curSub = tabEl.getAttribute('data-sub');
      var curIdx = tabOrder.indexOf(curSub);
      var nextIdx = curIdx;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        nextIdx = (curIdx + 1) % tabOrder.length;
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        nextIdx = (curIdx - 1 + tabOrder.length) % tabOrder.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = tabOrder.length - 1;
      }
      if (nextIdx !== curIdx && nextIdx >= 0) {
        e.preventDefault();
        var nextSub = tabOrder[nextIdx];
        state.reviewSubTab = nextSub;
        persist();
        renderAll({ focusSelector: '#reviewTab_' + nextSub });
      }
    }
  });

  document.addEventListener('click', function (e) {
    var navBtn = e.target.closest('.nav-btn');
    if (navBtn) {
      state.activeTab = navBtn.getAttribute('data-tab');
      showNotice('');
      persist();
      renderAll();
      return;
    }

    var btn = e.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');

    if (action === 'toggle-display-panel') {
      state.ui.showDisplayPanel = !state.ui.showDisplayPanel;
      renderAll({ focusSelector: '#displayPrefsBtn' });
    } else if (action === 'close-display-panel') {
      state.ui.showDisplayPanel = false;
      renderAll({ focusSelector: '#displayPrefsBtn' });
    } else if (action === 'set-pref') {
      var pKey = btn.getAttribute('data-pref-key');
      var pVal = btn.getAttribute('data-pref-val');
      state.preferences[pKey] = pVal;
      state.preferences = Store.sanitizePreferences(state.preferences);
      applyDisplayPreferences();
      var prefSave = persist();
      if (prefSave.ok) announceStatus('已套用並保存顯示偏好設定');
      renderAll();
    } else if (action === 'toggle-pref-bool') {
      var bKey = btn.getAttribute('data-pref-key');
      state.preferences[bKey] = !state.preferences[bKey];
      if (bKey === 'simpleMode') runtimeUiOpen.simpleStep3Full = false;
      state.preferences = Store.sanitizePreferences(state.preferences);
      applyDisplayPreferences();
      var bSave = persist();
      if (bSave.ok) announceStatus('已更新無障礙／顯示開關設定');
      renderAll();
    } else if (action === 'toggle-simple-mode') {
      state.preferences.simpleMode = !state.preferences.simpleMode;
      runtimeUiOpen.simpleStep3Full = false;
      state.preferences = Store.sanitizePreferences(state.preferences);
      applyDisplayPreferences();
      var smSave = persist();
      if (smSave.ok) announceStatus(state.preferences.simpleMode ? '已開啟簡易模式（進階內容改為可展開收納，不隱藏資料）' : '已切回完整模式');
      renderAll();
    } else if (action === 'toggle-simple-step3-full') {
      runtimeUiOpen.simpleStep3Full = !runtimeUiOpen.simpleStep3Full;
      renderAll();
    } else if (action === 'test-sound-tone') {
      playGentleToneIfAllowed(true);
    } else if (action === 'retry-save') {
      var retryRes = persist();
      showSuccessIfSaved(retryRes, '已成功保存目前變更至本機儲存空間。');
      renderAll();
    } else if (action === 'remove-image-and-retry-save') {
      if (state.draft.formInput.imageDataUrl) {
        state.draft.formInput.imageDataUrl = '';
        state.draft.formInput.imageFileName = '';
        if (state.draft.product) {
          state.draft.product.imageDataUrl = '';
          state.draft.product.imageAttached = false;
        }
      } else if (state.inventoryDraft && state.inventoryDraft.photoDataUrl) {
        state.inventoryDraft.photoDataUrl = '';
        state.inventoryDraft.photoFileName = '';
      }
      var afterImgRes = persist();
      showSuccessIfSaved(afterImgRes, '已依你的操作移除草稿圖片並成功保存紀錄。');
      renderAll();
    } else if (action === 'dismiss-notice') {
      showNotice('');
      renderAll();
    } else if (action === 'goto-tab') {
      state.activeTab = btn.getAttribute('data-tab');
      var openSub = btn.getAttribute('data-open-sub');
      if (openSub && state.activeTab === 'review') {
        state.reviewSubTab = openSub;
      }
      showNotice('');
      persist();
      renderAll({ focusSelector: '#workspaceMain' });
    } else if (action === 'open-profile-editor') {
      state.ui.showProfileEditor = true;
      persist();
      renderAll({ focusSelector: '#profLifeContexts' });
    } else if (action === 'close-profile-editor') {
      state.ui.showProfileEditor = false;
      persist();
      renderAll();
    } else if (action === 'skip-profile') {
      state.needsProfile.status = 'skipped';
      state.ui.showProfileEditor = false;
      addLog('系統操作', '略過首次生活需要資料庫建立（之後隨時可補建）');
      persist();
      renderAll();
    } else if (action === 'toggle-profile-purpose') {
      var purp = btn.getAttribute('data-purpose');
      var list = state.needsProfile.commonPurposes;
      var pIdx = list.indexOf(purp);
      if (pIdx === -1) list.push(purp);
      else list.splice(pIdx, 1);
      syncProfileInputsFromDom();
      persist();
      renderAll();
    } else if (action === 'save-profile') {
      syncProfileInputsFromDom();
      state.needsProfile.status = 'saved';
      state.needsProfile.updatedAt = new Date().toISOString();
      state.ui.showProfileEditor = false;
      addLog('本人自述', '儲存個人生活需要資料庫（本機保存）');
      var spRes = persist();
      showSuccessIfSaved(spRes, '已儲存你的生活需要資料庫，之後隨時可修改或刪除。');
      renderAll();
    } else if (action === 'delete-profile') {
      state.needsProfile = {
        status: 'skipped',
        updatedAt: null,
        lifeContexts: '',
        commonPurposes: [],
        budgetRangeMin: '',
        budgetRangeMax: '',
        interventionLevel: 'standard',
        notes: ''
      };
      state.ui.showProfileEditor = false;
      addLog('系統操作', '已刪除本機生活需要資料庫');
      var dpRes = persist();
      showSuccessIfSaved(dpRes, '已刪除你的生活需要資料庫。');
      renderAll();
    } else if (action === 'set-shopping-mode') {
      state.shoppingMode = btn.getAttribute('data-mode');
      state.instoreExpandAllFields = false;
      persist();
      renderAll();
    } else if (action === 'toggle-weak-network') {
      state.weakNetworkMode = !state.weakNetworkMode;
      persist();
      renderAll();
    } else if (action === 'toggle-instore-expand') {
      state.instoreExpandAllFields = !state.instoreExpandAllFields;
      persist();
      renderAll();
    } else if (action === 'pick-sample') {
      var sid = btn.getAttribute('data-id');
      var sample = Data.SAMPLE_PRODUCTS.find(function (x) { return x.id === sid; });
      if (sample) startSampleAssessment(sample);
    } else if (action === 'start-fresh-real') {
      state.draft = Store.createEmptyDraft();
      runtimeUiOpen.step1Scenario = false;
      runtimeUiOpen.step3Assist = false;
      state.activeTab = 'assess';
      var frRes = persist();
      showSuccessIfSaved(frRes, '已開啟新的真實商品評估。');
      renderAll({ focusSelector: '#inputProdModel' });
    } else if (action === 'toggle-photo-mask') {
      state.ui.showPhotoMaskTool = !state.ui.showPhotoMaskTool;
      renderAll();
    } else if (action === 'clear-photo-mask-points') {
      state.ui.photoMaskPoints = [];
      drawProductMaskCanvas();
    } else if (action === 'remove-product-image') {
      state.draft.formInput.imageDataUrl = '';
      state.draft.formInput.imageFileName = '';
      state.ui.photoMaskPoints = [];
      state.ui.showPhotoMaskTool = false;
      if (state.draft.product) {
        state.draft.product.imageDataUrl = '';
        state.draft.product.imageAttached = false;
      }
      persist();
      renderAll();
    } else if (action === 'confirm-alt-model') {
      var newModel = btn.getAttribute('data-model');
      state.draft.formInput.model = newModel;
      state.draft.formInput.modelConfirmed = true;
      if (state.draft.product) {
        state.draft.product.model = newModel;
        state.draft.product.modelConfirmed = true;
        state.draft.product.modelMismatch = false;
      }
      addLog('本人自述', '修正並確認商品型號為：' + newModel, state.draft.eventId);
      var amRes = persist();
      showSuccessIfSaved(amRes, '已修正並確認型號：' + newModel);
      renderAll();
    } else if (action === 'manual-confirm-model') {
      state.draft.formInput.modelConfirmed = true;
      if (state.draft.product) {
        state.draft.product.modelConfirmed = true;
        state.draft.product.modelMismatch = false;
      }
      addLog('本人自述', '手動核對並確認商品型號', state.draft.eventId);
      var mcRes = persist();
      showSuccessIfSaved(mcRes, '已完成型號人工確認，可進入下一步。');
      renderAll();
    } else if (action === 'confirm-step1-next') {
      handleStep1Confirm();
    } else if (action === 'goto-step') {
      var step = parseInt(btn.getAttribute('data-step'), 10);
      if (step > 1 && !state.draft.product) return;
      state.draft.step = step;
      if (step === 4 && !state.draft.assessment) {
        handleGenerateAssessment();
        return;
      }
      persist();
      renderAll({ focusSelector: '#workspaceMain' });
    } else if (action === 'add-manual-source') {
      var textEl = document.getElementById('srcFactText');
      var nameEl = document.getElementById('srcName');
      var urlEl = document.getElementById('srcUrl');
      var pubEl = document.getElementById('srcPublishedDate');
      var chkEl = document.getElementById('srcCheckedDate');
      var exEl = document.getElementById('srcExcerpt');
      var brkEl = document.getElementById('srcMarkedBroken');
      var unvEl = document.getElementById('srcMarkedUnverifiable');

      var txt = textEl ? textEl.value.trim() : '';
      var sname = nameEl ? nameEl.value.trim() : '';
      var surl = urlEl ? urlEl.value.trim() : '';
      var spub = pubEl ? pubEl.value.trim() : '';
      var schk = (chkEl && chkEl.value) ? chkEl.value : Store.todayStr();
      var sex = exEl ? exEl.value.trim() : '';
      var isBroken = Boolean(brkEl && brkEl.checked);
      var isUnverif = Boolean(unvEl && unvEl.checked);

      if (!txt || !sname || (!sex && !isBroken && !isUnverif)) {
        showNotice('請填入「規格或資訊摘要」、「來源名稱」與「原文／標示摘錄」。', 'warn');
        renderAll({ focusSelector: '#srcFactText' });
        return;
      }

      var safeUrl = '';
      if (surl) {
        var uCheck = Engine.validateSafeHttpUrl(surl);
        if (!uCheck.valid) {
          showNotice('來源網址不安全或格式無效（' + uCheck.reason + '）。已拒絕儲存，請改用 http:// 或 https://，或留空改記為現場觀察。', 'danger');
          renderAll({ focusSelector: '#srcUrl' });
          return;
        }
        safeUrl = uCheck.normalized;
      }

      state.draft.product.facts = state.draft.product.facts || [];
      state.draft.product.facts.push({
        text: txt,
        sourceName: sname,
        sourceUrl: safeUrl,
        publishedDate: spub,
        checkedDate: schk,
        excerpt: sex,
        entryKind: safeUrl ? 'online_source' : 'instore_observation',
        markedBroken: isBroken,
        markedUnverifiable: isUnverif
      });
      state.draft.assessment = null;
      addLog(safeUrl ? '可佐證備註' : '本人自述',
        (safeUrl ? '補充附網址來源筆記（未連線核驗）：' : '記錄現場觀察（缺網址）：') + sname + '（查閱日 ' + schk + '）',
        state.draft.eventId);
      var srcRes = persist();
      showSuccessIfSaved(srcRes, safeUrl
        ? '已加入來源筆記（未連線核驗，請自行點開核對）。'
        : '已加入現場觀察（無公開網址，仍可繼續評估）。');
      renderAll();
    } else if (action === 'toggle-module') {
      var mod = btn.getAttribute('data-mod');
      var arr = state.draft.selectedModules;
      var mIdx = arr.indexOf(mod);
      if (mIdx === -1) arr.push(mod);
      else arr.splice(mIdx, 1);
      state.draft.selectedModules = Engine.normalizeModules(arr);
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'select-all-modules') {
      state.draft.selectedModules = deepClone(Engine.MODULE_IDS);
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'clear-all-modules') {
      state.draft.selectedModules = [];
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'prefill-existing-inv') {
      var matches = getMatchingInventory(state.draft.product);
      var joined = matches.map(function (m) {
        return m.name + (m.spec ? ' ' + m.spec : '') + '（用途：' + (m.purpose || '未填') + '，餘量：' + (m.quantity || '1件') + '）';
      }).join('；');
      state.draft.answers.existingSimilar = { status: 'answered', value: joined };
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'prefill-profile-budget') {
      var bVal = btn.getAttribute('data-budget');
      state.draft.answers.budget = { status: 'answered', value: bVal };
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'set-field-status') {
      var fid = btn.getAttribute('data-field');
      var targetStatus = btn.getAttribute('data-status');
      var cur = state.draft.answers[fid];
      if (cur && cur.status === targetStatus) {
        state.draft.answers[fid] = { status: 'unanswered', value: '' };
      } else {
        state.draft.answers[fid] = { status: targetStatus, value: '' };
      }
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'clear-field') {
      var cfid = btn.getAttribute('data-field');
      delete state.draft.answers[cfid];
      state.draft.assessment = null;
      persist();
      renderAll();
    } else if (action === 'exit-assessment') {
      if (state.draft.eventId) {
        var existingEv = findEvent(state.draft.eventId);
        if (existingEv && existingEv.status !== 'completed') {
          existingEv.status = 'exited_early';
        }
        addLog('系統操作', '使用者主動退出本次評估', state.draft.eventId);
      }
      state.draft = Store.createEmptyDraft();
      runtimeUiOpen.step1Scenario = false;
      runtimeUiOpen.step3Assist = false;
      var exRes = persist();
      showSuccessIfSaved(exRes, '已退出本次評估；不會給予任何催促或負面回饋。');
      renderAll({ focusSelector: '#workspaceMain' });
    } else if (action === 'quick-defer-from-b') {
      handleQuickDeferFromB();
    } else if (action === 'generate-assessment') {
      handleGenerateAssessment();
    } else if (action === 'decide') {
      handleDecision(btn.getAttribute('data-decision'));
    } else if (action === 'add-manual-later') {
      var lName = document.getElementById('newLaterName');
      var lCat = document.getElementById('newLaterCat');
      var lPrice = document.getElementById('newLaterPrice');
      var lDate = document.getElementById('newLaterDate');
      var lNote = document.getElementById('newLaterNote');
      var nameStr = lName ? lName.value.trim() : '';
      if (!nameStr) {
        showNotice('請輸入想暫存的商品名稱。', 'warn');
        renderAll({ focusSelector: '#newLaterName' });
        return;
      }
      var catStr = lCat ? lCat.value : '生活日用';
      var priceNum = lPrice && lPrice.value !== '' ? Number(lPrice.value) : null;
      var revDate = (lDate && lDate.value) || Store.addDaysStr(7);
      var noteStr = lNote ? lNote.value.trim() : '';
      var evId = 'EVT-LATER-' + Date.now();
      var snap = {
        id: 'prod-later-' + Date.now(),
        isSample: false,
        category: catStr,
        brand: '',
        model: nameStr,
        spec: '',
        price: priceNum,
        modelConfirmed: true,
        modelMismatch: false,
        facts: [],
        conflicts: [],
        reviews: []
      };
      var tp = Store.todayStr().split('-');
      var rp = revDate.split('-');
      var days = 7;
      if (rp.length === 3 && tp.length === 3) {
        days = Math.max(1, Math.round((Date.UTC(+rp[0], +rp[1] - 1, +rp[2]) - Date.UTC(+tp[0], +tp[1] - 1, +tp[2])) / 86400000) || 7);
      }
      state.laterList.unshift({
        id: 'LAT-' + Date.now(),
        eventId: evId,
        isSample: false,
        productSnapshot: snap,
        category: catStr,
        productName: nameStr,
        price: priceNum,
        savedAt: new Date().toISOString(),
        reviewDate: revDate,
        reviewWindowDays: days,
        modulesUsed: [],
        answers: {},
        assistData: Assist.createEmptyAssistData(),
        selectedBActivities: [],
        hasFeasibleAlternative: true,
        status: 'still_evaluating',
        alternativeAction: '',
        userNote: noteStr
      });
      upsertEvent({
        eventId: evId,
        type: 'post_purchase_only',
        isSample: false,
        category: catStr,
        productSnapshot: snap,
        status: 'completed',
        decision: 'defer',
        hasFeasibleAlternative: true,
        followUp: {
          invited: true,
          invitedAt: new Date().toISOString(),
          reviewWindowDays: days,
          dueDate: revDate,
          status: 'pending',
          outcome: null
        }
      });
      addLog('本人自述', '手動新增稍後想想項目：' + nameStr, evId);
      var latRes = persist();
      showSuccessIfSaved(latRes, '已新增至「稍後想想」。');
      renderAll();
    } else if (action === 'edit-later') {
      state.ui.editingLaterId = btn.getAttribute('data-id');
      renderAll({ focusSelector: '#editLaterName' });
    } else if (action === 'cancel-later-edit') {
      state.ui.editingLaterId = null;
      renderAll();
    } else if (action === 'save-later-edit') {
      var lid = btn.getAttribute('data-id');
      var lItem = state.laterList.find(function (x) { return x.id === lid; });
      if (lItem) {
        var nEl = document.getElementById('editLaterName');
        var pEl = document.getElementById('editLaterPrice');
        var cEl = document.getElementById('editLaterCat');
        var dEl = document.getElementById('editLaterDate');
        var noEl = document.getElementById('editLaterNote');
        if (nEl && nEl.value.trim()) lItem.productName = nEl.value.trim();
        if (pEl) lItem.price = pEl.value !== '' ? Number(pEl.value) : null;
        if (cEl) lItem.category = cEl.value;
        if (dEl && dEl.value) lItem.reviewDate = dEl.value;
        if (noEl) lItem.userNote = noEl.value.trim();
        if (lItem.productSnapshot) {
          lItem.productSnapshot.model = lItem.productName;
          lItem.productSnapshot.price = lItem.price;
          lItem.productSnapshot.category = lItem.category;
        }
        var evL = findEvent(lItem.eventId);
        if (evL) {
          evL.category = lItem.category;
          if (evL.followUp) evL.followUp.dueDate = lItem.reviewDate;
        }
        addLog('本人自述', '修改稍後想想項目：' + lItem.productName, lItem.eventId);
      }
      state.ui.editingLaterId = null;
      var sleRes = persist();
      showSuccessIfSaved(sleRes, '已更新稍後想想項目。');
      renderAll();
    } else if (action === 'delete-later') {
      var dlid = btn.getAttribute('data-id');
      state.laterList = state.laterList.filter(function (x) { return x.id !== dlid; });
      addLog('系統操作', '自稍後想想移除一筆項目');
      persist();
      renderAll();
    } else if (action === 'reenter-later') {
      var rlid = btn.getAttribute('data-id');
      var rItem = state.laterList.find(function (x) { return x.id === rlid; });
      if (rItem) {
        var snapProd = rItem.productSnapshot ? deepClone(rItem.productSnapshot) : {
          id: 'prod-reenter-' + Date.now(),
          isSample: Boolean(rItem.isSample),
          category: rItem.category || '生活日用',
          brand: '',
          model: rItem.productName,
          spec: '',
          price: rItem.price,
          modelConfirmed: true,
          modelMismatch: false,
          facts: [],
          conflicts: [],
          reviews: []
        };
        state.draft = Store.createEmptyDraft();
        state.draft.eventId = rItem.eventId || ('EVT-' + Date.now());
        state.draft.isSample = Boolean(rItem.isSample);
        state.draft.product = snapProd;
        state.draft.formInput = {
          name: snapProd.model || rItem.productName,
          brand: snapProd.brand || '',
          model: snapProd.model || rItem.productName,
          spec: snapProd.spec || '',
          price: snapProd.price !== null && snapProd.price !== undefined ? String(snapProd.price) : '',
          category: snapProd.category || '生活日用',
          url: snapProd.url || '',
          imageDataUrl: snapProd.imageDataUrl || '',
          imageFileName: '',
          modelConfirmed: true
        };
        var restoredAssist = Assist.sanitizeAssistData(rItem.assistData, rItem.selectedBActivities);
        state.draft.selectedModules = deepClone(rItem.modulesUsed || []);
        state.draft.answers = deepClone(rItem.answers || {});
        state.draft.assistData = restoredAssist;
        state.draft.selectedBActivities = restoredAssist.B.selectedActivities.slice();
        state.draft.coolingDraftDate = rItem.reviewDate || Store.addDaysStr(7);
        state.draft.coolingDraftNote = rItem.userNote || '';
        state.draft.step = 3;
        var activePreview = Assist.buildActiveModuleAssists(state.draft.selectedModules, restoredAssist, {
          activityCatalog: Data.NON_SHOPPING_ACTIVITIES,
          validateSafeHttpUrl: Engine.validateSafeHttpUrl
        });
        runtimeUiOpen.step3Assist = state.draft.selectedModules.some(function (mid) {
          return activePreview.byModule[mid] && activePreview.byModule[mid].hasAnyInput;
        });
        state.activeTab = 'assess';
        addLog('系統操作', '從稍後想想沿用回答重新進入評估：' + rItem.productName, state.draft.eventId);
        var reRes = persist();
        showSuccessIfSaved(reRes, '已沿用原本的商品、回答與工具紀錄，調整後可重新評估。');
        renderAll({ focusSelector: '#workspaceMain' });
      }
    } else if (action === 'later-to-inventory') {
      var ltid = btn.getAttribute('data-id');
      var ltItem = state.laterList.find(function (x) { return x.id === ltid; });
      if (ltItem && !ltItem.isSample) {
        var exists = state.inventory.find(function (x) { return x.linkedEventId && x.linkedEventId === ltItem.eventId; });
        if (exists) {
          exists.holdingStatus = 'active';
        } else {
          var due30 = Store.addDaysStr(30);
          state.inventory.unshift({
            id: 'INV-' + Date.now(),
            linkedEventId: ltItem.eventId,
            holdingStatus: 'active',
            isSample: false,
            name: ltItem.productName,
            category: ltItem.category || '生活日用',
            purpose: (ltItem.answers && ltItem.answers.purpose && ltItem.answers.purpose.value) || '由稍後想想轉入購入',
            quantity: '1 件',
            condition: '新購入',
            acquiredDate: Store.todayStr(),
            plan: ltItem.userNote || '預計 30 天後回顧實際使用頻率',
            evidenceTag: '本人自述',
            followUpConfig: { enabled: true, reviewWindowDays: 30, dueDate: due30 },
            usageReview: null,
            actionLogs: []
          });
        }
        state.activeTab = 'inventory';
        var ltiRes = persist();
        showSuccessIfSaved(ltiRes, '已加入「我的物品」，可於 30 天後自願填寫購後使用回顧。');
        renderAll({ focusSelector: '#workspaceMain' });
      }
    } else if (action === 'remove-inv-draft-photo') {
      syncInventoryDraftFromDom();
      var idrRm = ensureInventoryDraft();
      idrRm.photoDataUrl = '';
      idrRm.photoFileName = '';
      persist();
      renderAll();
    } else if (action === 'reset-inv-draft') {
      state.inventoryDraft = Store.createEmptyInventoryDraft();
      persist();
      renderAll({ focusSelector: '#invNewName' });
    } else if (action === 'remove-edit-inv-photo') {
      runtimeUiOpen.editingInvPhotoTemp = {
        id: state.ui.editingInventoryId,
        photoDataUrl: '',
        photoFileName: ''
      };
      renderAll();
    } else if (action === 'create-inv') {
      var idraftNow = syncInventoryDraftFromDom();
      var invName = String(idraftNow.name || '').trim();
      var invPurpose = String(idraftNow.purpose || '').trim();
      if (!invName) {
        persist();
        showNotice('請填寫物品名稱（其他已填寫內容與照片草稿已保留）。', 'warn');
        renderAll({ focusSelector: '#invNewName' });
        return;
      }
      var validHoldings = { active: true, not_acquired: true, replaced_by_alternative: true, transferred: true };
      var holdingVal = validHoldings[idraftNow.holdingStatus] ? idraftNow.holdingStatus : 'active';
      var fDays = parseInt(idraftNow.followUpDays, 10) || 0;
      var dueD = (holdingVal === 'active' && fDays > 0) ? Store.addDaysStr(fDays) : '';
      var linkedEv = (holdingVal === 'active' && fDays > 0) ? ('EVT-INV-' + Date.now()) : null;
      var catV = idraftNow.category || '生活日用';

      var prevInvArr = state.inventory.slice();
      var prevEventsArr = state.events.slice();
      var prevLogsArr = state.logs.slice();
      var prevInvDraftObj = deepClone(idraftNow);

      state.inventory.unshift({
        id: 'INV-' + Date.now(),
        linkedEventId: linkedEv,
        holdingStatus: holdingVal,
        isSample: false,
        name: invName,
        category: catV,
        spec: String(idraftNow.spec || '').trim(),
        purpose: invPurpose || '日常使用',
        quantity: String(idraftNow.quantity || '').trim() || '1 件',
        condition: String(idraftNow.condition || '').trim() || '良好',
        acquiredDate: idraftNow.acquiredDate || Store.todayStr(),
        plan: String(idraftNow.plan || '').trim() || '延續使用並定期檢視物況',
        photoDataUrl: idraftNow.photoDataUrl || '',
        photoFileName: idraftNow.photoFileName || '',
        evidenceTag: '本人自述',
        followUpConfig: (holdingVal === 'active' && fDays > 0) ? { enabled: true, reviewWindowDays: fDays, dueDate: dueD } : null,
        usageReview: null,
        actionLogs: []
      });

      if (linkedEv) {
        upsertEvent({
          eventId: linkedEv,
          type: 'post_purchase_only',
          isSample: false,
          category: catV,
          productSnapshot: { brand: '', model: invName, spec: String(idraftNow.spec || '').trim(), category: catV },
          status: 'completed',
          decision: 'buy',
          hasFeasibleAlternative: false,
          followUp: {
            invited: true,
            invitedAt: new Date().toISOString(),
            reviewWindowDays: fDays,
            dueDate: dueD,
            status: 'pending',
            outcome: null
          }
        });
      }

      state.pet.recordPoints += 5;
      addLog('本人自述', '新增物品至物品資料庫：' + invName + '（用途：' + (invPurpose || '日常使用') + '）', linkedEv || 'LOCAL');
      state.inventoryDraft = Store.createEmptyInventoryDraft();
      var ciRes = persist();
      if (!ciRes.ok) {
        state.inventory = prevInvArr;
        state.events = prevEventsArr;
        state.logs = prevLogsArr;
        state.inventoryDraft = prevInvDraftObj;
        showNotice('本機儲存空間不足或寫入失敗，物品尚未新增；草稿與照片已保留，請先匯出 JSON 備份或移除草稿圖片後重試。', 'danger');
        renderAll();
        return;
      }
      showNotice('已新增「' + invName + '」至物品資料庫（我的物品）。', 'info');
      renderAll();
    } else if (action === 'edit-inv') {
      var targetEditId = btn.getAttribute('data-id');
      var targetEditObj = state.inventory.find(function (x) { return x.id === targetEditId; });
      state.ui.editingInventoryId = targetEditId;
      runtimeUiOpen.editingInvPhotoTemp = targetEditObj ? {
        id: targetEditObj.id,
        photoDataUrl: targetEditObj.photoDataUrl || '',
        photoFileName: targetEditObj.photoFileName || ''
      } : null;
      renderAll({ focusSelector: '#editInvName' });
    } else if (action === 'cancel-inv-edit') {
      state.ui.editingInventoryId = null;
      runtimeUiOpen.editingInvPhotoTemp = null;
      renderAll();
    } else if (action === 'save-inv-edit') {
      var eiid = btn.getAttribute('data-id');
      var invObj = state.inventory.find(function (x) { return x.id === eiid; });
      if (invObj) {
        var prevInvSnap = deepClone(invObj);
        var en = document.getElementById('editInvName');
        var ec = document.getElementById('editInvCat');
        var es = document.getElementById('editInvSpec');
        var ep = document.getElementById('editInvPurpose');
        var eq = document.getElementById('editInvQty');
        var ecd = document.getElementById('editInvCond');
        var eh = document.getElementById('editInvHolding');
        var edue = document.getElementById('editInvDueDate');
        var epl = document.getElementById('editInvPlan');
        if (en && en.value.trim()) invObj.name = en.value.trim();
        if (ec) invObj.category = ec.value;
        if (es) invObj.spec = es.value.trim();
        if (ep) invObj.purpose = ep.value.trim();
        if (eq) invObj.quantity = eq.value.trim();
        if (ecd) invObj.condition = ecd.value.trim();
        if (eh) invObj.holdingStatus = eh.value;
        if (epl) invObj.plan = epl.value.trim();
        if (runtimeUiOpen.editingInvPhotoTemp && runtimeUiOpen.editingInvPhotoTemp.id === invObj.id) {
          invObj.photoDataUrl = runtimeUiOpen.editingInvPhotoTemp.photoDataUrl || '';
          invObj.photoFileName = runtimeUiOpen.editingInvPhotoTemp.photoFileName || '';
        }
        if (edue && edue.value) {
          invObj.followUpConfig = invObj.followUpConfig || { enabled: true, reviewWindowDays: 30 };
          invObj.followUpConfig.dueDate = edue.value;
          var lev = findEvent(invObj.linkedEventId);
          if (lev && lev.followUp) lev.followUp.dueDate = edue.value;
        }
        addLog('本人自述', '更新物品資料庫：' + invObj.name, invObj.linkedEventId || 'LOCAL');
        var sieRes = persist();
        if (!sieRes.ok) {
          Object.assign(invObj, prevInvSnap);
          showNotice('本機儲存失敗，物品修改未生效，已恢復原內容。', 'danger');
          renderAll();
          return;
        }
      }
      state.ui.editingInventoryId = null;
      runtimeUiOpen.editingInvPhotoTemp = null;
      showNotice('已儲存物品修改。', 'info');
      renderAll();
    } else if (action === 'delete-inv') {
      var diid = btn.getAttribute('data-id');
      state.inventory = state.inventory.filter(function (x) { return x.id !== diid; });
      addLog('系統操作', '自物品資料庫刪除一筆紀錄');
      persist();
      renderAll();
    } else if (action === 'open-inv-action') {
      var aid = btn.getAttribute('data-id');
      state.ui.addingActionInventoryId = state.ui.addingActionInventoryId === aid ? null : aid;
      state.ui.reviewingInventoryId = null;
      if (!state.ui.addingActionInventoryId) runtimeUiOpen.actionPrefill = null;
      renderAll({ focusSelector: state.ui.addingActionInventoryId ? '#actLogType' : null });
    } else if (action === 'cancel-inv-action') {
      state.ui.addingActionInventoryId = null;
      runtimeUiOpen.actionPrefill = null;
      renderAll();
    } else if (action === 'save-inv-action') {
      var said = btn.getAttribute('data-id');
      var targetInv = state.inventory.find(function (x) { return x.id === said; });
      var execEl = document.getElementById('actLogExecStatus');
      var tEl = document.getElementById('actLogType');
      var dEl2 = document.getElementById('actLogDate');
      var nEl2 = document.getElementById('actLogNote');
      var cEl2 = document.getElementById('actLogCost');
      var noteTxt = nEl2 ? nEl2.value.trim() : '';
      if (!targetInv || !noteTxt) {
        showNotice('請輸入簡短說明。', 'warn');
        renderAll({ focusSelector: '#actLogNote' });
        return;
      }
      var execStatus = (execEl && execEl.value === 'planned') ? 'planned' : 'completed';
      var isPlanOnly = execStatus === 'planned';
      var actType = tEl ? tEl.value : 'use';
      var linkedSvcId = (runtimeUiOpen.actionPrefill && runtimeUiOpen.actionPrefill.invId === said && runtimeUiOpen.actionPrefill.linkedServiceId)
        ? runtimeUiOpen.actionPrefill.linkedServiceId
        : '';
      var prevLogsCopy = (targetInv.actionLogs || []).slice();
      var prevHolding = targetInv.holdingStatus;
      var prevThought = state.pet.thoughtCount;
      var prevRecPts = state.pet.recordPoints;

      targetInv.actionLogs = targetInv.actionLogs || [];
      targetInv.actionLogs.unshift(isPlanOnly
        ? Phase2.buildPlannedServiceActionLog({
            type: actType,
            date: (dEl2 && dEl2.value) || Store.todayStr(),
            note: noteTxt,
            cost: cEl2 ? cEl2.value.trim() : '',
            linkedServiceId: linkedSvcId
          })
        : {
            id: 'ACT-' + Date.now(),
            type: actType,
            date: (dEl2 && dEl2.value) || Store.todayStr(),
            note: noteTxt,
            cost: cEl2 ? cEl2.value.trim() : '',
            executionStatus: 'completed',
            isPlanOnly: false,
            countsAsOutcome: true,
            linkedServiceId: ''
          });

      // 僅在本人確認「實際已完成」時才變更持有狀態或累積紀錄里程；計畫／詢價絕不計入已完成維修／轉售成果！
      if (!isPlanOnly) {
        if (actType === 'donate') {
          targetInv.holdingStatus = 'transferred';
        }
        state.pet.thoughtCount += 1;
        state.pet.recordPoints += 10;
        addLog('本人自述', '記錄物品延續行動「' + targetInv.name + '」：' + noteTxt, targetInv.linkedEventId || 'LOCAL');
      } else {
        addLog('本人自述', '記錄物品計畫／詢價（尚未完成，不算成果）「' + targetInv.name + '」：' + noteTxt, targetInv.linkedEventId || 'LOCAL');
      }

      state.ui.addingActionInventoryId = null;
      runtimeUiOpen.actionPrefill = null;
      var siaRes = persist();
      if (!siaRes.ok) {
        targetInv.actionLogs = prevLogsCopy;
        targetInv.holdingStatus = prevHolding;
        state.pet.thoughtCount = prevThought;
        state.pet.recordPoints = prevRecPts;
        showNotice('本機儲存失敗，紀錄未寫入。', 'danger');
        renderAll();
        return;
      }
      showNotice(isPlanOnly
        ? '已儲存服務計畫／詢價備忘（標記為計畫・未完成，不計入維修／轉售成果，亦不改變持有狀態）。'
        : '已記錄物品實際延續行動。', 'info');
      renderAll();
    } else if (action === 'delete-inv-action') {
      var delInvId = btn.getAttribute('data-inv-id');
      var delLogId = btn.getAttribute('data-log-id');
      var delInvObj = state.inventory.find(function (x) { return x.id === delInvId; });
      if (delInvObj && Array.isArray(delInvObj.actionLogs)) {
        delInvObj.actionLogs = delInvObj.actionLogs.filter(function (lg) { return lg && lg.id !== delLogId; });
        persist();
        showNotice('已移除此筆計畫備忘。', 'info');
        renderAll();
      }
    } else if (action === 'open-inv-review') {
      var rvid = btn.getAttribute('data-id');
      state.ui.reviewingInventoryId = state.ui.reviewingInventoryId === rvid ? null : rvid;
      state.ui.addingActionInventoryId = null;
      renderAll({ focusSelector: state.ui.reviewingInventoryId ? '#invRevUsage' : null });
    } else if (action === 'cancel-inv-review') {
      state.ui.reviewingInventoryId = null;
      renderAll();
    } else if (action === 'save-inv-review') {
      var srid = btn.getAttribute('data-id');
      var rInv = state.inventory.find(function (x) { return x.id === srid; });
      if (rInv) {
        var uEl = document.getElementById('invRevUsage');
        var fEl = document.getElementById('invRevFit');
        var wEl = document.getElementById('invRevWindow');
        var evEl = document.getElementById('invRevEvidence');
        var irEl = document.getElementById('invRevIdleReason');
        var chosenUsage = uEl ? uEl.value : '';
        var chosenFit = fEl ? fEl.value : '';
        if (!chosenUsage && !chosenFit) {
          showNotice('請至少選擇「實際使用」或「符合原用途」（可選不確定），或點「取消」。', 'warn');
          renderAll({ focusSelector: '#invRevUsage' });
          return;
        }
        var winVal = wEl ? (parseInt(wEl.value, 10) || 30) : 30;
        var nowIso = new Date().toISOString();

        rInv.usageReview = {
          updatedAt: nowIso,
          actualUsage: chosenUsage || null,
          matchesPurpose: chosenFit || null,
          idleReason: irEl ? irEl.value.trim() : '',
          evidenceLayer: evEl ? evEl.value : 'self_report'
        };
        rInv.followUpConfig = rInv.followUpConfig || { enabled: true };
        rInv.followUpConfig.reviewWindowDays = winVal;
        if (!rInv.followUpConfig.dueDate) rInv.followUpConfig.dueDate = Store.todayStr();

        if (!rInv.linkedEventId) {
          rInv.linkedEventId = 'EVT-INV-' + Date.now();
        }
        var prevEv = findEvent(rInv.linkedEventId);
        upsertEvent({
          eventId: rInv.linkedEventId,
          type: prevEv ? prevEv.type : 'post_purchase_only',
          isSample: false,
          category: rInv.category || '生活日用',
          productSnapshot: (prevEv && prevEv.productSnapshot) || { brand: '', model: rInv.name, category: rInv.category || '生活日用' },
          status: 'completed',
          decision: (prevEv && prevEv.decision) || 'buy',
          followUp: {
            invited: true,
            invitedAt: rInv.acquiredDate ? (rInv.acquiredDate + 'T00:00:00+08:00') : nowIso,
            reviewWindowDays: winVal,
            dueDate: rInv.followUpConfig.dueDate,
            status: 'responded',
            respondedAt: nowIso,
            outcome: 'bought',
            alternativeAction: null,
            matchesPurpose: rInv.usageReview.matchesPurpose,
            actualUsage: rInv.usageReview.actualUsage,
            idleReason: rInv.usageReview.idleReason,
            evidenceLayer: rInv.usageReview.evidenceLayer
          }
        });
        state.pet.recordPoints += 10;
        addLog(rInv.usageReview.evidenceLayer === 'corroborated' ? '可佐證備註' : '本人自述',
          '完成「' + rInv.name + '」購後使用回顧', rInv.linkedEventId);
        state.ui.reviewingInventoryId = null;
        var sirRes = persist();
        showSuccessIfSaved(sirRes, '已儲存購後使用回顧並同步更新「使用回顧」報告。');
        renderAll();
      }
    } else if (action === 'toggle-secondhand-draft') {
      var shid = btn.getAttribute('data-id');
      state.ui.draftSecondHandId = state.ui.draftSecondHandId === shid ? null : shid;
      renderAll();
    } else if (action === 'set-review-subtab') {
      state.reviewSubTab = btn.getAttribute('data-sub');
      persist();
      renderAll();
    } else if (action === 'open-event-followup') {
      var fevid = btn.getAttribute('data-event-id');
      state.ui.respondingEventId = state.ui.respondingEventId === fevid ? null : fevid;
      renderAll({ focusSelector: state.ui.respondingEventId ? '#fuOutcome' : null });
    } else if (action === 'cancel-event-followup') {
      state.ui.respondingEventId = null;
      renderAll();
    } else if (action === 'save-event-followup') {
      var sevId = btn.getAttribute('data-event-id');
      var targetEv = findEvent(sevId);
      if (targetEv && targetEv.followUp) {
        var oEl = document.getElementById('fuOutcome');
        var aEl = document.getElementById('fuAltAction');
        var mEl = document.getElementById('fuMatchesPurpose');
        var uEl2 = document.getElementById('fuActualUsage');
        var wEl2 = document.getElementById('fuWindowDays');
        var eEl2 = document.getElementById('fuEvidenceLayer');
        var rEl2 = document.getElementById('fuIdleReason');

        var outcome = oEl ? oEl.value : '';
        if (!outcome) {
          showNotice('請先選擇實際最終結果（可選「不知道」），或點「稍後回覆」／「取消」。', 'warn');
          renderAll({ focusSelector: '#fuOutcome' });
          return;
        }

        if (outcome === 'still_evaluating') {
          targetEv.followUp.status = 'pending';
          targetEv.followUp.outcome = 'still_evaluating';
          targetEv.followUp.userNote = rEl2 ? rEl2.value.trim() : '';
          state.ui.respondingEventId = null;
          var seStillRes = persist();
          showSuccessIfSaved(seStillRes, '已記錄為「仍在考慮中」，可於之後隨時回來更新。');
          renderAll();
          return;
        }

        var chosenAlt = aEl ? aEl.value : '';
        var chosenFit = mEl ? mEl.value : '';
        var chosenUsage = uEl2 ? uEl2.value : '';

        targetEv.followUp.status = 'responded';
        targetEv.followUp.respondedAt = new Date().toISOString();
        targetEv.followUp.outcome = outcome;
        // 絕不自動補填 continued_existing / match / frequent！原樣保存本人實選值或 null
        targetEv.followUp.alternativeAction = outcome === 'adopted_alternative' ? (chosenAlt || null) : null;
        targetEv.followUp.matchesPurpose = outcome === 'bought' ? (chosenFit || null) : null;
        targetEv.followUp.actualUsage = outcome === 'bought' ? (chosenUsage || null) : null;
        targetEv.followUp.reviewWindowDays = wEl2 ? (parseInt(wEl2.value, 10) || targetEv.followUp.reviewWindowDays || 30) : 30;
        targetEv.followUp.evidenceLayer = eEl2 ? eEl2.value : 'self_report';
        targetEv.followUp.idleReason = rEl2 ? rEl2.value.trim() : '';

        // 同步稍後想想狀態
        var linkedLater = state.laterList.find(function (x) { return x.eventId === sevId; });
        if (linkedLater) {
          if (outcome === 'adopted_alternative') linkedLater.status = 'used_alternative';
          else if (outcome === 'bought') linkedLater.status = 'bought';
          else if (outcome === 'not_bought') linkedLater.status = 'not_bought';
          linkedLater.alternativeAction = targetEv.followUp.alternativeAction || '';
        }

        // 同步我的物品持有狀態（若實際未購或改採替代，保留歷史且不再當成目前持有使用中！）
        syncInventoryHoldingForEvent(sevId, outcome);
        var linkedInv = state.inventory.find(function (x) { return x.linkedEventId === sevId; });
        if (linkedInv && outcome === 'bought') {
          linkedInv.usageReview = {
            updatedAt: targetEv.followUp.respondedAt,
            matchesPurpose: targetEv.followUp.matchesPurpose,
            actualUsage: targetEv.followUp.actualUsage,
            idleReason: targetEv.followUp.idleReason,
            evidenceLayer: targetEv.followUp.evidenceLayer
          };
        }

        addLog(targetEv.followUp.evidenceLayer === 'corroborated' ? '可佐證備註' : '本人自述',
          '提交事件 ' + sevId + ' 自願追蹤回覆（實際結果：' + outcome + '）', sevId);
        state.ui.respondingEventId = null;
        var sfRes = persist();
        showSuccessIfSaved(sfRes, '已儲存追蹤回覆並同步更新個人責任報告與物品狀態。');
        renderAll();
      }
    } else if (action === 'mark-event-noreply') {
      var nrevId = btn.getAttribute('data-event-id');
      var nrev = findEvent(nrevId);
      if (nrev && nrev.followUp) {
        nrev.followUp.status = 'no_reply';
        addLog('系統操作', '標記事件 ' + nrevId + ' 暫不回覆（不計入改善或未購買）', nrevId);
      }
      state.ui.respondingEventId = null;
      persist();
      renderAll();
    } else if (action === 'pet-interact') {
      var petAct = btn.getAttribute('data-pet-act');
      var curProd = state.draft.product;
      var curProdName = curProd ? [curProd.brand, curProd.model || curProd.name].filter(Boolean).join(' ').trim() : '';
      var resp = Insights.respondToPetInteraction(petAct, {
        nowDate: Store.todayStr(),
        laterList: state.laterList,
        activeInventoryCount: getActiveInventory().length,
        packagingCount: Insights.summarizePackagingRecords(state.packagingRecords).recordCount,
        currentProductName: curProdName
      });
      runtimeUiOpen.petInteractionReply = resp;
      runtimeUiOpen.petManualState = resp.state.id;
      announceStatus(resp.modeLabel + '：' + resp.text);
      renderPetSidebar();
      restoreFocusDescriptor(null, '[data-action="pet-interact"][data-pet-act="' + petAct + '"]');
    } else if (action === 'clear-pet-reply') {
      runtimeUiOpen.petInteractionReply = null;
      runtimeUiOpen.petManualState = null;
      renderPetSidebar();
      restoreFocusDescriptor(null, '[data-action="pet-interact"][data-pet-act="check_purpose"]');
    } else if (action === 'create-pkg' || action === 'save-pkg-edit') {
      var pdNow = syncPackagingDraftFromDom();
      var isEditPkg = action === 'save-pkg-edit';
      var editPkgId = isEditPkg ? (btn.getAttribute('data-id') || pdNow.editingId) : null;
      var origPkg = isEditPkg ? (state.packagingRecords || []).find(function (x) { return x && x.id === editPkgId; }) : null;
      var pkgRes = Insights.validateAndBuildPackagingRecord({
        date: pdNow.date,
        linkedEventId: pdNow.linkedEventId,
        material: pdNow.material,
        count: pdNow.count,
        weight: pdNow.weight,
        weightUnit: pdNow.weightUnit,
        action: pdNow.action,
        sourceOrNote: pdNow.sourceOrNote,
        isSample: origPkg ? origPkg.isSample === true : false,
        observedByUser: true,
        createdAt: origPkg ? origPkg.createdAt : undefined
      }, editPkgId);
      if (!pkgRes.ok) {
        // 驗證失敗時保留所有已輸入草稿，並將錯誤提示與焦點指回需修正欄位
        persist();
        showNotice(pkgRes.errors.join(' '), 'danger');
        renderAll({ focusSelector: '#' + (pkgRes.firstInvalidField || 'pkgMaterial') });
        return;
      }
      var prevRecords = (state.packagingRecords || []).slice();
      var prevDraft = deepClone(pdNow);
      var prevLogs = (state.logs || []).slice();
      state.packagingRecords = Array.isArray(state.packagingRecords) ? state.packagingRecords.slice() : [];
      if (isEditPkg) {
        var replacedPkg = false;
        for (var pi = 0; pi < state.packagingRecords.length; pi++) {
          if (state.packagingRecords[pi] && state.packagingRecords[pi].id === editPkgId) {
            state.packagingRecords[pi] = pkgRes.record;
            replacedPkg = true;
            break;
          }
        }
        if (!replacedPkg) state.packagingRecords.unshift(pkgRes.record);
        addLog('本人自述', '更新包裝觀察紀錄：' + Insights.getMaterialLabel(pkgRes.record.material) + ' ' + pkgRes.record.count + ' 件', pkgRes.record.linkedEventId || 'LOCAL');
      } else {
        state.packagingRecords.unshift(pkgRes.record);
        addLog('本人自述', '新增包裝觀察紀錄：' + Insights.getMaterialLabel(pkgRes.record.material) + ' ' + pkgRes.record.count + ' 件', pkgRes.record.linkedEventId || 'LOCAL');
      }
      state.packagingDraft = Store.createEmptyPackagingDraft();
      var pkgSave = persist();
      if (!pkgSave.ok) {
        state.packagingRecords = prevRecords;
        state.packagingDraft = prevDraft;
        state.logs = prevLogs;
        showNotice('本機儲存失敗，紀錄尚未寫入；草稿已保留，建議先匯出 JSON 備份。', 'danger');
        renderAll();
        return;
      }
      runtimeUiOpen.deletedPkgUndo = null;
      showNotice(isEditPkg ? '已更新包裝紀錄。' : '已新增包裝紀錄。', 'info');
      renderAll();
    } else if (action === 'edit-pkg') {
      var editTargetId = btn.getAttribute('data-id');
      var editTarget = (state.packagingRecords || []).find(function (x) { return x && x.id === editTargetId; });
      if (editTarget) {
        state.packagingDraft = {
          editingId: editTarget.id,
          date: editTarget.date !== undefined && editTarget.date !== null ? String(editTarget.date) : '',
          linkedEventId: editTarget.linkedEventId || '',
          material: editTarget.material || '',
          count: editTarget.count !== undefined && editTarget.count !== null ? String(editTarget.count) : '',
          weight: editTarget.weight !== undefined && editTarget.weight !== null ? String(editTarget.weight) : '',
          weightUnit: editTarget.weightUnit || '',
          action: editTarget.action || '',
          sourceOrNote: editTarget.sourceOrNote || ''
        };
        runtimeUiOpen.confirmDeletePkgId = null;
        persist();
        renderAll({ focusSelector: '#pkgMaterial' });
      }
    } else if (action === 'cancel-pkg-edit' || action === 'reset-pkg-draft') {
      state.packagingDraft = Store.createEmptyPackagingDraft();
      persist();
      renderAll({ focusSelector: '#pkgMaterial' });
    } else if (action === 'ask-delete-pkg') {
      runtimeUiOpen.confirmDeletePkgId = btn.getAttribute('data-id');
      renderAll();
    } else if (action === 'cancel-delete-pkg') {
      runtimeUiOpen.confirmDeletePkgId = null;
      renderAll();
    } else if (action === 'confirm-delete-pkg') {
      var delPkgId = btn.getAttribute('data-id');
      var pkgArr = Array.isArray(state.packagingRecords) ? state.packagingRecords : [];
      var delIdx = -1;
      for (var di = 0; di < pkgArr.length; di++) {
        if (pkgArr[di] && pkgArr[di].id === delPkgId) { delIdx = di; break; }
      }
      runtimeUiOpen.confirmDeletePkgId = null;
      if (delIdx !== -1) {
        var prevDraftDel = deepClone(ensurePackagingDraft());
        var prevLogsDel = (state.logs || []).slice();
        var removedPkg = pkgArr.splice(delIdx, 1)[0];
        if (state.packagingDraft && state.packagingDraft.editingId === delPkgId) {
          state.packagingDraft = Store.createEmptyPackagingDraft();
        }
        addLog('系統操作', '刪除一筆包裝觀察紀錄（可立即復原）');
        var delSave = persist();
        if (!delSave.ok) {
          pkgArr.splice(delIdx, 0, removedPkg);
          state.packagingDraft = prevDraftDel;
          state.logs = prevLogsDel;
          showNotice('本機儲存失敗，刪除未生效，已保留原紀錄。', 'danger');
        } else {
          runtimeUiOpen.deletedPkgUndo = { record: removedPkg, index: delIdx };
          showNotice('已刪除 1 筆包裝紀錄（可立即復原）。', 'info');
        }
      }
      renderAll();
    } else if (action === 'undo-delete-pkg') {
      if (runtimeUiOpen.deletedPkgUndo && runtimeUiOpen.deletedPkgUndo.record) {
        state.packagingRecords = Array.isArray(state.packagingRecords) ? state.packagingRecords : [];
        var undoInfo = runtimeUiOpen.deletedPkgUndo;
        var prevLogsUndo = (state.logs || []).slice();
        var insIdx = Math.min(undoInfo.index, state.packagingRecords.length);
        state.packagingRecords.splice(insIdx, 0, undoInfo.record);
        addLog('系統操作', '復原剛刪除的包裝觀察紀錄');
        var uSave = persist();
        if (!uSave.ok) {
          state.packagingRecords.splice(insIdx, 1);
          state.logs = prevLogsUndo;
          showNotice('本機儲存失敗，復原未生效，建議先匯出 JSON 備份。', 'danger');
        } else {
          runtimeUiOpen.deletedPkgUndo = null;
          showNotice('已復原包裝紀錄。', 'info');
        }
        renderAll();
      }
    } else if (action === 'toggle-pet-expanded') {
      runtimeUiOpen.petExpanded = !runtimeUiOpen.petExpanded;
      if (!runtimeUiOpen.petExpanded) runtimeUiOpen.petInlineMsg = null;
      renderPetSidebar();
      restoreFocusDescriptor(null, runtimeUiOpen.petExpanded ? '#petStudioCloseBtn' : '#petDockToggle');
    } else if (action === 'close-pet-expanded') {
      runtimeUiOpen.petExpanded = false;
      runtimeUiOpen.petInlineMsg = null;
      renderPetSidebar();
      restoreFocusDescriptor(null, '#petDockToggle');
    } else if (action === 'set-pet-mini-tab') {
      var targetPetTab = btn.getAttribute('data-pet-tab');
      runtimeUiOpen.petMiniTab = (targetPetTab === 'chat' || targetPetTab === 'settings') ? targetPetTab : 'dress';
      runtimeUiOpen.petInlineMsg = null;
      renderPetSidebar();
      restoreFocusDescriptor(null, '[data-action="set-pet-mini-tab"][data-pet-tab="' + runtimeUiOpen.petMiniTab + '"]');
    } else if (action === 'set-pet-species') {
      state.pet.species = btn.getAttribute('data-species');
      runtimeUiOpen.petInlineMsg = { text: '已切換夥伴：' + getWildlifeInfo(state.pet.species).name, type: 'info' };
      announceStatus('已切換保育類動物夥伴：' + getWildlifeInfo(state.pet.species).name);
      persist();
      renderAll();
    } else if (action === 'set-pet-accessory') {
      var targetAcc = btn.getAttribute('data-accessory');
      if (!Phase2.isCosmeticUnlocked('accessory', targetAcc, ensurePointsLedger())) {
        runtimeUiOpen.petInlineMsg = { text: '此配件尚未解鎖，請先使用 50 點兌換。', type: 'warn' };
        showNotice('此配件尚未解鎖，請先使用 50 點兌換。', 'warn');
        renderAll();
        return;
      }
      state.pet.accessory = targetAcc;
      runtimeUiOpen.petInlineMsg = { text: '已套用外觀配件。', type: 'info' };
      announceStatus('已套用夥伴外觀配件');
      persist();
      renderAll();
    } else if (action === 'set-pet-background') {
      var targetBg = btn.getAttribute('data-background');
      if (!Phase2.isCosmeticUnlocked('background', targetBg, ensurePointsLedger())) {
        runtimeUiOpen.petInlineMsg = { text: '此背景尚未解鎖，請先使用 50 點兌換。', type: 'warn' };
        showNotice('此背景尚未解鎖，請先使用 50 點兌換。', 'warn');
        renderAll();
        return;
      }
      state.pet.background = targetBg;
      runtimeUiOpen.petInlineMsg = { text: '已套用背景：' + Phase2.getBackgroundInfo(targetBg).name, type: 'info' };
      announceStatus('已套用夥伴背景：' + Phase2.getBackgroundInfo(targetBg).name);
      persist();
      renderAll();
    } else if (action === 'redeem-pet-item') {
      var redId = btn.getAttribute('data-redeem-id');
      var prevRedLedger = deepClone(ensurePointsLedger());
      var prevRedAcc = state.pet.accessory;
      var prevRedBg = state.pet.background;
      var prevRedLogs = (state.logs || []).slice();
      var redRes = Phase2.redeemCatalogItem(ensurePointsLedger(), redId);
      if (!redRes.ok) {
        runtimeUiOpen.petInlineMsg = { text: redRes.message, type: 'warn' };
        showNotice(redRes.message, 'warn');
        renderAll();
        return;
      }
      state.pointsLedger = redRes.ledger;
      if (redRes.item.kind === 'background') state.pet.background = redRes.item.id;
      else state.pet.accessory = redRes.item.id;
      addLog('系統操作', '使用 ' + redRes.item.cost + ' 點兌換並套用「' + redRes.item.name + '」');
      var redSave = persist();
      if (!redSave.ok) {
        state.pointsLedger = prevRedLedger;
        state.pet.accessory = prevRedAcc;
        state.pet.background = prevRedBg;
        state.logs = prevRedLogs;
        runtimeUiOpen.petInlineMsg = { text: '本機儲存失敗，點數未扣除、兌換未生效。', type: 'warn' };
        showNotice('本機儲存失敗，點數未扣除、兌換未生效，請先匯出 JSON 備份。', 'danger');
        renderAll();
        return;
      }
      runtimeUiOpen.petInlineMsg = { text: redRes.message, type: 'info' };
      showNotice(redRes.message, 'info');
      renderAll();
    } else if (action === 'next-eco-tip') {
      var picked = Engine.pickRandomEcoTip(Data.ECO_TIPS, state.ui.ecoTipIndex);
      state.ui.ecoTipIndex = picked.index;
      if (picked.tip) announceStatus('環保小提醒：' + picked.tip.text);
      renderAll();
    } else if (action === 'toggle-eco-tips') {
      state.pet.ecoTipsEnabled = state.pet.ecoTipsEnabled === false ? true : false;
      persist();
      renderAll();
    } else if (action === 'toggle-compare-item') {
      var cidCmp = btn.getAttribute('data-compare-id');
      state.ui.compareSelectedIds = Array.isArray(state.ui.compareSelectedIds) ? state.ui.compareSelectedIds : [];
      var cPos = state.ui.compareSelectedIds.indexOf(cidCmp);
      if (cPos !== -1) {
        state.ui.compareSelectedIds.splice(cPos, 1);
      } else if (state.ui.compareSelectedIds.length < 4) {
        state.ui.compareSelectedIds.push(cidCmp);
      } else {
        showNotice('最多同時並列比較 4 件商品，請先取消其中一項。', 'warn');
      }
      renderAll();
    } else if (action === 'set-pet-tone') {
      state.pet.tone = btn.getAttribute('data-tone');
      persist();
      renderAll();
    } else if (action === 'toggle-pet-anim') {
      state.pet.animationsEnabled = !state.pet.animationsEnabled;
      persist();
      renderAll();
    } else if (action === 'toggle-pet-prompts') {
      state.pet.promptsEnabled = !state.pet.promptsEnabled;
      persist();
      renderAll();
    } else if (action === 'toggle-pet-sound') {
      state.pet.soundEnabled = !state.pet.soundEnabled;
      persist();
      renderAll();
    } else if (action === 'toggle-pet-length') {
      state.pet.textLength = state.pet.textLength === 'concise' ? 'standard' : 'concise';
      persist();
      renderAll();
    } else if (action === 'toggle-pet-enabled') {
      state.pet.enabled = !state.pet.enabled;
      runtimeUiOpen.petExpanded = false;
      runtimeUiOpen.petInlineMsg = null;
      addLog('系統操作', state.pet.enabled ? '開啟 EcoPet 桌寵回饋' : '關閉 EcoPet 桌寵（安靜無桌寵模式）');
      persist();
      renderAll();
    } else if (action === 'fill-quota-balance') {
      var balNow = String(ensurePointsLedger().balance);
      state.ui.quotaCalcBalance = balNow;
      var balInp = document.getElementById('quotaCalcBalance');
      if (balInp) balInp.value = balNow;
      var resEl = document.getElementById('quotaCalcResult');
      if (resEl) resEl.innerHTML = renderQuotaCalcLiveHtml(balNow, state.ui.quotaCalcCost || '10');
      persist();
      announceStatus('已帶入目前可花點數餘額 ' + balNow + ' 點進行規劃試算');
    } else if (action === 'set-svc-type') {
      state.ui.serviceTypeFilter = btn.getAttribute('data-svc-type') || 'ALL';
      persist();
      renderAll();
    } else if (action === 'toggle-service-candidate') {
      var svcId = btn.getAttribute('data-svc-id');
      var entry = Phase2.findDirectoryEntry(svcId);
      if (!entry) return;
      var listC = ensureServiceCandidates();
      var existIdx = -1;
      for (var ci = 0; ci < listC.length; ci++) {
        if (listC[ci].serviceId === svcId) { existIdx = ci; break; }
      }
      var prevCands = deepClone(listC);
      if (existIdx !== -1) {
        listC.splice(existIdx, 1);
      } else {
        listC.unshift({
          serviceId: entry.id,
          name: entry.name,
          serviceType: entry.serviceType,
          serviceTypeLabel: entry.serviceTypeLabel,
          disclosureBadge: entry.disclosureBadge,
          linkedInventoryId: '',
          note: '',
          inquiryNote: '',
          savedAt: new Date().toISOString(),
          planStatus: 'planned',
          isFictionalVendor: true,
          isPartner: false,
          countsAsFact: false,
          countsAsCompletedOutcome: false
        });
      }
      var candSave = persist();
      if (!candSave.ok) {
        state.serviceCandidates = prevCands;
        showNotice('本機儲存失敗，候選服務異動未生效。', 'danger');
      } else {
        showNotice(existIdx !== -1 ? '已從候選清單移除「' + entry.name + '」。' : '已加入候選計畫清單：「' + entry.name + '」（僅為計畫，不算已完成維修／轉售成果）。', 'info');
      }
      renderAll();
    } else if (action === 'remove-service-candidate') {
      var rmSvcId = btn.getAttribute('data-svc-id');
      var prevRmCands = deepClone(ensureServiceCandidates());
      state.serviceCandidates = ensureServiceCandidates().filter(function (c) { return c.serviceId !== rmSvcId; });
      var rmSave = persist();
      if (!rmSave.ok) {
        state.serviceCandidates = prevRmCands;
        showNotice('本機儲存失敗，移除未生效。', 'danger');
      } else {
        showNotice('已移除候選服務項目。', 'info');
      }
      renderAll();
    } else if (action === 'link-candidate-to-inv') {
      var linkSvcId = btn.getAttribute('data-svc-id');
      var candObj = ensureServiceCandidates().find(function (c) { return c.serviceId === linkSvcId; });
      var selEl = document.getElementById('candInvSel_' + linkSvcId);
      var targetInvId = selEl ? selEl.value : '';
      var activeTarget = getActiveInventory().find(function (it) { return it.id === targetInvId; });
      if (!candObj || !activeTarget) {
        showNotice('請先選擇一項目前持有中的物品。', 'warn');
        renderAll();
        return;
      }
      candObj.linkedInventoryId = activeTarget.id;
      var mappedActType = Phase2.SERVICE_TYPE_TO_INV_ACTION[candObj.serviceType] || 'use';
      var extraInq = candObj.inquiryNote ? '｜備忘：' + candObj.inquiryNote : '';
      runtimeUiOpen.actionPrefill = {
        invId: activeTarget.id,
        type: mappedActType,
        executionStatus: 'planned',
        linkedServiceId: candObj.serviceId,
        note: '計畫／詢價（虛構示範・未合作，尚未完成）：' + candObj.name + extraInq
      };
      state.ui.addingActionInventoryId = activeTarget.id;
      state.ui.reviewingInventoryId = null;
      state.activeTab = 'inventory';
      persist();
      showNotice('已帶入「' + activeTarget.name + '」的服務計畫／詢價草稿（預設為計畫・未完成，不會計入維修／轉售成果）。', 'info');
      renderAll({ focusSelector: '#actLogNote' });
    } else if (action === 'export-json') {
      syncPackagingDraftFromDom();
      syncInventoryDraftFromDom();
      var payload = Store.buildExportPayload(state);
      var jsonStr = JSON.stringify(payload, null, 2);
      try {
        var blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'ecopet-personal-records-' + Store.todayStr() + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        showNotice('已匯出 JSON 備份（' + payload.realAssessmentEvents.length + ' 筆事件、' + payload.inventory.length + ' 項物品、點數餘額 ' + (payload.pointsLedger ? payload.pointsLedger.balance : 0) + ' 點、' + payload.serviceCandidates.length + ' 筆候選服務、' + payload.packagingRecords.length + ' 筆包裝紀錄，含草稿）。', 'info');
      } catch (err) {
        showNotice('匯出檔案時發生瀏覽器限制，請確認下載權限。', 'danger');
      }
      renderAll();
    } else if (action === 'open-clear-confirm') {
      state.ui.confirmClearOpen = true;
      state.ui.clearConfirmInput = '';
      renderAll({ focusSelector: '#clearConfirmInput' });
    } else if (action === 'cancel-clear-all') {
      state.ui.confirmClearOpen = false;
      state.ui.clearConfirmInput = '';
      renderAll({ focusSelector: '[data-action="open-clear-confirm"]' });
    } else if (action === 'confirm-clear-all') {
      var inp = document.getElementById('clearConfirmInput');
      var token = inp ? inp.value : state.ui.clearConfirmInput;
      var res = Store.safeClearAllPersonalData(token, null, state);
      if (!res.cleared) {
        showNotice(res.reason, 'danger');
        renderAll({ focusSelector: '#clearConfirmInput' });
      } else {
        state = res.state;
        runtimeSaveStatus = { ok: true, errorCode: null, message: '', hasLargeImage: false };
        runtimeUiOpen.confirmDeletePkgId = null;
        runtimeUiOpen.deletedPkgUndo = null;
        runtimeUiOpen.petInteractionReply = null;
        runtimeUiOpen.petManualState = null;
        runtimeUiOpen.petExpanded = false;
        runtimeUiOpen.petMiniTab = 'dress';
        runtimeUiOpen.petInlineMsg = null;
        runtimeUiOpen.editingInvPhotoTemp = null;
        runtimeUiOpen.actionPrefill = null;
        state.activeTab = 'review';
        state.reviewSubTab = 'report';
        showNotice(res.reason, 'info');
        renderAll({ focusSelector: '#workspaceMain' });
      }
    }
  });

  window.addEventListener('online', function () { renderAll(); });
  window.addEventListener('offline', function () { renderAll(); });
  window.addEventListener('resize', syncViewportLayoutMetrics);
  if (typeof window !== 'undefined' && window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', syncViewportLayoutMetrics);
  }
  if (typeof ResizeObserver === 'function') {
    try {
      var layoutMetricsObserver = new ResizeObserver(function () {
        syncViewportLayoutMetrics();
      });
      if (document.documentElement) layoutMetricsObserver.observe(document.documentElement);
      var stickyBarNode = document.getElementById('instoreStickyBar');
      if (stickyBarNode) layoutMetricsObserver.observe(stickyBarNode);
    } catch (obsErr) {}
  }

  if (typeof window !== 'undefined' && window.matchMedia) {
    var darkMq = window.matchMedia('(prefers-color-scheme: dark)');
    var motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    var onSystemMqChange = function () {
      systemPrefState.dark = darkMq.matches;
      systemPrefState.reducedMotion = motionMq.matches;
      renderPetSidebar();
      if (state.ui.showDisplayPanel || (state.activeTab === 'review' && state.reviewSubTab === 'settings')) {
        renderAll();
      }
    };
    if (typeof darkMq.addEventListener === 'function') darkMq.addEventListener('change', onSystemMqChange);
    if (typeof motionMq.addEventListener === 'function') motionMq.addEventListener('change', onSystemMqChange);
  }

  state.ui.ecoTipIndex = Engine.pickRandomEcoTip(Data.ECO_TIPS, -1).index;
  applyDisplayPreferences();
  renderAll({ preserveFocus: false });
})();
