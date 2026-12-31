(function (globalScope) {
  'use strict';

  var STORAGE_KEY = 'ecopet_app_v2_personal_responsibility';

  function getTaiwanDateStr(dateInput) {
    if (globalScope.EcoPetEngine && typeof globalScope.EcoPetEngine.getTaiwanDateStr === 'function') {
      return globalScope.EcoPetEngine.getTaiwanDateStr(dateInput);
    }
    var d = dateInput instanceof Date ? dateInput : new Date();
    if (isNaN(d.getTime())) d = new Date();
    var tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
    return tw.getUTCFullYear() + '-' +
      String(tw.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(tw.getUTCDate()).padStart(2, '0');
  }

  function todayStr(dateInput) {
    return getTaiwanDateStr(dateInput);
  }

  function addDaysStr(days, baseDateStr) {
    var base = baseDateStr || todayStr();
    var parts = String(base).split('-');
    var utcMs;
    if (parts.length === 3) {
      utcMs = Date.UTC(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    } else {
      var nowTw = todayStr().split('-');
      utcMs = Date.UTC(parseInt(nowTw[0], 10), parseInt(nowTw[1], 10) - 1, parseInt(nowTw[2], 10));
    }
    var target = new Date(utcMs + Number(days || 0) * 86400000);
    return target.getUTCFullYear() + '-' +
      String(target.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(target.getUTCDate()).padStart(2, '0');
  }

  function createDefaultPreferences() {
    return {
      fontScale: 'standard',     // 'standard' | 'large' | 'xlarge' | 'xxlarge' | 'max200'
      uiScale: 'standard',       // 'standard' | 'comfortable' | 'spacious'
      fontWeight: 'normal',      // 'normal' | 'medium' | 'bold'
      lineHeight: 'standard',    // 'standard' | 'relaxed' | 'loose'
      themeMode: 'system',       // 'system' | 'light' | 'dark' | 'light-high-contrast' | 'dark-high-contrast' | 'high-contrast'
      bgTone: 'rice',            // 'rice' | 'sage' | 'pure' | 'warm'
      reduceMotion: 'system',    // 'system' | 'on' | 'off'
      reduceTransparency: false, // 關閉半透明／毛玻璃模糊
      reduceDecoration: false,   // 減少陰影、漸層與裝飾細節
      enhancedBorders: false,    // 強化邊框與鍵盤焦點外框
      simpleMode: false,         // 簡易模式（獨立於主題，漸進收納進階細節）
      soundVolume: 40            // 提示音量 0–100（預設音效仍關閉、店內靜音、不自動播放）
    };
  }

  function createDefaultAssistData() {
    if (globalScope.EcoPetAssist && typeof globalScope.EcoPetAssist.createEmptyAssistData === 'function') {
      return globalScope.EcoPetAssist.createEmptyAssistData();
    }
    return {
      A: { singlePrice: '', singleShipping: '', bundleTotalPrice: '', bundleShipping: '', bundleQty: '', conditionNote: '' },
      B: { selectedActivities: [], customActivity: '', plannedPauseNote: '' },
      C: { sourceUrl: '', authorOrChannel: '', disclosure: '', fitNotes: '', diffNotes: '' },
      D: { repairFeasibility: '', repairCost: '', newProductPrice: '', tradeInOrResale: '', keyDiffNeeded: '' },
      E: { unitName: '', timeUnit: 'month', existingStock: '', plannedBuyQty: '', consumptionRate: '', shelfLifeValue: '', bundleTotalSpend: '' }
    };
  }

  function sanitizeAssistDataSafe(raw, legacyBActivities) {
    if (globalScope.EcoPetAssist && typeof globalScope.EcoPetAssist.sanitizeAssistData === 'function') {
      return globalScope.EcoPetAssist.sanitizeAssistData(raw, legacyBActivities);
    }
    var def = createDefaultAssistData();
    var src = (raw && typeof raw === 'object') ? raw : {};
    var out = {
      A: Object.assign({}, def.A, src.A || {}),
      B: Object.assign({}, def.B, src.B || {}),
      C: Object.assign({}, def.C, src.C || {}),
      D: Object.assign({}, def.D, src.D || {}),
      E: Object.assign({}, def.E, src.E || {})
    };
    if (!Array.isArray(out.B.selectedActivities)) {
      out.B.selectedActivities = Array.isArray(legacyBActivities) ? legacyBActivities.slice() : [];
    }
    return out;
  }

  function createEmptyDraft() {
    return {
      eventId: null,
      isSample: false,
      step: 1,
      product: null,
      formInput: {
        name: '',
        brand: '',
        model: '',
        spec: '',
        price: '',
        category: '生活日用',
        url: '',
        imageDataUrl: '',
        imageFileName: '',
        modelConfirmed: false
      },
      selectedModules: [],
      answers: {},
      selectedBActivities: [],
      assistData: createDefaultAssistData(),
      assessment: null,
      coolingDraftDate: addDaysStr(7),
      coolingDraftDays: 7,
      coolingDraftNote: '',
      coolingDraftAlt: '',
      purchaseFollowUpDays: 30,
      purchaseCustomDueDate: addDaysStr(30),
      purchaseAddToInventory: true
    };
  }

  function createEmptyPackagingDraft() {
    return {
      editingId: null,
      date: todayStr(),
      linkedEventId: '',
      material: '',
      count: '',
      weight: '',
      weightUnit: '',
      action: '',
      sourceOrNote: ''
    };
  }

  function createEmptyInventoryDraft() {
    if (globalScope.EcoPetPhase2 && typeof globalScope.EcoPetPhase2.createEmptyInventoryDraft === 'function') {
      return globalScope.EcoPetPhase2.createEmptyInventoryDraft(todayStr());
    }
    return {
      editingId: null,
      name: '',
      category: '生活日用',
      spec: '',
      purpose: '',
      quantity: '',
      condition: '',
      holdingStatus: 'active',
      acquiredDate: todayStr(),
      followUpDays: '30',
      plan: '',
      photoDataUrl: '',
      photoFileName: ''
    };
  }

  function createEmptyPointsLedgerSafe() {
    if (globalScope.EcoPetPhase2 && typeof globalScope.EcoPetPhase2.createEmptyPointsLedger === 'function') {
      return globalScope.EcoPetPhase2.createEmptyPointsLedger();
    }
    return {
      balance: 0,
      totalEarned: 0,
      totalSpent: 0,
      awardedKeys: {},
      legacyEventIds: {},
      unlockedItems: [],
      entries: []
    };
  }

  function createCleanState(preservePrefs) {
    var prefs = Object.assign(createDefaultPreferences(), preservePrefs || {});
    return {
      schemaVersion: 4,
      activeTab: 'assess',
      reviewSubTab: 'report',
      shoppingMode: 'online',
      weakNetworkMode: false,
      instoreExpandAllFields: false,
      preferences: prefs,
      needsProfile: {
        status: 'unasked',
        updatedAt: null,
        lifeContexts: '',
        commonPurposes: [],
        budgetRangeMin: '',
        budgetRangeMax: '',
        interventionLevel: 'standard',
        notes: ''
      },
      draft: createEmptyDraft(),
      events: [],
      laterList: [],
      inventory: [],
      inventoryDraft: createEmptyInventoryDraft(),
      packagingRecords: [],
      packagingDraft: createEmptyPackagingDraft(),
      pointsLedger: createEmptyPointsLedgerSafe(),
      serviceCandidates: [],
      logs: [],
      pet: {
        enabled: true,
        promptsEnabled: true,
        ecoTipsEnabled: true,
        animationsEnabled: true,
        soundEnabled: false,
        species: 'leopard_cat',  // 'leopard_cat' | 'black_bear' | 'pangolin' | 'spoonbill'
        accessory: 'none',       // 'none' | 'leaf_hat' | 'scarf' | 'tote' | 'flower' | 50pt unlocked
        background: 'bg_default', // 'bg_default' | 50pt unlocked
        tone: 'rational',
        textLength: 'standard',
        thoughtCount: 0,
        recordPoints: 0
      },
      ui: {
        showDisplayPanel: false,
        showProfileEditor: false,
        editingLaterId: null,
        editingInventoryId: null,
        addingActionInventoryId: null,
        reviewingInventoryId: null,
        draftSecondHandId: null,
        respondingEventId: null,
        confirmClearOpen: false,
        clearConfirmInput: '',
        reportCategoryFilter: 'ALL',
        reportWindowFilter: 'ALL',
        serviceTypeFilter: 'ALL',
        serviceCategoryFilter: 'ALL',
        serviceSearchQuery: '',
        quotaCalcBalance: '',
        quotaCalcCost: '10',
        photoMaskPoints: [],
        showPhotoMaskTool: false,
        ecoTipIndex: 0,
        compareSelectedIds: [],
        noticeBanner: '',
        noticeType: 'info'
      }
    };
  }

  function sanitizePreferences(rawPrefs) {
    var def = createDefaultPreferences();
    if (!rawPrefs || typeof rawPrefs !== 'object') return def;
    var validFont = { standard: true, large: true, xlarge: true, xxlarge: true, max200: true };
    var validUiScale = { standard: true, comfortable: true, spacious: true };
    var validWeight = { normal: true, medium: true, bold: true };
    var validLine = { standard: true, relaxed: true, loose: true };
    var validTheme = {
      system: true,
      light: true,
      dark: true,
      'light-high-contrast': true,
      'dark-high-contrast': true,
      'high-contrast': true
    };
    var validBg = { rice: true, sage: true, pure: true, warm: true };
    var validMotion = { system: true, on: true, off: true };
    var rawVol = rawPrefs.soundVolume;
    var vol = def.soundVolume;
    if (rawVol !== null && rawVol !== undefined && rawVol !== '') {
      var nVol = Number(rawVol);
      if (Number.isFinite(nVol)) {
        vol = Math.max(0, Math.min(100, Math.round(nVol)));
      }
    }
    return {
      fontScale: validFont[rawPrefs.fontScale] ? rawPrefs.fontScale : def.fontScale,
      uiScale: validUiScale[rawPrefs.uiScale] ? rawPrefs.uiScale : def.uiScale,
      fontWeight: validWeight[rawPrefs.fontWeight] ? rawPrefs.fontWeight : def.fontWeight,
      lineHeight: validLine[rawPrefs.lineHeight] ? rawPrefs.lineHeight : def.lineHeight,
      themeMode: validTheme[rawPrefs.themeMode] ? rawPrefs.themeMode : def.themeMode,
      bgTone: validBg[rawPrefs.bgTone] ? rawPrefs.bgTone : def.bgTone,
      reduceMotion: validMotion[rawPrefs.reduceMotion] ? rawPrefs.reduceMotion : def.reduceMotion,
      reduceTransparency: rawPrefs.reduceTransparency === true,
      reduceDecoration: rawPrefs.reduceDecoration === true,
      enhancedBorders: rawPrefs.enhancedBorders === true,
      simpleMode: rawPrefs.simpleMode === true,
      soundVolume: vol
    };
  }

  function loadState(storageBackend) {
    var store = storageBackend || (typeof localStorage !== 'undefined' ? localStorage : null);
    var base = createCleanState();
    if (!store || typeof store.getItem !== 'function') return base;
    try {
      var raw = store.getItem(STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      var parsedDraft = (parsed.draft && typeof parsed.draft === 'object') ? parsed.draft : {};
      var migratedDraftAssist = sanitizeAssistDataSafe(parsedDraft.assistData, parsedDraft.selectedBActivities);
      var merged = Object.assign(base, parsed, {
        schemaVersion: 4,
        preferences: sanitizePreferences(parsed.preferences),
        needsProfile: Object.assign(base.needsProfile, parsed.needsProfile || {}),
        draft: Object.assign(base.draft, parsedDraft, {
          formInput: Object.assign(base.draft.formInput, parsedDraft.formInput || {}),
          assistData: migratedDraftAssist,
          selectedBActivities: migratedDraftAssist.B.selectedActivities.slice()
        }),
        packagingDraft: Object.assign(createEmptyPackagingDraft(), (parsed.packagingDraft && typeof parsed.packagingDraft === 'object') ? parsed.packagingDraft : {}),
        inventoryDraft: Object.assign(createEmptyInventoryDraft(), (parsed.inventoryDraft && typeof parsed.inventoryDraft === 'object') ? parsed.inventoryDraft : {}),
        pet: Object.assign(base.pet, parsed.pet || {}),
        ui: Object.assign(base.ui, parsed.ui || {})
      });
      if (!Array.isArray(merged.events)) merged.events = [];
      if (!Array.isArray(merged.laterList)) merged.laterList = [];
      if (!Array.isArray(merged.inventory)) merged.inventory = [];
      if (!Array.isArray(merged.packagingRecords)) merged.packagingRecords = [];
      if (!Array.isArray(merged.logs)) merged.logs = [];
      if (globalScope.EcoPetPhase2 && typeof globalScope.EcoPetPhase2.sanitizePointsLedger === 'function') {
        merged.pointsLedger = globalScope.EcoPetPhase2.sanitizePointsLedger(parsed.pointsLedger, merged.events);
        merged.serviceCandidates = globalScope.EcoPetPhase2.sanitizeServiceCandidates(parsed.serviceCandidates);
        if (!globalScope.EcoPetPhase2.isCosmeticUnlocked('background', merged.pet.background, merged.pointsLedger)) {
          merged.pet.background = 'bg_default';
        }
        if (!globalScope.EcoPetPhase2.isCosmeticUnlocked('accessory', merged.pet.accessory, merged.pointsLedger)) {
          merged.pet.accessory = 'none';
        }
      } else {
        merged.pointsLedger = createEmptyPointsLedgerSafe();
        merged.serviceCandidates = Array.isArray(parsed.serviceCandidates) ? parsed.serviceCandidates : [];
        if (!merged.pet.background) merged.pet.background = 'bg_default';
      }
      if (globalScope.EcoPetInsights && typeof globalScope.EcoPetInsights.sanitizePackagingRecord === 'function') {
        var cleanPkgs = [];
        for (var pk = 0; pk < merged.packagingRecords.length; pk++) {
          var sanPk = globalScope.EcoPetInsights.sanitizePackagingRecord(merged.packagingRecords[pk]);
          if (sanPk) cleanPkgs.push(sanPk);
        }
        merged.packagingRecords = cleanPkgs;
      }
      // 向下相容舊 schema（v2/v3）：安全補齊事件與稍後想想之 assistData（不覆蓋既有欄位）
      for (var ei = 0; ei < merged.events.length; ei++) {
        if (merged.events[ei] && typeof merged.events[ei] === 'object') {
          merged.events[ei].assistData = sanitizeAssistDataSafe(
            merged.events[ei].assistData,
            merged.events[ei].selectedBActivities
          );
        }
      }
      for (var li = 0; li < merged.laterList.length; li++) {
        if (merged.laterList[li] && typeof merged.laterList[li] === 'object') {
          merged.laterList[li].assistData = sanitizeAssistDataSafe(
            merged.laterList[li].assistData,
            merged.laterList[li].selectedBActivities
          );
        }
      }
      // 補齊舊紀錄預設 holdingStatus='active' 及選填規格／照片欄（保留所有歷史紀錄不刪）
      for (var i = 0; i < merged.inventory.length; i++) {
        if (!merged.inventory[i].holdingStatus) {
          merged.inventory[i].holdingStatus = 'active';
        }
        if (merged.inventory[i].spec === undefined) merged.inventory[i].spec = '';
        if (merged.inventory[i].photoDataUrl === undefined) merged.inventory[i].photoDataUrl = '';
        if (merged.inventory[i].photoFileName === undefined) merged.inventory[i].photoFileName = '';
      }
      merged.ui.confirmClearOpen = false;
      merged.ui.clearConfirmInput = '';
      merged.ui.noticeBanner = '';
      merged.ui.showDisplayPanel = false;
      return merged;
    } catch (e) {
      return base;
    }
  }

  function buildSerializableCopy(state) {
    var copy = {};
    var keys = Object.keys(state || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (k === 'runtimeSaveStatus') continue;
      copy[k] = state[k];
    }
    return copy;
  }

  /**
   * 誠實儲存：絕不靜默丟棄圖片，亦不於寫入失敗時回報成功。
   * 回傳結構化結果 { ok, errorCode, message, hasLargeImage }。
   */
  function saveState(state, storageBackend) {
    var store = storageBackend || (typeof localStorage !== 'undefined' ? localStorage : null);
    var hasInvPhoto = Boolean(
      (state && state.inventoryDraft && state.inventoryDraft.photoDataUrl) ||
      (state && Array.isArray(state.inventory) && state.inventory.some(function (it) { return it && it.photoDataUrl; }))
    );
    var hasImg = Boolean(
      (state && state.draft && state.draft.formInput && state.draft.formInput.imageDataUrl) ||
      (state && state.draft && state.draft.product && state.draft.product.imageDataUrl) ||
      hasInvPhoto
    );
    if (!store || typeof store.setItem !== 'function') {
      return {
        ok: false,
        errorCode: 'NO_STORAGE',
        message: '目前瀏覽器環境未提供本機儲存空間，變更僅暫存於記憶體中，請先匯出 JSON 備份。',
        hasLargeImage: hasImg
      };
    }
    try {
      var payload = JSON.stringify(buildSerializableCopy(state));
      store.setItem(STORAGE_KEY, payload);
      return {
        ok: true,
        errorCode: null,
        message: '',
        hasLargeImage: hasImg
      };
    } catch (e) {
      var errName = e && e.name ? String(e.name) : '';
      var errMsg = e && e.message ? String(e.message) : String(e || '');
      var isQuota = /quota|exceeded|full|storage/i.test(errName + ' ' + errMsg) || (e && (e.code === 22 || e.code === 1014));
      return {
        ok: false,
        errorCode: isQuota ? 'QUOTA_EXCEEDED' : 'WRITE_ERROR',
        message: isQuota
          ? '本機儲存容量不足，本次變更尚未保存至瀏覽器（系統未擅自移除你的圖片）。建議先匯出 JSON 備份，或由本人選擇移除草稿圖片後重試。'
          : '寫入本機儲存空間失敗（' + (errMsg || '權限或空間受限') + '），變更尚未保存。建議立即匯出 JSON 備份。',
        hasLargeImage: hasImg
      };
    }
  }

  /**
   * 原子防誤刪清除：
   * 1. 必須傳入確認字詞「清除」（或 CLEAR）
   * 2. 僅使用單次原子 setItem 寫入空狀態（不先 removeItem），若寫入拋錯則明確回報失敗並保留原資料
   * 3. 保留無障礙與顯示偏好（字體大小、深淺主題、背景色、減少動態）避免視覺輔助使用者清除資料後突然失去可讀設定
   */
  function safeClearAllPersonalData(confirmText, storageBackend, currentState) {
    var token = String(confirmText || '').trim();
    if (token !== '清除' && token.toUpperCase() !== 'CLEAR') {
      return {
        cleared: false,
        error: 'CONFIRM_MISMATCH',
        reason: '未輸入確認字詞「清除」，已取消刪除操作以防誤刪。',
        state: currentState || null
      };
    }
    var store = storageBackend || (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store || typeof store.setItem !== 'function') {
      return {
        cleared: false,
        error: 'NO_STORAGE',
        reason: '清除失敗：無法存取本機儲存空間，已保留目前記憶體資料。',
        state: currentState || null
      };
    }

    var preservedPrefs = currentState && currentState.preferences
      ? sanitizePreferences(currentState.preferences)
      : createDefaultPreferences();
    var fresh = createCleanState(preservedPrefs);
    fresh.needsProfile.status = 'skipped';

    try {
      var serialized = JSON.stringify(buildSerializableCopy(fresh));
      store.setItem(STORAGE_KEY, serialized);
      // 若後端提供 getItem，進一步確認寫入結果確實生效
      if (typeof store.getItem === 'function') {
        var verifyRaw = store.getItem(STORAGE_KEY);
        if (verifyRaw !== serialized) {
          return {
            cleared: false,
            error: 'VERIFY_MISMATCH',
            reason: '清除失敗：儲存空間未確認空狀態寫入，已保留原有資料。',
            state: currentState || null
          };
        }
      }
      return {
        cleared: true,
        error: null,
        reason: '已原子寫入空狀態並清除本機全部個人紀錄（已保留你的顯示與無障礙偏好）。',
        state: fresh
      };
    } catch (e) {
      var errMsg = e && e.message ? String(e.message) : String(e || '');
      return {
        cleared: false,
        error: errMsg || 'WRITE_ERROR',
        reason: '清除失敗：本機儲存寫入發生錯誤（' + (errMsg || '儲存遭拒') + '），原有資料未遭清除，建議先匯出 JSON 備份。',
        state: currentState || null
      };
    }
  }

  function buildExportPayload(state) {
    var realEvents = (state.events || []).filter(function (e) { return !e.isSample; });
    var sampleEvents = (state.events || []).filter(function (e) { return Boolean(e.isSample); });
    var rawDraft = (state && state.draft) ? state.draft : createEmptyDraft();
    var draftAssist = sanitizeAssistDataSafe(rawDraft.assistData, rawDraft.selectedBActivities);
    return {
      app: 'EcoPet 智慧消費與生活需求夥伴（本機版）',
      schemaVersion: state.schemaVersion || 4,
      exportedAt: new Date().toISOString(),
      taiwanDate: todayStr(),
      privacyNote: '資料僅保存於你的本機瀏覽器，未上傳雲端，亦不含任何減碳或種樹換算值；匯出亦包含未完成評估草稿、情境協助輸入與包裝觀察表單草稿，以便儲存空間受限時備份。',
      preferences: sanitizePreferences(state.preferences),
      needsProfile: state.needsProfile,
      unfinishedDraft: {
        eventId: rawDraft.eventId || null,
        isSample: Boolean(rawDraft.isSample),
        step: rawDraft.step || 1,
        shoppingMode: (state && state.shoppingMode) || 'online',
        product: rawDraft.product || null,
        formInput: Object.assign({}, createEmptyDraft().formInput, rawDraft.formInput || {}),
        selectedModules: Array.isArray(rawDraft.selectedModules) ? rawDraft.selectedModules.slice() : [],
        answers: rawDraft.answers || {},
        selectedBActivities: draftAssist.B.selectedActivities.slice(),
        assistData: draftAssist,
        coolingDraftDate: rawDraft.coolingDraftDate || '',
        coolingDraftDays: rawDraft.coolingDraftDays || 7,
        coolingDraftNote: rawDraft.coolingDraftNote || '',
        coolingDraftAlt: rawDraft.coolingDraftAlt || '',
        purchaseFollowUpDays: rawDraft.purchaseFollowUpDays || 30,
        purchaseCustomDueDate: rawDraft.purchaseCustomDueDate || ''
      },
      realAssessmentEvents: realEvents,
      samplePracticeEventCount: sampleEvents.length,
      laterList: state.laterList || [],
      inventory: state.inventory || [],
      inventoryDraft: Object.assign(createEmptyInventoryDraft(), (state && state.inventoryDraft) || {}),
      packagingRecords: state.packagingRecords || [],
      packagingDraft: Object.assign(createEmptyPackagingDraft(), (state && state.packagingDraft) || {}),
      pointsLedger: (state && state.pointsLedger) || createEmptyPointsLedgerSafe(),
      serviceCandidates: state.serviceCandidates || [],
      actionLogs: state.logs || [],
      petPreferences: {
        enabled: state.pet.enabled,
        promptsEnabled: state.pet.promptsEnabled,
        ecoTipsEnabled: state.pet.ecoTipsEnabled,
        animationsEnabled: state.pet.animationsEnabled,
        soundEnabled: state.pet.soundEnabled,
        species: state.pet.species || 'leopard_cat',
        accessory: state.pet.accessory || 'none',
        background: state.pet.background || 'bg_default',
        tone: state.pet.tone,
        textLength: state.pet.textLength
      }
    };
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    getTaiwanDateStr: getTaiwanDateStr,
    todayStr: todayStr,
    addDaysStr: addDaysStr,
    createDefaultPreferences: createDefaultPreferences,
    sanitizePreferences: sanitizePreferences,
    createEmptyDraft: createEmptyDraft,
    createEmptyPackagingDraft: createEmptyPackagingDraft,
    createEmptyInventoryDraft: createEmptyInventoryDraft,
    createCleanState: createCleanState,
    loadState: loadState,
    saveState: saveState,
    safeClearAllPersonalData: safeClearAllPersonalData,
    buildExportPayload: buildExportPayload
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetStorage = api;
})(typeof window !== 'undefined' ? window : globalThis);
