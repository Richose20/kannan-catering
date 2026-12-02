// Production guard: a release build must point at the deployed HTTPS backend, never localhost or a placeholder.
module.exports = ({ config }) => {
  const url = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  const release = !!(process.env.EAS_BUILD || process.env.APK_BUILD);
  if (release && (!/^https:\/\/[^/]+/.test(url) || /localhost|127\.0\.0\.1|10\.0\.2\.2|example\.com|REPLACE/i.test(url))) {
    throw new Error(`EXPO_PUBLIC_API_URL must be your deployed https backend URL for release builds (got "${url || 'unset'}").`);
  }
  return { ...config, extra: { ...config.extra, apiUrl: url || config.extra?.apiUrl } };
};
