(function (globalScope) {
  'use strict';

  var CATEGORIES = [
    '生活日用',
    '個人護理',
    '3C 音訊與配件',
    '服飾與穿搭',
    '居家收納與家電',
    '文具與學習工具',
    '其他生活用品'
  ];

  var COMMON_PURPOSE_PRESETS = [
    '日常通勤與外出便利',
    '居家收納與清潔維護',
    '學習或工作效率提升',
    '日常消耗品定期補貨',
    '既有物品零件替換／延續使用',
    '運動與健康照護'
  ];

  var REVIEW_WINDOW_OPTIONS = [
    { days: 7, label: '7 天後回顧（短期試用）' },
    { days: 14, label: '14 天後回顧（一般日用）' },
    { days: 30, label: '30 天後回顧（常用品）' },
    { days: 60, label: '60 天後回顧（3C／家電／服飾）' }
  ];

  /**
   * 臺灣保育類野生動物陪伴夥伴（角色外觀僅作陪伴與環境意識提醒，不影響評估結論，絕不呈現受傷或飢餓施壓）
   */
  var WILDLIFE_SPECIES = [
    {
      id: 'leopard_cat',
      name: '臺灣石虎',
      statusTag: '瀕臨絕種保育類',
      habitat: '淺山丘陵與農地邊緣',
      note: '耳後白斑、額頭雙白紋，陪你冷靜觀察。'
    },
    {
      id: 'black_bear',
      name: '臺灣黑熊',
      statusTag: '瀕臨絕種保育類',
      habitat: '中低至高海拔森林',
      note: '胸前白色 V 字紋，陪你穩重盤點現品。'
    },
    {
      id: 'pangolin',
      name: '臺灣穿山甲',
      statusTag: '珍貴稀有保育類',
      habitat: '低海拔次生林與丘陵',
      note: '低調細心的守護者，陪你延續手邊物品。'
    },
    {
      id: 'spoonbill',
      name: '黑面琵鷺',
      statusTag: '瀕臨絕種保育類',
      habitat: '沿海濕地與河口',
      note: '黑臉匙狀嘴冬候鳥，陪你看清再決定。'
    }
  ];

  /**
   * 可選外觀裝飾（對應企劃書可選造型構想；本機示範全免費自由切換，絕不影響評估結論）
   */
  var PET_ACCESSORIES = [
    { id: 'none', name: '自然原貌', desc: '無額外裝飾' },
    { id: 'leaf_hat', name: '山林小葉帽', desc: '頭頂一片清新手繪綠葉' },
    { id: 'scarf', name: '青綠小圍巾', desc: '簡約青綠色圍巾造型' },
    { id: 'tote', name: '重複使用小提袋', desc: '隨身攜帶的環保小布袋' },
    { id: 'flower', name: '淺山小花飾', desc: '耳畔淡黃野花點綴' }
  ];

  /**
   * 留白區隨機環保小提醒（條件式行動建議：聚焦源頭減量、現品盤點、理性消費與保育意識；不保證維修壽命、不推估未查證環保效益、不道德施壓）
   */
  var ECO_TIPS = [
    {
      category: '零件替換',
      text: '水壺漏水或有異味時，先看墊圈能否清潔或單換，比價後再決定是否換新。'
    },
    {
      category: '源頭減量',
      text: '想湊免運時，先算含運單買與湊單總價，並確認加購品本來就用得到。'
    },
    {
      category: '現品延續',
      text: '想換環保材質新品前，先看手邊現品能否清潔續用，再決定是否汰換。'
    },
    {
      category: '保育意識',
      text: '臺灣石虎棲地鄰近人類生活區；購前確認需要與包材去向，也是日常環境責任。'
    },
    {
      category: '效期管理',
      text: '囤貨前先算現有庫存與消耗速度，對照保存期限再決定數量。'
    },
    {
      category: '借用共用',
      text: '很少用的工具或活動用品，可先問親友或校內借用資源再決定。'
    },
    {
      category: '理性購買',
      text: '確認用途與預算後的合理購買也值得肯定，買回後可順手記下使用情形。'
    },
    {
      category: '維修評估',
      text: '耳機或小家電續航變短時，先問換電池報價，與買新比較後再決定。'
    },
    {
      category: '保育意識',
      text: '黑面琵鷺依賴河口濕地；買衣物或日用品前，先看手邊有沒有可續用的品項。'
    },
    {
      category: '衣櫃盤點',
      text: '買新衣前先看衣櫃同類款式，確認能否先整理、修補或重搭。'
    },
    {
      category: '暫緩思考',
      text: '當下拿不定主意，先放進「稍後想想」過幾天再看，不必急著結帳。'
    },
    {
      category: '惜物轉贈',
      text: '家中閒置但完好的物品，可清潔後轉贈、出借或二手交流，延續使用。'
    }
  ];

  /**
   * 企劃書四項服務與營收模式規劃摘要（本機完整揭露邊界：無真實付款、未簽約合作不列為已合作）
   */
  var SERVICE_PLANS = [
    {
      id: 'free_core',
      badge: '目前開放',
      title: '免費核心功能',
      priceNote: 'NT$0（本機免費，隨時可匯出資料）',
      highlights: [
        '購前確認、A–E 情境檢核與整合評估',
        '稍後想想、我的物品庫存與自願回顧',
        '個人報告、JSON 匯出與資料清除'
      ],
      boundary: '不因未付費限制匯出，也不讓桌寵受苦。'
    },
    {
      id: 'advanced_analysis',
      badge: '規劃中・本機免費體驗',
      title: '進階多商品並列比較',
      priceNote: '試算參考 NT$49（假設非定價；本版不收費）',
      highlights: [
        '未來規劃支援多來源比對與深入整理',
        '收費前明示含稅總價、額度與失敗退點',
        '依消保法保障退費，不一律列為禁退'
      ],
      boundary: '下方已提供免費離線並列比較；本版無付款與付費 AI。'
    },
    {
      id: 'cosmetics',
      badge: '本機免費切換',
      title: '保育動物造型與配件',
      priceNote: '可選造型構想（本機免費切換）',
      highlights: [
        '四種臺灣保育動物與五款免費自然配件',
        '純屬視覺陪伴，不影響評估結論'
      ],
      boundary: '絕不以飢餓、受傷或倒數焦慮促購。'
    },
    {
      id: 'circular_partners',
      badge: '規劃中・尚未簽約',
      title: '循環替代資源（維修／借用／二手／轉贈）',
      priceNote: '尚未簽約，不計入成果',
      highlights: [
        '依品類提供維修、換零件、借用與二手參考',
        '未來合作將明確揭露，並保留公開非合作選項'
      ],
      boundary: '不影響評估客觀性，不優先推銷廠商。'
    }
  ];

  /**
   * 內建預寫示例商品（100% 虛構品牌與虛構規格，非即時 AI／非真實外部 RAG）。
   * 明確標記 isSample: true，演練時絕不計入使用者個人真實成果統計。
   */
  var SAMPLE_PRODUCTS = [
    {
      id: 'sample-hair-oil',
      isSample: true,
      sampleLabel: '虛構示例｜多情境複合（護髮油）',
      category: '個人護理',
      brand: 'LumiDew 露微（虛構示例品牌）',
      model: 'SilkyDrop 輕感護髮油 100ml（2026 示例升級版）',
      spec: '100ml 按壓玻璃瓶，單瓶 NT$880／雙入組 NT$1,580',
      alternateModels: ['SilkyDrop 經典版 100ml（虛構示例）', 'SilkyDrop 50ml 隨身瓶（虛構示例）'],
      price: 880,
      bundlePrice: 1580,
      promoCondition: '須一次購買雙入組才享單瓶 NT$790；未達 NT$1,500 另收運費 NT$80',
      shelfLifeMonths: 24,
      modelConfirmed: true,
      modelMismatch: false,
      imageBadge: '🧴',
      upgradeComparisonNote: '虛構示例資料：升級版標示耐熱 220°C（經典版 180°C），基礎油基底相近。',
      pros: [
        '虛構示例規格標示耐熱保護 220°C，適用吹整前使用',
        '按壓式瓶身設計，單次建議用量 1–2 滴'
      ],
      cons: [
        '雙入組雖降單價，但總支出提高至 NT$1,580 並增加囤放空間',
        '示例頁面未公開完整成分濃度比例'
      ],
      missingInfo: [
        '示例商品頁未揭露雙入組實際製造批號與剩餘效期月數',
        '本商品為 100% 虛構預寫示例，非即時連線搜尋或真實品牌規格'
      ],
      facts: [
        {
          text: '虛構品牌規格頁標示容量 100ml、建議售價 NT$880、未開封保存期限 24 個月。',
          sourceName: '預寫示例：LumiDew 虛構品牌規格頁',
          sourceUrl: 'https://example.invalid/ecopet-sample/lumidew-silkydrop-spec',
          publishedDate: '2026-11-10',
          checkedDate: '2026-12-01',
          excerpt: '「淨含量 100ml，建議售價 NT$880，常溫陰涼處未開封可保存 2 年。」',
          isSample: true
        },
        {
          text: '升級版標示耐熱測試上限 220°C（經典版為 180°C）。',
          sourceName: '預寫示例：LumiDew 虛構版本比較表',
          sourceUrl: 'https://example.invalid/ecopet-sample/lumidew-compare',
          publishedDate: '2026-10-28',
          checkedDate: '2026-12-01',
          excerpt: '「220°C 隔熱測試為乾髮塗抹後單次通過條件。」',
          isSample: true
        },
        {
          text: '匿名轉載宣稱「兩週即可永久不可逆修復受損髮質」。',
          sourceName: '預寫示例：已標記失效之轉載截圖',
          sourceUrl: '',
          publishedDate: '',
          checkedDate: '2026-12-01',
          excerpt: '',
          markedBroken: true,
          isSample: true
        }
      ],
      conflicts: [
        {
          topic: '質地與細軟髮油膩感受差異（虛構示例）',
          sideA: '虛構品牌說明（2026-10-28）：「水感輕盈，細軟髮亦不扁塌。」',
          sideB: '虛構評測筆記（2026-11-18，細軟髮受試者自述）：「潮濕天候超過 1 滴容易顯油。」'
        }
      ],
      reviews: [
        {
          author: '創作者 @MinaNote（虛構示例）',
          date: '2026-11-22',
          sponsorship: 'undisclosed',
          summary: '分享染後毛躁改善，貼文未見合作標示（標記未見揭露，不推斷必為自費心得）。'
        },
        {
          author: '頻道 @CareLabExample（虛構示例）',
          date: '2026-11-15',
          sponsorship: 'disclosed',
          summary: '明確標示「公關品提供」，指出抗熱表現佳但單價偏高。'
        }
      ],
      reviewMeta: {
        scope: '預寫虛構示例（非即時外部檢索）',
        timeWindow: '2026-10 至 2026-11',
        sampleDefined: false,
        dedupRule: '依貼文網址去重',
        exclusionRule: '排除無原文連結轉載',
        minSampleForRatio: 10
      },
      defaultModules: ['A', 'B', 'C', 'D', 'E']
    },
    {
      id: 'sample-earbuds',
      isSample: true,
      sampleLabel: '虛構示例｜升級換代與維修比對（藍牙耳機）',
      category: '3C 音訊與配件',
      brand: 'VeloTone 朗音（虛構示例品牌）',
      model: 'AirQuiet M5 主動降噪耳機（2026 示例版）',
      spec: '藍牙 5.4、雙裝置連線、18 個月示例保固',
      alternateModels: ['AirQuiet M4（2024 虛構前代）', 'AirQuiet Lite（虛構入門款）'],
      price: 3290,
      bundlePrice: null,
      promoCondition: '早鳥加贈矽膠保護套，須於活動頁登錄',
      shelfLifeMonths: 18,
      modelConfirmed: true,
      modelMismatch: false,
      imageBadge: '🎧',
      upgradeComparisonNote: '虛構示例：相較前代 M4 主要新增雙裝置切換與約 1.5 小時單次續航差異。',
      pros: [
        '虛構示例規格支援雙裝置同時連線，方便筆電與手機切換',
        '示例條款標示提供 18 個月保固與單耳遺失補購服務'
      ],
      cons: [
        '內建不可自行拆換扣式鋰電池，長期耗損須送修更換',
        '開啟高階編碼與自適應降噪時，實測續航短於實驗室標示'
      ],
      missingInfo: [
        '過保後更換雙耳電池之公告價目未揭露',
        '本商品為 100% 虛構示例，不代表任何真實市售品牌規格'
      ],
      facts: [
        {
          text: '虛構代理頁標示售價 NT$3,290、藍牙 5.4、實驗室條件單次降噪續航 7.5 小時。',
          sourceName: '預寫示例：VeloTone 虛構規格頁',
          sourceUrl: 'https://example.invalid/ecopet-sample/velotone-m5-spec',
          publishedDate: '2026-11-05',
          checkedDate: '2026-12-01',
          excerpt: '「建議售價 NT$3,290；開啟主動降噪單次播放最長 7.5 小時（50% 音量實驗室條件）。」',
          isSample: true
        }
      ],
      conflicts: [
        {
          topic: '通勤降噪實測續航時間差異（虛構示例）',
          sideA: '虛構規格頁（2026-11-05）：AAC 50% 音量約 7.5 小時。',
          sideB: '虛構媒體評測（2026-11-19）：開啟高階編碼與自適應降噪約 5.2 小時。'
        }
      ],
      reviews: [
        {
          author: '評測筆記 @SoundTestExample（虛構示例）',
          date: '2026-11-19',
          sponsorship: 'disclosed',
          summary: '標示「廠商借測」，實測續航 5.2 小時；若舊機僅電池衰退建議先詢價換電池再比較。'
        }
      ],
      reviewMeta: {
        scope: '預寫虛構示例（1 筆評測範例）',
        timeWindow: '2026-11',
        sampleDefined: false,
        dedupRule: '同作者跨平台僅計一次',
        exclusionRule: '排除純外觀開箱文',
        minSampleForRatio: 10
      },
      defaultModules: ['D', 'A']
    },
    {
      id: 'sample-tumbler',
      isSample: true,
      sampleLabel: '虛構示例｜情緒心動與湊免運（保溫瓶）',
      category: '生活日用',
      brand: 'MoriCup 森蒔（虛構示例品牌）',
      model: 'WalkEasy 雙層真空保溫瓶 500ml（霧灰限定示例）',
      spec: '500ml、304 不鏽鋼、墊圈零件可單購替換',
      alternateModels: ['WalkEasy 350ml（虛構示例）', 'DailySip 500ml（虛構示例）'],
      price: 1180,
      bundlePrice: 1380,
      promoCondition: '單買須另付運費 NT$80，滿 NT$1,200 免運（容易誘導加購非必要配件）',
      shelfLifeMonths: null,
      modelConfirmed: true,
      modelMismatch: false,
      imageBadge: '🥤',
      upgradeComparisonNote: '基本保溫功能與一般不鏽鋼杯相近，主要差異為提把造型與限定色。',
      pros: [
        '雙層真空不鏽鋼結構，墊圈與瓶蓋零件可單獨替換延長壽命'
      ],
      cons: [
        '單價較高，且差 NT$20 滿免運門檻容易觸發額外湊單'
      ],
      missingInfo: [
        '未提供各門市替換墊圈即時庫存資訊',
        '本商品為 100% 虛構示例，不代表任何真實品牌產品'
      ],
      facts: [
        {
          text: '虛構產品目錄標示容量 500ml、重量約 300g、保溫 69°C 以上達 6 小時。',
          sourceName: '預寫示例：MoriCup 虛構型錄',
          sourceUrl: 'https://example.invalid/ecopet-sample/moricup-walkeasy',
          publishedDate: '2026-09-15',
          checkedDate: '2026-12-01',
          excerpt: '「500 ml / 約 300g；保溫效力 69°C 以上（6 小時）。」',
          isSample: true
        }
      ],
      conflicts: [],
      reviews: [
        {
          author: '生活筆記 @SlowDayExample（虛構示例）',
          date: '2026-10-20',
          sponsorship: 'undisclosed',
          summary: '若家中已有功能正常保溫杯，多買新色不會自動提升喝水頻率。'
        }
      ],
      reviewMeta: {
        scope: '預寫虛構示例（1 筆筆記）',
        timeWindow: '2026-09 至 2026-11',
        sampleDefined: false,
        dedupRule: '依網址去重',
        exclusionRule: '排除純外觀轉貼',
        minSampleForRatio: 10
      },
      defaultModules: ['B', 'E']
    },
    {
      id: 'sample-exception-model',
      isSample: true,
      sampleLabel: '虛構示例｜型號未知與標記不可查來源（例外測試）',
      category: '居家收納與家電',
      brand: 'BreezeNest 輕塵（虛構示例品牌）',
      model: 'PocketVac 疑似某代無線吸塵器（型號待確認示例）',
      spec: '版本未明（V1 與 V2 Pro 濾網與電池規格不相容）',
      alternateModels: ['BreezeNest PocketVac V1（2024 虛構示例）', 'BreezeNest PocketVac V2 Pro（2026 虛構示例）'],
      price: 1990,
      bundlePrice: null,
      promoCondition: '頁面僅標示「今日最後名額」，未見活動截止條款',
      shelfLifeMonths: 12,
      modelConfirmed: false,
      modelMismatch: true,
      imageBadge: '⚠️',
      upgradeComparisonNote: null,
      pros: ['（須先確認正確型號，避免混用不相容版本規格）'],
      cons: ['不同代濾網與電池規格不相容，錯配型號易造成買錯或閒置'],
      missingInfo: [
        '型號尚未確認，禁止混用其他版本規格',
        '原頁面未附完整公開規格網址'
      ],
      facts: [
        {
          text: '賣場頁面標示售價 NT$1,990，但缺少完整機型編碼。',
          sourceName: '預寫示例：賣場文字觀察（無公開規格網址）',
          sourceUrl: '',
          publishedDate: '',
          checkedDate: '2026-12-09',
          excerpt: '「限時特賣 NT$1,990（未見完整型號標示）」',
          entryKind: 'instore_observation',
          isSample: true
        },
        {
          text: '宣稱「吸力超越所有機種且電池永不衰退」。',
          sourceName: '預寫示例：已標記無法查核之廣告宣稱',
          sourceUrl: '',
          publishedDate: '',
          checkedDate: '2026-12-09',
          excerpt: '',
          markedUnverifiable: true,
          isSample: true
        }
      ],
      conflicts: [],
      reviews: [],
      reviewMeta: {
        scope: '虛構例外示例，缺公開規格來源',
        timeWindow: '2026-12-09',
        sampleDefined: false,
        dedupRule: '無',
        exclusionRule: '不採納無來源廣告詞',
        minSampleForRatio: 10
      },
      defaultModules: ['A', 'C']
    }
  ];

  var ALTERNATIVE_CATALOG = {
    '個人護理': [
      {
        category: '現品延續',
        title: '優先把家中既有同類品用至空瓶，或檢視單次用量',
        condition: '適用條件：現有產品尚未過期、質地無異味或變質',
        entryLabel: '我的物品庫存',
        isPartner: false
      },
      {
        category: '二手／轉贈',
        title: '校內惜物交流或親友分享小容量試用，降低整瓶不合用閒置風險',
        condition: '適用條件：確認未開封與製造日期，先小量測試',
        entryLabel: '非合作公開交流管道',
        isPartner: false
      }
    ],
    '3C 音訊與配件': [
      {
        category: '維修延用',
        title: '向原廠或維修店詢價更換電池、耳罩或耗材零件',
        condition: '適用條件：主體功能正常、僅電池或配件耗損；先比較維修費與新機價差',
        entryLabel: '公開維修資訊查詢（非合作）',
        isPartner: false
      },
      {
        category: '短期借用',
        title: '若為考試、出差或短期專案需要，先向親友或圖書館多媒體資源借用',
        condition: '適用條件：非長期每日剛需',
        entryLabel: '校園／公共資源借用',
        isPartner: false
      },
      {
        category: '二手檢核',
        title: '考慮二手良機並於面交檢核序號、續航與連線狀況',
        condition: '適用條件：保留購買證明或可檢驗電池健康度',
        entryLabel: '非合作二手交易檢核',
        isPartner: false
      }
    ],
    '生活日用': [
      {
        category: '零件替換',
        title: '單獨更換墊圈、瓶蓋或耗材，而非整件重買',
        condition: '適用條件：本體結構完好無破損漏水',
        entryLabel: '品牌零件查詢（非合作）',
        isPartner: false
      },
      {
        category: '循環借用',
        title: '臨時外出忘帶時，優先使用商圈或校園循環杯借用服務',
        condition: '適用條件：屬於偶發忘記而非每日缺口',
        entryLabel: '公開循環杯服務',
        isPartner: false
      }
    ],
    '服飾與穿搭': [
      {
        category: '修改／保養',
        title: '檢查衣櫃相似款式，透過清洗、除毛球或簡易修改延續穿著',
        condition: '適用條件：布料與版型仍合身',
        entryLabel: '我的物品盤點',
        isPartner: false
      },
      {
        category: '租借／二手',
        title: '特定場合服裝優先評估租借、交換或二手選物',
        condition: '適用條件：預期穿著次數少於 3 次的場合',
        entryLabel: '非合作租借／二手交流',
        isPartner: false
      }
    ],
    '居家收納與家電': [
      {
        category: '維修與清潔',
        title: '先清潔濾網、查明故障零件與維修報價，避免整機汰換',
        condition: '適用條件：馬達或主機仍可運作',
        entryLabel: '公開維修管道',
        isPartner: false
      },
      {
        category: '借用／共用',
        title: '低頻清潔工具或家電先向室友、家人或社區工具庫借用',
        condition: '適用條件：每月使用次數偏低',
        entryLabel: '社區／親友借用',
        isPartner: false
      }
    ],
    '文具與學習工具': [
      {
        category: '補充芯延用',
        title: '購買替換筆芯或補充紙，延續既有外殼與資料夾',
        condition: '適用條件：既有本體仍堪用',
        entryLabel: '一般文具補充耗材',
        isPartner: false
      }
    ],
    '其他生活用品': [
      {
        category: '現品盤點／借用／二手',
        title: '先盤點家中既有可替代物品，或評估借用、維修與二手來源',
        condition: '適用條件：非立即性安全或健康必需品',
        entryLabel: '我的物品與公開資源',
        isPartner: false
      }
    ]
  };

  var NON_SHOPPING_ACTIVITIES = [
    '起身伸展 5 分鐘，喝杯溫水或熱茶',
    '先關掉購物頁，散步 10 分鐘不帶錢包',
    '整理或清潔手邊現有的同類物品',
    '找朋友聊聊天，或寫下今天疲累的原因'
  ];

  var api = {
    CATEGORIES: CATEGORIES,
    COMMON_PURPOSE_PRESETS: COMMON_PURPOSE_PRESETS,
    REVIEW_WINDOW_OPTIONS: REVIEW_WINDOW_OPTIONS,
    WILDLIFE_SPECIES: WILDLIFE_SPECIES,
    PET_ACCESSORIES: PET_ACCESSORIES,
    ECO_TIPS: ECO_TIPS,
    SERVICE_PLANS: SERVICE_PLANS,
    SAMPLE_PRODUCTS: SAMPLE_PRODUCTS,
    ALTERNATIVE_CATALOG: ALTERNATIVE_CATALOG,
    NON_SHOPPING_ACTIVITIES: NON_SHOPPING_ACTIVITIES
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetData = api;
})(typeof window !== 'undefined' ? window : globalThis);
