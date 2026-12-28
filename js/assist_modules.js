(function (globalScope) {
  'use strict';

  var MODULE_IDS = ['A', 'B', 'C', 'D', 'E'];

  var ASSIST_OVERVIEW = {
    A: {
      id: 'A',
      name: '限時促銷',
      when: '看到折扣、限量或倒數，想提前下單',
      checklistFocus: '核對原計畫、沒有優惠是否仍需要',
      toolName: '單件／組合總支出比較（選用）',
      toolSummary: '並列含運費等總支出與平均單價，不捏造省下金額、不鼓勵多買。'
    },
    B: {
      id: 'B',
      name: '情緒性購物',
      when: '想透過購物紓壓、消遣或犒賞自己',
      checklistFocus: '由本人自述想獲得的感受與用途（不推斷心理）',
      toolName: '不花錢舒緩計畫與一鍵暫存（選用）',
      toolSummary: '自選舒緩行動計畫並可先暫存稍後評估；計畫明示未驗證執行、不算成果。'
    },
    C: {
      id: 'C',
      name: '社群推薦',
      when: '看到朋友、創作者或貼文推薦而心動',
      checklistFocus: '核對推薦來源、合作揭露與自身情境是否相符',
      toolName: '推薦原文網址、揭露與情境比對筆記（選用）',
      toolSummary: '安全記錄 http/https 原文連結與合作揭露狀態；未連線核驗，未見揭露不推論為自費。'
    },
    D: {
      id: 'D',
      name: '升級換代',
      when: '手邊已有同類物品，考慮換購新品',
      checklistFocus: '記錄現品問題、新品差異與維修可行性',
      toolName: '維修／換零件與換新支出比較（選用）',
      toolSummary: '依本人報價並列維修與換新支出；未知不預設可修或新品必要。'
    },
    E: {
      id: 'E',
      name: '備用囤購',
      when: '想多買備用、組合或湊免運門檻',
      checklistFocus: '盤點庫存、欲買數量、消耗速度、保存期限與總支出',
      toolName: '庫存、消耗速度與保存期限試算（選用）',
      toolSummary: '以統一數量與時間單位試算總量與預估使用時間；資訊不足或無效數值不武斷推論。'
    }
  };

  var TIME_UNIT_LABELS = {
    day: '天',
    week: '週',
    month: '個月'
  };

  var C_DISCLOSURE_LABELS = {
    '': '尚未確認合作揭露',
    unknown: '不知道是否有合作／業配',
    disclosed: '明確標示合作／業配／公關品',
    not_seen: '未見合作揭露（不推論必為自費心得）'
  };

  var D_FEASIBILITY_LABELS = {
    '': '尚未確認維修可行性',
    unknown: '不知道／尚未詢價（不預設可修或必換新）',
    feasible: '本人已確認可維修或更換零件',
    not_feasible: '本人已確認無法維修或無零件可換'
  };

  var MAX_SAFE_VALUE = 1e12;
  var MIN_SAFE_POSITIVE = 1e-6;

  function formatDisplayNumber(n) {
    if (typeof n !== 'number' || !Number.isFinite(n)) return null;
    if (n === 0) return 0;
    var abs = Math.abs(n);
    if (abs > MAX_SAFE_VALUE) return null;
    if (abs >= 0.01) {
      var r2 = Math.round(n * 100) / 100;
      return Number.isFinite(r2) && Math.abs(r2) <= MAX_SAFE_VALUE ? r2 : null;
    }
    var rSmall = Number(n.toPrecision(4));
    if (!Number.isFinite(rSmall) || rSmall === 0) return null;
    return rSmall;
  }

  function safeAdd(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
      return { ok: false, raw: null, display: null };
    }
    var raw = a + b;
    if (!Number.isFinite(raw) || Math.abs(raw) > MAX_SAFE_VALUE) {
      return { ok: false, raw: null, display: null };
    }
    var disp = formatDisplayNumber(raw);
    if (disp === null) return { ok: false, raw: null, display: null };
    return { ok: true, raw: raw, display: disp };
  }

  function safeSub(a, b) {
    if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
      return { ok: false, raw: null, display: null };
    }
    var raw = a - b;
    if (!Number.isFinite(raw) || Math.abs(raw) > MAX_SAFE_VALUE) {
      return { ok: false, raw: null, display: null };
    }
    var disp = formatDisplayNumber(raw);
    if (disp === null) return { ok: false, raw: null, display: null };
    return { ok: true, raw: raw, display: disp };
  }

  function safeDiv(num, den) {
    if (typeof num !== 'number' || typeof den !== 'number' || !Number.isFinite(num) || !Number.isFinite(den) || den <= 0) {
      return { ok: false, raw: null, display: null };
    }
    var raw = num / den;
    if (!Number.isFinite(raw) || Math.abs(raw) > MAX_SAFE_VALUE) {
      return { ok: false, raw: null, display: null };
    }
    if (num > 0 && raw === 0) {
      return { ok: false, raw: null, display: null };
    }
    var disp = formatDisplayNumber(raw);
    if (disp === null) return { ok: false, raw: null, display: null };
    return { ok: true, raw: raw, display: disp };
  }

  function safePct(part, whole) {
    var d = safeDiv(part, whole);
    if (!d.ok) return { ok: false, raw: null, display: null };
    var pctRaw = d.raw * 100;
    if (!Number.isFinite(pctRaw) || Math.abs(pctRaw) > MAX_SAFE_VALUE) {
      return { ok: false, raw: null, display: null };
    }
    var disp = formatDisplayNumber(pctRaw);
    if (disp === null) return { ok: false, raw: null, display: null };
    return { ok: true, raw: pctRaw, display: disp };
  }

  /**
   * 嚴格解析選填數字：
   * - 空白絕不當作 0
   * - 區分 empty / positive / zero / negative / out_of_range / invalid
   * - 保留原始正數精度至計算後再格式化，避免如 0.004 先四捨五入成 0；並顯式攔截溢位／極端下溢
   */
  function parseOptionalNumber(raw) {
    if (raw === null || raw === undefined) {
      return { state: 'empty', value: null };
    }
    var s = String(raw).trim();
    if (s === '') {
      return { state: 'empty', value: null };
    }
    var n = Number(s);
    if (!Number.isFinite(n)) {
      return { state: 'invalid', value: null };
    }
    if (n < 0) {
      return { state: 'negative', value: n };
    }
    if (n === 0) {
      return { state: 'zero', value: 0 };
    }
    if (n > MAX_SAFE_VALUE || n < MIN_SAFE_POSITIVE) {
      return { state: 'out_of_range', value: null };
    }
    return { state: 'positive', value: n };
  }

  function createEmptyAssistData() {
    return {
      A: {
        singlePrice: '',
        singleShipping: '',
        bundleTotalPrice: '',
        bundleShipping: '',
        bundleQty: '',
        conditionNote: ''
      },
      B: {
        selectedActivities: [],
        customActivity: '',
        plannedPauseNote: ''
      },
      C: {
        sourceUrl: '',
        authorOrChannel: '',
        disclosure: '',
        fitNotes: '',
        diffNotes: ''
      },
      D: {
        repairFeasibility: '',
        repairCost: '',
        newProductPrice: '',
        tradeInOrResale: '',
        keyDiffNeeded: ''
      },
      E: {
        unitName: '',
        timeUnit: 'month',
        existingStock: '',
        plannedBuyQty: '',
        consumptionRate: '',
        shelfLifeValue: '',
        bundleTotalSpend: ''
      }
    };
  }

  function sanitizeStr(val) {
    if (val === null || val === undefined) return '';
    return String(val);
  }

  function sanitizeAssistData(raw, legacyBActivities) {
    var base = createEmptyAssistData();
    var src = (raw && typeof raw === 'object') ? raw : {};

    if (src.A && typeof src.A === 'object') {
      base.A.singlePrice = sanitizeStr(src.A.singlePrice);
      base.A.singleShipping = sanitizeStr(src.A.singleShipping);
      base.A.bundleTotalPrice = sanitizeStr(src.A.bundleTotalPrice);
      base.A.bundleShipping = sanitizeStr(src.A.bundleShipping);
      base.A.bundleQty = sanitizeStr(src.A.bundleQty);
      base.A.conditionNote = sanitizeStr(src.A.conditionNote);
    }

    var rawBList = (src.B && Array.isArray(src.B.selectedActivities))
      ? src.B.selectedActivities
      : (Array.isArray(legacyBActivities) ? legacyBActivities : []);
    var seenB = {};
    for (var bi = 0; bi < rawBList.length; bi++) {
      var bIdx = parseInt(rawBList[bi], 10);
      if (!isNaN(bIdx) && bIdx >= 0 && !seenB[bIdx]) {
        seenB[bIdx] = true;
        base.B.selectedActivities.push(bIdx);
      }
    }
    if (src.B && typeof src.B === 'object') {
      base.B.customActivity = sanitizeStr(src.B.customActivity);
      base.B.plannedPauseNote = sanitizeStr(src.B.plannedPauseNote);
    }

    if (src.C && typeof src.C === 'object') {
      base.C.sourceUrl = sanitizeStr(src.C.sourceUrl);
      base.C.authorOrChannel = sanitizeStr(src.C.authorOrChannel);
      var validDisc = { '': true, unknown: true, disclosed: true, not_seen: true };
      base.C.disclosure = validDisc[src.C.disclosure] ? src.C.disclosure : '';
      base.C.fitNotes = sanitizeStr(src.C.fitNotes);
      base.C.diffNotes = sanitizeStr(src.C.diffNotes);
    }

    if (src.D && typeof src.D === 'object') {
      var validFeas = { '': true, unknown: true, feasible: true, not_feasible: true };
      base.D.repairFeasibility = validFeas[src.D.repairFeasibility] ? src.D.repairFeasibility : '';
      base.D.repairCost = sanitizeStr(src.D.repairCost);
      base.D.newProductPrice = sanitizeStr(src.D.newProductPrice);
      base.D.tradeInOrResale = sanitizeStr(src.D.tradeInOrResale);
      base.D.keyDiffNeeded = sanitizeStr(src.D.keyDiffNeeded);
    }

    if (src.E && typeof src.E === 'object') {
      base.E.unitName = sanitizeStr(src.E.unitName);
      base.E.timeUnit = TIME_UNIT_LABELS[src.E.timeUnit] ? src.E.timeUnit : 'month';
      base.E.existingStock = sanitizeStr(src.E.existingStock);
      base.E.plannedBuyQty = sanitizeStr(src.E.plannedBuyQty);
      base.E.consumptionRate = sanitizeStr(src.E.consumptionRate);
      base.E.shelfLifeValue = sanitizeStr(src.E.shelfLifeValue);
      base.E.bundleTotalSpend = sanitizeStr(src.E.bundleTotalSpend);
    }

    return base;
  }

  /**
   * 模組 A：單件 vs 組合總價試算（明示是否含運費；空白不當 0；數量不同僅列總支出與平均單價，不捏造省下金額）
   */
  function calculatePromoCompare(rawA) {
    var a = sanitizeAssistData({ A: rawA }).A;
    var sPrice = parseOptionalNumber(a.singlePrice);
    var sShip = parseOptionalNumber(a.singleShipping);
    var bPrice = parseOptionalNumber(a.bundleTotalPrice);
    var bShip = parseOptionalNumber(a.bundleShipping);
    var bQty = parseOptionalNumber(a.bundleQty);
    var cond = a.conditionNote.trim();

    var errors = [];
    var notes = [];

    if (sPrice.state === 'negative' || sPrice.state === 'invalid') errors.push('單件價格須為 0 以上的有效數字。');
    else if (sPrice.state === 'out_of_range') errors.push('單件價格超出可安全試算範圍，無法計算。');

    if (sShip.state === 'negative' || sShip.state === 'invalid') errors.push('單件運費／附加費須為 0 以上的有效數字。');
    else if (sShip.state === 'out_of_range') errors.push('單件運費／附加費超出可安全試算範圍，無法計算。');

    if (bPrice.state === 'negative' || bPrice.state === 'invalid') errors.push('組合總價須為 0 以上的有效數字。');
    else if (bPrice.state === 'out_of_range') errors.push('組合總價超出可安全試算範圍，無法計算。');

    if (bShip.state === 'negative' || bShip.state === 'invalid') errors.push('組合運費／附加費須為 0 以上的有效數字。');
    else if (bShip.state === 'out_of_range') errors.push('組合運費／附加費超出可安全試算範圍，無法計算。');

    if (bQty.state === 'zero' || bQty.state === 'negative' || bQty.state === 'invalid') {
      errors.push('組合件數須為大於 0 的數字，無法計算平均單價。');
    } else if (bQty.state === 'out_of_range') {
      errors.push('組合件數過小或超出可安全試算範圍，無法計算平均單價。');
    }

    var singleTotalRaw = null;
    var singleTotal = null;
    var singleIncludesShipping = false;
    if (sPrice.state === 'positive' || sPrice.state === 'zero') {
      if (sShip.state === 'positive' || sShip.state === 'zero') {
        var sAdd = safeAdd(sPrice.value, sShip.value);
        if (sAdd.ok) {
          singleTotalRaw = sAdd.raw;
          singleTotal = sAdd.display;
          singleIncludesShipping = true;
        } else {
          errors.push('單件總支出超出可安全試算範圍，無法計算。');
        }
      } else if (sShip.state === 'empty') {
        var sDisp = formatDisplayNumber(sPrice.value);
        if (sDisp !== null) {
          singleTotalRaw = sPrice.value;
          singleTotal = sDisp;
          singleIncludesShipping = false;
          notes.push('單件方案尚未填寫運費／附加費，目前總計僅反映單件標價。');
        } else {
          errors.push('單件價格超出可安全試算範圍，無法計算。');
        }
      }
    } else if (sPrice.state === 'empty' && (sShip.state === 'positive' || sShip.state === 'zero')) {
      notes.push('僅填寫單件運費、尚未填單件價格（空白不視為 0），暫不計算單件總支出。');
    }

    var bundleTotalRaw = null;
    var bundleTotal = null;
    var bundleIncludesShipping = false;
    if (bPrice.state === 'positive' || bPrice.state === 'zero') {
      if (bShip.state === 'positive' || bShip.state === 'zero') {
        var bAdd = safeAdd(bPrice.value, bShip.value);
        if (bAdd.ok) {
          bundleTotalRaw = bAdd.raw;
          bundleTotal = bAdd.display;
          bundleIncludesShipping = true;
        } else {
          errors.push('組合總支出超出可安全試算範圍，無法計算。');
        }
      } else if (bShip.state === 'empty') {
        var bDisp = formatDisplayNumber(bPrice.value);
        if (bDisp !== null) {
          bundleTotalRaw = bPrice.value;
          bundleTotal = bDisp;
          bundleIncludesShipping = false;
          notes.push('組合方案尚未填寫運費／附加費，目前總計僅反映組合標價。');
        } else {
          errors.push('組合總價超出可安全試算範圍，無法計算。');
        }
      }
    } else if (bPrice.state === 'empty' && (bShip.state === 'positive' || bShip.state === 'zero')) {
      notes.push('僅填寫組合運費、尚未填組合總價（空白不視為 0），暫不計算組合總支出。');
    }

    var bundleQtyRaw = bQty.state === 'positive' ? bQty.value : null;
    var bundleQtyVal = bundleQtyRaw !== null ? formatDisplayNumber(bundleQtyRaw) : null;
    var bundleAvgUnitPrice = null;
    if (bundleTotalRaw !== null && bundleQtyRaw !== null) {
      var avgDiv = safeDiv(bundleTotalRaw, bundleQtyRaw);
      if (avgDiv.ok) {
        bundleAvgUnitPrice = avgDiv.display;
      } else {
        errors.push('組合平均單價超出可安全試算範圍，無法計算。');
      }
    }

    var totalOutlayDiff = null;
    if (singleTotalRaw !== null && bundleTotalRaw !== null) {
      var diffSub = safeSub(bundleTotalRaw, singleTotalRaw);
      if (diffSub.ok) {
        totalOutlayDiff = diffSub.display;
      } else {
        errors.push('單件與組合總支出差額超出可安全試算範圍，無法計算。');
      }
    }

    var differentQuantities = Boolean(bundleQtyRaw !== null && bundleQtyRaw !== 1);
    if (differentQuantities && singleTotal !== null && bundleTotal !== null) {
      notes.push('單件與組合數量不同：僅呈現各自總支出與平均單價，不捏造「省下金額」，亦不建議多買。');
    }

    var hasAnyInput = Boolean(
      sPrice.state !== 'empty' || sShip.state !== 'empty' ||
      bPrice.state !== 'empty' || bShip.state !== 'empty' ||
      bQty.state !== 'empty' || cond !== ''
    );

    return {
      hasAnyInput: hasAnyInput,
      errors: errors,
      notes: notes,
      singleTotal: singleTotal,
      singleIncludesShipping: singleIncludesShipping,
      bundleTotal: bundleTotal,
      bundleIncludesShipping: bundleIncludesShipping,
      bundleQty: bundleQtyVal,
      bundleAvgUnitPrice: bundleAvgUnitPrice,
      totalOutlayDiff: totalOutlayDiff,
      differentQuantities: differentQuantities,
      conditionNote: cond,
      claimedSavings: null // 明確不捏造省下金額
    };
  }

  /**
   * 模組 B：不花錢舒緩活動計畫（明示為「計畫／未驗證執行」，不得算作替代採納或環境成果）
   */
  function evaluateMoodPlan(rawB, activityCatalog) {
    var b = sanitizeAssistData({ B: rawB }).B;
    var catalog = Array.isArray(activityCatalog) && activityCatalog.length > 0
      ? activityCatalog
      : (globalScope.EcoPetData && Array.isArray(globalScope.EcoPetData.NON_SHOPPING_ACTIVITIES)
        ? globalScope.EcoPetData.NON_SHOPPING_ACTIVITIES
        : []);
    var plannedItems = [];
    for (var i = 0; i < b.selectedActivities.length; i++) {
      var idx = b.selectedActivities[i];
      if (catalog[idx]) {
        plannedItems.push(catalog[idx]);
      } else {
        plannedItems.push('不花錢舒緩活動選項 #' + (idx + 1));
      }
    }
    var customAct = b.customActivity.trim();
    if (customAct) {
      plannedItems.push('自訂：' + customAct);
    }
    var pauseNote = b.plannedPauseNote.trim();
    var hasAnyInput = plannedItems.length > 0 || pauseNote !== '';

    return {
      hasAnyInput: hasAnyInput,
      plannedActivities: plannedItems,
      selectedIndices: b.selectedActivities.slice(),
      customActivity: customAct,
      plannedPauseNote: pauseNote,
      executionStatus: 'planned_unverified',
      statusLabel: '行動計畫（尚未驗證執行）',
      countsAsAlternativeAdoption: false,
      countsAsEnvironmentalOutcome: false
    };
  }

  /**
   * 模組 C：社群推薦原文網址、合作揭露與情境相符／差異核對（沿用安全 URL 檢核，未連線核驗）
   */
  function evaluateSocialCheck(rawC, validateSafeHttpUrl) {
    var c = sanitizeAssistData({ C: rawC }).C;
    var urlRaw = c.sourceUrl.trim();
    var urlState = 'empty';
    var safeUrl = '';
    var urlError = '';

    if (urlRaw) {
      if (typeof validateSafeHttpUrl === 'function') {
        var check = validateSafeHttpUrl(urlRaw);
        if (check.valid) {
          urlState = 'valid';
          safeUrl = check.normalized;
        } else {
          urlState = 'invalid';
          urlError = check.reason || '不安全的連結格式';
        }
      } else if (/^https?:\/\/[^\s"'<>]+$/i.test(urlRaw)) {
        urlState = 'valid';
        safeUrl = urlRaw;
      } else {
        urlState = 'invalid';
        urlError = '僅接受安全的 http:// 或 https:// 網址';
      }
    }

    var author = c.authorOrChannel.trim();
    var fit = c.fitNotes.trim();
    var diff = c.diffNotes.trim();
    var hasAnyInput = Boolean(urlRaw || author || c.disclosure || fit || diff);

    return {
      hasAnyInput: hasAnyInput,
      urlState: urlState,
      safeUrl: safeUrl,
      urlError: urlError,
      liveVerified: false,
      authorOrChannel: author,
      disclosure: c.disclosure,
      disclosureLabel: C_DISCLOSURE_LABELS[c.disclosure] || C_DISCLOSURE_LABELS[''],
      fitNotes: fit,
      diffNotes: diff
    };
  }

  /**
   * 模組 D：升級換代維修報價與換新支出比較（空白不當 0；未知不預設維修可行或新品必要）
   */
  function calculateUpgradeCompare(rawD) {
    var d = sanitizeAssistData({ D: rawD }).D;
    var rCost = parseOptionalNumber(d.repairCost);
    var nPrice = parseOptionalNumber(d.newProductPrice);
    var resale = parseOptionalNumber(d.tradeInOrResale);
    var keyDiff = d.keyDiffNeeded.trim();

    var errors = [];
    var notes = [];
    if (rCost.state === 'negative' || rCost.state === 'invalid') errors.push('維修／換零件報價須為 0 以上的有效數字。');
    else if (rCost.state === 'out_of_range') errors.push('維修／換零件報價超出可安全試算範圍，無法計算。');

    if (nPrice.state === 'negative' || nPrice.state === 'invalid') errors.push('換新商品支出須為 0 以上的有效數字。');
    else if (nPrice.state === 'out_of_range') errors.push('換新商品支出超出可安全試算範圍，無法計算。');

    if (resale.state === 'negative' || resale.state === 'invalid') errors.push('舊品折抵／二手估價須為 0 以上的有效數字。');
    else if (resale.state === 'out_of_range') errors.push('舊品折抵／二手估價超出可安全試算範圍，無法計算。');

    var repairRaw = (rCost.state === 'positive' || rCost.state === 'zero') ? rCost.value : null;
    var newPriceRaw = (nPrice.state === 'positive' || nPrice.state === 'zero') ? nPrice.value : null;
    var resaleRaw = (resale.state === 'positive' || resale.state === 'zero') ? resale.value : null;

    var repairCostVal = repairRaw !== null ? formatDisplayNumber(repairRaw) : null;
    var newPriceVal = newPriceRaw !== null ? formatDisplayNumber(newPriceRaw) : null;
    var resaleVal = resaleRaw !== null ? formatDisplayNumber(resaleRaw) : null;

    var netNewRaw = null;
    var netNewCost = null;
    var netIncludesResale = false;
    if (newPriceRaw !== null) {
      if (resaleRaw !== null) {
        var netSub = safeSub(newPriceRaw, resaleRaw);
        if (netSub.ok) {
          if (netSub.raw < 0) {
            netNewRaw = 0;
            netNewCost = 0;
            notes.push('填寫的舊品估價高於新品價格，換新淨支出以下限 NT$0 呈現，請核對數值。');
          } else {
            netNewRaw = netSub.raw;
            netNewCost = netSub.display;
          }
          netIncludesResale = true;
        } else {
          errors.push('換新淨支出超出可安全試算範圍，無法計算。');
        }
      } else if (resale.state === 'empty') {
        netNewRaw = newPriceRaw;
        netNewCost = newPriceVal;
        netIncludesResale = false;
      }
    }

    var spendDiff = null;
    if (repairRaw !== null && netNewRaw !== null) {
      var dSub = safeSub(netNewRaw, repairRaw);
      if (dSub.ok) spendDiff = dSub.display;
      else errors.push('維修與換新支出差額超出可安全試算範圍，無法計算。');
    }

    var repairSharePct = null;
    if (repairRaw !== null && netNewRaw !== null && netNewRaw > 0) {
      var pctOut = safePct(repairRaw, netNewRaw);
      if (pctOut.ok) repairSharePct = pctOut.display;
      else notes.push('維修占換新比例數值超出可顯示範圍，僅保留雙方金額對照。');
    }

    if (d.repairFeasibility === '' || d.repairFeasibility === 'unknown') {
      notes.push('維修可行性尚未確認或未知：不預設可維修，亦不預設必須換新。');
    }

    var hasAnyInput = Boolean(
      d.repairFeasibility !== '' || rCost.state !== 'empty' ||
      nPrice.state !== 'empty' || resale.state !== 'empty' || keyDiff !== ''
    );

    return {
      hasAnyInput: hasAnyInput,
      errors: errors,
      notes: notes,
      repairFeasibility: d.repairFeasibility,
      repairFeasibilityLabel: D_FEASIBILITY_LABELS[d.repairFeasibility] || D_FEASIBILITY_LABELS[''],
      repairCost: repairCostVal,
      newProductPrice: newPriceVal,
      tradeInOrResale: resaleVal,
      netNewCost: netNewCost,
      netIncludesResale: netIncludesResale,
      spendDiff: spendDiff,
      repairSharePct: repairSharePct,
      keyDiffNeeded: keyDiff
    };
  }

  /**
   * 模組 E：備用囤購庫存、消耗速度與保存期限試算
   * - 明確相同數量單位與時間單位
   * - 未知 / 0 / 負值絕不產生 NaN、Infinity 或武斷過量結論
   */
  function calculateStockpileEstimate(rawE) {
    var e = sanitizeAssistData({ E: rawE }).E;
    var unitLabel = e.unitName.trim() || '單位';
    var hasExplicitUnit = e.unitName.trim() !== '';
    var timeUnit = e.timeUnit;
    var timeLabel = TIME_UNIT_LABELS[timeUnit] || '個月';

    var stock = parseOptionalNumber(e.existingStock);
    var buyQty = parseOptionalNumber(e.plannedBuyQty);
    var rate = parseOptionalNumber(e.consumptionRate);
    var shelf = parseOptionalNumber(e.shelfLifeValue);
    var spend = parseOptionalNumber(e.bundleTotalSpend);

    var errors = [];
    var notes = [];

    if (stock.state === 'negative' || stock.state === 'invalid') errors.push('現有庫存量不可為負數或無效數字。');
    else if (stock.state === 'out_of_range') errors.push('現有庫存量超出可安全試算範圍，無法計算。');

    if (buyQty.state === 'zero' || buyQty.state === 'negative' || buyQty.state === 'invalid') {
      errors.push('本次欲買數量須為大於 0 的數字。');
    } else if (buyQty.state === 'out_of_range') {
      errors.push('本次欲買數量過小或超出可安全試算範圍，無法計算。');
    }

    if (rate.state === 'zero' || rate.state === 'negative' || rate.state === 'invalid') {
      errors.push('消耗速度須為大於 0 的數字，無法推算預估使用時間。');
    } else if (rate.state === 'out_of_range') {
      errors.push('消耗速度過小或超出可安全試算範圍，無法推算預估使用時間。');
    }

    if (shelf.state === 'zero' || shelf.state === 'negative' || shelf.state === 'invalid') {
      errors.push('保存／可用期限須為大於 0 的數字。');
    } else if (shelf.state === 'out_of_range') {
      errors.push('保存／可用期限過小或超出可安全試算範圍，無法計算。');
    }

    if (spend.state === 'negative' || spend.state === 'invalid') {
      errors.push('本次總支出不可為負數或無效數字。');
    } else if (spend.state === 'out_of_range') {
      errors.push('本次總支出超出可安全試算範圍，無法計算。');
    }

    // 保留原始精度參與計算，避免如 0.004 先四捨五入成 0 而無法試算
    var stockRaw = (stock.state === 'positive' || stock.state === 'zero') ? stock.value : null;
    var buyRaw = buyQty.state === 'positive' ? buyQty.value : null;
    var rateRaw = rate.state === 'positive' ? rate.value : null;
    var shelfRaw = shelf.state === 'positive' ? shelf.value : null;
    var spendRaw = (spend.state === 'positive' || spend.state === 'zero') ? spend.value : null;

    var stockVal = stockRaw !== null ? formatDisplayNumber(stockRaw) : null;
    var buyVal = buyRaw !== null ? formatDisplayNumber(buyRaw) : null;
    var rateVal = rateRaw !== null ? formatDisplayNumber(rateRaw) : null;
    var shelfVal = shelfRaw !== null ? formatDisplayNumber(shelfRaw) : null;
    var spendVal = spendRaw !== null ? formatDisplayNumber(spendRaw) : null;

    var totalRaw = null;
    var totalQty = null;
    var totalIncludesExisting = false;
    if (stockRaw !== null && buyRaw !== null) {
      var tAdd = safeAdd(stockRaw, buyRaw);
      if (tAdd.ok) {
        totalRaw = tAdd.raw;
        totalQty = tAdd.display;
        totalIncludesExisting = true;
      } else {
        errors.push('總計數量超出可安全試算範圍，無法計算。');
      }
    } else if (buyRaw !== null && stock.state === 'empty') {
      totalRaw = buyRaw;
      totalQty = buyVal;
      totalIncludesExisting = false;
      notes.push('現有庫存未填，以下僅依本次欲買數量呈現（未計入家中既有庫存）。');
    }

    var existingDuration = null;
    if (stockRaw !== null && stockRaw > 0 && rateRaw !== null && rateRaw > 0) {
      var exDiv = safeDiv(stockRaw, rateRaw);
      if (exDiv.ok) existingDuration = exDiv.display;
      else errors.push('現有庫存預估使用時間超出可安全試算範圍，無法計算。');
    }

    var estimatedDurationRaw = null;
    var estimatedDuration = null;
    if (totalRaw !== null && totalRaw > 0 && rateRaw !== null && rateRaw > 0) {
      var estDiv = safeDiv(totalRaw, rateRaw);
      if (estDiv.ok) {
        estimatedDurationRaw = estDiv.raw;
        estimatedDuration = estDiv.display;
      } else {
        errors.push('總量預估使用時間超出可安全試算範圍，無法計算。');
      }
    }

    var exceedsShelfLife = null;
    if (estimatedDurationRaw !== null && estimatedDuration !== null && shelfRaw !== null && shelfVal !== null) {
      exceedsShelfLife = estimatedDurationRaw > shelfRaw;
      if (exceedsShelfLife) {
        notes.push('依你自估的消耗速度，總量預估可用約 ' + estimatedDuration + ' ' + timeLabel + '，長於填寫的參考期限（' + shelfVal + ' ' + timeLabel + '）；建議核對實際批號效期與收納空間（不武斷判定是否過量）。');
      } else {
        notes.push('依你自估的消耗速度，總量預估可用約 ' + estimatedDuration + ' ' + timeLabel + '，位於填寫的參考期限（' + shelfVal + ' ' + timeLabel + '）之內；仍須核對實際效期與預算。');
      }
    } else if (totalQty !== null && rateRaw === null) {
      notes.push('尚未填寫有效的消耗速度，暫無法推算預估使用時間（不推斷是否過量）。');
    }

    var avgUnitSpend = null;
    if (spendRaw !== null && buyRaw !== null && buyRaw > 0) {
      var spDiv = safeDiv(spendRaw, buyRaw);
      if (spDiv.ok) avgUnitSpend = spDiv.display;
      else errors.push('平均單位支出超出可安全試算範圍，無法計算。');
    }

    if (!hasExplicitUnit && (stockVal !== null || buyVal !== null || rateVal !== null)) {
      notes.push('尚未填寫具體計量單位（例如瓶、包、ml），請確認庫存、欲買與消耗速度皆採用同一單位。');
    }

    var hasAnyInput = Boolean(
      hasExplicitUnit || stock.state !== 'empty' || buyQty.state !== 'empty' ||
      rate.state !== 'empty' || shelf.state !== 'empty' || spend.state !== 'empty'
    );

    return {
      hasAnyInput: hasAnyInput,
      errors: errors,
      notes: notes,
      unitLabel: unitLabel,
      hasExplicitUnit: hasExplicitUnit,
      timeUnit: timeUnit,
      timeLabel: timeLabel,
      existingStock: stockVal,
      plannedBuyQty: buyVal,
      totalQty: totalQty,
      totalIncludesExisting: totalIncludesExisting,
      consumptionRate: rateVal,
      existingDuration: existingDuration,
      estimatedDuration: estimatedDuration,
      shelfLifeValue: shelfVal,
      exceedsShelfLife: exceedsShelfLife,
      bundleTotalSpend: spendVal,
      avgUnitSpend: avgUnitSpend
    };
  }

  /**
   * 僅針對「本次已選取之模組」彙整協助結果，已取消勾選之模組縱有草稿亦嚴格排除！
   * 明確區分：本人輸入（self）、數學試算（calc）、行動計畫（plan）
   */
  function buildActiveModuleAssists(selectedModules, rawAssistData, options) {
    var opts = options || {};
    var mods = Array.isArray(selectedModules) ? selectedModules : [];
    var data = sanitizeAssistData(rawAssistData, opts.legacyBActivities);
    var active = {};
    var confirmedItems = [];
    var pauseItems = [];
    var pendingItems = [];

    if (mods.indexOf('A') !== -1) {
      var resA = calculatePromoCompare(data.A);
      active.A = resA;
      if (resA.hasAnyInput) {
        if (resA.singleTotal !== null || resA.bundleTotal !== null) {
          var partsA = [];
          if (resA.singleTotal !== null) {
            partsA.push('單件總支出 NT$' + resA.singleTotal + (resA.singleIncludesShipping ? '（含運費／附加費）' : '（未計入運費）'));
          }
          if (resA.bundleTotal !== null) {
            var bundleQtyDesc = '';
            if (resA.bundleQty !== null && resA.bundleAvgUnitPrice !== null) {
              bundleQtyDesc = '／共 ' + resA.bundleQty + ' 件，平均每件 NT$' + resA.bundleAvgUnitPrice;
            } else if (resA.bundleQty !== null) {
              bundleQtyDesc = '／共 ' + resA.bundleQty + ' 件（平均單價超出可安全試算範圍）';
            }
            partsA.push('組合總支出 NT$' + resA.bundleTotal + (resA.bundleIncludesShipping ? '（含運費／附加費）' : '（未計入運費）') + bundleQtyDesc);
          }
          confirmedItems.push({
            provenance: 'calc',
            tag: '數學試算（限時促銷）',
            text: partsA.join('；') + (resA.differentQuantities ? '（數量不同僅列總支出與平均單價，不捏造省下金額）' : '')
          });
        }
        if (resA.totalOutlayDiff !== null && resA.totalOutlayDiff > 0) {
          pauseItems.push({
            provenance: 'calc',
            tag: '數學試算（限時促銷）',
            text: '選擇組合方案本次須比單件多支出 NT$' + resA.totalOutlayDiff + '，請對照預算與實際需要，不因折扣拉高總支出。'
          });
        }
        if (resA.conditionNote) {
          confirmedItems.push({
            provenance: 'self',
            tag: '本人輸入（限時促銷）',
            text: '促銷門檻或限制備註：' + resA.conditionNote
          });
        }
        for (var ea = 0; ea < resA.errors.length; ea++) {
          pendingItems.push({ provenance: 'rule', tag: '試算輸入待修正（限時促銷）', text: resA.errors[ea] });
        }
      }
    }

    if (mods.indexOf('B') !== -1) {
      var resB = evaluateMoodPlan(data.B, opts.activityCatalog);
      active.B = resB;
      if (resB.plannedActivities.length > 0) {
        pauseItems.push({
          provenance: 'plan',
          tag: '行動計畫（未驗證執行）',
          text: '已自選不花錢舒緩計畫：' + resB.plannedActivities.join('；') + '（僅為計畫，尚未驗證執行，不計入替代採納或環境成果）。'
        });
      }
      if (resB.plannedPauseNote) {
        confirmedItems.push({
          provenance: 'plan',
          tag: '行動計畫（情緒性購物）',
          text: '暫緩與重看備忘：' + resB.plannedPauseNote
        });
      }
    }

    if (mods.indexOf('C') !== -1) {
      var resC = evaluateSocialCheck(data.C, opts.validateSafeHttpUrl);
      active.C = resC;
      if (resC.hasAnyInput) {
        if (resC.urlState === 'valid') {
          confirmedItems.push({
            provenance: 'self',
            tag: '本人輸入（社群推薦・未連線核驗）',
            text: '推薦來源：' + (resC.authorOrChannel || '未填名稱') + '｜' + resC.disclosureLabel + '｜原文連結：' + resC.safeUrl + '（本機未連線抓取或驗證原網頁）'
          });
        } else if (resC.urlState === 'invalid') {
          pendingItems.push({
            provenance: 'rule',
            tag: '不安全連結已排除（社群推薦）',
            text: '推薦原文網址格式無效（' + resC.urlError + '），未納入安全連結。'
          });
        } else if (resC.authorOrChannel || resC.disclosure) {
          confirmedItems.push({
            provenance: 'self',
            tag: '本人輸入（社群推薦・無連結）',
            text: '推薦來源：' + (resC.authorOrChannel || '未填名稱') + '｜' + resC.disclosureLabel + '（未附原文網址，僅為本人筆記）'
          });
        }
        if (resC.fitNotes) {
          confirmedItems.push({
            provenance: 'self',
            tag: '本人輸入（社群推薦）',
            text: '與本人情境相符處：' + resC.fitNotes
          });
        }
        if (resC.diffNotes) {
          pauseItems.push({
            provenance: 'self',
            tag: '本人輸入（社群推薦）',
            text: '與本人情境差異處：' + resC.diffNotes
          });
        }
        if (resC.disclosure === 'disclosed' || resC.disclosure === 'not_seen') {
          pauseItems.push({
            provenance: 'self',
            tag: '本人輸入（社群推薦揭露）',
            text: '合作揭露紀錄：' + resC.disclosureLabel + '。'
          });
        } else if (resC.disclosure === 'unknown') {
          pendingItems.push({
            provenance: 'self',
            tag: '待確認（社群推薦揭露）',
            text: '合作揭露狀態標記為「不知道」，本機未連線核驗，購買前可再查看原文說明。'
          });
        }
      }
    }

    if (mods.indexOf('D') !== -1) {
      var resD = calculateUpgradeCompare(data.D);
      active.D = resD;
      if (resD.hasAnyInput) {
        confirmedItems.push({
          provenance: 'self',
          tag: '本人輸入（升級換代）',
          text: '維修可行性：' + resD.repairFeasibilityLabel +
            (resD.keyDiffNeeded ? '｜新品差異筆記：' + resD.keyDiffNeeded : '')
        });
        if (resD.repairCost !== null && resD.netNewCost !== null) {
          var ratioText = resD.repairSharePct !== null ? '（維修約占換新淨支出 ' + resD.repairSharePct + '%）' : '';
          var diffText = resD.spendDiff !== null ? '，支出差額 NT$' + resD.spendDiff : '';
          confirmedItems.push({
            provenance: 'calc',
            tag: '數學試算（升級換代）',
            text: '本人報價對照：維修／換零件估計 NT$' + resD.repairCost + ' vs 換新支出 NT$' + resD.netNewCost +
              (resD.netIncludesResale && resD.tradeInOrResale !== null ? '（已扣本人自估舊品折抵 NT$' + resD.tradeInOrResale + '）' : '（未計舊品折抵）') +
              diffText + ratioText + '。'
          });
        } else if (resD.repairFeasibility === 'not_feasible' && resD.netNewCost !== null) {
          confirmedItems.push({
            provenance: 'calc',
            tag: '數學試算（升級換代）',
            text: '本人已確認現品無法維修；換新支出估計 NT$' + resD.netNewCost +
              (resD.netIncludesResale && resD.tradeInOrResale !== null ? '（已扣本人自估舊品折抵 NT$' + resD.tradeInOrResale + '）' : '（未計舊品折抵）') + '。'
          });
        } else if (resD.repairCost !== null || resD.netNewCost !== null) {
          pendingItems.push({
            provenance: 'rule',
            tag: '待補對照（升級換代）',
            text: '僅填入單邊金額（維修或換新其中一項），尚未形成完整支出比較；不預設維修可行或新品必要。'
          });
        }
        if (resD.repairFeasibility === 'unknown' || resD.repairFeasibility === '') {
          pendingItems.push({
            provenance: 'rule',
            tag: '待確認（升級換代）',
            text: '維修可行性或報價尚未確認，不預設可修或必換新。'
          });
        }
        for (var ed = 0; ed < resD.errors.length; ed++) {
          pendingItems.push({ provenance: 'rule', tag: '試算輸入待修正（升級換代）', text: resD.errors[ed] });
        }
      }
    }

    if (mods.indexOf('E') !== -1) {
      var resE = calculateStockpileEstimate(data.E);
      active.E = resE;
      if (resE.hasAnyInput) {
        if (resE.totalQty !== null) {
          var qtyDesc = (resE.totalIncludesExisting && resE.existingStock !== null && resE.plannedBuyQty !== null)
            ? '現有 ' + resE.existingStock + ' + 本次欲買 ' + resE.plannedBuyQty + ' = 總計 ' + resE.totalQty + ' ' + resE.unitLabel
            : '本次欲買 ' + resE.plannedBuyQty + ' ' + resE.unitLabel + '（現有庫存未填）';
          var durDesc = (resE.estimatedDuration !== null && resE.consumptionRate !== null)
            ? '；依每' + resE.timeLabel + '消耗 ' + resE.consumptionRate + ' ' + resE.unitLabel + ' 試算，預估可用約 ' + resE.estimatedDuration + ' ' + resE.timeLabel
            : '（消耗速度未填或超出可安全試算範圍，未推算使用時間）';
          var spendDesc = (resE.bundleTotalSpend !== null && resE.avgUnitSpend !== null)
            ? '；本次總支出 NT$' + resE.bundleTotalSpend + '（平均每' + resE.unitLabel + ' NT$' + resE.avgUnitSpend + '）'
            : (resE.bundleTotalSpend !== null ? '；本次總支出 NT$' + resE.bundleTotalSpend : '');
          confirmedItems.push({
            provenance: 'calc',
            tag: '數學試算（備用囤購）',
            text: qtyDesc + durDesc + spendDesc + '。'
          });
        } else if (resE.existingStock !== null && resE.existingDuration !== null && resE.consumptionRate !== null) {
          confirmedItems.push({
            provenance: 'calc',
            tag: '數學試算（備用囤購）',
            text: '現有庫存 ' + resE.existingStock + ' ' + resE.unitLabel + '，依每' + resE.timeLabel + '消耗 ' + resE.consumptionRate + ' ' + resE.unitLabel + ' 試算，既有庫存預估仍可用約 ' + resE.existingDuration + ' ' + resE.timeLabel + '（尚未填寫本次欲買數量）。'
          });
        }
        if (resE.exceedsShelfLife === true && resE.estimatedDuration !== null && resE.shelfLifeValue !== null) {
          pauseItems.push({
            provenance: 'calc',
            tag: '數學試算（備用囤購）',
            text: '總量預估使用時間（約 ' + resE.estimatedDuration + ' ' + resE.timeLabel + '）長於填寫的參考期限（' + resE.shelfLifeValue + ' ' + resE.timeLabel + '），購買前請核對實際效期與用量。'
          });
        }
        for (var ee = 0; ee < resE.errors.length; ee++) {
          pendingItems.push({ provenance: 'rule', tag: '試算輸入待修正（備用囤購）', text: resE.errors[ee] });
        }
        if (resE.totalQty !== null && resE.estimatedDuration === null && resE.errors.length === 0) {
          pendingItems.push({
            provenance: 'rule',
            tag: '資訊不足（備用囤購）',
            text: '未填消耗速度或保存期限，不推斷是否過量囤貨。'
          });
        }
      }
    }

    return {
      activeModules: mods.slice(),
      byModule: active,
      confirmedItems: confirmedItems,
      pauseItems: pauseItems,
      pendingItems: pendingItems
    };
  }

  var api = {
    MODULE_IDS: MODULE_IDS,
    MAX_SAFE_VALUE: MAX_SAFE_VALUE,
    MIN_SAFE_POSITIVE: MIN_SAFE_POSITIVE,
    ASSIST_OVERVIEW: ASSIST_OVERVIEW,
    TIME_UNIT_LABELS: TIME_UNIT_LABELS,
    C_DISCLOSURE_LABELS: C_DISCLOSURE_LABELS,
    D_FEASIBILITY_LABELS: D_FEASIBILITY_LABELS,
    formatDisplayNumber: formatDisplayNumber,
    parseOptionalNumber: parseOptionalNumber,
    createEmptyAssistData: createEmptyAssistData,
    sanitizeAssistData: sanitizeAssistData,
    calculatePromoCompare: calculatePromoCompare,
    evaluateMoodPlan: evaluateMoodPlan,
    evaluateSocialCheck: evaluateSocialCheck,
    calculateUpgradeCompare: calculateUpgradeCompare,
    calculateStockpileEstimate: calculateStockpileEstimate,
    buildActiveModuleAssists: buildActiveModuleAssists
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetAssist = api;
})(typeof window !== 'undefined' ? window : globalThis);
