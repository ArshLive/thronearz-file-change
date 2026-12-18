/**
 * Web / Browser AI Configuration for ThroneArz File Change
 * ---------------------------------------------------------------------------
 * Inside the Android app runtime, AI Email Writer and Grammar & Spelling
 * Checker automatically use Firebase AI Logic + App Check via AndroidBridge.
 *
 * When hosting this site in a standard web browser (outside Android),
 * configure ONE of the options below (or set them in the browser's
 * Admin Panel -> Web / Browser AI Settings):
 *
 * 1. RECOMMENDED (Production / Public Website): `endpoint`
 *    Point `endpoint` to your own backend or serverless proxy URL
 *    (e.g. '/api/gemini-ai' or 'https://your-worker.example.com/ai') that
 *    holds your secret GEMINI_API_KEY securely on the server and accepts POST
 *    JSON: { task: 'email' | 'grammar', ...payload }.
 *
 * 2. LOCAL / PRIVATE TESTING ONLY: `apiKey`
 *    SECURITY WARNING: NEVER commit or hardcode a real Gemini API key inside
 *    public frontend JavaScript files! Anyone inspecting your website source
 *    code can copy exposed client-side keys. Use `endpoint` on public sites.
 */
window.THRONEARZ_WEB_AI_CONFIG = {
  endpoint: 'https://convertsite.sparkleronline.workers.dev',
  apiKey: '',
  model: 'gemini-3.5-flash-lite',
  fallbackModel: 'gemini-3.5-flash-lite'
};

/**
 * Site & Android APK Download + Remote Config Sync Configuration
 * ---------------------------------------------------------------------------
 * 1. `androidApkUrl`: Set to your hosted Android APK file path or full HTTPS URL
 *    (e.g. '/ThroneArz-File-Change.apk' or 'https://example.com/ThroneArz-File-Change.apk').
 *    Leave empty ('') to hide the "Install ThroneArz File Change" download button.
 *
 * 2. `remoteConfigUrl`: Default hosted config JSON URL used for automatic live sync
 *    across both the website and Android APK. You can also override or reset this
 *    URL anytime from Admin -> Export / Import Config JSON -> Live Remote Sync.
 */
window.THRONEARZ_SITE_CONFIG = {
  appVersion: 'v1.1.0',
  officialSiteUrl: 'https://convert.unaux.com/',
  androidApkUrl: '/ThroneArz-File-Change.apk',
  remoteConfigUrl: 'https://raw.githubusercontent.com/ArshLive/thronearz-file-change/main/config.json'
};
