(function (globalScope) {
  'use strict';

  var MODULE_IDS = ['A', 'B', 'C', 'D', 'E'];

  var MODULES = {
    A: {
      id: 'A',
      name: '限時促銷',
      shortDesc: '看到折扣、限量或倒數，想提前下單',
      promptFocus: '核對原有計畫、沒有優惠是否仍需要，以及組合總支出與門檻限制',
      exclusiveFieldId: 'A_withoutDiscount'
    },
    B: {
      id: 'B',
      name: '情緒性購物',
      shortDesc: '想透過購物紓壓、消遣或犒賞自己',
      promptFocus: '僅依本人自述了解此刻想獲得的感受，提供暫緩與非購物舒緩參考',
      exclusiveFieldId: 'B_desiredFeeling'
    },
    C: {
      id: 'C',
      name: '社群推薦',
      shortDesc: '看到朋友、創作者或社群貼文推薦後心動',
      promptFocus: '核對推薦來源、合作揭露與對方使用情境是否符合自己',
      exclusiveFieldId: 'C_sourceContext'
    },
    D: {
      id: 'D',
      name: '升級換代',
      shortDesc: '已有功能相近物品，考慮換購新品',
      promptFocus: '確認現有物品具體問題、新品必要差異與維修保養可行性',
      exclusiveFieldId: 'D_existingIssue'
    },
    E: {
      id: 'E',
      name: '備用囤購',
      shortDesc: '想多買備用、組合或湊免運門檻',
      promptFocus: '盤點現有庫存、預估消耗速度、保存期限與本次總支出',
      exclusiveFieldId: 'E_quantityAndExpiry'
    }
  };

  var SHARED_FIELDS = [
    {
      id: 'purpose',
      label: '主要用途',
      question: '這項商品預計解決什麼日常需要或具體使用情境？',
      placeholder: '例如：每天通勤防雨、每週兩次居家護髮',
      type: 'text',
      scope: '共用欄位',
      coreInStore: true,
      evidenceTag: '本人自述'
    },
    {
      id: 'originalPlan',
      label: '原有計畫',
      question: '這項商品原本就在你的購買計畫中，還是剛看到才動心？',
      placeholder: '請選擇',
      type: 'select',
      options: ['原本就有計畫購買', '近期有留意但未決定', '剛剛看到才起心動念', '不確定'],
      scope: '共用欄位',
      coreInStore: false,
      evidenceTag: '本人自述'
    },
    {
      id: 'budget',
      label: '可接受預算（NT$）',
      question: '在不影響生活安排下，這次你可接受的支出上限是多少？',
      placeholder: '例如：600',
      type: 'number',
      scope: '共用欄位',
      coreInStore: true,
      evidenceTag: '本人自述'
    },
    {
      id: 'existingSimilar',
      label: '現有同類物品',
      question: '家中或手邊目前有沒有功能相近的物品？目前使用狀況如何？',
      placeholder: '例如：家中還有一瓶約剩 1/3 的同類物品',
      type: 'text',
      scope: '共用欄位',
      coreInStore: true,
      evidenceTag: '本人自述'
    },
    {
      id: 'expectedFrequency',
      label: '預期使用頻率',
      question: '買回生活後，實際大約多久會使用一次？',
      placeholder: '請選擇',
      type: 'select',
      options: ['幾乎每天使用', '每週 2–4 次', '每月 1–3 次', '僅特定場合／偶爾使用', '目前不確定'],
      scope: '共用欄位',
      coreInStore: false,
      evidenceTag: '本人自述'
    }
  ];

  var EXCLUSIVE_FIELDS = {
    A_withoutDiscount: {
      id: 'A_withoutDiscount',
      moduleId: 'A',
      label: '沒有優惠是否仍需要',
      question: '如果今天沒有這檔折扣、限量或倒數，你近期仍會以原價購買它嗎？',
      placeholder: '請選擇',
      type: 'select',
      options: ['會，原價也確定需要', '不一定，會再觀望', '不會，主要是因為優惠才動心', '目前不確定'],
      scope: '限時促銷專屬',
      evidenceTag: '本人自述',
      ruleNote: '僅釐清優惠條件與原有需要，不做個人特質標籤'
    },
    B_desiredFeeling: {
      id: 'B_desiredFeeling',
      moduleId: 'B',
      label: '此刻想獲得的感受',
      question: '（僅依本人自述）現在想買這項商品，你希望替自己帶來什麼感受或休息？',
      placeholder: '例如：下班很累想犒賞自己、想換個心情',
      type: 'text',
      scope: '情緒性購物專屬',
      evidenceTag: '本人自述',
      ruleNote: '僅依本人自述記錄，不從商品或照片推斷心理狀態'
    },
    C_sourceContext: {
      id: 'C_sourceContext',
      moduleId: 'C',
      label: '推薦來源與情境核對',
      question: '是看到誰的推薦？是否有標示合作或業配？對方使用條件與你的生活情境相同嗎？',
      placeholder: '例如：社群短片推薦，未見合作標示，但對方使用頻率比我高很多',
      type: 'text',
      scope: '社群推薦專屬',
      evidenceTag: '本人自述',
      ruleNote: '若無法取得推薦原文或來源缺漏，僅標示待確認，不摘錄未核實內容'
    },
    D_existingIssue: {
      id: 'D_existingIssue',
      moduleId: 'D',
      label: '現品問題與新品必要差異',
      question: '現有物品具體遇到什麼問題？新品哪項規格差異是你確實需要的？是否已查過維修或換零件？',
      placeholder: '例如：舊款電池續航掉到 2 小時，尚未詢問更換電池費用',
      type: 'text',
      scope: '升級換代專屬',
      evidenceTag: '本人自述',
      ruleNote: '規格對回可查來源，淘汰或換新由本人決定'
    },
    E_quantityAndExpiry: {
      id: 'E_quantityAndExpiry',
      moduleId: 'E',
      label: '數量、消耗速度與保存期限',
      question: '這次預計購買幾件？保存或保固期限為何？以目前用量大約多久能用完？',
      placeholder: '例如：組合共 3 入、未開封效期 2 年，目前 1 瓶約用 4 個月',
      type: 'text',
      scope: '備用囤購專屬',
      evidenceTag: '本人自述',
      ruleNote: '消耗速度或效期資訊不足時，不妄下「囤貨過量」的武斷結論'
    }
  };

  var VALID_FIELD_STATUSES = {
    answered: true,
    unanswered: true,
    not_applicable: true,
    skipped: true
  };

  /**
   * 取得臺灣本機日期（Asia/Taipei，UTC+8，YYYY-MM-DD）
   * 避免凌晨 00:00–07:59 使用 UTC toISOString 導致跨日誤判。
   */
  function getTaiwanDateStr(dateInput) {
    var d = dateInput instanceof Date ? dateInput : new Date();
    if (isNaN(d.getTime())) d = new Date();
    try {
      if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        var fmt = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Taipei',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        });
        if (typeof fmt.formatToParts === 'function') {
          var parts = fmt.formatToParts(d);
          var y = '', m = '', day = '';
          for (var i = 0; i < parts.length; i++) {
            if (parts[i].type === 'year') y = parts[i].value;
            else if (parts[i].type === 'month') m = parts[i].value;
            else if (parts[i].type === 'day') day = parts[i].value;
          }
          if (y && m && day) return y + '-' + m + '-' + day;
        }
      }
    } catch (e) {
      // fallback to fixed UTC+8 offset (Taiwan has no DST)
    }
    var tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
    return tw.getUTCFullYear() + '-' +
      String(tw.getUTCMonth() + 1).padStart(2, '0') + '-' +
      String(tw.getUTCDate()).padStart(2, '0');
  }

  /**
   * 驗證來源網址僅允許安全的 http:// 或 https:// 協定，
   * 嚴格禁止 javascript:、data:、vbscript:、file:、blob: 或空白控制字元。
   */
  function validateSafeHttpUrl(rawUrl) {
    if (rawUrl === null || rawUrl === undefined) {
      return { valid: false, empty: true, normalized: '', reason: '未填寫網址' };
    }
    var str = String(rawUrl).trim();
    if (!str) {
      return { valid: false, empty: true, normalized: '', reason: '未填寫網址' };
    }
    if (/[\u0000-\u001F\u007F\s"'<>]/.test(str)) {
      return { valid: false, empty: false, normalized: '', reason: '網址包含不允許的空白或控制字元' };
    }
    if (/^(javascript|data|vbscript|file|blob):/i.test(str)) {
      return { valid: false, empty: false, normalized: '', reason: '禁止使用 javascript:、data: 等不安全連結協定' };
    }
    if (!/^https?:\/\/[a-zA-Z0-9\u00A1-\uFFFF.-]+(:\d{1,5})?(\/.*)?$/.test(str)) {
      return { valid: false, empty: false, normalized: '', reason: '僅接受完整的 http:// 或 https:// 公開網址' };
    }
    return { valid: true, empty: false, normalized: str, reason: '' };
  }

  function normalizeModules(selectedModules) {
    if (!Array.isArray(selectedModules)) return [];
    var seen = {};
    var normalized = [];
    for (var i = 0; i < selectedModules.length; i++) {
      var id = String(selectedModules[i]).toUpperCase();
      if (MODULES[id] && !seen[id]) {
        seen[id] = true;
        normalized.push(id);
      }
    }
    normalized.sort(function (a, b) {
      return MODULE_IDS.indexOf(a) - MODULE_IDS.indexOf(b);
    });
    return normalized;
  }

  function resolveFieldEntry(entry) {
    if (!entry) return { status: 'unanswered', value: '' };
    if (entry.status === 'not_applicable') return { status: 'not_applicable', value: '' };
    if (entry.status === 'skipped') return { status: 'skipped', value: '' };
    var rawVal = entry.value !== undefined && entry.value !== null ? String(entry.value).trim() : '';
    if (rawVal !== '') return { status: 'answered', value: rawVal };
    return { status: 'unanswered', value: '' };
  }

  function buildMergedChecklist(selectedModules, answerMap) {
    var mods = normalizeModules(selectedModules);
    var answers = answerMap || {};
    var fields = [];
    var seenIds = {};

    function pushField(def, group) {
      if (seenIds[def.id]) return;
      seenIds[def.id] = true;
      var resolved = resolveFieldEntry(answers[def.id]);
      fields.push({
        id: def.id,
        label: def.label,
        question: def.question,
        placeholder: def.placeholder || '',
        type: def.type,
        options: def.options || null,
        scope: def.scope,
        group: group,
        moduleId: def.moduleId || null,
        coreInStore: Boolean(def.coreInStore),
        evidenceTag: def.evidenceTag,
        ruleNote: def.ruleNote || '',
        status: resolved.status,
        value: resolved.value
      });
    }

    for (var i = 0; i < SHARED_FIELDS.length; i++) {
      pushField(SHARED_FIELDS[i], 'shared');
    }
    for (var j = 0; j < mods.length; j++) {
      var modDef = MODULES[mods[j]];
      var exDef = EXCLUSIVE_FIELDS[modDef.exclusiveFieldId];
      if (exDef) pushField(exDef, 'exclusive');
    }

    var counts = { answered: 0, unanswered: 0, not_applicable: 0, skipped: 0 };
    for (var k = 0; k < fields.length; k++) {
      if (counts[fields[k].status] !== undefined) counts[fields[k].status] += 1;
    }

    return {
      mode: mods.length === 0 ? 'general' : 'modular',
      selectedModules: mods,
      fields: fields,
      totalCount: fields.length,
      sharedCount: SHARED_FIELDS.length,
      exclusiveCount: fields.length - SHARED_FIELDS.length,
      statusCounts: counts
    };
  }

  function getField(checklist, fieldId) {
    for (var i = 0; i < checklist.fields.length; i++) {
      if (checklist.fields[i].id === fieldId) return checklist.fields[i];
    }
    return null;
  }

  /**
   * 商品資訊與來源紀錄檢核（誠實界線版）：
   * - 附安全 http/https URL + 來源名稱 + 查閱日 + 原文摘錄 -> 歸為 linkedSources（仍明示本機未連線核驗，不稱「已驗證第三方事實」）
   * - 無 URL 之門市標示／現場筆記 -> 歸為 personalObservations（標示為本人觀察，不等於可查證第三方來源，hasSourceGap 維持 true）
   * - 標記失效／標記無法查核／不安全網址／缺摘錄 -> 歸為 removedClaims（僅稱「依標記或欄位不足未納入」，不假稱自動查出失效或虛構）
   * - 來源衝突僅稱「目前未記錄差異（未自動比對外部來源）」，不假稱外部無衝突
   * - 即使資訊不足，仍保留 passed=true（除非型號未確認或標記為不實阻擋項），可繼續完成手動需求評估
   */
  function validateProductSources(product, options) {
    var opts = options || {};
    var weakNetwork = Boolean(opts.weakNetwork);
    var checks = [];
    var linkedSources = [];
    var personalObservations = [];
    var removedClaims = [];
    var conflicts = [];
    var warnings = [];
    var blockers = [];

    if (!product) {
      return {
        passed: false,
        hasSourceGap: true,
        liveVerified: false,
        blockers: ['尚未輸入商品資料'],
        warnings: [],
        checks: [],
        linkedSources: [],
        personalObservations: [],
        validFacts: [],
        removedClaims: [],
        conflicts: [],
        reviewDisplay: { canShowRatio: false, reason: '尚無商品與評價紀錄', includedCount: 0 }
      };
    }

    var isSample = Boolean(product.isSample);

    // 1. 商品型號與規格確認（支援有照片或安全網址直接快速開始，但誠實標示型號待補，絕不混用版本）
    var hasModelText = Boolean(
      (product.model && String(product.model).trim()) ||
      (product.name && String(product.name).trim())
    );
    var safeProdUrl = validateSafeHttpUrl(product.url);
    var isQuickPhotoOrUrl = Boolean(
      !product.modelMismatch &&
      (product.entryMode === 'photo_only' || product.entryMode === 'url_only') &&
      (product.imageAttached || safeProdUrl.valid)
    );
    var modelOk = Boolean(hasModelText && product.modelConfirmed && !product.modelMismatch);
    var displayTitle = [product.brand, product.model || product.name].filter(Boolean).join(' ').trim() ||
      (product.imageAttached ? '已附商品照片（型號待補充）' : (safeProdUrl.valid ? '已貼上商品連結（型號待補充）' : '未命名商品'));

    checks.push({
      item: '商品與型號確認',
      passed: modelOk || isQuickPhotoOrUrl,
      detail: modelOk
        ? '本人已確認商品型號：' + displayTitle + (product.spec ? '（' + product.spec + '）' : '')
        : isQuickPhotoOrUrl
          ? '已以商品照片或連結快速開始（型號與規格目前為選填待補；本機未執行 OCR 或自動抓取網頁，不混用其他版本規格）'
          : '型號尚未確認或標記疑似錯配，不可混用其他版本規格；請本人核對或修正'
    });
    if (!modelOk && !isQuickPhotoOrUrl) {
      blockers.push('商品型號尚未確認或疑似版本錯配（請先補正或確認型號）');
    } else if (isQuickPhotoOrUrl && !modelOk) {
      warnings.push('目前以圖片或連結快速評估，尚未補充完整型號與規格（未做 OCR 或網頁爬取，可隨時補填以提升精準度）');
    }

    if (product.price === null || product.price === undefined || product.price === '' || isNaN(Number(product.price))) {
      warnings.push('尚未填寫參考價格，暫無法與你的預算上限對照（仍可繼續評估）');
    }

    if (weakNetwork) {
      warnings.push('目前為弱網／離線狀態：本機未連線外部查詢，僅依你確認與記錄的資料進行手動需求檢核');
    }

    if (product.imageAttached && !product.ocrVerified) {
      warnings.push('已附加本機圖片供對照；本機版未啟用 OCR 或自動影像辨識，型號與價格皆須由本人核對');
    }

    // 2. 分類商品來源紀錄（附安全 URL 來源筆記 vs 缺 URL 本人現場觀察 vs 標記排除項）
    var facts = Array.isArray(product.facts) ? product.facts : [];
    for (var i = 0; i < facts.length; i++) {
      var f = facts[i];
      if (!f) continue;
      var textStr = f.text ? String(f.text).trim() : '';
      var srcName = f.sourceName ? String(f.sourceName).trim() : '';
      var excerptStr = f.excerpt ? String(f.excerpt).trim() : '';
      var checkedDate = (f.checkedDate || f.date || '').trim();
      var publishedDate = (f.publishedDate || '').trim();
      var urlCheck = validateSafeHttpUrl(f.sourceUrl);
      var isBrokenFlag = Boolean(f.sourceBroken || f.markedBroken);
      var isUnverifiableFlag = Boolean(f.isFabricated || f.markedUnverifiable);

      if (isUnverifiableFlag) {
        removedClaims.push({
          text: textStr || '（未具名項目）',
          reason: '此筆資料標記為無法查核／疑有不實主張，未納入評估結論'
        });
        blockers.push('包含已標記無法查核之主張（未納入結論）：' + (textStr || '未具名項目'));
        continue;
      }

      if (isBrokenFlag) {
        removedClaims.push({
          text: textStr || '（未具名項目）',
          reason: '此筆資料標記為連結失效或無法取得原文，未納入評估結論'
        });
        continue;
      }

      if (!urlCheck.empty && !urlCheck.valid) {
        removedClaims.push({
          text: textStr || '（未具名項目）',
          reason: '網址格式不安全或無效（' + urlCheck.reason + '），已排除不納入'
        });
        continue;
      }

      if (!textStr || !srcName || !excerptStr || !checkedDate) {
        removedClaims.push({
          text: textStr || '（未具名項目）',
          reason: '缺少摘要、來源名稱、查閱日期或原文摘錄，未列為完整紀錄'
        });
        continue;
      }

      var normalizedEntry = {
        text: textStr,
        sourceName: srcName,
        sourceUrl: urlCheck.valid ? urlCheck.normalized : '',
        publishedDate: publishedDate,
        checkedDate: checkedDate,
        date: checkedDate,
        excerpt: excerptStr,
        entryKind: urlCheck.valid ? (f.entryKind || 'online_source') : 'instore_observation',
        liveVerified: false,
        isSample: Boolean(isSample || f.isSample)
      };

      if (urlCheck.valid) {
        linkedSources.push(normalizedEntry);
      } else {
        personalObservations.push(normalizedEntry);
      }
    }

    // 本機版未連線核驗原網頁：若缺少附安全 URL 之來源、或有標記排除項、或弱網，一律標示資訊限制；
    // 即便有手動附安全 URL 之紀錄，也明示「本機未連線核驗，僅為本人紀錄之出處」!
    var hasSourceGap = linkedSources.length === 0 || removedClaims.length > 0 || weakNetwork;

    if (linkedSources.length === 0 && personalObservations.length === 0) {
      warnings.push('尚無附公開網址之來源紀錄（本機未連線抓取，亦不捏造商品評價或規格；可繼續手動評估）');
    } else if (linkedSources.length === 0 && personalObservations.length > 0) {
      warnings.push('目前僅有 ' + personalObservations.length + ' 筆「本人現場觀察／無網址紀錄」，缺少可點擊核對之公開網址，仍標示資訊不足（可繼續手動評估）');
    } else if (!isSample) {
      warnings.push('已記錄 ' + linkedSources.length + ' 筆附安全網址之來源筆記（本機未連線自動抓取或核驗原網頁，不宣稱已查證，請由本人透過原連結核對）');
    }

    checks.push({
      item: '來源紀錄狀態',
      passed: linkedSources.length > 0 && removedClaims.length === 0,
      detail: linkedSources.length > 0
        ? '已記錄 ' + linkedSources.length + ' 筆附安全 http/https 網址之來源筆記（未連線自動核驗，非第三方查證結論）' +
          (personalObservations.length > 0 ? '；另含 ' + personalObservations.length + ' 筆無網址之本人觀察' : '') +
          (removedClaims.length > 0 ? '；另依標記或欄位不足排除 ' + removedClaims.length + ' 筆' : '')
        : personalObservations.length > 0
          ? '目前僅有 ' + personalObservations.length + ' 筆缺網址之本人觀察（如門市標示），尚無公開網址來源'
          : '目前尚未記錄任何公開網址來源（資訊不足已明示，仍可繼續手動評估）'
    });

    // 3. 來源差異（不假稱系統自動查出無衝突）
    var rawConflicts = Array.isArray(product.conflicts) ? product.conflicts : [];
    for (var c = 0; c < rawConflicts.length; c++) {
      conflicts.push(rawConflicts[c]);
    }
    checks.push({
      item: '來源差異紀錄',
      passed: true,
      detail: conflicts.length === 0
        ? '目前尚未記錄到來源說法差異（本機未自動比對外部多來源，不代表外部沒有不同意見）'
        : '已記錄 ' + conflicts.length + ' 項不同來源說法差異，保留條件與日期並列供本人判斷'
    });
    if (conflicts.length > 0) {
      warnings.push('已記錄來源說法差異，整合評估將並列保留不同測試條件與日期');
    }

    // 4. 評價與合作揭露紀錄
    var reviews = Array.isArray(product.reviews) ? product.reviews : [];
    var disclosedCount = 0;
    var undisclosedCount = 0;
    for (var r = 0; r < reviews.length; r++) {
      if (reviews[r].sponsorship === 'disclosed') disclosedCount += 1;
      else undisclosedCount += 1;
    }
    checks.push({
      item: '合作／業配標記',
      passed: true,
      detail: reviews.length === 0
        ? '目前未記錄公開評價原文'
        : '已標記合作／贊助 ' + disclosedCount + ' 筆；未見揭露 ' + undisclosedCount + ' 筆（不推斷必為自費心得）'
    });

    var meta = product.reviewMeta || {};
    var minSample = meta.minSampleForRatio || 10;
    var canShowRatio = Boolean(
      meta.sampleDefined &&
      meta.dedupRule &&
      meta.timeWindow &&
      reviews.length >= minSample
    );
    var reviewReason = reviews.length === 0
      ? '尚未收錄評價原文，不顯示任何好評率或「多數人認為」'
      : canShowRatio
        ? '已明列檢索範圍、去重規則與時間區間（n=' + reviews.length + '）'
        : '紀錄筆數或檢索條件不足（僅 ' + reviews.length + ' 筆），只列逐筆紀錄，不顯示正負評比例或「多數人認為」';
    checks.push({
      item: '評價呈現限制',
      passed: true,
      detail: reviewReason
    });

    checks.push({
      item: '使用者自主權',
      passed: true,
      detail: '購買、暫緩找替代與放棄皆為平等選項，可隨時跳過、稍後處理或退出'
    });

    return {
      passed: blockers.length === 0,
      hasSourceGap: hasSourceGap,
      liveVerified: false,
      blockers: blockers,
      warnings: warnings,
      checks: checks,
      linkedSources: linkedSources,
      personalObservations: personalObservations,
      validFacts: linkedSources, // 嚴格僅含附安全 http/https 網址且欄位完整、未標記排除之紀錄
      removedClaims: removedClaims,
      conflicts: conflicts,
      reviewDisplay: {
        canShowRatio: canShowRatio,
        reason: reviewReason,
        scope: meta.scope || '尚未設定檢索範圍',
        timeWindow: meta.timeWindow || '未標示時間區間',
        includedCount: reviews.length,
        exclusionRule: meta.exclusionRule || '不採納無來源廣告詞'
      }
    };
  }

  /**
   * 單一整合評估（固定 5 大區塊，明示來源紀錄未連線核驗，區分本人觀察／本人自述／本機規則整理）
   */
  function generateAssessment(params) {
    var product = params.product;
    var selectedModules = normalizeModules(params.selectedModules);
    var answers = params.answers || {};
    var inventoryItems = Array.isArray(params.inventoryItems) ? params.inventoryItems : [];
    var alternatives = Array.isArray(params.alternatives) ? params.alternatives : [];
    var needsProfile = params.needsProfile || null;
    var weakNetwork = Boolean(params.weakNetwork);
    var adapterMeta = params.adapterMeta || {
      mode: 'local_rules',
      label: '本機規則整理（離線可用，未連線外部 AI）'
    };

    var checklist = buildMergedChecklist(selectedModules, answers);
    var sourceAudit = validateProductSources(product, { weakNetwork: weakNetwork });
    // 同一事件的協助工具也是本人提供的資訊，先整理以免稍後誤報重複缺漏。
    // 不代填原檢核答案，也不將工具輸入改成已查證事實。
    var moduleAssists = globalScope.EcoPetAssist && typeof globalScope.EcoPetAssist.buildActiveModuleAssists === 'function'
      ? globalScope.EcoPetAssist.buildActiveModuleAssists(selectedModules, params.assistData, {
          legacyBActivities: params.selectedBActivities,
          activityCatalog: params.activityCatalog,
          validateSafeHttpUrl: validateSafeHttpUrl
        })
      : null;
    var isSample = Boolean(product && product.isSample);
    var sourceRecordTag = isSample ? '預寫示例來源（非即時查證）' : '本人紀錄來源（未連線核驗）';
    var obsTag = '本人現場觀察（無網址）';
    var inferTag = adapterMeta.mode === 'external_rag' ? 'AI 推論整理' : '規則整理（本機推論）';

    var confirmedNeeds = [];
    var reasonsToBuy = [];
    var reasonsToPause = [];
    var availableAlternatives = [];
    var pendingItems = [];

    var purposeF = getField(checklist, 'purpose');
    var planF = getField(checklist, 'originalPlan');
    var budgetF = getField(checklist, 'budget');
    var existingF = getField(checklist, 'existingSimilar');
    var freqF = getField(checklist, 'expectedFrequency');

    var displayName = product
      ? [product.brand, product.model || product.name].filter(Boolean).join(' ').trim()
      : '未命名商品';
    var priceNum = product && product.price !== '' && product.price !== null && product.price !== undefined
      ? Number(product.price)
      : NaN;
    var hasPrice = !isNaN(priceNum) && priceNum >= 0;

    // 1. 已確認需求
    if (purposeF.status === 'answered') {
      confirmedNeeds.push({ provenance: 'self', tag: '本人自述', text: '預計用途：' + purposeF.value });
    } else if (purposeF.status === 'not_applicable') {
      confirmedNeeds.push({ provenance: 'self', tag: '本人自述', text: '主要用途已標記為「不適用」。' });
    } else if (purposeF.status === 'skipped') {
      pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '你選擇先跳過「主要用途」，購買前可再確認如何放進日常生活。' });
    } else {
      pendingItems.push({ provenance: 'rule', tag: inferTag, text: '尚未填寫「主要用途」（非強制，可保留為待確認）。' });
    }

    if (freqF.status === 'answered') {
      confirmedNeeds.push({ provenance: 'self', tag: '本人自述', text: '預期使用頻率：' + freqF.value });
      if (freqF.value.indexOf('偶爾') !== -1 || freqF.value.indexOf('特定場合') !== -1) {
        reasonsToPause.push({
          provenance: 'rule',
          tag: inferTag,
          text: '預期僅於特定場合或偶爾使用，可先評估借用、租借或二手替代，降低閒置風險。'
        });
      } else if (freqF.value.indexOf('每天') !== -1 || freqF.value.indexOf('每週') !== -1) {
        reasonsToBuy.push({
          provenance: 'self',
          tag: '本人自述',
          text: '預期使用頻率較高（' + freqF.value + '），若確實對應生活缺口較不易閒置。'
        });
      } else if (freqF.value.indexOf('不確定') !== -1) {
        pendingItems.push({ provenance: 'self', tag: '本人自述（不確定）', text: '預期使用頻率目前不確定，可先暫緩觀察。' });
      }
    } else if (freqF.status === 'skipped') {
      pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '已跳過「預期使用頻率」。' });
    } else if (freqF.status === 'unanswered') {
      pendingItems.push({ provenance: 'rule', tag: inferTag, text: '尚未填寫「預期使用頻率」。' });
    }

    if (needsProfile && needsProfile.status === 'saved' && needsProfile.lifeContexts) {
      confirmedNeeds.push({
        provenance: 'self',
        tag: '本人自述（生活需要資料庫）',
        text: '生活情境參考：' + needsProfile.lifeContexts
      });
    }

    if (sourceAudit.linkedSources.length > 0) {
      var f0 = sourceAudit.linkedSources[0];
      var dateDesc = (f0.publishedDate ? '發布日 ' + f0.publishedDate + '／' : '發布日未知／') + '查閱日 ' + f0.checkedDate;
      confirmedNeeds.push({
        provenance: 'fact',
        tag: sourceRecordTag,
        text: displayName + (hasPrice ? ' 參考價 NT$' + priceNum : '') + '（出處：' + f0.sourceName + '，' + dateDesc + '）'
      });
    } else if (sourceAudit.personalObservations.length > 0) {
      var obs0 = sourceAudit.personalObservations[0];
      confirmedNeeds.push({
        provenance: 'self',
        tag: obsTag,
        text: displayName + (hasPrice ? ' 參考價 NT$' + priceNum : '') + '（現場記錄：' + obs0.sourceName + '，查閱日 ' + obs0.checkedDate + '）'
      });
    } else if (product) {
      confirmedNeeds.push({
        provenance: 'self',
        tag: '本人輸入（缺公開來源）',
        text: displayName + (product.spec ? '｜規格：' + product.spec : '') +
          (hasPrice ? '｜標示參考價 NT$' + priceNum : '｜未填參考價')
      });
    }

    // 2. 支持購買 vs 支持暫緩
    if (planF.status === 'answered') {
      if (planF.value.indexOf('原本就有計畫') !== -1) {
        reasonsToBuy.push({ provenance: 'self', tag: '本人自述', text: '原本即在個人採購計畫中，並非單純當下突發念頭。' });
      } else if (planF.value.indexOf('剛剛看到') !== -1) {
        reasonsToPause.push({ provenance: 'rule', tag: inferTag, text: '剛看到才動心，可先放入「稍後想想」隔幾天重看是否仍需要。' });
      } else if (planF.value.indexOf('不確定') !== -1) {
        pendingItems.push({ provenance: 'self', tag: '本人自述（不確定）', text: '對原有計畫尚未確定。' });
      } else {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述', text: '購買計畫狀態：' + planF.value });
      }
    } else if (planF.status === 'skipped') {
      pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '已跳過「原有計畫」。' });
    } else if (planF.status === 'unanswered') {
      pendingItems.push({ provenance: 'rule', tag: inferTag, text: '尚未確認「原有計畫」。' });
    }

    if (budgetF.status === 'answered') {
      var budgetNum = Number(budgetF.value);
      if (!isNaN(budgetNum) && hasPrice) {
        if (priceNum <= budgetNum) {
          reasonsToBuy.push({
            provenance: 'rule',
            tag: inferTag,
            text: '參考價格 NT$' + priceNum + ' 在本人設定預算上限（NT$' + budgetNum + '）之內。'
          });
        } else {
          reasonsToPause.push({
            provenance: 'rule',
            tag: inferTag,
            text: '參考價格 NT$' + priceNum + ' 超出目前預算上限 NT$' + budgetNum + '（多出 NT$' + (priceNum - budgetNum) + '）。'
          });
        }
        if (product.bundlePrice && Number(product.bundlePrice) > budgetNum && priceNum <= budgetNum) {
          reasonsToPause.push({
            provenance: 'rule',
            tag: inferTag,
            text: '組合總價 NT$' + product.bundlePrice + ' 會超出你的預算上限，建議勿為壓低單價提高總支出。'
          });
        }
      } else if (!isNaN(budgetNum) && !hasPrice) {
        confirmedNeeds.push({
          provenance: 'self',
          tag: '本人自述',
          text: '設定預算上限：NT$' + budgetNum + '（商品價格未填，暫無法比對）'
        });
      }
    } else if (budgetF.status === 'skipped') {
      pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '已跳過「可接受預算」。' });
    } else if (budgetF.status === 'unanswered') {
      pendingItems.push({ provenance: 'rule', tag: inferTag, text: '尚未填入「可接受預算」。' });
    }

    if (existingF.status === 'answered') {
      var noExisting = /^(無|沒有|目前沒有|家裡沒有|手邊沒有)/.test(existingF.value);
      if (noExisting) {
        reasonsToBuy.push({ provenance: 'self', tag: '本人自述', text: '目前家中尚無功能相近的同類物品（自述：「' + existingF.value + '」）。' });
      } else {
        reasonsToPause.push({
          provenance: 'self',
          tag: '本人自述',
          text: '手邊已有同類物品（「' + existingF.value + '」），建議先評估延續使用、保養或維修再決定。'
        });
      }
    } else if (existingF.status === 'skipped') {
      pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '已跳過「現有同類物品」盤點。' });
    } else if (existingF.status === 'unanswered') {
      pendingItems.push({ provenance: 'rule', tag: inferTag, text: '尚未確認「現有同類物品」盤點情形。' });
    }

    // 3. A–E 模組規則
    if (selectedModules.indexOf('A') !== -1) {
      var aF = getField(checklist, 'A_withoutDiscount');
      if (aF.status === 'answered') {
        if (aF.value.indexOf('會') === 0) {
          reasonsToBuy.push({ provenance: 'self', tag: '本人自述（限時促銷）', text: '沒有優惠仍確定需要，折扣可視為原計畫內之價格條件。' });
        } else {
          reasonsToPause.push({ provenance: 'self', tag: '本人自述（限時促銷）', text: '無優惠時意願為「' + aF.value + '」，建議先跳脫倒數回到商品本身用途。' });
        }
      } else if (aF.status === 'not_applicable') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（限時促銷）', text: '限時促銷「沒有優惠是否仍需要」已標記為「不適用」。' });
      } else if (aF.status === 'skipped') {
        pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '限時促銷：已跳過「沒有優惠是否仍需要」。' });
      } else if (aF.status === 'unanswered') {
        pendingItems.push({ provenance: 'rule', tag: inferTag, text: '限時促銷：尚未確認「沒有優惠是否仍需要」。' });
      }
      if (product && product.promoCondition) {
        reasonsToPause.push({ provenance: 'fact', tag: sourceRecordTag, text: '促銷限制條件紀錄：' + product.promoCondition });
      }
    }

    if (selectedModules.indexOf('B') !== -1) {
      var bF = getField(checklist, 'B_desiredFeeling');
      if (bF.status === 'answered') {
        reasonsToPause.push({
          provenance: 'self',
          tag: '本人自述（情緒性購物）',
          text: '你自述此刻想獲得的感受為「' + bF.value + '」。可先暫存「稍後想想」，試試其他不花錢的舒緩方式再決定。'
        });
      } else if (bF.status === 'not_applicable') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（情緒性購物）', text: '情緒性購物「此刻想獲得的感受」已標記為「不適用」（系統不做心理推測）。' });
      } else if (bF.status === 'skipped') {
        pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '情緒性購物：已跳過自述感受（系統不做心理推測）。' });
      } else if (bF.status === 'unanswered') {
        pendingItems.push({ provenance: 'rule', tag: inferTag, text: '情緒性購物：尚未自述「此刻想獲得的感受」。' });
      }
    }

    if (selectedModules.indexOf('C') !== -1) {
      var cF = getField(checklist, 'C_sourceContext');
      if (cF.status === 'answered') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（社群推薦）', text: '推薦來源與情境核對：' + cF.value });
      } else if (cF.status === 'not_applicable') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（社群推薦）', text: '社群推薦「來源與情境核對」已標記為「不適用」。' });
      } else if (cF.status === 'skipped') {
        pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '社群推薦：已跳過來源與情境核對。' });
      } else if (cF.status === 'unanswered') {
        var socialAssist = moduleAssists && moduleAssists.byModule.C;
        if (!socialAssist || !socialAssist.hasAnyInput) {
          pendingItems.push({ provenance: 'rule', tag: inferTag, text: '社群推薦：尚未核對推薦來源與合作揭露；缺原文時不摘錄主張。' });
        } else {
          if (socialAssist.urlState !== 'valid' && !socialAssist.authorOrChannel) {
            pendingItems.push({ provenance: 'rule', tag: inferTag, text: '社群推薦：尚未記錄推薦者或安全原文網址；已填的其他協助筆記保留。' });
          }
          if (!socialAssist.disclosure) {
            pendingItems.push({ provenance: 'rule', tag: inferTag, text: '社群推薦：合作揭露狀態尚未填寫，可保留未知；已填的來源不需重填。' });
          }
          if (!socialAssist.fitNotes && !socialAssist.diffNotes) {
            pendingItems.push({ provenance: 'rule', tag: inferTag, text: '社群推薦：與本人使用情境的相符或差異尚未記錄。' });
          }
        }
      }
      if (product && Array.isArray(product.reviews) && product.reviews.length > 0) {
        var undisclosed = product.reviews.filter(function (rv) { return rv.sponsorship !== 'disclosed'; }).length;
        if (undisclosed > 0) {
          reasonsToPause.push({
            provenance: 'fact',
            tag: sourceRecordTag,
            text: '收錄的 ' + product.reviews.length + ' 筆心得中有 ' + undisclosed + ' 筆未見合作揭露（不推斷必為自費心得），建議核對自身使用條件。'
          });
        }
      }
    }

    if (selectedModules.indexOf('D') !== -1) {
      var dF = getField(checklist, 'D_existingIssue');
      if (dF.status === 'answered') {
        // 絕不因填寫現品問題就武斷列入「支持購買理由」，改列中性本人自述，交由本人對照新品差異與維修可行性
        confirmedNeeds.push({
          provenance: 'self',
          tag: '本人自述（升級換代）',
          text: '現品問題與新品差異自述：「' + dF.value + '」（僅為本人記錄，不自動視為必須換新或支持購買；請核對新品規格與維修可行性）。'
        });
        reasonsToPause.push({
          provenance: 'rule',
          tag: inferTag,
          text: '升級換代前可先確認現品能否透過清潔、更換零件或維修延長使用年限（未知時不預設可修，亦不預設新品必要）。'
        });
      } else if (dF.status === 'not_applicable') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（升級換代）', text: '升級換代「現品問題與新品必要差異」已標記為「不適用」。' });
      } else if (dF.status === 'skipped') {
        pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '升級換代：已跳過「現品問題與新品必要差異」。' });
      } else if (dF.status === 'unanswered') {
        pendingItems.push({ provenance: 'rule', tag: inferTag, text: '升級換代：尚未說明現有物品問題與新品差異（未知不預設維修可行或新品必要）。' });
      }
      if (product && product.upgradeComparisonNote) {
        confirmedNeeds.push({ provenance: 'fact', tag: sourceRecordTag, text: '與前代差異紀錄：' + product.upgradeComparisonNote });
      }
    }

    if (selectedModules.indexOf('E') !== -1) {
      var eF = getField(checklist, 'E_quantityAndExpiry');
      if (eF.status === 'answered') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（備用囤購）', text: '數量與期限估算：' + eF.value });
        if (product && product.shelfLifeMonths) {
          reasonsToPause.push({
            provenance: 'rule',
            tag: inferTag,
            text: '商品參考保存／保固條件為 ' + product.shelfLifeMonths + ' 個月，建議比較「單件」、「用完再補」與「多件組合」之總支出與收納空間。'
          });
        }
      } else if (eF.status === 'not_applicable') {
        confirmedNeeds.push({ provenance: 'self', tag: '本人自述（備用囤購）', text: '備用囤購「庫存、消耗速度與保存期限」已標記為「不適用」。' });
      } else if (eF.status === 'skipped') {
        pendingItems.push({ provenance: 'self', tag: '已跳過欄位', text: '備用囤購：已跳過「庫存、消耗速度與保存期限」（不推斷囤貨是否過量）。' });
      } else {
        var stockAssist = moduleAssists && moduleAssists.byModule.E;
        if (!stockAssist || !stockAssist.hasAnyInput) {
          pendingItems.push({ provenance: 'rule', tag: inferTag, text: '備用囤購：數量、消耗速度或效期資訊不足，不推斷囤貨是否過量。' });
        } else if (stockAssist.errors.length === 0) {
          var missingStockParts = [];
          if (!stockAssist.hasExplicitUnit) missingStockParts.push('統一計量單位');
          if (stockAssist.existingStock === null) missingStockParts.push('現有庫存');
          if (stockAssist.plannedBuyQty === null) missingStockParts.push('欲買數量');
          if (stockAssist.consumptionRate === null) missingStockParts.push('消耗速度');
          if (stockAssist.shelfLifeValue === null) missingStockParts.push('參考期限');
          if (missingStockParts.length) {
            pendingItems.push({ provenance: 'rule', tag: inferTag, text: '備用囤購：協助工具尚未記錄「' + missingStockParts.join('、') + '」；其餘已填資料不需重填，不推斷是否過量。' });
          }
        }
      }
    }

    // 3.5 整合各已選情境之具體協助工具結果（嚴格排除已取消勾選的模組；分清本人輸入、數學試算與行動計畫）
    if (moduleAssists) {
      for (var ac = 0; ac < moduleAssists.confirmedItems.length; ac++) {
        confirmedNeeds.push(moduleAssists.confirmedItems[ac]);
      }
      for (var ap = 0; ap < moduleAssists.pauseItems.length; ap++) {
        reasonsToPause.push(moduleAssists.pauseItems[ap]);
      }
      for (var am = 0; am < moduleAssists.pendingItems.length; am++) {
        pendingItems.push(moduleAssists.pendingItems[am]);
      }
    }

    // 4. 可行替代（只列入目前持有使用中之物品 + 公開非合作選項）
    for (var invIdx = 0; invIdx < inventoryItems.length; invIdx++) {
      var inv = inventoryItems[invIdx];
      if (inv.holdingStatus && inv.holdingStatus !== 'active') continue;
      availableAlternatives.push({
        type: '現有物品延續',
        title: '你的物品：' + inv.name + (inv.purpose ? '（用途：' + inv.purpose + '）' : ''),
        condition: '數量／餘量：' + (inv.quantity || '未填') + '｜物況：' + (inv.condition || '未填') +
          (inv.plan ? '｜延續計畫：' + inv.plan : ''),
        isPartner: false,
        sourceType: 'inventory'
      });
    }

    for (var altIdx = 0; altIdx < alternatives.length; altIdx++) {
      var alt = alternatives[altIdx];
      availableAlternatives.push({
        type: alt.category,
        title: alt.title,
        condition: alt.condition + (alt.entryLabel ? '｜參考管道：' + alt.entryLabel : ''),
        isPartner: Boolean(alt.isPartner),
        disclosure: alt.isPartner ? '合作構想示例（尚未簽約，不影響評估結論）' : '非合作公開方式',
        sourceType: 'catalog'
      });
    }

    // 5. 待確認事項（來源限制、排除標記、來源差異）
    for (var b = 0; b < sourceAudit.blockers.length; b++) {
      pendingItems.push({ provenance: 'rule', tag: '須先確認', text: sourceAudit.blockers[b] });
    }
    for (var w = 0; w < sourceAudit.warnings.length; w++) {
      pendingItems.push({ provenance: 'rule', tag: '資訊限制', text: sourceAudit.warnings[w] });
    }
    for (var rc = 0; rc < sourceAudit.removedClaims.length; rc++) {
      pendingItems.push({
        provenance: 'rule',
        tag: '未納入結論',
        text: sourceAudit.removedClaims[rc].text + ' — ' + sourceAudit.removedClaims[rc].reason
      });
    }
    for (var cf = 0; cf < sourceAudit.conflicts.length; cf++) {
      pendingItems.push({ provenance: 'fact', tag: '已記錄來源差異', text: sourceAudit.conflicts[cf].topic });
    }

    if (reasonsToBuy.length === 0) {
      reasonsToBuy.push({
        provenance: 'rule',
        tag: inferTag,
        text: '目前填寫的支持購買條件較少；若你經個人判斷合乎生活需要，仍保有完整的購買決定權。'
      });
    }

    return {
      assessmentId: 'ASM-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      createdAt: new Date().toISOString(),
      productId: product ? product.id : 'unknown',
      productName: displayName,
      category: (product && product.category) || '其他生活用品',
      isSample: isSample,
      adapterMeta: adapterMeta,
      modulesUsed: selectedModules,
      checklistSummary: {
        mode: checklist.mode,
        totalFields: checklist.totalCount,
        sharedCount: checklist.sharedCount,
        exclusiveCount: checklist.exclusiveCount,
        answeredCount: checklist.statusCounts.answered,
        notApplicableCount: checklist.statusCounts.not_applicable,
        skippedCount: checklist.statusCounts.skipped,
        unansweredCount: checklist.statusCounts.unanswered
      },
      sourceAudit: sourceAudit,
      moduleAssists: moduleAssists,
      hasFeasibleAlternative: availableAlternatives.length > 0,
      sections: {
        confirmedNeeds: confirmedNeeds,
        reasonsToBuy: reasonsToBuy,
        reasonsToPause: reasonsToPause,
        availableAlternatives: availableAlternatives,
        pendingItems: pendingItems
      },
      necessityScore: null,
      personalityType: null,
      userDecision: null
    };
  }

  /**
   * 個人使用回顧與環境責任報告計算引擎（修正版）：
   * - 預設到期判斷日期採用臺灣本機日期（Asia/Taipei，UTC+8）
   * - 實際回報（followUp.outcome）嚴格優先於原購買意向（decision）：
   *     * 若 decision === 'buy'，但 followUp.status === 'responded' 且 outcome === 'not_bought' 或 'adopted_alternative' 或 'unknown'，
   *       不得計入「已購且完成追蹤」分母（應為 0）！
   *     * 唯有 followUp.status === 'responded' 且 followUp.outcome === 'bought' 才計入「已購且完成追蹤」分母。
   * - 續用／替代採納：分母為完成追蹤且有可行替代案件；僅當 outcome === 'adopted_alternative' 時才計入實際採納，
   *   且依本人實選之 alternativeAction 分項列示（不補寫預設 continued_existing）。
   * - 嚴格依唯一 eventId 去重、嚴格排除 isSample、未到期與未回覆另列不算改善、不換算減碳或種樹。
   */
  function computePersonalReport(events, options) {
    var opts = options || {};
    var nowDate = opts.nowDate || getTaiwanDateStr();
    var categoryFilter = opts.category || 'ALL';
    var windowFilter = opts.reviewWindowDays !== undefined && opts.reviewWindowDays !== null
      ? String(opts.reviewWindowDays)
      : 'ALL';

    var raw = Array.isArray(events) ? events : [];
    var uniqueRealMap = {};
    var uniqueRealList = [];
    var sampleCount = 0;

    for (var i = 0; i < raw.length; i++) {
      var ev = raw[i];
      if (!ev || !ev.eventId) continue;
      if (ev.isSample) {
        sampleCount += 1;
        continue;
      }
      if (!uniqueRealMap[ev.eventId]) {
        uniqueRealMap[ev.eventId] = ev;
        uniqueRealList.push(ev);
      } else {
        uniqueRealMap[ev.eventId] = ev;
        for (var idx = 0; idx < uniqueRealList.length; idx++) {
          if (uniqueRealList[idx].eventId === ev.eventId) {
            uniqueRealList[idx] = ev;
            break;
          }
        }
      }
    }

    var availableCategoriesMap = {};
    var availableWindowsMap = {};
    for (var a = 0; a < uniqueRealList.length; a++) {
      var catA = uniqueRealList[a].category || '未分類';
      availableCategoriesMap[catA] = true;
      if (uniqueRealList[a].followUp && uniqueRealList[a].followUp.reviewWindowDays) {
        availableWindowsMap[String(uniqueRealList[a].followUp.reviewWindowDays)] = true;
      }
    }

    var filtered = uniqueRealList.filter(function (ev) {
      var catOk = categoryFilter === 'ALL' || (ev.category || '未分類') === categoryFilter;
      var winOk = windowFilter === 'ALL' ||
        (ev.followUp && String(ev.followUp.reviewWindowDays) === windowFilter);
      return catOk && winOk;
    });

    function summarizeSet(list) {
      var started = 0;
      var completed = 0;
      var exitedEarly = 0;
      var withSkipped = 0;
      var withSourceGap = 0;

      var invited = 0;
      var responded = 0;
      var notDue = 0;
      var unreplied = 0;

      var altDenominator = 0;
      var altAdopted = 0;
      var altBreakdown = {
        continued_existing: 0,
        repaired: 0,
        borrowed: 0,
        secondhand_or_gift: 0,
        other_alternative: 0,
        unspecified: 0
      };

      var purchasedFollowedUp = 0;
      var purposeMatch = 0;
      var purposePartial = 0;
      var purposeMismatch = 0;
      var purposeUnknownOrUnanswered = 0;
      var frequentOrOccasional = 0;
      var unused = 0;
      var lowFrequency = 0;
      var idle = 0;
      var usageUnknownOrUnanswered = 0;
      var idleReasons = [];

      var evidenceCounts = { self_report: 0, corroborated: 0 };
      var moduleCounts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
      var modeCounts = { online: 0, instore: 0 };

      for (var j = 0; j < list.length; j++) {
        var e = list[j];
        var isAssessment = e.type !== 'post_purchase_only';

        if (isAssessment) {
          started += 1;
          if (e.status === 'completed') completed += 1;
          if (e.status === 'exited_early') exitedEarly += 1;
          if (e.hasSkippedFields) withSkipped += 1;
          if (e.hasSourceGap) withSourceGap += 1;
          if (e.shoppingMode === 'instore') modeCounts.instore += 1;
          else modeCounts.online += 1;
          if (Array.isArray(e.modulesUsed)) {
            for (var m = 0; m < e.modulesUsed.length; m++) {
              if (moduleCounts[e.modulesUsed[m]] !== undefined) {
                moduleCounts[e.modulesUsed[m]] += 1;
              }
            }
          }
        }

        var fu = e.followUp;
        if (fu && fu.invited) {
          invited += 1;
          if (fu.status === 'responded') {
            responded += 1;
            if (fu.evidenceLayer === 'corroborated') evidenceCounts.corroborated += 1;
            else evidenceCounts.self_report += 1;

            // 1. 續用或替代採納分母：完成追蹤且有可行替代（實際回報優先於原意向）
            if (e.hasFeasibleAlternative) {
              altDenominator += 1;
              if (fu.outcome === 'adopted_alternative') {
                altAdopted += 1;
                var act = fu.alternativeAction;
                if (act && act !== 'unknown' && altBreakdown[act] !== undefined) {
                  altBreakdown[act] += 1;
                } else {
                  altBreakdown.unspecified += 1;
                }
              }
            }

            // 2. 用途符合與閒置分母：僅限實際回報「已購買」（實際回報嚴格優先於事前 decision='buy'！）
            var actuallyPurchased = fu.outcome === 'bought';
            if (actuallyPurchased) {
              purchasedFollowedUp += 1;
              if (fu.matchesPurpose === 'match') purposeMatch += 1;
              else if (fu.matchesPurpose === 'partial') purposePartial += 1;
              else if (fu.matchesPurpose === 'mismatch') purposeMismatch += 1;
              else purposeUnknownOrUnanswered += 1;

              if (fu.actualUsage === 'unused') unused += 1;
              else if (fu.actualUsage === 'low_frequency') lowFrequency += 1;
              else if (fu.actualUsage === 'idle') idle += 1;
              else if (fu.actualUsage === 'frequent' || fu.actualUsage === 'occasional') frequentOrOccasional += 1;
              else usageUnknownOrUnanswered += 1;

              if (fu.idleReason && String(fu.idleReason).trim()) {
                idleReasons.push({
                  eventId: e.eventId,
                  productName: (e.productSnapshot && (e.productSnapshot.model || e.productSnapshot.name)) || '未命名商品',
                  category: e.category || '未分類',
                  usage: fu.actualUsage || 'unknown',
                  reason: String(fu.idleReason).trim()
                });
              }
            }
          } else {
            // 未到期 vs 已到期未回覆：以臺灣本機日期比較，皆不計入改善或未購買
            var due = fu.dueDate || '';
            if (due && due > nowDate && fu.status !== 'no_reply') {
              notDue += 1;
            } else {
              unreplied += 1;
            }
          }
        }
      }

      return {
        uniqueEventCount: list.length,
        completion: {
          started: started,
          completed: completed,
          exitedEarly: exitedEarly,
          withSkipped: withSkipped,
          withSourceGap: withSourceGap,
          rate: started > 0 ? completed / started : null
        },
        followUp: {
          invited: invited,
          responded: responded,
          notDue: notDue,
          unreplied: unreplied,
          rate: invited > 0 ? responded / invited : null
        },
        alternativeAdoption: {
          denominator: altDenominator,
          adopted: altAdopted,
          rate: altDenominator > 0 ? altAdopted / altDenominator : null,
          breakdown: altBreakdown
        },
        purposeAndIdle: {
          denominator: purchasedFollowedUp,
          purposeMatch: purposeMatch,
          purposePartial: purposePartial,
          purposeMismatch: purposeMismatch,
          purposeUnknownOrUnanswered: purposeUnknownOrUnanswered,
          frequentOrOccasional: frequentOrOccasional,
          unused: unused,
          lowFrequency: lowFrequency,
          idle: idle,
          usageUnknownOrUnanswered: usageUnknownOrUnanswered,
          purposeMatchRate: purchasedFollowedUp > 0 ? purposeMatch / purchasedFollowedUp : null,
          unusedRate: purchasedFollowedUp > 0 ? unused / purchasedFollowedUp : null,
          lowFrequencyRate: purchasedFollowedUp > 0 ? lowFrequency / purchasedFollowedUp : null,
          idleRate: purchasedFollowedUp > 0 ? idle / purchasedFollowedUp : null,
          idleReasons: idleReasons
        },
        evidenceCounts: evidenceCounts,
        moduleCounts: moduleCounts,
        modeCounts: modeCounts
      };
    }

    var cohortGroups = {};
    var cohortKeys = [];
    for (var g = 0; g < uniqueRealList.length; g++) {
      var item = uniqueRealList[g];
      if (!item.followUp || !item.followUp.invited) continue;
      var cCat = item.category || '未分類';
      var cWin = item.followUp.reviewWindowDays || '自訂';
      var key = cCat + '::' + cWin;
      if (!cohortGroups[key]) {
        cohortGroups[key] = { category: cCat, reviewWindowDays: cWin, items: [] };
        cohortKeys.push(key);
      }
      cohortGroups[key].items.push(item);
    }

    var cohorts = cohortKeys.map(function (k) {
      var grp = cohortGroups[k];
      return {
        category: grp.category,
        reviewWindowDays: grp.reviewWindowDays,
        summary: summarizeSet(grp.items)
      };
    });

    return {
      isEmpty: uniqueRealList.length === 0,
      nowDate: nowDate,
      dateTimeZone: 'Asia/Taipei',
      sampleExcludedCount: sampleCount,
      filters: {
        category: categoryFilter,
        reviewWindowDays: windowFilter,
        availableCategories: Object.keys(availableCategoriesMap),
        availableWindows: Object.keys(availableWindowsMap).sort(function (x, y) { return Number(x) - Number(y); })
      },
      overall: summarizeSet(filtered),
      cohorts: cohorts,
      convertsCarbonOrTrees: false
    };
  }

  function formatPetMessage(tone, stage, context, settings) {
    var cfg = settings || {};
    if (cfg.enabled === false) {
      return { visible: false, toneLabel: '已關閉桌寵', mood: 'neutral', text: '' };
    }
    if (cfg.promptsEnabled === false) {
      return { visible: true, promptsMuted: true, toneLabel: '靜默陪伴', mood: 'calm', text: '已關閉桌寵文字提示，維持安靜陪伴。' };
    }

    var pName = (context && context.productName) ? context.productName : '這項商品';
    var pendingCnt = (context && typeof context.pendingCount === 'number') ? context.pendingCount : 0;
    var lengthPref = cfg.textLength || 'standard';

    var bank = {
      rational: {
        label: '理性分析',
        welcome: '心動瞬間先緩一下。輸入商品並核對型號與生活需要，我會陪你把條件整理清楚。',
        step1: '請先本人確認「' + pName + '」的型號、規格與價格，避免用錯版本資訊。',
        step2: '目前列出的來源筆記、現場觀察與資訊限制都已分開標示；資訊不足仍可手動完成需要檢核。',
        step3: '已將共用欄位與已選情境去重。所有題目都可跳過、標記不適用，或隨時離開。',
        step4: '整合評估已就緒（待確認 ' + pendingCnt + ' 項）。來源紀錄、本人自述與本機規則整理均已區分，決定權交給你。',
        decision_buy: '已完成檢視並選擇購買「' + pName + '」。看清用途與預算的合理購買同樣值得肯定，之後可自願記錄實際使用。',
        decision_defer: '已將「' + pName + '」加入「稍後想想」並保存回答，可隨時修改回顧日期或探索替代方式。',
        decision_abandon: '已記錄你決定放棄「' + pName + '」。每一次清楚的思考與紀錄都是好習慣。',
        continuation: '記錄既有物品的保養、維修或使用，能幫你更清楚手邊資源的實際價值。'
      },
      lively: {
        label: '活潑鼓勵',
        welcome: '嗨！看到讓人心動的東西了嗎？我們先把商品全貌和生活需要擺在一起看清楚吧！',
        step1: '先幫我核對「' + pName + '」的型號和標價，對準了再往下走更安心！',
        step2: '有附網址的來源跟現場觀察都幫你分開排好了，不夠清楚的地方也可以自己補記喔！',
        step3: '重複的問題都幫你合併成一次啦！想跳過、標不適用或稍後再填都完全沒問題！',
        step4: '思考整理完成！無論最後選購買、暫緩還是放棄，願意先停下來看清楚就很棒了！',
        decision_buy: '有意識、符合需要的購買超讚！買回來後也可以自願回來記錄好不好用喔！',
        decision_defer: '已收進「稍後想想」！給自己一點空間再看看，之前的筆記我幫你留好好～',
        decision_abandon: '果斷做出符合現況的選擇，又完成一次聰明生活練習啦！',
        continuation: '好好照顧手邊的物品超有成就感！這筆延續使用紀錄幫你存起來囉！'
      },
      gentle: {
        label: '溫柔陪伴',
        welcome: '慢慢來沒關係，每一次心動都是了解自己生活需要的線索。我們一步步來看就好。',
        step1: '先輕輕確認「' + pName + '」是不是正在看的那個型號與價格，不確定也能隨時修改。',
        step2: '目前有記錄與尚缺來源的部分都如實列在這裡，沒找到全部資料也不用著急。',
        step3: '這裡沒有標準答案，也不需要全部填滿；不適用、不確定或想跳過的題目都可以直接略過。',
        step4: '辛苦你把想法整理完了。支持購買與支持暫緩的理由都並列在上方，照你的生活步調決定就好。',
        decision_buy: '謝謝你記錄這次決定。既然確認符合現在的生活與預算，就安心把它帶回日常吧。',
        decision_defer: '先放進「稍後想想」休息一下也很好，等你想重看時，所有筆記都在這裡。',
        decision_abandon: '決定先放下這筆消費了呢，給生活留一點空間也是很溫柔的選擇。',
        continuation: '把已經陪伴你的物品整理與延續使用，是很踏實的生活步調。'
      },
      curious: {
        label: '探索好奇',
        welcome: '好奇這件商品會怎麼放進你的日常！先來對照看看手邊是不是已經有好用的夥伴？',
        step1: '「' + pName + '」登場！先確認正確型號與規格，免得把不同版本混在一起。',
        step2: '一起看看哪些有附上出處連結、哪些只是現場觀察或資訊缺口，發現新連結也能手動補上去！',
        step3: '選幾個貼近當下的情境，也許等一下會發現現品續用、維修或借用的好點子！',
        step4: '把來源、預算跟生活情境並排看，角度真的不同！下方三個決定由你自由選擇。',
        decision_buy: '期待「' + pName + '」在生活中派上用場！之後可以回來驗證實際使用頻率喔。',
        decision_defer: '先收進「稍後想想」觀察！趁這段時間不妨看看有沒有現品、借用或維修選項。',
        decision_abandon: '這次先不入手～我們繼續發掘把既有物品用得更久的小方法吧！',
        continuation: '又幫既有物品多寫下一頁使用紀錄！探索延續使用真的很有趣。'
      }
    };

    var chosen = bank[tone] || bank.rational;
    var text = chosen[stage] || chosen.welcome;
    if (lengthPref === 'concise' && text.indexOf('。') !== -1) {
      text = text.split('。')[0] + '。';
    }

    var mood = 'idle';
    if (stage === 'step4') mood = 'thinking';
    else if (stage === 'decision_defer') mood = 'calm';
    else if (stage === 'decision_buy' || stage === 'decision_abandon' || stage === 'continuation') mood = 'happy';

    return { visible: true, promptsMuted: false, toneLabel: chosen.label, mood: mood, text: text };
  }

  /**
   * 精簡快速輸入解析：
   * - 支援「只貼上安全 http/https 網址」、「只上傳商品圖片（其餘全選填）」或「輸入名稱／型號」
   * - 若貼入不安全協定（javascript: / data: 等）立即回報錯誤
   */
  function parseQuickProductInput(rawInput, explicitUrl, imageAttached) {
    var mainStr = rawInput ? String(rawInput).trim() : '';
    var urlStr = explicitUrl ? String(explicitUrl).trim() : '';
    var detectedUrl = '';
    var modelName = mainStr;

    // 偵測主輸入欄是否直接貼上網址（含不安全協定攔截）
    var looksLikeScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(mainStr);
    if (looksLikeScheme) {
      var mainUrlCheck = validateSafeHttpUrl(mainStr);
      if (!mainUrlCheck.valid) {
        return {
          ok: false,
          error: '貼上的連結格式不安全或無效（' + mainUrlCheck.reason + '），僅接受 http:// 或 https:// 網址。'
        };
      }
      detectedUrl = mainUrlCheck.normalized;
      modelName = '';
    }

    if (urlStr) {
      var expCheck = validateSafeHttpUrl(urlStr);
      if (!expCheck.valid) {
        return {
          ok: false,
          error: '商品連結格式不安全或無效（' + expCheck.reason + '），僅接受 http:// 或 https:// 網址。'
        };
      }
      detectedUrl = expCheck.normalized;
    }

    if (!modelName && !detectedUrl && !imageAttached) {
      return {
        ok: false,
        error: '請輸入商品名稱／型號、貼上商品網址，或選擇一張商品圖片即可開始。'
      };
    }

    var entryMode = 'named';
    var displayLabel = modelName;
    if (!modelName && detectedUrl) {
      entryMode = 'url_only';
      var hostMatch = detectedUrl.match(/^https?:\/\/([^\/:?#]+)/i);
      var host = hostMatch ? hostMatch[1] : '外部商品連結';
      displayLabel = '商品連結（' + host + '）';
    } else if (!modelName && imageAttached) {
      entryMode = 'photo_only';
      displayLabel = '已附商品照片（型號選填）';
    }

    return {
      ok: true,
      entryMode: entryMode,
      modelName: modelName,
      displayLabel: displayLabel,
      safeUrl: detectedUrl,
      hasExplicitModel: Boolean(modelName)
    };
  }

  /**
   * 本機多商品並列比較（企劃書進階分析之免費本機體驗示範，無評分、無代選、不連線付費模型）
   */
  function buildMultiProductComparison(items, activeInventory) {
    var list = Array.isArray(items) ? items.slice(0, 4) : [];
    var inv = Array.isArray(activeInventory) ? activeInventory.filter(function (x) {
      return !x.holdingStatus || x.holdingStatus === 'active';
    }) : [];

    var rows = list.map(function (it) {
      var priceNum = it.price !== '' && it.price !== null && it.price !== undefined && !isNaN(Number(it.price))
        ? Number(it.price)
        : null;
      var cat = it.category || '生活日用';
      var matchingInv = inv.filter(function (x) { return x.category === cat; });
      var purposeVal = (it.answers && it.answers.purpose && it.answers.purpose.status === 'answered')
        ? it.answers.purpose.value
        : (it.purpose || '尚未填寫用途');
      return {
        id: it.id,
        name: it.productName || [it.brand, it.model].filter(Boolean).join(' ').trim() || '未命名商品',
        category: cat,
        price: priceNum,
        purpose: purposeVal,
        matchingInventoryCount: matchingInv.length,
        matchingInventoryNames: matchingInv.map(function (m) { return m.name; }),
        modulesUsed: Array.isArray(it.modulesUsed) ? it.modulesUsed : [],
        userNote: it.userNote || '',
        isSample: Boolean(it.isSample)
      };
    });

    var priced = rows.filter(function (r) { return r.price !== null; });
    var minPrice = priced.length > 0 ? Math.min.apply(null, priced.map(function (r) { return r.price; })) : null;
    var maxPrice = priced.length > 0 ? Math.max.apply(null, priced.map(function (r) { return r.price; })) : null;

    return {
      count: rows.length,
      rows: rows,
      priceRange: minPrice !== null ? { min: minPrice, max: maxPrice, spread: maxPrice - minPrice } : null,
      necessityScore: null,
      autoWinner: null, // 絕不代為決定哪一件必買
      note: '本機並列對照僅呈現你已記錄的價格、用途與家中同類現品數量，不評分、不代選，由本人依實際生活需要判斷。'
    };
  }

  function pickRandomEcoTip(tips, excludeIndex) {
    if (!Array.isArray(tips) || tips.length === 0) return { index: -1, tip: null };
    if (tips.length === 1) return { index: 0, tip: tips[0] };
    var idx = Math.floor(Math.random() * tips.length);
    if (idx === excludeIndex) {
      idx = (idx + 1) % tips.length;
    }
    return { index: idx, tip: tips[idx] };
  }

  var api = {
    MODULE_IDS: MODULE_IDS,
    MODULES: MODULES,
    SHARED_FIELDS: SHARED_FIELDS,
    EXCLUSIVE_FIELDS: EXCLUSIVE_FIELDS,
    VALID_FIELD_STATUSES: VALID_FIELD_STATUSES,
    getTaiwanDateStr: getTaiwanDateStr,
    validateSafeHttpUrl: validateSafeHttpUrl,
    parseQuickProductInput: parseQuickProductInput,
    buildMultiProductComparison: buildMultiProductComparison,
    pickRandomEcoTip: pickRandomEcoTip,
    normalizeModules: normalizeModules,
    buildMergedChecklist: buildMergedChecklist,
    validateProductSources: validateProductSources,
    generateAssessment: generateAssessment,
    computePersonalReport: computePersonalReport,
    formatPetMessage: formatPetMessage
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
