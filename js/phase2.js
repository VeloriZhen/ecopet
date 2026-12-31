(function (globalScope) {
  'use strict';

  /* =========================================================================
   * EcoPet Phase 2 純函數與資料模組（零外部相依）
   * 涵蓋：
   *  - 消費情境分析（非人格／非心理量表，依真實回答與歷史事件計次）
   *  - 獨立可花點數帳本與 50 點外觀／背景兌換（不追溯舊事件、不與舊思考里程混用）
   *  - 外部 AI 額度試算器與商業購點規劃比較（全標尚未開放購買）
   *  - 物品資料庫圖片檔案格式／大小驗證與草稿結構
   *  - 循環服務目錄（授權虛構廠商範例，明確標示虛構・未合作・非真實報價）
   * ========================================================================= */

  var POINTS_FOR_ASSESS = 5;
  var POINTS_FOR_DECIDE = 5;
  var REDEEM_COST_STANDARD = 50;
  var MAX_SAFE_POINTS = 1000000000;
  var MAX_INVENTORY_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

  var ALLOWED_IMAGE_MIME = {
    'image/jpeg': true,
    'image/jpg': true,
    'image/png': true,
    'image/webp': true,
    'image/gif': true,
    'image/heic': true,
    'image/heif': true
  };

  /* -------------------------------------------------------------------------
   * 1. 可兌換外觀與背景目錄（原 4 種保育動物與 5 款自然配件永久免費，此為新增 50 點品項）
   * ------------------------------------------------------------------------- */
  var FREE_PET_BACKGROUNDS = [
    {
      id: 'bg_default',
      name: '淺山米白',
      cost: 0,
      free: true,
      desc: '預設自然留白背景（永久免費）'
    }
  ];

  var REDEEMABLE_ITEMS = [
    {
      id: 'acc_bamboo_hat',
      kind: 'accessory',
      name: '竹葉斗笠',
      cost: REDEEM_COST_STANDARD,
      desc: '手作竹葉小斗笠（可立即裝備於目前保育夥伴）'
    },
    {
      id: 'acc_explorer_bag',
      kind: 'accessory',
      name: '山林探索小包',
      cost: REDEEM_COST_STANDARD,
      desc: '簡約斜背小布包（可立即裝備於目前保育夥伴）'
    },
    {
      id: 'acc_lantern',
      kind: 'accessory',
      name: '微光小提燈',
      cost: REDEEM_COST_STANDARD,
      desc: '柔和夜行提燈裝飾（可立即裝備於目前保育夥伴）'
    },
    {
      id: 'bg_mist_forest',
      kind: 'background',
      name: '霧林淺山背景',
      cost: REDEEM_COST_STANDARD,
      desc: '淡青綠霧林山稜舞台背景'
    },
    {
      id: 'bg_wetland_breeze',
      kind: 'background',
      name: '河口濕地背景',
      cost: REDEEM_COST_STANDARD,
      desc: '柔和濕地蘆葦與水紋舞台背景'
    },
    {
      id: 'bg_starry_ridge',
      kind: 'background',
      name: '靜夜山稜背景',
      cost: REDEEM_COST_STANDARD,
      desc: '低飽和靜謐夜空與山景舞台背景'
    }
  ];

  function findRedeemableItem(itemId) {
    for (var i = 0; i < REDEEMABLE_ITEMS.length; i++) {
      if (REDEEMABLE_ITEMS[i].id === itemId) return REDEEMABLE_ITEMS[i];
    }
    return null;
  }

  function isValidBackgroundId(bgId) {
    if (bgId === 'bg_default') return true;
    var item = findRedeemableItem(bgId);
    return Boolean(item && item.kind === 'background');
  }

  var FREE_ACCESSORY_IDS = { none: true, leaf_hat: true, scarf: true, tote: true, flower: true };

  function isCosmeticUnlocked(kind, id, ledger) {
    if (kind === 'background') {
      if (!id || id === 'bg_default') return true;
      var bgItem = findRedeemableItem(id);
      if (!bgItem || bgItem.kind !== 'background') return false;
      return Boolean(ledger && Array.isArray(ledger.unlockedItems) && ledger.unlockedItems.indexOf(id) !== -1);
    }
    if (kind === 'accessory') {
      if (!id || FREE_ACCESSORY_IDS[id]) return true;
      var accItem = findRedeemableItem(id);
      if (!accItem || accItem.kind !== 'accessory') return false;
      return Boolean(ledger && Array.isArray(ledger.unlockedItems) && ledger.unlockedItems.indexOf(id) !== -1);
    }
    return false;
  }

  function getBackgroundInfo(bgId) {
    if (bgId === 'bg_default') return FREE_PET_BACKGROUNDS[0];
    var found = findRedeemableItem(bgId);
    if (found && found.kind === 'background') return found;
    return FREE_PET_BACKGROUNDS[0];
  }

  /* -------------------------------------------------------------------------
   * 2. 獨立可花點數帳本（嚴格整數、冪等去重、不追溯舊事件、不混用舊 recordPoints）
   * ------------------------------------------------------------------------- */
  function createEmptyPointsLedger() {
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

  function cloneLedger(ledger) {
    var src = ledger || createEmptyPointsLedger();
    return {
      balance: src.balance,
      totalEarned: src.totalEarned,
      totalSpent: src.totalSpent,
      awardedKeys: Object.assign({}, src.awardedKeys || {}),
      legacyEventIds: Object.assign({}, src.legacyEventIds || {}),
      unlockedItems: Array.isArray(src.unlockedItems) ? src.unlockedItems.slice() : [],
      entries: Array.isArray(src.entries) ? src.entries.map(function (e) { return Object.assign({}, e); }) : []
    };
  }

  function isNonNegSafeInt(n) {
    return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_SAFE_POINTS;
  }

  /**
   * 舊 v4 遷移與載入清理：
   * - 若無 pointsLedger（舊 v4 資料）：從 0 點起算，絕不把舊 pet.recordPoints 轉成可花點數，
   *   並將所有既有事件 ID 寫入 legacyEventIds，避免日後重開／重評舊事件追溯送點。
   * - 若已有 pointsLedger：驗證整數與收支一致性，清理無效 unlockedItems。
   */
  function sanitizePointsLedger(rawLedger, existingEvents) {
    var base = createEmptyPointsLedger();
    var evList = Array.isArray(existingEvents) ? existingEvents : [];

    if (!rawLedger || typeof rawLedger !== 'object') {
      for (var i = 0; i < evList.length; i++) {
        var ev = evList[i];
        if (ev && ev.eventId && !ev.isSample) {
          base.legacyEventIds[String(ev.eventId)] = true;
        }
      }
      return base;
    }

    var awardedKeys = {};
    if (rawLedger.awardedKeys && typeof rawLedger.awardedKeys === 'object') {
      var aKeys = Object.keys(rawLedger.awardedKeys);
      for (var a = 0; a < aKeys.length; a++) {
        if (rawLedger.awardedKeys[aKeys[a]] === true) {
          awardedKeys[aKeys[a]] = true;
        }
      }
    }

    var legacyEventIds = {};
    if (rawLedger.legacyEventIds && typeof rawLedger.legacyEventIds === 'object') {
      var lKeys = Object.keys(rawLedger.legacyEventIds);
      for (var l = 0; l < lKeys.length; l++) {
        if (rawLedger.legacyEventIds[lKeys[l]] === true) {
          legacyEventIds[lKeys[l]] = true;
        }
      }
    }

    var unlockedMap = {};
    var unlockedItems = [];
    if (Array.isArray(rawLedger.unlockedItems)) {
      for (var u = 0; u < rawLedger.unlockedItems.length; u++) {
        var uid = String(rawLedger.unlockedItems[u] || '');
        if (findRedeemableItem(uid) && !unlockedMap[uid]) {
          unlockedMap[uid] = true;
          unlockedItems.push(uid);
        }
      }
    }

    var entries = [];
    var calcEarned = 0;
    var calcSpent = 0;
    if (Array.isArray(rawLedger.entries)) {
      for (var k = 0; k < rawLedger.entries.length; k++) {
        var ent = rawLedger.entries[k];
        if (!ent || typeof ent !== 'object') continue;
        var amt = Number(ent.amount);
        if (!Number.isInteger(amt) || amt === 0 || Math.abs(amt) > MAX_SAFE_POINTS) continue;
        var kind = ent.type === 'spend' ? 'spend' : 'earn';
        if (kind === 'earn' && amt > 0) {
          calcEarned += amt;
        } else if (kind === 'spend' && amt < 0) {
          calcSpent += Math.abs(amt);
        } else {
          continue;
        }
        entries.push({
          id: String(ent.id || ('PTS-' + k)),
          type: kind,
          amount: amt,
          reason: String(ent.reason || ''),
          refKey: String(ent.refKey || ''),
          at: String(ent.at || '')
        });
      }
    }

    var totalEarned = isNonNegSafeInt(rawLedger.totalEarned) ? rawLedger.totalEarned : calcEarned;
    var totalSpent = isNonNegSafeInt(rawLedger.totalSpent) ? rawLedger.totalSpent : calcSpent;
    if (entries.length > 0 && entries.length < 200) {
      totalEarned = calcEarned;
      totalSpent = calcSpent;
    } else if (entries.length >= 200) {
      if (totalEarned < calcEarned) totalEarned = calcEarned;
      if (totalSpent < calcSpent) totalSpent = calcSpent;
    }
    var balance = totalEarned >= totalSpent ? (totalEarned - totalSpent) : 0;
    if (!isNonNegSafeInt(balance)) balance = 0;

    return {
      balance: balance,
      totalEarned: totalEarned,
      totalSpent: totalSpent,
      awardedKeys: awardedKeys,
      legacyEventIds: legacyEventIds,
      unlockedItems: unlockedItems,
      entries: entries.slice(0, 200)
    };
  }

  /**
   * 依唯一真實非示例新事件發放點數：
   * - milestone = 'assess'：完成整合分析 +5（須 status === 'completed'）
   * - milestone = 'decide'：首次記錄自主決定 +5（buy / defer / abandon 完全同等）
   * - 同一事件同一里程碑僅領一次（重整、重評、重入、連點皆不重領）
   * - 虛構示例、post_purchase_only 或舊 v4 遷移前既有事件絕不發放
   */
  function awardPointsForEvent(ledger, eventObj, milestone, nowIso) {
    var cur = cloneLedger(ledger);
    if (!eventObj || !eventObj.eventId) {
      return { awarded: false, amount: 0, code: 'INVALID_EVENT', reason: '缺少有效事件識別碼。', ledger: cur };
    }
    var evId = String(eventObj.eventId);
    if (eventObj.isSample === true) {
      return { awarded: false, amount: 0, code: 'SAMPLE_EXCLUDED', reason: '虛構示例不發放可花點數。', ledger: cur };
    }
    if (eventObj.type === 'post_purchase_only') {
      return { awarded: false, amount: 0, code: 'NOT_ASSESSMENT', reason: '僅真實購前評估事件計入點數。', ledger: cur };
    }
    if (cur.legacyEventIds[evId]) {
      return { awarded: false, amount: 0, code: 'LEGACY_NO_RETRO', reason: '舊版既有事件不追溯補發點數。', ledger: cur };
    }

    var amount = 0;
    var label = '';
    if (milestone === 'assess') {
      if (eventObj.status !== 'completed') {
        return { awarded: false, amount: 0, code: 'NOT_COMPLETED', reason: '尚未完成整合分析。', ledger: cur };
      }
      amount = POINTS_FOR_ASSESS;
      label = '完成購前分析';
    } else if (milestone === 'decide') {
      if (eventObj.decision !== 'buy' && eventObj.decision !== 'defer' && eventObj.decision !== 'abandon') {
        return { awarded: false, amount: 0, code: 'NO_DECISION', reason: '尚未記錄自主決定。', ledger: cur };
      }
      amount = POINTS_FOR_DECIDE;
      var decMap = { buy: '購買', defer: '暫緩／找替代', abandon: '放棄' };
      label = '首次記錄自主決定（' + decMap[eventObj.decision] + '）';
    } else {
      return { awarded: false, amount: 0, code: 'INVALID_MILESTONE', reason: '無效的點數里程碑。', ledger: cur };
    }

    var refKey = milestone + ':' + evId;
    if (cur.awardedKeys[refKey]) {
      return { awarded: false, amount: 0, code: 'ALREADY_AWARDED', reason: '此事件已領過此項點數，不重複發放。', ledger: cur };
    }

    if (!Number.isInteger(amount) || amount <= 0 || cur.balance + amount > MAX_SAFE_POINTS) {
      return { awarded: false, amount: 0, code: 'OVERFLOW', reason: '點數超出安全上限。', ledger: cur };
    }

    var prodName = (eventObj.productSnapshot && (eventObj.productSnapshot.model || eventObj.productSnapshot.name)) || '';
    var reasonText = label + (prodName ? '：' + prodName : '');
    var ts = nowIso || new Date().toISOString();

    cur.awardedKeys[refKey] = true;
    cur.balance += amount;
    cur.totalEarned += amount;
    cur.entries.unshift({
      id: 'PTS-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      type: 'earn',
      amount: amount,
      reason: reasonText,
      refKey: refKey,
      at: ts
    });
    if (cur.entries.length > 200) cur.entries.pop();

    return {
      awarded: true,
      amount: amount,
      code: 'AWARDED',
      reason: reasonText,
      ledger: cur
    };
  }

  /**
   * 50 點兌換外觀／背景（純函數，不修改傳入物件）：
   * - 重複兌換擋下不重扣
   * - 點數不足明確回報差額
   * - 整數驗證
   */
  function redeemCatalogItem(ledger, itemId, nowIso) {
    var cur = cloneLedger(ledger);
    var item = findRedeemableItem(itemId);
    if (!item) {
      return { ok: false, code: 'NOT_FOUND', message: '找不到此兌換項目。', ledger: cur, item: null };
    }
    if (!Number.isInteger(item.cost) || item.cost <= 0) {
      return { ok: false, code: 'INVALID_COST', message: '兌換點數設定無效。', ledger: cur, item: null };
    }
    if (cur.unlockedItems.indexOf(item.id) !== -1) {
      return { ok: false, code: 'ALREADY_UNLOCKED', message: '「' + item.name + '」已解鎖，可直接套用，不會重複扣點。', ledger: cur, item: item };
    }
    if (!isNonNegSafeInt(cur.balance)) {
      return { ok: false, code: 'INVALID_BALANCE', message: '點數餘額異常，無法兌換。', ledger: cur, item: item };
    }
    if (cur.balance < item.cost) {
      var diff = item.cost - cur.balance;
      return {
        ok: false,
        code: 'INSUFFICIENT_BALANCE',
        needed: diff,
        message: '點數不足：需要 ' + item.cost + ' 點，目前餘額 ' + cur.balance + ' 點（還差 ' + diff + ' 點）。完成真實評估與決定即可累積，不強迫消費。',
        ledger: cur,
        item: item
      };
    }

    var ts = nowIso || new Date().toISOString();
    cur.balance -= item.cost;
    cur.totalSpent += item.cost;
    cur.unlockedItems.push(item.id);
    cur.entries.unshift({
      id: 'PTS-SPEND-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      type: 'spend',
      amount: -item.cost,
      reason: '兌換' + (item.kind === 'background' ? '背景' : '外觀') + '：' + item.name,
      refKey: 'redeem:' + item.id,
      at: ts
    });
    if (cur.entries.length > 200) cur.entries.pop();

    return {
      ok: true,
      code: 'REDEEMED',
      message: '已用 ' + item.cost + ' 點兌換「' + item.name + '」並立即套用（餘額 ' + cur.balance + ' 點）。',
      ledger: cur,
      item: item
    };
  }

  /* -------------------------------------------------------------------------
   * 3. 消費情境分析（對應企劃書表 9：A–E 為單次購物情境，不是固定人格或科學量表）
   * ------------------------------------------------------------------------- */
  function analyzeCurrentEvent(params) {
    var p = params || {};
    var Engine = globalScope.EcoPetEngine;
    var selectedModules = Engine ? Engine.normalizeModules(p.selectedModules || []) : (p.selectedModules || []);
    var answers = p.answers || {};
    var assessment = p.assessment || null;
    var product = p.product || null;

    var checklist = Engine
      ? Engine.buildMergedChecklist(selectedModules, answers)
      : { fields: [], statusCounts: { answered: 0, unanswered: 0, not_applicable: 0, skipped: 0 }, totalCount: 0 };

    var userBasis = [];
    var missingOrSkipped = [];
    var notApplicableList = [];

    for (var i = 0; i < checklist.fields.length; i++) {
      var f = checklist.fields[i];
      if (f.status === 'answered') {
        userBasis.push({
          fieldId: f.id,
          label: f.label,
          scope: f.scope,
          value: f.value,
          provenance: 'self'
        });
      } else if (f.status === 'not_applicable') {
        notApplicableList.push({ fieldId: f.id, label: f.label, scope: f.scope });
      } else if (f.status === 'skipped') {
        missingOrSkipped.push({ fieldId: f.id, label: f.label, scope: f.scope, status: 'skipped', text: '已跳過「' + f.label + '」' });
      } else {
        missingOrSkipped.push({ fieldId: f.id, label: f.label, scope: f.scope, status: 'unanswered', text: '未填「' + f.label + '」' });
      }
    }

    var reasonsToBuy = assessment && assessment.sections ? assessment.sections.reasonsToBuy.slice() : [];
    var reasonsToPause = assessment && assessment.sections ? assessment.sections.reasonsToPause.slice() : [];
    var pendingItems = assessment && assessment.sections ? assessment.sections.pendingItems.slice() : [];
    var alternatives = assessment && assessment.sections ? assessment.sections.availableAlternatives.slice() : [];

    var situationDetails = selectedModules.map(function (mid) {
      var modDef = Engine && Engine.MODULES[mid] ? Engine.MODULES[mid] : { name: mid, shortDesc: '' };
      var exId = modDef.exclusiveFieldId;
      var exAns = answers[exId] || { status: 'unanswered', value: '' };
      var assistSummary = assessment && assessment.moduleAssists && assessment.moduleAssists.byModule
        ? assessment.moduleAssists.byModule[mid]
        : null;
      var hasAssistInput = Boolean(assistSummary && assistSummary.hasAnyInput);

      var evidenceText = '';
      if (exAns.status === 'answered') {
        evidenceText = '本人回答：' + exAns.value;
      } else if (exAns.status === 'not_applicable') {
        evidenceText = '本人標記此情境專屬項為「不適用」（不列缺漏）。';
      } else if (exAns.status === 'skipped') {
        evidenceText = '本人選擇先跳過專屬項（尚待補充，不做推論）。';
      } else if (hasAssistInput) {
        evidenceText = '主欄位未填，已納入本人於選用協助工具輸入的資料。';
      } else {
        evidenceText = '僅勾選情境、尚未填入實質依據，系統不推斷此情境的影響。';
      }

      var actionMap = {
        A: '比對單件與組合含運總價，跳脫倒數再決定。',
        B: '可先暫存「稍後想想」，留一段時間再看是否仍需要。',
        C: '核對推薦原文、合作揭露，並對照自身使用頻率與條件。',
        D: '先查現品維修／換零件報價，與換新淨支出並列對照。',
        E: '用相同單位核對現有庫存、消耗速度與保存期限再決定數量。'
      };

      return {
        moduleId: mid,
        name: modDef.name,
        status: exAns.status,
        hasSubstantiveInput: exAns.status === 'answered' || hasAssistInput,
        evidenceText: evidenceText,
        suggestedAction: actionMap[mid] || '回到生活需要與預算再決定。'
      };
    });

    // 可做行動（依實際輸入與缺漏整理，非強制）
    var actions = [];
    if (alternatives.length > 0) {
      actions.push('先檢視 ' + alternatives.length + ' 項可行替代（包含現有物品延續或公開非合作方式）。');
    }
    situationDetails.forEach(function (sd) {
      if (sd.hasSubstantiveInput) {
        actions.push(sd.moduleId + '・' + sd.name + '：' + sd.suggestedAction);
      }
    });
    if (missingOrSkipped.length > 0) {
      actions.push('尚有 ' + missingOrSkipped.length + ' 項未填或跳過欄位，可在結帳前補看或先放入「稍後想想」。');
    }
    if (actions.length === 0) {
      actions.push('確認用途、預算與現品後，自主選擇購買、暫緩或放棄。');
    }

    var answeredCount = checklist.statusCounts.answered;
    var hasAnyAssist = Boolean(assessment && assessment.moduleAssists && selectedModules.some(function (m) {
      return assessment.moduleAssists.byModule[m] && assessment.moduleAssists.byModule[m].hasAnyInput;
    }));
    var hasInsufficientData = answeredCount === 0 && !hasAnyAssist;

    return {
      isPersonalityTest: false,
      isValidatedPsychometricScale: false,
      necessityScore: null,
      framingNotice: 'A–E 為單次購物情境（不是固定人格或心理診斷量表）；以下僅依本次本人填答與紀錄整理，不生成必要性分數。',
      productName: product ? [product.brand, product.model || product.name].filter(Boolean).join(' ').trim() : '尚未指定商品',
      selectedModules: selectedModules,
      statusCounts: checklist.statusCounts,
      hasInsufficientData: hasInsufficientData,
      insufficientDataNotice: hasInsufficientData
        ? '目前尚未填寫任何檢核回答或協助資料（僅勾選情境標籤不構成消費分析）。請至少填寫用途、預算或現品資訊，系統才能整理具體依據。'
        : '',
      userBasis: userBasis,
      situationDetails: situationDetails,
      reasonsToBuy: reasonsToBuy,
      reasonsToPause: reasonsToPause,
      actionableNextSteps: actions,
      notApplicableList: notApplicableList,
      missingOrSkipped: missingOrSkipped,
      pendingItems: pendingItems
    };
  }

  /**
   * 歷史消費情境傾向彙整（嚴格依真實唯一非示例事件計次，空資料絕不造分數或標籤）
   */
  function analyzeHistoricalTendencies(events) {
    var raw = Array.isArray(events) ? events : [];
    var seen = {};
    var uniqueReal = [];
    var sampleExcluded = 0;

    for (var i = 0; i < raw.length; i++) {
      var ev = raw[i];
      if (!ev || !ev.eventId) continue;
      if (ev.isSample === true) {
        sampleExcluded += 1;
        continue;
      }
      if (!seen[ev.eventId]) {
        seen[ev.eventId] = ev;
        uniqueReal.push(ev);
      } else {
        seen[ev.eventId] = ev;
        for (var k = 0; k < uniqueReal.length; k++) {
          if (uniqueReal[k].eventId === ev.eventId) {
            uniqueReal[k] = ev;
            break;
          }
        }
      }
    }

    var moduleCounts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    var generalOnlyCount = 0;
    var totalSelections = 0;
    var decisions = { buy: 0, defer: 0, abandon: 0, undecided: 0 };

    for (var j = 0; j < uniqueReal.length; j++) {
      var item = uniqueReal[j];
      var mods = Array.isArray(item.modulesUsed) ? item.modulesUsed : [];
      var usedAny = false;
      var modSeen = {};
      for (var m = 0; m < mods.length; m++) {
        var mid = mods[m];
        if (moduleCounts[mid] !== undefined && !modSeen[mid]) {
          modSeen[mid] = true;
          moduleCounts[mid] += 1;
          totalSelections += 1;
          usedAny = true;
        }
      }
      if (!usedAny) generalOnlyCount += 1;
      if (item.decision === 'buy') decisions.buy += 1;
      else if (item.decision === 'defer') decisions.defer += 1;
      else if (item.decision === 'abandon') decisions.abandon += 1;
      else decisions.undecided += 1;
    }

    var ranked = ['A', 'B', 'C', 'D', 'E']
      .map(function (id) {
        var name = globalScope.EcoPetEngine && globalScope.EcoPetEngine.MODULES[id]
          ? globalScope.EcoPetEngine.MODULES[id].name
          : id;
        return { id: id, name: name, count: moduleCounts[id] };
      })
      .filter(function (x) { return x.count > 0; })
      .sort(function (a, b) { return b.count - a.count; });

    var tendencySummary = '';
    if (uniqueReal.length === 0) {
      tendencySummary = '尚無真實非示例紀錄，不產生傾向摘要或分數。';
    } else if (ranked.length === 0) {
      tendencySummary = '目前 ' + uniqueReal.length + ' 筆真實事件皆採一般檢核（未勾選 A–E 特定情境）。';
    } else {
      var top = ranked.slice(0, 2).map(function (r) { return r.id + '・' + r.name + '（' + r.count + ' 次）'; }).join('、');
      tendencySummary = '依 ' + uniqueReal.length + ' 筆真實唯一事件統計，較常出現的購物情境為：' + top + '（僅為歷史情境計次，非固定人格類型）。';
    }

    return {
      isEmpty: uniqueReal.length === 0,
      isPersonalityType: false,
      necessityScore: null,
      uniqueRealEventCount: uniqueReal.length,
      sampleExcludedCount: sampleExcluded,
      generalOnlyCount: generalOnlyCount,
      moduleCounts: moduleCounts,
      totalSelections: totalSelections,
      rankedSituations: ranked,
      decisions: decisions,
      tendencySummary: tendencySummary
    };
  }

  /* -------------------------------------------------------------------------
   * 4. 外部 AI 額度試算器與商業購點規劃比較（未串接商店／付費 AI，全標尚未開放購買）
   * ------------------------------------------------------------------------- */
  var STORE_POLICY_SOURCES = [
    {
      platform: 'Apple App Store',
      title: 'App Store Review Guidelines — In-App Purchase',
      url: 'https://developer.apple.com/app-store/review/guidelines/#in-app-purchase'
    },
    {
      platform: 'Google Play',
      title: 'Google Play Payments Policy',
      url: 'https://support.google.com/googleplay/android-developer/answer/9858738'
    }
  ];

  var STORE_BILLING_LIMITATIONS = [
    '尚未接入 Apple StoreKit 與 Google Play Billing 購點介面',
    '尚未建立正式商店商品 ID（Product ID）與平台幣別級距設定',
    '尚未建置伺服器端收據驗證（Receipt / Purchase Token Verification）與後端帳務服務',
    '正式商店含稅總價尚未設定，不冒稱 App Store 與 Google Play 統一定價'
  ];

  var RAW_COMMERCIAL_BUNDLES = [
    {
      id: 'bundle_100_30',
      label: '基礎規劃包',
      points: 100,
      priceTwd: 30,
      isBaseline: true,
      planningRole: '基準規劃方案'
    },
    {
      id: 'bundle_150_50',
      label: '中量規劃包（單價對照）',
      points: 150,
      priceTwd: 50,
      isBaseline: false,
      planningRole: '單價較高對照（不可稱優惠）'
    },
    {
      id: 'bundle_200_50',
      label: '優惠規劃包',
      points: 200,
      priceTwd: 50,
      isBaseline: false,
      planningRole: '優惠規劃方案'
    }
  ];

  function analyzePointBundles(bundles) {
    var list = Array.isArray(bundles) && bundles.length > 0 ? bundles : RAW_COMMERCIAL_BUNDLES;
    var baseline = list[0];
    var baseUnitPrice = baseline.priceTwd / baseline.points;

    return list.map(function (b) {
      var unitRaw = b.priceTwd / b.points;
      var diffPctRaw = ((unitRaw - baseUnitPrice) / baseUnitPrice) * 100;
      var diffPctRounded = Math.round(diffPctRaw * 10) / 10; // e.g. +11.1, -16.7
      var isCheaperThanBaseline = diffPctRaw < -0.05;
      var isMoreExpensiveThanBaseline = diffPctRaw > 0.05;

      var comparisonNote = '';
      if (b.id === baseline.id) {
        comparisonNote = '基準單價：每點 NT$' + unitRaw.toFixed(2);
      } else if (isMoreExpensiveThanBaseline) {
        comparisonNote = '每點 NT$' + unitRaw.toFixed(3) + '，較 100 點／NT$30 貴 ' + Math.abs(diffPctRounded).toFixed(1) + '%（不可稱為優惠）';
      } else if (isCheaperThanBaseline) {
        comparisonNote = '每點 NT$' + unitRaw.toFixed(2) + '，較 100 點／NT$30 便宜 ' + Math.abs(diffPctRounded).toFixed(1) + '%（優惠規劃）';
      } else {
        comparisonNote = '每點 NT$' + unitRaw.toFixed(2) + '（與基準相同）';
      }

      return {
        id: b.id,
        label: b.label,
        points: b.points,
        priceTwd: b.priceTwd,
        unitPriceRaw: unitRaw,
        unitPriceDisplay: Number(unitRaw.toFixed(4)),
        diffPctVsBaseline: diffPctRounded,
        isCheaperThanBaseline: isCheaperThanBaseline,
        isMoreExpensiveThanBaseline: isMoreExpensiveThanBaseline,
        canClaimDiscount: isCheaperThanBaseline,
        availableForPurchase: false,
        statusLabel: '尚未開放購買（僅規劃試算）',
        comparisonNote: comparisonNote
      };
    });
  }

  function calculateQuotaEstimate(balanceInput, pointsPerUseInput) {
    var bStr = String(balanceInput === undefined || balanceInput === null ? '' : balanceInput).trim();
    var cStr = String(pointsPerUseInput === undefined || pointsPerUseInput === null ? '10' : pointsPerUseInput).trim();
    var errors = [];

    var bNum = Number(bStr);
    if (bStr === '' || !Number.isFinite(bNum) || !Number.isInteger(bNum) || bNum < 0 || bNum > MAX_SAFE_POINTS) {
      errors.push('請輸入 0 以上的整數點數餘額。');
    }

    var cNum = Number(cStr);
    if (cStr === '' || !Number.isFinite(cNum) || !Number.isInteger(cNum) || cNum < 1 || cNum > MAX_SAFE_POINTS) {
      errors.push('請輸入大於 0 的整數單次耗點（例如 10）。');
    }

    if (errors.length > 0) {
      return {
        ok: false,
        errors: errors,
        balance: null,
        pointsPerUse: null,
        usableTimes: null,
        remainderPoints: null,
        shortfallForNext: null,
        isLiveAIService: false,
        isExternalAIEnabled: false
      };
    }

    var usableTimes = Math.floor(bNum / cNum);
    var remainder = bNum % cNum;
    var shortfallForNext = remainder === 0 ? cNum : (cNum - remainder);

    return {
      ok: true,
      errors: [],
      balance: bNum,
      pointsPerUse: cNum,
      usableTimes: usableTimes,
      remainderPoints: remainder,
      shortfallForNext: shortfallForNext,
      isLiveAIService: false,
      isExternalAIEnabled: false,
      note: '規劃試算：若外部 AI 分析以每次 ' + cNum + ' 點計價，' + bNum + ' 點可兌換 ' + usableTimes + ' 次（剩餘 ' + remainder + ' 點；再多 ' + shortfallForNext + ' 點可多兌 1 次）。此為純試算工具，外部 AI 服務尚未啟用，本機免費規則分析不扣點。'
    };
  }

  /* -------------------------------------------------------------------------
   * 5. 物品資料庫圖片檔案驗證與草稿結構（不假稱 OCR、不上傳雲端）
   * ------------------------------------------------------------------------- */
  function createEmptyInventoryDraft(todayDate) {
    return {
      editingId: null,
      name: '',
      category: '生活日用',
      spec: '',
      purpose: '',
      quantity: '',
      condition: '',
      holdingStatus: 'active',
      acquiredDate: todayDate || '',
      followUpDays: '30',
      plan: '',
      photoDataUrl: '',
      photoFileName: ''
    };
  }

  function validateInventoryImageFile(fileMeta) {
    if (!fileMeta || typeof fileMeta !== 'object') {
      return { ok: false, error: '未選取圖片檔案，請重新選擇 JPG、PNG 或 WebP 圖片。' };
    }
    var name = String(fileMeta.name || '').trim();
    var type = String(fileMeta.type || '').trim().toLowerCase();
    var size = Number(fileMeta.size);

    if (type === 'image/svg+xml' || /\.svg$/i.test(name)) {
      return { ok: false, error: '基於安全限制不接受 SVG 檔案，請改選 JPG、PNG 或 WebP 照片（原填寫草稿已保留）。' };
    }

    var extOk = /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(name);
    var mimeOk = Boolean(type && ALLOWED_IMAGE_MIME[type]);
    if (!mimeOk && !(type === '' && extOk)) {
      return { ok: false, error: '不支援的檔案格式（' + (type || name || '未知格式') + '）。請選擇 JPG、PNG、WebP、GIF 或 HEIC 圖片（原草稿已保留）。' };
    }

    if (!Number.isFinite(size) || size <= 0) {
      return { ok: false, error: '檔案大小無效或為空檔，請重新選擇照片（原草稿已保留）。' };
    }
    if (size > MAX_INVENTORY_IMAGE_BYTES) {
      var mb = (size / (1024 * 1024)).toFixed(1);
      return { ok: false, error: '照片檔案過大（' + mb + ' MB），請選擇 5 MB 以下的圖片（原草稿已保留）。' };
    }

    return { ok: true, error: '' };
  }

  /* -------------------------------------------------------------------------
   * 6. 循環服務目錄（使用者授權之全虛構廠商示範：無真實地址／電話／外連／評分／保證）
   * ------------------------------------------------------------------------- */
  var SERVICE_TYPES = [
    { id: 'ALL', label: '全部類型' },
    { id: 'repair', label: '維修' },
    { id: 'borrow', label: '借用' },
    { id: 'secondhand', label: '二手' },
    { id: 'resale', label: '轉售' },
    { id: 'donate', label: '轉贈' }
  ];

  var SERVICE_TYPE_TO_INV_ACTION = {
    repair: 'repair',
    borrow: 'borrow',
    secondhand: 'use',
    resale: 'donate',
    donate: 'donate'
  };

  var HYPOTHETICAL_CIRCULAR_DIRECTORY = [
    {
      id: 'SVC-FIX-01',
      serviceType: 'repair',
      serviceTypeLabel: '維修',
      name: '拾光小修所（虛構示範）',
      categories: ['3C 音訊與配件', '居家收納與家電'],
      serviceScope: '藍牙耳機換電池、小家電馬達清潔與線材檢修',
      hypotheticalPriceRange: '假設參考區間 NT$300–900（非真實報價）',
      conditionNote: '先確認主機可正常過電，實際請向真實店家詢價比較。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-FIX-02',
      serviceType: 'repair',
      serviceTypeLabel: '維修',
      name: '拾穗衣櫥改衣坊（虛構示範）',
      categories: ['服飾與穿搭', '生活日用'],
      serviceScope: '拉鍊更換、袖口修補、扣具與背帶車縫補強',
      hypotheticalPriceRange: '假設參考區間 NT$150–450（非真實報價）',
      conditionNote: '適合布料尚佳僅局部耗損的衣物與包袋。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-BRW-01',
      serviceType: 'borrow',
      serviceTypeLabel: '借用',
      name: '森鄰工具借物站（虛構示範）',
      categories: ['居家收納與家電', '生活日用', '其他生活用品'],
      serviceScope: '短期借用電鑽、蒸氣清潔機、收納測量工具',
      hypotheticalPriceRange: '假設押金／借用區間 NT$0–200（非真實報價）',
      conditionNote: '適合一年僅使用數次的低頻工具，減少購入後閒置。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-BRW-02',
      serviceType: 'borrow',
      serviceTypeLabel: '借用',
      name: '青禾校園共享櫃（虛構示範）',
      categories: ['3C 音訊與配件', '文具與學習工具', '服飾與穿搭'],
      serviceScope: '簡報轉接頭、錄音設備與面試正裝短期出借',
      hypotheticalPriceRange: '假設參考區間 NT$0–150（非真實報價）',
      conditionNote: '適合考試、面試或短期報告場合。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-2ND-01',
      serviceType: 'secondhand',
      serviceTypeLabel: '二手',
      name: '慢循二手選物屋（虛構示範）',
      categories: ['3C 音訊與配件', '生活日用', '文具與學習工具'],
      serviceScope: '經基本外觀與功能檢查之二手日常與學習用品',
      hypotheticalPriceRange: '假設參考區間：原價 4–7 折（非真實報價）',
      conditionNote: '購買二手前請自行現場核對序號、電池或配件完整度。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-RSL-01',
      serviceType: 'resale',
      serviceTypeLabel: '轉售',
      name: '再見好物寄賣坊（虛構示範）',
      categories: ['服飾與穿搭', '3C 音訊與配件', '居家收納與家電'],
      serviceScope: '協助閒置但功能完好之個人物品估價寄賣',
      hypotheticalPriceRange: '假設代售抽成區間 15%–25%（非真實報價）',
      conditionNote: '建議先清潔整理並保留原始配件說明。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    },
    {
      id: 'SVC-DON-01',
      serviceType: 'donate',
      serviceTypeLabel: '轉贈',
      name: '暖芽社區惜物角（虛構示範）',
      categories: ['生活日用', '個人護理', '服飾與穿搭', '文具與學習工具', '其他生活用品'],
      serviceScope: '社區交流未開封且未過期用品、完好書籍與衣物免費轉贈',
      hypotheticalPriceRange: '假設費用 NT$0（非真實報價）',
      conditionNote: '個人護理用品限未開封且標示效期內；請確認清潔無損。',
      disclosureBadge: '虛構示例・未合作・非真實報價',
      isFictionalVendor: true,
      isPartner: false,
      countsAsFact: false,
      countsAsOutcome: false
    }
  ];

  function filterCircularDirectory(filters) {
    var f = filters || {};
    var typeFilter = f.serviceType || 'ALL';
    var catFilter = f.category || 'ALL';
    var q = String(f.query || '').trim().toLowerCase();

    return HYPOTHETICAL_CIRCULAR_DIRECTORY.filter(function (entry) {
      if (typeFilter !== 'ALL' && entry.serviceType !== typeFilter) return false;
      if (catFilter !== 'ALL' && entry.categories.indexOf(catFilter) === -1) return false;
      if (q) {
        var hay = [entry.name, entry.serviceTypeLabel, entry.serviceScope, entry.conditionNote, entry.categories.join(' ')].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function findDirectoryEntry(entryId) {
    for (var i = 0; i < HYPOTHETICAL_CIRCULAR_DIRECTORY.length; i++) {
      if (HYPOTHETICAL_CIRCULAR_DIRECTORY[i].id === entryId) return HYPOTHETICAL_CIRCULAR_DIRECTORY[i];
    }
    return null;
  }

  function isPlannedActionLog(logEntry) {
    if (!logEntry || typeof logEntry !== 'object') return false;
    return logEntry.executionStatus === 'planned' ||
      logEntry.isPlanOnly === true ||
      logEntry.countsAsOutcome === false;
  }

  function buildPlannedServiceActionLog(params) {
    var p = params || {};
    return {
      id: p.id || ('ACT-PLAN-' + Date.now()),
      type: p.type || 'use',
      date: String(p.date || ''),
      note: String(p.note || ''),
      cost: String(p.cost || ''),
      executionStatus: 'planned',
      isPlanOnly: true,
      countsAsOutcome: false,
      linkedServiceId: String(p.linkedServiceId || '')
    };
  }

  function sanitizeServiceCandidates(rawList) {
    if (!Array.isArray(rawList)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < rawList.length; i++) {
      var c = rawList[i];
      if (!c || typeof c !== 'object') continue;
      var entry = findDirectoryEntry(c.serviceId);
      if (!entry || seen[entry.id]) continue;
      seen[entry.id] = true;
      var noteStr = String(c.inquiryNote !== undefined ? c.inquiryNote : (c.note || ''));
      out.push({
        serviceId: entry.id,
        name: entry.name,
        serviceType: entry.serviceType,
        serviceTypeLabel: entry.serviceTypeLabel,
        disclosureBadge: entry.disclosureBadge,
        linkedInventoryId: String(c.linkedInventoryId || ''),
        note: noteStr,
        inquiryNote: noteStr,
        savedAt: String(c.savedAt || ''),
        planStatus: 'planned',
        isFictionalVendor: true,
        isPartner: false,
        countsAsFact: false,
        countsAsCompletedOutcome: false
      });
    }
    return out;
  }

  var api = {
    POINTS_FOR_ASSESS: POINTS_FOR_ASSESS,
    POINTS_FOR_DECIDE: POINTS_FOR_DECIDE,
    REDEEM_COST_STANDARD: REDEEM_COST_STANDARD,
    MAX_INVENTORY_IMAGE_BYTES: MAX_INVENTORY_IMAGE_BYTES,
    FREE_PET_BACKGROUNDS: FREE_PET_BACKGROUNDS,
    REDEEMABLE_ITEMS: REDEEMABLE_ITEMS,
    STORE_POLICY_SOURCES: STORE_POLICY_SOURCES,
    STORE_BILLING_LIMITATIONS: STORE_BILLING_LIMITATIONS,
    SERVICE_TYPES: SERVICE_TYPES,
    SERVICE_TYPE_TO_INV_ACTION: SERVICE_TYPE_TO_INV_ACTION,
    HYPOTHETICAL_CIRCULAR_DIRECTORY: HYPOTHETICAL_CIRCULAR_DIRECTORY,
    findRedeemableItem: findRedeemableItem,
    isValidBackgroundId: isValidBackgroundId,
    isCosmeticUnlocked: isCosmeticUnlocked,
    getBackgroundInfo: getBackgroundInfo,
    createEmptyPointsLedger: createEmptyPointsLedger,
    sanitizePointsLedger: sanitizePointsLedger,
    awardPointsForEvent: awardPointsForEvent,
    redeemCatalogItem: redeemCatalogItem,
    analyzeCurrentEvent: analyzeCurrentEvent,
    analyzeHistoricalTendencies: analyzeHistoricalTendencies,
    analyzePointBundles: analyzePointBundles,
    calculateQuotaEstimate: calculateQuotaEstimate,
    createEmptyInventoryDraft: createEmptyInventoryDraft,
    validateInventoryImageFile: validateInventoryImageFile,
    filterCircularDirectory: filterCircularDirectory,
    findDirectoryEntry: findDirectoryEntry,
    isPlannedActionLog: isPlannedActionLog,
    buildPlannedServiceActionLog: buildPlannedServiceActionLog,
    sanitizeServiceCandidates: sanitizeServiceCandidates
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetPhase2 = api;
})(typeof window !== 'undefined' ? window : globalThis);
