const { releaseApiUrl } = require('../scripts/check-release-api.cjs');

module.exports = function withReleaseApiUrl(config) {
  const apiUrl = releaseApiUrl();
  return { ...config, extra: { ...config.extra, ...(apiUrl ? { apiUrl } : {}) } };
};
