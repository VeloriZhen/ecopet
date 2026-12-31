(function (globalScope) {
  'use strict';

  var MAX_PACKAGING_COUNT = 10000;
  var MIN_PACKAGING_WEIGHT = 1e-6;
  var MAX_PACKAGING_WEIGHT = 1000000;
  var MAX_SUMMARY_GRAMS = 1e12;

  function formatPositiveWeightDisplay(n) {
    if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
    if (n > MAX_SUMMARY_GRAMS) return null;
    if (n >= 0.01) {
      var r2 = Math.round(n * 100) / 100;
      return Number.isFinite(r2) && r2 > 0 && r2 <= MAX_SUMMARY_GRAMS ? r2 : null;
    }
    var rSmall = Number(n.toPrecision(4));
    return Number.isFinite(rSmall) && rSmall > 0 ? rSmall : null;
  }

  var PACKAGING_MATERIALS = [
    { id: 'cardboard_paper', label: '一般廢紙／紙箱／紙袋（與紙容器分開）' },
    { id: 'paper_container_foil', label: '紙容器／鋁箔包（飲料盒、餐盒，與廢紙分開）' },
    { id: 'plastic_1_pet', label: '塑膠 1 號 PET（瓶罐／容器）' },
    { id: 'plastic_2_hdpe', label: '塑膠 2 號 HDPE（硬瓶）' },
    { id: 'plastic_4_ldpe', label: '塑膠 4 號 LDPE（袋膜／軟包材）' },
    { id: 'plastic_5_pp', label: '塑膠 5 號 PP（容器／盒蓋）' },
    { id: 'plastic_3_6_7_other', label: '塑膠 3 號 PVC／6 號 PS／7 號 OTHER 等' },
    { id: 'glass_metal', label: '玻璃瓶罐／鐵鋁罐' },
    { id: 'reusable_loop', label: '循環箱／循環袋（依平台歸還）' },
    { id: 'hazardous_container', label: '危險物容器：溶劑／農藥／氣罐（禁再利用）' },
    { id: 'mixed_unknown', label: '複合材質或標誌不明' }
  ];

  var PACKAGING_ACTIONS = [
    { id: 'reuse', label: '清潔確認安全後再利用' },
    { id: 'return_loop', label: '歸還循環包裝' },
    { id: 'recycle', label: '依標誌與地方規定回收' },
    { id: 'general_waste', label: '依地方規定丟一般垃圾' },
    { id: 'pending_confirm', label: '尚待確認分類' }
  ];

  var WEIGHT_UNITS = {
    '': '未填單位',
    g: '公克 (g)',
    kg: '公斤 (kg)'
  };

  /**
   * 台灣環境部資源循環署官方查證來源（查證日：2026-12-14；維持政府原網址＋短標題，不捏造 DOI 或短網址）
   */
  var MOENV_RESOURCES = [
    {
      title: '環境部回收百科（更新 2024/11/22，可直接閱讀）',
      url: 'https://hwms.moenv.gov.tw/dispPageBox/pubweb/pubwebCP.aspx?dbid=4852921145&ddsPageID=RESOURCEANDRESOURCES',
      verifiedDate: '2026-12-14',
      note: '紙容器與廢紙分開、平板容器清殘渣並擦拭／沖洗，依地方規定交付。'
    },
    {
      title: '環境部資源回收網',
      url: 'https://recycle.moenv.gov.tw/',
      verifiedDate: '2026-12-14',
      note: '官方查詢網；實際分類與時間依地方清潔隊規定。'
    },
    {
      title: '環境部回收常見問答',
      url: 'https://recycle.moenv.gov.tw/Services/QA/5',
      verifiedDate: '2026-12-14',
      note: '直接開啟需啟用 JavaScript；含紙容器與廢紙分開說明。'
    }
  ];

  function getTaiwanToday(dateInput) {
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

  function parseYmdUtcMs(ymd) {
    if (!ymd || typeof ymd !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10);
    var da = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    var ms = Date.UTC(y, mo - 1, da);
    var check = new Date(ms);
    if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== da) {
      return null;
    }
    return ms;
  }

  function extractTaiwanYearMonth(isoOrDate) {
    if (isoOrDate === null || isoOrDate === undefined) return null;
    if (isoOrDate instanceof Date) {
      if (isNaN(isoOrDate.getTime())) return null;
      var dy = isoOrDate.getUTCFullYear();
      if (dy < 1970 || dy > 2100) return null;
      var dtw = new Date(isoOrDate.getTime() + 8 * 60 * 60 * 1000);
      return dtw.getUTCFullYear() + '-' + String(dtw.getUTCMonth() + 1).padStart(2, '0');
    }
    var s = String(isoOrDate).trim();
    if (!s) return null;
    // date-only 嚴格驗證真實年月日（拒絕如 2026-99-99、2026-02-30、2026-02-29）
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      if (parseYmdUtcMs(s) === null) return null;
      var yOnly = parseInt(s.slice(0, 4), 10);
      if (yOnly < 1970 || yOnly > 2100) return null;
      return s.slice(0, 7);
    }
    // 僅接受明確帶完整年月日＋時間之 ISO datetime，避免 new Date('2026') 或 new Date('1') 猜測月份
    var isoDateHead = /^(\d{4}-\d{2}-\d{2})[T\s]\d{2}:\d{2}/.exec(s);
    if (!isoDateHead || parseYmdUtcMs(isoDateHead[1]) === null) {
      return null;
    }
    var d = new Date(s);
    if (isNaN(d.getTime())) return null;
    var y = d.getUTCFullYear();
    if (y < 1970 || y > 2100) return null;
    var tw = new Date(d.getTime() + 8 * 60 * 60 * 1000);
    return tw.getUTCFullYear() + '-' + String(tw.getUTCMonth() + 1).padStart(2, '0');
  }

  function dedupeUniqueRealEvents(events) {
    var raw = Array.isArray(events) ? events : [];
    var map = {};
    var list = [];
    var sampleCount = 0;
    for (var i = 0; i < raw.length; i++) {
      var ev = raw[i];
      if (!ev || !ev.eventId) continue;
      if (ev.isSample) {
        sampleCount += 1;
        continue;
      }
      if (!map[ev.eventId]) {
        map[ev.eventId] = ev;
        list.push(ev);
      } else {
        map[ev.eventId] = ev;
        for (var idx = 0; idx < list.length; idx++) {
          if (list[idx].eventId === ev.eventId) {
            list[idx] = ev;
            break;
          }
        }
      }
    }
    return { list: list, sampleCount: sampleCount };
  }

  /* =======================================================================
   * 4) 冷靜期剩餘天數／到期狀態（依臺灣本機日期，絕不鎖定購買）
   * ======================================================================= */
  function computeCoolingStatus(reviewDateStr, nowDateStr) {
    var today = nowDateStr || getTaiwanToday();
    var targetMs = parseYmdUtcMs(reviewDateStr);
    var nowMs = parseYmdUtcMs(today);
    if (targetMs === null || nowMs === null) {
      return {
        hasDate: false,
        state: 'no_date',
        remainingDays: null,
        overdueDays: 0,
        todayDate: today,
        label: '未設回顧日（不鎖定購買）'
      };
    }
    var diffDays = Math.round((targetMs - nowMs) / 86400000);
    if (diffDays > 0) {
      return {
        hasDate: true,
        state: 'upcoming',
        remainingDays: diffDays,
        overdueDays: 0,
        todayDate: today,
        label: '距回顧日剩 ' + diffDays + ' 天'
      };
    }
    if (diffDays === 0) {
      return {
        hasDate: true,
        state: 'due_today',
        remainingDays: 0,
        overdueDays: 0,
        todayDate: today,
        label: '今日到期（可重評或改期）'
      };
    }
    var over = Math.abs(diffDays);
    return {
      hasDate: true,
      state: 'overdue',
      remainingDays: diffDays,
      overdueDays: over,
      todayDate: today,
      label: '已逾期 ' + over + ' 天（不鎖定購買）'
    };
  }

  /* =======================================================================
   * 5) 階段性自我覺察任務與成就（純函數、真實唯一非示例資料、無每日連續壓力、B 未執行計畫絕不算完成）
   * ======================================================================= */
  function computeTasksAndAchievements(params) {
    var p = params || {};
    var realEv = dedupeUniqueRealEvents(p.events);
    var uniqueEvents = realEv.list;
    var inventory = Array.isArray(p.inventory) ? p.inventory.filter(function (x) { return x && !x.isSample; }) : [];
    var packaging = Array.isArray(p.packagingRecords) ? p.packagingRecords.filter(function (x) {
      return x && !x.isSample && x.observedByUser !== false && !x.needsCorrection;
    }) : [];

    var completedAssessments = 0;
    var decidedCount = 0;
    var followUpResponded = 0;
    var boughtResponded = 0;
    var nonBuyOrAltResponded = 0;

    for (var i = 0; i < uniqueEvents.length; i++) {
      var ev = uniqueEvents[i];
      if (ev.type !== 'post_purchase_only' && ev.status === 'completed') {
        completedAssessments += 1;
      }
      if (ev.decision === 'buy' || ev.decision === 'defer' || ev.decision === 'abandon') {
        decidedCount += 1;
      }
      // 嚴格僅計真實已回覆追蹤；未執行之 B 舒緩活動計畫絕不計為完成或成果
      if (ev.followUp && ev.followUp.invited && ev.followUp.status === 'responded') {
        followUpResponded += 1;
        if (ev.followUp.outcome === 'bought') boughtResponded += 1;
        else if (ev.followUp.outcome === 'not_bought' || ev.followUp.outcome === 'adopted_alternative') {
          nonBuyOrAltResponded += 1;
        }
      }
    }

    var inventoryLogCount = 0;
    var plannedActionLogCount = 0;
    var activeInventoryCount = 0;
    for (var j = 0; j < inventory.length; j++) {
      if (!inventory[j].holdingStatus || inventory[j].holdingStatus === 'active') {
        activeInventoryCount += 1;
      }
      if (Array.isArray(inventory[j].actionLogs)) {
        for (var al = 0; al < inventory[j].actionLogs.length; al++) {
          var logEnt = inventory[j].actionLogs[al];
          if (!logEnt) continue;
          // 收藏候選廠商、詢價或選擇服務僅屬「計畫（未完成）」，絕不計為已完成維修／轉售／延續成果
          if (logEnt.executionStatus === 'planned' || logEnt.isPlanOnly === true || logEnt.countsAsOutcome === false) {
            plannedActionLogCount += 1;
          } else {
            inventoryLogCount += 1;
          }
        }
      }
    }

    var packagingCount = packaging.length;
    var reflectionTotal = completedAssessments + followUpResponded;

    function buildTask(id, title, desc, current, target) {
      var safeCur = Math.max(0, current);
      var pct = target > 0 ? Math.min(100, Math.round((safeCur / target) * 100)) : 0;
      return {
        id: id,
        title: title,
        desc: desc,
        current: safeCur,
        target: target,
        percent: pct,
        completed: safeCur >= target
      };
    }

    var tasks = [
      buildTask(
        'task_first_assess',
        '完成第 1 次購前評估',
        '不管買、暫緩或放棄，停下來看清就算完成。',
        completedAssessments,
        1
      ),
      buildTask(
        'task_inventory_check',
        '盤點現品或記延續行動',
        '於「我的物品」新增 1 項物品，或記 1 次使用／維修／借用／轉贈。',
        activeInventoryCount + inventoryLogCount,
        1
      ),
      buildTask(
        'task_honest_followup',
        '完成 1 次自願回顧',
        '依實際狀況填寫追蹤結果（不含未執行的 B 舒緩計畫）。',
        followUpResponded,
        1
      ),
      buildTask(
        'task_packaging_observe',
        '記 1 筆包裝觀察',
        '記下實際收到的包材處理（取消購買不自動生成紀錄）。',
        packagingCount,
        1
      ),
      buildTask(
        'task_steady_practice',
        '累積 3 次購前思考',
        '按自己步調累積，無每日打卡或付費門檻。',
        completedAssessments,
        3
      )
    ];

    var achievements = [
      {
        id: 'ach_clear_start',
        title: '先看清再決定',
        desc: '完成 1 次真實購前評估（買與不買同等算數）。',
        unlocked: completedAssessments >= 1,
        progressText: completedAssessments + ' / 1'
      },
      {
        id: 'ach_honest_reviewer',
        title: '誠實回顧夥伴',
        desc: '完成 1 次自願追蹤或購後回顧。',
        unlocked: followUpResponded >= 1,
        progressText: followUpResponded + ' / 1'
      },
      {
        id: 'ach_item_caretaker',
        title: '延續使用紀錄者',
        desc: '累積 1 筆使用、保養、維修、借用或轉贈紀錄。',
        unlocked: inventoryLogCount >= 1,
        progressText: inventoryLogCount + ' / 1'
      },
      {
        id: 'ach_packaging_observer',
        title: '包材觀察筆記',
        desc: '記下 1 筆本人實際觀察的包材處理。',
        unlocked: packagingCount >= 1,
        progressText: packagingCount + ' / 1'
      },
      {
        id: 'ach_steady_awareness',
        title: '穩健自我覺察',
        desc: '累積 5 次真實評估或回顧（無連續天數壓力）。',
        unlocked: reflectionTotal >= 5,
        progressText: reflectionTotal + ' / 5'
      }
    ];

    var unlockedCount = achievements.filter(function (a) { return a.unlocked; }).length;
    var isEmpty = completedAssessments === 0 &&
      decidedCount === 0 &&
      followUpResponded === 0 &&
      activeInventoryCount === 0 &&
      inventoryLogCount === 0 &&
      packagingCount === 0;

    return {
      isEmpty: isEmpty,
      sampleExcludedCount: realEv.sampleCount,
      summaryCounts: {
        uniqueRealEvents: uniqueEvents.length,
        completedAssessments: completedAssessments,
        decidedCount: decidedCount,
        followUpResponded: followUpResponded,
        boughtResponded: boughtResponded,
        nonBuyOrAltResponded: nonBuyOrAltResponded,
        activeInventoryCount: activeInventoryCount,
        inventoryLogCount: inventoryLogCount,
        plannedActionLogCount: plannedActionLogCount,
        packagingCount: packagingCount
      },
      tasks: tasks,
      achievements: achievements,
      unlockedCount: unlockedCount,
      totalAchievements: achievements.length,
      hasDailyStreakRequirement: false,
      countsUnexecutedBPlan: false,
      countsServiceCandidateOrPlanAsOutcome: false,
      convertsCarbonOrTrees: false
    };
  }

  /* =======================================================================
   * 6) 包裝紀錄（本人觀察紀錄、重量非必填絕不預設 0、取消購買不生成任何包材或減碳）
   * ======================================================================= */
  function getMaterialLabel(id) {
    for (var i = 0; i < PACKAGING_MATERIALS.length; i++) {
      if (PACKAGING_MATERIALS[i].id === id) return PACKAGING_MATERIALS[i].label;
    }
    return '未分類材質';
  }

  function getActionLabel(id) {
    for (var i = 0; i < PACKAGING_ACTIONS.length; i++) {
      if (PACKAGING_ACTIONS[i].id === id) return PACKAGING_ACTIONS[i].label;
    }
    return '尚待確認';
  }

  function getPackagingGuidance(materialId) {
    var baseWarning = '提醒：請依用途、材質標誌與地方清潔隊規定核對，並非所有塑膠與袋膜皆可同類回收；紙容器／鋁箔包須與一般廢紙分開；危險物禁再利用；不推算減碳或壽命。';
    var map = {
      cardboard_paper: '移除個資標籤後可評估再利用；回收前拆膠帶摺平，與紙容器分開交付。',
      paper_container_foil: '先清除食物殘渣，擦拭或簡單沖洗後壓扁，與一般廢紙分開交付。',
      plastic_1_pet: '清空沖洗後依地方規定回收；再利用請依原廠標示之用途與耐熱條件操作。',
      plastic_2_hdpe: '清空沖洗後依地方規定回收；裝過清潔劑或化學品勿改裝飲食。',
      plastic_4_ldpe: '袋膜收受條件各縣市不同，請先確認清潔並依地方清潔隊規定核對。',
      plastic_5_pp: '清殘渣並擦拭或沖洗後依地方規定交付；再利用請依原廠標示之用途與耐熱條件。',
      plastic_3_6_7_other: '不可僅依編號一概推定可或不可回收；清殘渣後依用途、標誌與地方規定核對。',
      glass_metal: '清空洗淨交付，破損玻璃請包覆標示；再利用須確認完整無有害殘留。',
      reusable_loop: '依平台或合作站點指示歸還循環包材，勿混入一般垃圾。',
      hazardous_container: '安全警示：溶劑、農藥、油漆或高壓氣罐等危險物容器嚴禁直接再利用，請交有害廢棄物管道。',
      mixed_unknown: '材質不明時勿直接推定分類，可先標「尚待確認」並查環境部百科或地方規定。'
    };
    return {
      materialId: materialId || '',
      conditionalTip: materialId && map[materialId] ? map[materialId] : '請先選擇實際觀察到的包材材質，系統會顯示清潔與分類參考。',
      safetyRule: baseWarning
    };
  }

  function validateAndBuildPackagingRecord(input, existingId) {
    var src = input || {};
    var errors = [];
    var firstInvalidField = null;
    function addErr(fieldId, msg) {
      if (!firstInvalidField) firstInvalidField = fieldId;
      errors.push(msg);
    }

    var validMats = {};
    for (var mi = 0; mi < PACKAGING_MATERIALS.length; mi++) validMats[PACKAGING_MATERIALS[mi].id] = true;
    var validActs = {};
    for (var ai = 0; ai < PACKAGING_ACTIONS.length; ai++) validActs[PACKAGING_ACTIONS[ai].id] = true;

    var dateStr = String(src.date === undefined || src.date === null ? '' : src.date).trim();
    if (!dateStr || parseYmdUtcMs(dateStr) === null) {
      addErr('pkgDate', '請填有效的觀察日期（YYYY-MM-DD，須為真實日期）。');
    }

    var mat = String(src.material || '').trim();
    if (!validMats[mat]) {
      addErr('pkgMaterial', '請選擇包材材質／分類。');
    }

    var countRaw = String(src.count === undefined || src.count === null ? '' : src.count).trim();
    var countNum = Number(countRaw);
    if (countRaw === '' || !Number.isFinite(countNum) || countNum < 1 || countNum > MAX_PACKAGING_COUNT || Math.floor(countNum) !== countNum) {
      addErr('pkgCount', '請輸入 1–' + MAX_PACKAGING_COUNT + ' 的正整數件數。');
    }

    // 重量為選填：空白保留 null（未知），絕不默認為 0；有填重量時必須明選 g 或 kg，保留正數原始精度不四捨五入成 0！
    var weightRaw = String(src.weight === undefined || src.weight === null ? '' : src.weight).trim();
    var weightVal = null;
    var weightUnit = '';
    if (weightRaw !== '') {
      var wNum = Number(weightRaw);
      if (!Number.isFinite(wNum) || wNum <= 0) {
        addErr('pkgWeight', '重量選填；有填須大於 0，未測量請留空（不預設為 0）。');
      } else if (wNum < MIN_PACKAGING_WEIGHT || wNum > MAX_PACKAGING_WEIGHT) {
        addErr('pkgWeight', '重量超出可記錄範圍（' + MIN_PACKAGING_WEIGHT + '–' + MAX_PACKAGING_WEIGHT + '），請修正。');
      } else {
        weightVal = wNum; // 保留原始正數精度，絕不提前 round 成 0
      }
      var uRaw = String(src.weightUnit === undefined || src.weightUnit === null ? '' : src.weightUnit).trim();
      if (uRaw !== 'g' && uRaw !== 'kg') {
        addErr('pkgWeightUnit', '已填重量，請明確選擇公克 (g) 或公斤 (kg)。');
      } else {
        weightUnit = uRaw;
      }
    }

    var action = String(src.action || '').trim();
    if (!validActs[action]) {
      addErr('pkgAction', '請選擇實際處理行動。');
    }

    if (mat === 'hazardous_container' && action === 'reuse') {
      addErr('pkgAction', '危險物容器不可再利用，請改選依地方規定處理或尚待確認。');
    }

    if (errors.length > 0) {
      return { ok: false, errors: errors, firstInvalidField: firstInvalidField, record: null };
    }

    var nowIso = new Date().toISOString();
    // 嚴格保留原有 isSample 與 observedByUser 語意：不允許把 isSample:true 改為 false，也不把 observedByUser:false 改為 true
    var preservedSample = src.isSample === true;
    var preservedObserved = src.observedByUser === false ? false : true;

    return {
      ok: true,
      errors: [],
      firstInvalidField: null,
      record: {
        id: existingId || ('PKG-' + Date.now() + '-' + Math.floor(Math.random() * 1000)),
        date: dateStr,
        linkedEventId: String(src.linkedEventId || '').trim(),
        material: mat,
        count: countNum,
        weight: weightVal,
        weightUnit: weightUnit,
        action: action,
        sourceOrNote: String(src.sourceOrNote || '').trim(),
        observedByUser: preservedObserved,
        isSample: preservedSample,
        needsCorrection: false,
        validationErrors: [],
        createdAt: src.createdAt || nowIso,
        updatedAt: nowIso
      }
    };
  }

  /**
   * 載入舊資料或本機儲存時清理包裝紀錄：
   * - 絕不無聲刪掉不明／無效舊資料：保留原紀錄並標記 needsCorrection: true、排除統計
   * - 絕不把 raw.isSample=true 轉為 false，也不把 raw.observedByUser=false（或未明示 true）改成 true
   */
  function sanitizePackagingRecord(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var rawIsSample = raw.isSample === true;
    var rawObserved = raw.observedByUser === true;
    var built = validateAndBuildPackagingRecord(raw, raw.id);
    if (built.ok) {
      // Loading is not an edit: retain unknown metadata and original audit timestamps.
      built.record = Object.assign({}, raw, built.record, {
        createdAt: raw.createdAt || null,
        updatedAt: raw.updatedAt || null
      });
      built.record.isSample = rawIsSample;
      built.record.observedByUser = rawObserved;
      if (!rawObserved && !rawIsSample) {
        built.record.needsCorrection = true;
        built.record.validationErrors = ['未標明本人實際觀察，已保留歷史並排除統計。'];
      }
      return built.record;
    }
    var preserved = {};
    var keys = Object.keys(raw);
    for (var i = 0; i < keys.length; i++) {
      preserved[keys[i]] = raw[keys[i]];
    }
    if (!preserved.id) {
      preserved.id = 'PKG-LEGACY-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    }
    preserved.isSample = rawIsSample;
    preserved.observedByUser = rawObserved;
    preserved.needsCorrection = true;
    preserved.validationErrors = built.errors.slice();
    if (!rawObserved && !rawIsSample) {
      preserved.validationErrors.push('未標明本人實際觀察。');
    }
    return preserved;
  }

  function summarizePackagingRecords(records) {
    var allList = Array.isArray(records) ? records.filter(function (r) { return r && typeof r === 'object'; }) : [];
    var excludedNeedsCorrection = 0;
    var excludedSampleOrUnobserved = 0;
    var validList = [];

    for (var idx = 0; idx < allList.length; idx++) {
      var item = allList[idx];
      if (item.isSample === true) {
        excludedSampleOrUnobserved += 1;
        continue;
      }
      if (item.needsCorrection === true) {
        excludedNeedsCorrection += 1;
        continue;
      }
      if (item.observedByUser === false) {
        excludedSampleOrUnobserved += 1;
        continue;
      }
      validList.push(item);
    }

    var totalPieces = 0;
    var recordsWithWeight = 0;
    var recordsWithoutWeight = 0;
    var totalGramsRaw = 0;
    var weightOverflow = false;
    var byMaterial = {};
    var byAction = {};

    for (var i = 0; i < validList.length; i++) {
      var r = validList[i];
      var cnt = Number.isFinite(r.count) && r.count > 0 ? r.count : 0;
      totalPieces += cnt;
      byMaterial[r.material] = (byMaterial[r.material] || 0) + cnt;
      byAction[r.action] = (byAction[r.action] || 0) + cnt;
      if (typeof r.weight === 'number' && Number.isFinite(r.weight) && r.weight > 0 && (r.weightUnit === 'g' || r.weightUnit === 'kg')) {
        recordsWithWeight += 1;
        var addG = r.weightUnit === 'kg' ? r.weight * 1000 : r.weight;
        var nextTotal = totalGramsRaw + addG;
        if (!Number.isFinite(nextTotal) || nextTotal > MAX_SUMMARY_GRAMS) {
          weightOverflow = true;
        } else {
          totalGramsRaw = nextTotal;
        }
      } else {
        recordsWithoutWeight += 1;
      }
    }

    var measuredWeightGrams = null;
    if (recordsWithWeight > 0 && !weightOverflow) {
      measuredWeightGrams = formatPositiveWeightDisplay(totalGramsRaw);
    }

    return {
      isEmpty: validList.length === 0,
      recordCount: validList.length,
      totalRecordsIncludingHistory: allList.length,
      excludedNeedsCorrectionCount: excludedNeedsCorrection,
      excludedSampleOrUnobservedCount: excludedSampleOrUnobserved,
      totalPieces: totalPieces,
      recordsWithWeight: recordsWithWeight,
      recordsWithoutWeight: recordsWithoutWeight,
      measuredWeightGrams: measuredWeightGrams,
      measuredWeightGramsRaw: (recordsWithWeight > 0 && !weightOverflow) ? totalGramsRaw : null,
      weightOverflow: weightOverflow,
      byMaterial: byMaterial,
      byAction: byAction,
      generatedFromCancelledPurchases: false,
      defaultSavingsAssumed: false,
      convertsCarbonOrTrees: false
    };
  }

  /* =======================================================================
   * 7) 真實趨勢（按事件起始建立之臺灣年月分組＋A–E 複選次數；禁止猜月份、最終回覆優先、未知不歸取消）
   * ======================================================================= */
  function createEmptyTrendBucket(key, label) {
    return {
      month: key,
      label: label || key,
      uniqueEvents: 0,
      assessments: 0,
      preDecisionDefer: 0,
      actualBought: 0,
      actualNotBought: 0,
      actualNotBoughtOnly: 0,
      actualAdoptedAlternative: 0,
      unknownOutcome: 0,
      unrepliedOrPending: 0,
      abandonedAtAssessment: 0
    };
  }

  function accumulateTrendEvent(bucket, ev) {
    bucket.uniqueEvents += 1;
    if (ev.type !== 'post_purchase_only') {
      bucket.assessments += 1;
    }
    if (ev.decision === 'defer') {
      bucket.preDecisionDefer += 1;
    }

    var fu = ev.followUp;
    if (fu && fu.invited) {
      if (fu.status === 'responded') {
        // 最終回覆優先；unknown 獨立計數，絕不歸入取消／未買
        if (fu.outcome === 'bought') {
          bucket.actualBought += 1;
        } else if (fu.outcome === 'not_bought') {
          bucket.actualNotBought += 1;
          bucket.actualNotBoughtOnly += 1;
        } else if (fu.outcome === 'adopted_alternative') {
          bucket.actualNotBought += 1;
          bucket.actualAdoptedAlternative += 1;
        } else if (fu.outcome === 'unknown') {
          bucket.unknownOutcome += 1;
        } else {
          bucket.unrepliedOrPending += 1;
        }
      } else {
        bucket.unrepliedOrPending += 1;
      }
    } else if (ev.decision === 'abandon') {
      bucket.abandonedAtAssessment += 1;
    }
  }

  function computeRealMonthlyTrends(events) {
    var realEv = dedupeUniqueRealEvents(events);
    var list = realEv.list;
    var monthMap = {};
    var unknownDateBucket = createEmptyTrendBucket('UNKNOWN_DATE', '日期未知／無效（未猜測月份）');
    var unknownDateEventCount = 0;
    var moduleCounts = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    var totalModuleSelections = 0;

    for (var i = 0; i < list.length; i++) {
      var ev = list[i];
      // A later decision or invitation cannot establish the missing start month.
      var ym = extractTaiwanYearMonth(ev.createdAt);

      if (!ym) {
        unknownDateEventCount += 1;
        accumulateTrendEvent(unknownDateBucket, ev);
      } else {
        if (!monthMap[ym]) {
          monthMap[ym] = createEmptyTrendBucket(ym, ym);
        }
        accumulateTrendEvent(monthMap[ym], ev);
      }

      if (Array.isArray(ev.modulesUsed)) {
        var seenMod = {};
        for (var m = 0; m < ev.modulesUsed.length; m++) {
          var mid = ev.modulesUsed[m];
          if (moduleCounts[mid] !== undefined && !seenMod[mid]) {
            seenMod[mid] = true;
            moduleCounts[mid] += 1;
            totalModuleSelections += 1;
          }
        }
      }
    }

    var monthKeys = Object.keys(monthMap).sort();
    var months = monthKeys.map(function (k) { return monthMap[k]; });

    return {
      isEmpty: list.length === 0,
      dateTimeZone: 'Asia/Taipei',
      groupingNote: '依事件「起始建立月份」（臺灣時區）分組；後續追蹤回覆更新在原月份，不代表回覆當月新增購買。',
      totalUniqueRealEvents: list.length,
      sampleExcludedCount: realEv.sampleCount,
      months: months,
      unknownDateEventCount: unknownDateEventCount,
      unknownDateBucket: unknownDateEventCount > 0 ? unknownDateBucket : null,
      moduleCounts: moduleCounts,
      totalModuleSelections: totalModuleSelections,
      multiSelectNote: '單一事件可複選 A–E，因此模組次數合計（' + totalModuleSelections + '）可能高於事件數（' + list.length + '）。',
      convertsCarbonOrTrees: false
    };
  }

  /* =======================================================================
   * 8) 桌寵明白狀態（待機／思考／提醒／鼓勵）與本機規則文字互動（非外部 AI 對話）
   * ======================================================================= */
  var PET_STATES = {
    idle: { id: 'idle', label: '待機中', mood: 'idle' },
    thinking: { id: 'thinking', label: '思考整理中', mood: 'thinking' },
    reminder: { id: 'reminder', label: '溫和提醒', mood: 'calm' },
    encourage: { id: 'encourage', label: '肯定鼓勵', mood: 'happy' }
  };

  function resolvePetState(context) {
    var ctx = context || {};
    if (ctx.manualState && PET_STATES[ctx.manualState]) {
      return PET_STATES[ctx.manualState];
    }
    var stage = ctx.stage || 'welcome';
    if (stage === 'decision_buy' || stage === 'decision_defer' || stage === 'decision_abandon' || stage === 'continuation') {
      return PET_STATES.encourage;
    }
    if (stage === 'step1' || stage === 'step2' || stage === 'step3' || stage === 'step4') {
      return PET_STATES.thinking;
    }
    if (ctx.dueLaterCount > 0 || ctx.dueFollowUpCount > 0) {
      return PET_STATES.reminder;
    }
    return PET_STATES.idle;
  }

  function respondToPetInteraction(actionId, context) {
    var ctx = context || {};
    var nowDate = ctx.nowDate || getTaiwanToday();
    var laterList = Array.isArray(ctx.laterList) ? ctx.laterList.filter(function (x) { return x && !x.isSample; }) : [];
    var activeLater = laterList.filter(function (x) { return x.status === 'still_evaluating'; });
    var dueLater = activeLater.filter(function (x) {
      var st = computeCoolingStatus(x.reviewDate, nowDate);
      return st.state === 'due_today' || st.state === 'overdue';
    });
    var activeInvCount = typeof ctx.activeInventoryCount === 'number' ? ctx.activeInventoryCount : 0;
    var pkgCount = typeof ctx.packagingCount === 'number' ? ctx.packagingCount : 0;
    var prodName = ctx.currentProductName || '';

    var stateId = 'idle';
    var reply = '';

    if (actionId === 'check_purpose') {
      stateId = 'thinking';
      reply = prodName
        ? '正在看「' + prodName + '」：先確認用途、現品與預算三件事。'
        : '尚未輸入商品；貼上網址、品名或照片就能開始核對。';
    } else if (actionId === 'check_cooling') {
      stateId = dueLater.length > 0 ? 'reminder' : 'idle';
      if (activeLater.length === 0) {
        reply = '「稍後想想」目前是空的；拿不定主意時可隨時暫存。';
      } else if (dueLater.length > 0) {
        reply = '「稍後想想」有 ' + activeLater.length + ' 筆評估中，' + dueLater.length + ' 筆已到預定回顧日（不鎖購買）。';
      } else {
        reply = '「稍後想想」有 ' + activeLater.length + ' 筆進行中，皆未到回顧日。';
      }
    } else if (actionId === 'check_inventory') {
      stateId = 'thinking';
      reply = '「我的物品」有 ' + activeInvCount + ' 項持有中，「包裝紀錄」有 ' + pkgCount + ' 筆，購前先盤點更清楚。';
    } else {
      stateId = 'encourage';
      reply = '停下來看清再決定就很踏實；合理購買、暫緩或放棄都同樣值得肯定。';
    }

    return {
      actionId: actionId,
      state: PET_STATES[stateId],
      text: reply,
      isExternalAI: false,
      modeLabel: '本機規則（非外部 AI）'
    };
  }

  var api = {
    PACKAGING_MATERIALS: PACKAGING_MATERIALS,
    PACKAGING_ACTIONS: PACKAGING_ACTIONS,
    WEIGHT_UNITS: WEIGHT_UNITS,
    MOENV_RESOURCES: MOENV_RESOURCES,
    PET_STATES: PET_STATES,
    MIN_PACKAGING_WEIGHT: MIN_PACKAGING_WEIGHT,
    MAX_PACKAGING_WEIGHT: MAX_PACKAGING_WEIGHT,
    formatPositiveWeightDisplay: formatPositiveWeightDisplay,
    getMaterialLabel: getMaterialLabel,
    getActionLabel: getActionLabel,
    getPackagingGuidance: getPackagingGuidance,
    computeCoolingStatus: computeCoolingStatus,
    computeTasksAndAchievements: computeTasksAndAchievements,
    validateAndBuildPackagingRecord: validateAndBuildPackagingRecord,
    sanitizePackagingRecord: sanitizePackagingRecord,
    summarizePackagingRecords: summarizePackagingRecords,
    computeRealMonthlyTrends: computeRealMonthlyTrends,
    resolvePetState: resolvePetState,
    respondToPetInteraction: respondToPetInteraction
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetInsights = api;
})(typeof window !== 'undefined' ? window : globalThis);
