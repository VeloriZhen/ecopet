(function (globalScope) {
  'use strict';

  /**
   * 可替換之資料整理／檢索介面（無 API 金鑰即可離線完成主流程）。
   * 預設僅啟用本機規則整理（ManualLocalAdapter）：
   * - 不讀取、不索取、不儲存任何外部 API 金鑰
   * - 不連線至付費服務，不假裝即時 AI 或真實外部 RAG 檢索
   * - 預留一致契約供未來接入經授權之後端代理與審核資料庫
   */
  var ManualLocalAdapter = {
    id: 'local-manual-rules',
    mode: 'local_rules',
    label: '本機規則整理（離線可用，無需金鑰）',
    connectedExternalAI: false,
    supportsLiveRAG: false,
    supportsOCR: false,
    boundaryNote: '本機依你填寫的資料整理，未連線外部 AI 或付費服務；來源皆為本人補充或虛構示例。',

    retrieveSources: function (product, options) {
      var weakNetwork = Boolean(options && options.weakNetwork);
      return {
        status: weakNetwork ? 'offline_manual_only' : 'local_only',
        isLiveRetrieval: false,
        facts: Array.isArray(product && product.facts) ? product.facts.slice() : [],
        conflicts: Array.isArray(product && product.conflicts) ? product.conflicts.slice() : [],
        reviews: Array.isArray(product && product.reviews) ? product.reviews.slice() : [],
        notice: weakNetwork
          ? '目前離線，未查外部網站；可直接手動檢核，連線後再補來源。'
          : '未連線外部網站；請手動補充來源筆記，或先試看虛構示例。'
      };
    },

    summarizeAssessment: function (engine, params) {
      var mergedParams = Object.assign({}, params, {
        adapterMeta: {
          mode: this.mode,
          label: this.label,
          connectedExternalAI: false,
          supportsLiveRAG: false
        }
      });
      return engine.generateAssessment(mergedParams);
    }
  };

  var activeAdapter = ManualLocalAdapter;

  var api = {
    ManualLocalAdapter: ManualLocalAdapter,
    getAdapter: function () {
      return activeAdapter;
    },
    /**
     * 供未來後端代理實作替換（需提供 id、mode、label、retrieveSources、summarizeAssessment）
     */
    registerAdapter: function (customAdapter) {
      if (
        !customAdapter ||
        typeof customAdapter.retrieveSources !== 'function' ||
        typeof customAdapter.summarizeAssessment !== 'function'
      ) {
        throw new Error('無效的資料整理介面實作：必須包含 retrieveSources 與 summarizeAssessment');
      }
      activeAdapter = customAdapter;
      return activeAdapter;
    },
    resetToLocalAdapter: function () {
      activeAdapter = ManualLocalAdapter;
      return activeAdapter;
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  globalScope.EcoPetAIAdapter = api;
})(typeof window !== 'undefined' ? window : globalThis);
