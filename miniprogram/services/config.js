'use strict';

/**
 * 微信小程序环境配置
 * - cloudEnvId: 填入微信云开发控制台的环境 ID（留空时自动尝试使用默认云环境；未开通云开发时自动降级为纯本地模式）
 * - fallbackApiBase: 可选。仅在开发者工具勾选「不校验合法域名」或已配置备案域名时作为云函数不可用时的 HTTP 兜底
 */
module.exports = {
  cloudEnvId: '',
  fallbackApiBase: '',
  storageKey: 'adventure-log-v1',
  metaStorageKey: 'adventure-log-sync-meta-v1',
};
