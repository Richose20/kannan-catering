// Shared by EAS and the static Expo config plugin; no dynamic app config.
function releaseApiUrl(env = process.env) {
  const url = (env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  const release = !!(env.EAS_BUILD || env.APK_BUILD || env.EXPO_RELEASE_BUILD);
  if (release && (!/^https:\/\/[^/]+/.test(url) || /localhost|127\.0\.0\.1|10\.0\.2\.2|example\.com|REPLACE/i.test(url))) {
    throw new Error('EXPO_PUBLIC_API_URL must be your deployed https backend URL for release builds.');
  }
  return url;
}
module.exports = { releaseApiUrl };
if (require.main === module) releaseApiUrl();
