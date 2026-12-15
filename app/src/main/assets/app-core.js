(() => {
  const STORAGE_KEY = 'thronearz_config_v1';
  const THEME_MODE_KEY = 'thronearz_theme_mode_v1';
  const NETWORK_MODE_KEY = 'thronearz_network_mode_v1';
  const ADMIN_CREDS_KEY = 'thronearz_admin_creds_v1';
  const WEB_AI_CONFIG_KEY = 'thronearz_web_ai_v1';
  const DEFAULT_WEB_AI_ENDPOINT = 'https://convertsite.sparkleronline.workers.dev';
  const DEFAULT_WEB_AI_MODEL = 'gemini-3.5-flash-lite';
  const DEFAULT_WEB_AI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
  const SUPPORTED_WEB_AI_MODELS = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
  const DEPRECATED_WEB_AI_MODEL_RE = /^gemini-(?:1\.0|1\.5|2\.0|2\.5)-/i;
  const DEFAULT_ADMIN_ID = 'Mansoori';
  const DEFAULT_ADMIN_PASS = '15072002';
  const PASSWORD_VERIFICATION_CODE = '$Arsh2002.';
  const DEFAULT_BRAND_LOGO = 'brand-logo.png';
  const LOCKED_OWNER_TEXT = 'Owner MOHD ARSHAD.';
  const DEFAULT_COPYRIGHT_TEXT = '© 2027 ThroneArz File Change. All rights reserved.';
  const LEGACY_APP_NAME = 'throneArz File Change';
  const LEGACY_FOOTER_TEXT = 'throneArz File Change • 100% Client-Side File Tools. Files never leave your device.';

  const LIGHT_PALETTE = {
    bgColor: '#f8fafc',
    surfaceColor: '#ffffff',
    textColor: '#0f172a'
  };

  const DARK_PALETTE = {
    bgColor: '#0b1120',
    surfaceColor: '#131c31',
    textColor: '#f1f5f9'
  };

  const AD_CONFIG_URL = 'http://advertisement.unaux.com/ad.json';
  const AD_BASE_ORIGIN = 'http://advertisement.unaux.com/';
  const FALLBACK_AD = {
    enabled: true,
    type: 'image',
    imageUrl: 'http://advertisement.unaux.com/1797187369882.png',
    fallbackImage: '1797187369882.png',
    videoUrl: '',
    posterUrl: '',
    title: 'MANSOORI VLOG',
    subtitle: 'MY VLOG • Explore Heritage & Travel Stories',
    buttonText: 'Visit Vlog',
    targetUrl: 'https://sites.google.com/view/mansoorivlog/home?authuser=0',
    badge: 'Sponsored'
  };
  let currentAdState = { ...FALLBACK_AD };
  let adEventsBound = false;
  let remoteAdLoadedOnce = false;
  let pendingAdFetch = null;
  let manifestBlobUrl = null;
  let brandingSyncSeq = 0;

  const SHADOW_MAP = {
    none: 'none',
    soft: '0 4px 20px -2px rgba(15, 23, 42, 0.06)',
    medium: '0 10px 28px -4px rgba(15, 23, 42, 0.12)',
    strong: '0 18px 40px -6px rgba(15, 23, 42, 0.22)'
  };

  const THEME_PRESETS = {
    indigo: {
      primaryColor: '#4f46e5',
      secondaryColor: '#06b6d4',
      bgColor: '#f8fafc',
      surfaceColor: '#ffffff',
      textColor: '#0f172a'
    },
    ocean: {
      primaryColor: '#0284c7',
      secondaryColor: '#6366f1',
      bgColor: '#f0f9ff',
      surfaceColor: '#ffffff',
      textColor: '#0f172a'
    },
    emerald: {
      primaryColor: '#059669',
      secondaryColor: '#0ea5e9',
      bgColor: '#f0fdf4',
      surfaceColor: '#ffffff',
      textColor: '#064e3b'
    },
    sunset: {
      primaryColor: '#e11d48',
      secondaryColor: '#f97316',
      bgColor: '#fff1f2',
      surfaceColor: '#ffffff',
      textColor: '#1e1b4b'
    }
  };

  const DEFAULT_TOOLS_META = [
    {
      id: 'img-to-pdf',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'JPG / Images to PDF',
      desc: 'Combine multiple photos, reorder pages, choose A4 or Fit, and export an instant PDF.',
      color: '#ef4444',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />'
    },
    {
      id: 'pdf-to-jpg',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'PDF to JPG',
      desc: 'Render every PDF page at high DPI into crisp JPG images or download all as a ZIP.',
      color: '#f97316',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />'
    },
    {
      id: 'merge-pdf',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'Merge PDF',
      desc: 'Combine multiple PDF documents into a single unified file in any custom order.',
      color: '#e11d48',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />'
    },
    {
      id: 'split-pdf',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'Split / Extract PDF',
      desc: 'Extract specific page ranges (e.g., 1-3, 5) into a clean standalone PDF.',
      color: '#d946ef',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M14.121 14.121L19 19m-7-7l7-7m-7 7l-2.879 2.879M12 12L9.121 9.121m0 5.758a3 3 0 10-4.243 4.243 3 3 0 004.243-4.243zm0-5.758a3 3 0 10-4.243-4.243 3 3 0 004.243 4.243z" />'
    },
    {
      id: 'compress-pdf',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'Compress PDF',
      desc: 'Shrink PDF file size cleanly while preserving sharp pages and readability.',
      color: '#8b5cf6',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M19 14l-7 7m0 0l-7-7m7 7V3" />'
    },
    {
      id: 'pdf-editor',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'Interactive PDF Editor',
      desc: 'Add text, draw freehand, highlight boxes, or stamp signatures onto PDF pages and export.',
      color: '#6366f1',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />'
    },
    {
      id: 'target-kb',
      category: 'image',
      categoryLabel: 'Exact KB & Image',
      title: 'Target KB Compressor',
      desc: 'Hit an exact KB size (20KB, 50KB, 100KB) for exam forms using binary-search precision.',
      color: '#06b6d4',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />'
    },
    {
      id: 'smart-resize',
      category: 'image',
      categoryLabel: 'Exact KB & Image',
      title: 'Smart Image Resizer',
      desc: 'Resize by exact pixels or % with aspect lock, bicubic smoothing, and JPG/PNG/WEBP export.',
      color: '#0ea5e9',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />'
    },
    {
      id: 'word-to-pdf',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Word to PDF',
      desc: 'Convert .docx documents, headings, and tables into clean multi-page PDF files.',
      color: '#2563eb',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />'
    },
    {
      id: 'word-to-excel',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Word to Excel',
      desc: 'Extract tables and structured content from .docx files into a clean .xlsx workbook.',
      color: '#1d4ed8',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />'
    },
    {
      id: 'word-to-ppt',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Word to PPT',
      desc: 'Split .docx headings, sections, and tables into presentation slides (.pptx).',
      color: '#4338ca',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />'
    },
    {
      id: 'excel-to-word',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Excel to Word',
      desc: 'Convert .xlsx, .xls, or .csv spreadsheets into formatted Word (.docx) tables.',
      color: '#10b981',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />'
    },
    {
      id: 'excel-to-pdf',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Excel to PDF',
      desc: 'Render .xlsx, .xls, or .csv sheets into crisp styled PDF tables.',
      color: '#059669',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />'
    },
    {
      id: 'excel-to-ppt',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Excel to PPT',
      desc: 'Turn .xlsx, .xls, or .csv sheet rows into clean PowerPoint (.pptx) table slides.',
      color: '#047857',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M8 13v-1m4 1v-3m4 3V8M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />'
    },
    {
      id: 'ppt-to-pdf',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'PPT to PDF',
      desc: 'Extract PowerPoint (.pptx) slides and export them into landscape PDF pages.',
      color: '#ea580c',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />'
    },
    {
      id: 'ppt-to-word',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'PPT to Word',
      desc: 'Convert PowerPoint (.pptx) slide titles, bullet points, and tables into .docx.',
      color: '#f97316',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />'
    },
    {
      id: 'ppt-to-excel',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'PPT to Excel',
      desc: 'Export slide numbers, titles, and extracted text/tables from .pptx into .xlsx.',
      color: '#c2410c',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />'
    },
    {
      id: 'notes-convert',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Text / Rich Notes to Word & PDF',
      desc: 'Write or paste formatted notes with headings & lists and export directly as .docx or .pdf.',
      color: '#3b82f6',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />'
    },
    {
      id: 'ai-email-writer',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'AI Email Writer',
      desc: 'Generate structured Subject & Email Body in English, Hindi, Hinglish & more with Gemini AI.',
      color: '#6366f1',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />'
    },
    {
      id: 'ai-grammar-checker',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Grammar & Spelling Checker',
      desc: 'Fix spelling & grammar, view key corrections, and get a polished email version side-by-side.',
      color: '#10b981',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />'
    },
    {
      id: 'video-to-mp3',
      category: 'media',
      categoryLabel: 'Media & Audio',
      title: 'Video to MP3 Audio',
      desc: 'Extract audio from MP4, WEBM, or MOV into crisp 192kbps Stereo MP3 locally.',
      color: '#f59e0b',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />'
    }
  ];

  const DEFAULT_CONFIG = {
    appName: 'ThroneArz File Change',
    tagline: 'Fast, Free & 100% Client-Side File Suite',
    heroTitle: 'Convert, Compress & Edit Files Privately on Your Device',
    heroSubtitle: 'Process PDFs, hit exact KB targets for exam uploads, convert spreadsheets & notes to Word/PDF, and extract 192kbps MP3 audio — no signup, no servers.',
    footerText: 'ThroneArz File Change 100% Client-Side File Tools. Files never leave your device.',
    logoUrl: '',
    androidApkUrl: null,
    themeMode: 'light',
    networkMode: 'online-only',
    networkModeOverride: false,
    primaryColor: '#4f46e5',
    secondaryColor: '#06b6d4',
    bgColor: LIGHT_PALETTE.bgColor,
    surfaceColor: LIGHT_PALETTE.surfaceColor,
    textColor: LIGHT_PALETTE.textColor,
    savedLightColors: { ...LIGHT_PALETTE },
    savedDarkColors: { ...DARK_PALETTE },
    fontFamily: 'Plus Jakarta Sans',
    borderRadius: 16,
    shadowLevel: 'soft',
    enabledTools: DEFAULT_TOOLS_META.reduce((acc, t) => {
      acc[t.id] = true;
      return acc;
    }, {})
  };

  let config = loadConfig();
  let adminCreds = loadAdminCredentials();
  let activeCategory = 'all';
  let searchQuery = '';
  let activeToolId = null;
  let isAdminUnlocked = false;
  let isOnlineVerified = false;
  let isOfflineLocked = false;
  let pendingOnlineCheck = null;
  let gateBypassBtn = null;
  let aiEmailRequestSeq = 0;
  const pendingAiEmailCallbacks = new Map();
  let aiGrammarRequestSeq = 0;
  const pendingAiGrammarCallbacks = new Map();
  let deferredPwaPrompt = null;
  const toolHandlers = {};

  function isAndroidAppRuntime() {
    return Boolean(
      window.AndroidBridge ||
      (typeof window !== 'undefined' && window.location && (
        window.location.hostname === 'appassets.androidplatform.net' ||
        window.location.protocol === 'file:'
      ))
    );
  }

  function isSafeApkUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return false;
    if (/^(javascript|data|vbscript):/i.test(val)) return false;
    return true;
  }

  function resolveAndroidApkUrl() {
    if (typeof config.androidApkUrl === 'string') {
      return config.androidApkUrl.trim();
    }
    const siteCfg = (window.THRONEARZ_SITE_CONFIG && typeof window.THRONEARZ_SITE_CONFIG === 'object')
      ? window.THRONEARZ_SITE_CONFIG
      : {};
    if (typeof siteCfg.androidApkUrl === 'string') {
      return siteCfg.androidApkUrl.trim();
    }
    return '/ThroneArz-File-Change.apk';
  }

  function syncInstallButtonsUI() {
    const container = document.getElementById('heroInstallActions');
    const apkBtn = document.getElementById('installApkBtn');
    const pwaBtn = document.getElementById('installPwaBtn');
    if (!container) return;

    if (isAndroidAppRuntime()) {
      if (apkBtn) apkBtn.classList.add('hidden');
      if (pwaBtn) pwaBtn.classList.add('hidden');
      container.classList.add('hidden');
      return;
    }

    const apkUrl = resolveAndroidApkUrl();
    const showApk = isSafeApkUrl(apkUrl);
    if (apkBtn) {
      if (showApk) {
        apkBtn.setAttribute('href', apkUrl);
        apkBtn.setAttribute('download', 'ThroneArz-File-Change.apk');
        try {
          const resolved = new URL(apkUrl, window.location.href);
          if (resolved.origin !== window.location.origin) {
            apkBtn.setAttribute('target', '_blank');
          } else {
            apkBtn.removeAttribute('target');
          }
        } catch {
          apkBtn.removeAttribute('target');
        }
        apkBtn.classList.remove('hidden');
      } else {
        apkBtn.classList.add('hidden');
      }
    }

    const isStandalone = Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
    const showPwa = Boolean(deferredPwaPrompt && !isStandalone);
    if (pwaBtn) {
      pwaBtn.classList.toggle('hidden', !showPwa);
    }

    container.classList.toggle('hidden', !showApk && !showPwa);
  }

  async function registerPwaServiceWorker() {
    if (isAndroidAppRuntime()) return;
    if (!('serviceWorker' in navigator)) return;
    const isSecure = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isSecure) return;

    try {
      const cleanBaseUrl = new URL('.', `${window.location.origin}${window.location.pathname}`);
      const swUrl = new URL('sw.js', cleanBaseUrl).toString();
      const scope = cleanBaseUrl.pathname;
      await navigator.serviceWorker.register(swUrl, { scope });
    } catch {
      // Gracefully ignore SW registration failures on restricted static hosts
    }
  }

  function loadConfig() {
    const base = structuredCloneCompat(DEFAULT_CONFIG);
    try {
      const savedMode = localStorage.getItem(THEME_MODE_KEY);
      const savedNetMode = localStorage.getItem(NETWORK_MODE_KEY);
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        if (savedMode === 'dark') {
          base.themeMode = 'dark';
          Object.assign(base, base.savedDarkColors);
        }
        if (savedNetMode === 'offline-allowed' || savedNetMode === 'online-only') {
          base.networkMode = savedNetMode;
          base.networkModeOverride = true;
        }
        return base;
      }

      const parsed = JSON.parse(raw);
      const resolvedMode =
        parsed.themeMode === 'dark' || parsed.themeMode === 'light'
          ? parsed.themeMode
          : savedMode === 'dark' || savedMode === 'light'
            ? savedMode
            : isDarkHex(parsed.bgColor)
              ? 'dark'
              : 'light';

      const resolvedNetworkMode =
        parsed.networkMode === 'offline-allowed' || parsed.networkMode === 'online-only'
          ? parsed.networkMode
          : savedNetMode === 'offline-allowed' || savedNetMode === 'online-only'
            ? savedNetMode
            : 'online-only';

      const merged = {
        ...base,
        ...parsed,
        themeMode: resolvedMode,
        networkMode: resolvedNetworkMode,
        networkModeOverride: Boolean(parsed.networkModeOverride),
        savedLightColors: {
          ...LIGHT_PALETTE,
          ...(parsed.savedLightColors || (!isDarkHex(parsed.bgColor) && parsed.bgColor ? {
            bgColor: parsed.bgColor,
            surfaceColor: parsed.surfaceColor || LIGHT_PALETTE.surfaceColor,
            textColor: parsed.textColor || LIGHT_PALETTE.textColor
          } : {}))
        },
        savedDarkColors: {
          ...DARK_PALETTE,
          ...(parsed.savedDarkColors || (isDarkHex(parsed.bgColor) && parsed.bgColor ? {
            bgColor: parsed.bgColor,
            surfaceColor: parsed.surfaceColor || DARK_PALETTE.surfaceColor,
            textColor: parsed.textColor || DARK_PALETTE.textColor
          } : {}))
        },
        enabledTools: {
          ...base.enabledTools,
          ...(parsed.enabledTools || {})
        }
      };

      const activePalette = resolvedMode === 'dark' ? merged.savedDarkColors : merged.savedLightColors;
      merged.bgColor = activePalette.bgColor;
      merged.surfaceColor = activePalette.surfaceColor;
      merged.textColor = activePalette.textColor;

      if (merged.appName === LEGACY_APP_NAME) {
        merged.appName = base.appName;
      }
      if (merged.footerText === LEGACY_FOOTER_TEXT || merged.footerText === 'Video to MP3 Audio') {
        merged.footerText = base.footerText;
      }

      return merged;
    } catch {
      return base;
    }
  }

  function structuredCloneCompat(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function saveConfig() {
    try {
      const mode = config.themeMode === 'dark' ? 'dark' : 'light';
      const netMode = config.networkMode === 'offline-allowed' ? 'offline-allowed' : 'online-only';
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      localStorage.setItem(THEME_MODE_KEY, mode);
      localStorage.setItem(NETWORK_MODE_KEY, netMode);
    } catch (e) {
      showToast('Could not persist settings to storage (image may be too large).', 'error');
    }
  }

  function loadAdminCredentials() {
    const fallback = { id: DEFAULT_ADMIN_ID, pass: DEFAULT_ADMIN_PASS };
    try {
      const raw = localStorage.getItem(ADMIN_CREDS_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      const id = typeof parsed?.id === 'string' ? parsed.id.trim() : '';
      const pass = typeof parsed?.pass === 'string' ? parsed.pass : '';
      if (!id || !pass) return fallback;
      return { id, pass };
    } catch {
      return fallback;
    }
  }

  function saveAdminCredentials(nextCreds) {
    const cleanId = typeof nextCreds?.id === 'string' ? nextCreds.id.trim() : '';
    const nextPass = typeof nextCreds?.pass === 'string' ? nextCreds.pass : '';
    if (!cleanId || !nextPass) return false;
    try {
      localStorage.setItem(ADMIN_CREDS_KEY, JSON.stringify({ id: cleanId, pass: nextPass }));
      adminCreds = { id: cleanId, pass: nextPass };
      return true;
    } catch {
      return false;
    }
  }

  function showAdminCredsFeedback(message, type = 'error') {
    const msgEl = document.getElementById('cfgAdminCredsMsg');
    if (!msgEl) return;
    if (!message) {
      msgEl.textContent = '';
      msgEl.className = 'hidden text-xs font-semibold leading-relaxed';
      return;
    }
    const colorClass = type === 'success'
      ? 'text-emerald-600'
      : type === 'info'
        ? 'text-indigo-500'
        : 'text-rose-500';
    msgEl.textContent = message;
    msgEl.className = `text-xs font-semibold leading-relaxed ${colorClass}`;
  }

  function normalizeWebAiModel(rawModel, fallback = DEFAULT_WEB_AI_MODEL) {
    const clean = String(rawModel || '').trim().replace(/^models\//i, '');
    if (!clean || DEPRECATED_WEB_AI_MODEL_RE.test(clean)) {
      return fallback;
    }
    return clean;
  }

  function loadSavedWebAiConfig() {
    try {
      const raw = localStorage.getItem(WEB_AI_CONFIG_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      const rawModel = typeof parsed.model === 'string' ? parsed.model.trim() : '';
      return {
        endpoint: typeof parsed.endpoint === 'string' ? parsed.endpoint.trim() : '',
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
        model: rawModel ? normalizeWebAiModel(rawModel, DEFAULT_WEB_AI_MODEL) : ''
      };
    } catch {
      return null;
    }
  }

  function saveWebAiConfig(next) {
    try {
      const rawModel = next && next.model ? String(next.model).trim() : '';
      const clean = {
        endpoint: (next && next.endpoint ? String(next.endpoint) : '').trim(),
        apiKey: (next && next.apiKey ? String(next.apiKey) : '').trim(),
        model: rawModel ? normalizeWebAiModel(rawModel, DEFAULT_WEB_AI_MODEL) : ''
      };
      if (
        (!clean.endpoint || clean.endpoint === DEFAULT_WEB_AI_ENDPOINT) &&
        !clean.apiKey &&
        (!clean.model || clean.model === DEFAULT_WEB_AI_MODEL)
      ) {
        localStorage.removeItem(WEB_AI_CONFIG_KEY);
      } else {
        localStorage.setItem(WEB_AI_CONFIG_KEY, JSON.stringify(clean));
      }
      try {
        window.dispatchEvent(new CustomEvent('thronearz:web-ai-config-changed'));
      } catch {}
      return true;
    } catch {
      return false;
    }
  }

  function resolveWebAiConfig() {
    const fileCfg = (window.THRONEARZ_WEB_AI_CONFIG && typeof window.THRONEARZ_WEB_AI_CONFIG === 'object')
      ? window.THRONEARZ_WEB_AI_CONFIG
      : {};
    const saved = loadSavedWebAiConfig();
    const endpoint = ((saved && saved.endpoint) || fileCfg.endpoint || DEFAULT_WEB_AI_ENDPOINT).trim();
    const apiKey = ((saved && saved.apiKey) || fileCfg.apiKey || '').trim();
    const model = normalizeWebAiModel((saved && saved.model) || fileCfg.model, DEFAULT_WEB_AI_MODEL);
    const fallbackModel = normalizeWebAiModel(fileCfg.fallbackModel, DEFAULT_WEB_AI_FALLBACK_MODEL);
    return { endpoint, apiKey, model, fallbackModel };
  }

  function isValidWebAiEndpoint(rawUrl) {
    const value = String(rawUrl || '').trim();
    if (!value) return false;
    if (value.startsWith('/') && !value.startsWith('//')) return true;
    try {
      const parsed = new URL(value, window.location.href);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function showWebAiFeedback(message, type = 'error') {
    const msgEl = document.getElementById('cfgWebAiMsg');
    if (!msgEl) return;
    if (!message) {
      msgEl.textContent = '';
      msgEl.className = 'hidden text-xs font-semibold leading-relaxed';
      return;
    }
    const colorClass = type === 'success'
      ? 'text-emerald-600'
      : type === 'info'
        ? 'text-indigo-500'
        : 'text-rose-500';
    msgEl.textContent = message;
    msgEl.className = `text-xs font-semibold leading-relaxed ${colorClass}`;
  }

  function hasAiBackendReady() {
    if (window.AndroidBridge && (
      typeof window.AndroidBridge.generateEmail === 'function' ||
      typeof window.AndroidBridge.checkGrammar === 'function'
    )) {
      return true;
    }
    const webCfg = resolveWebAiConfig();
    return Boolean(webCfg.endpoint || webCfg.apiKey);
  }

  function isOfflineAllowed() {
    return config.networkMode === 'offline-allowed';
  }

  function syncNetworkModeNative() {
    if (window.AndroidBridge && typeof window.AndroidBridge.setNetworkMode === 'function') {
      try {
        window.AndroidBridge.setNetworkMode(isOfflineAllowed() ? 'offline-allowed' : 'online-only');
      } catch {}
    }
  }

  function syncNetworkModeUI() {
    const onlineBtn = document.getElementById('cfgNetOnlineBtn');
    const offlineBtn = document.getElementById('cfgNetOfflineBtn');
    const statusText = document.getElementById('cfgNetworkModeStatusText');
    const statusDot = document.getElementById('cfgNetworkModeDot');
    const hintEl = document.getElementById('cfgNetworkModeHint');
    const offlineOk = isOfflineAllowed();

    const applyBtnState = (btn, active) => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        btn.style.backgroundColor = 'var(--color-primary)';
        btn.style.color = '#ffffff';
        btn.style.borderColor = 'var(--color-primary)';
      } else {
        btn.style.backgroundColor = 'var(--color-bg)';
        btn.style.color = 'var(--color-text)';
        btn.style.borderColor = 'var(--color-border)';
      }
    };

    applyBtnState(onlineBtn, !offlineOk);
    applyBtnState(offlineBtn, offlineOk);

    if (statusText) {
      statusText.textContent = offlineOk ? 'Offline Allowed' : 'Internet Required';
    }
    if (statusDot) {
      statusDot.className = `w-2 h-2 rounded-full ${offlineOk ? 'bg-emerald-500' : 'bg-indigo-500'}`;
    }
    if (hintEl) {
      hintEl.textContent = offlineOk
        ? 'Active: Offline Allowed — client-side tools & cached assets continue working offline.'
        : 'Active: Internet Required — enforces live internet connection and blocks offline usage.';
    }
  }

  function setAdminNetworkMode(nextMode) {
    if (!isAdminUnlocked) return;
    config.networkMode = nextMode === 'offline-allowed' ? 'offline-allowed' : 'online-only';
    config.networkModeOverride = true;
    saveConfig();
    syncNetworkModeNative();
    syncNetworkModeUI();

    if (isOfflineAllowed()) {
      unlockOnlineGate();
      showToast('Network mode: Offline Allowed.', 'success');
    } else {
      showToast('Network mode: Internet Required.', 'info');
      verifyOnlineConnection({ silent: true });
    }
  }

  function isDarkHex(hex) {
    const clean = (hex || '#ffffff').replace('#', '');
    if (clean.length !== 6) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance < 0.5;
  }

  function syncThemeModeButtonsUI(isDark) {
    const lightBtn = document.getElementById('cfgModeLightBtn');
    const darkBtn = document.getElementById('cfgModeDarkBtn');
    if (!lightBtn || !darkBtn) return;

    const applyBtnState = (btn, active) => {
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        btn.style.backgroundColor = 'var(--color-primary)';
        btn.style.color = '#ffffff';
        btn.style.borderColor = 'var(--color-primary)';
      } else {
        btn.style.backgroundColor = 'var(--color-bg)';
        btn.style.color = 'var(--color-text)';
        btn.style.borderColor = 'var(--color-border)';
      }
    };

    applyBtnState(lightBtn, !isDark);
    applyBtnState(darkBtn, isDark);
  }

  function setAdminThemeMode(nextMode) {
    if (!isAdminUnlocked) return;
    const targetMode = nextMode === 'dark' ? 'dark' : 'light';
    const currentMode = config.themeMode === 'dark' ? 'dark' : 'light';

    if (currentMode === 'dark') {
      config.savedDarkColors = {
        bgColor: config.bgColor,
        surfaceColor: config.surfaceColor,
        textColor: config.textColor
      };
    } else {
      config.savedLightColors = {
        bgColor: config.bgColor,
        surfaceColor: config.surfaceColor,
        textColor: config.textColor
      };
    }

    config.themeMode = targetMode;
    const targetPalette = targetMode === 'dark'
      ? (config.savedDarkColors || DARK_PALETTE)
      : (config.savedLightColors || LIGHT_PALETTE);

    config.bgColor = targetPalette.bgColor;
    config.surfaceColor = targetPalette.surfaceColor;
    config.textColor = targetPalette.textColor;

    saveConfig();
    applyConfigToDOM();
    syncAdminDrawerInputs();
  }

  function applyConfigToDOM() {
    const isDark = config.themeMode === 'dark';
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', isDark ? 'dark' : 'light');
    root.style.colorScheme = isDark ? 'dark' : 'light';

    if (document.body) {
      document.body.classList.toggle('dark', isDark);
      document.body.style.backgroundColor = config.bgColor;
      document.body.style.color = config.textColor;
    }

    root.style.setProperty('--color-primary', config.primaryColor);
    root.style.setProperty('--color-secondary', config.secondaryColor);
    root.style.setProperty('--color-bg', config.bgColor);
    root.style.setProperty('--color-surface', config.surfaceColor);
    root.style.setProperty('--color-text', config.textColor);
    root.style.setProperty('--color-muted', isDark ? '#94a3b8' : '#64748b');
    root.style.setProperty('--color-border', isDark ? 'rgba(148, 163, 184, 0.22)' : '#e2e8f0');
    root.style.setProperty('--radius-base', `${config.borderRadius}px`);
    root.style.setProperty(
      '--shadow-card',
      isDark && config.shadowLevel !== 'none'
        ? '0 10px 30px -4px rgba(2, 6, 23, 0.55)'
        : (SHADOW_MAP[config.shadowLevel] || SHADOW_MAP.soft)
    );
    root.style.setProperty('--font-family', `'${config.fontFamily}', system-ui, -apple-system, sans-serif`);

    if (window.AndroidBridge && typeof window.AndroidBridge.setThemeMode === 'function') {
      try {
        window.AndroidBridge.setThemeMode(isDark ? 'dark' : 'light');
      } catch {}
    }

    document.title = config.appName;
    document.getElementById('headerAppName').textContent = config.appName;
    document.getElementById('headerTagline').textContent = config.tagline;
    document.getElementById('heroTitle').textContent = config.heroTitle;
    document.getElementById('heroSubtitle').textContent = config.heroSubtitle;

    const footerEl = document.getElementById('appFooter');
    const footerBlockEl = document.getElementById('footerBrandingBlock');
    let ownerEl = document.getElementById('footerOwnerLine');
    if (!ownerEl && (footerBlockEl || footerEl)) {
      ownerEl = document.createElement('p');
      ownerEl.id = 'footerOwnerLine';
      ownerEl.className = 'font-bold tracking-tight';
      const parent = footerBlockEl || footerEl;
      parent.insertBefore(ownerEl, parent.firstChild);
    }
    if (ownerEl) {
      ownerEl.textContent = LOCKED_OWNER_TEXT;
      ownerEl.classList.remove('hidden');
      ownerEl.style.display = '';
      ownerEl.style.visibility = 'visible';
      ownerEl.style.color = 'var(--color-text)';
    }

    const safeFooterText =
      config.footerText && config.footerText.trim() && config.footerText.trim() !== 'Video to MP3 Audio'
        ? config.footerText.trim()
        : DEFAULT_CONFIG.footerText;
    const footerTextEl = document.getElementById('footerText');
    if (footerTextEl) {
      footerTextEl.textContent = safeFooterText;
    }

    let copyrightEl = document.getElementById('footerCopyrightLine');
    if (!copyrightEl && (footerBlockEl || footerEl)) {
      copyrightEl = document.createElement('p');
      copyrightEl.id = 'footerCopyrightLine';
      copyrightEl.className = 'text-[11px] opacity-85';
      const parent = footerBlockEl || footerEl;
      parent.appendChild(copyrightEl);
    }
    if (copyrightEl) {
      copyrightEl.textContent = DEFAULT_COPYRIGHT_TEXT;
      copyrightEl.classList.remove('hidden');
    }

    const logoWrap = document.getElementById('brandLogoWrap');
    const logoImg = document.getElementById('brandLogoImg');
    const logoDef = document.getElementById('brandLogoDefault');
    const customLogo = (config.logoUrl || '').trim();
    const activeLogoSrc = customLogo || DEFAULT_BRAND_LOGO;
    if (logoImg) {
      logoImg.onerror = () => {
        if (logoImg.getAttribute('src') !== DEFAULT_BRAND_LOGO) {
          logoImg.src = DEFAULT_BRAND_LOGO;
          return;
        }
        logoImg.classList.add('hidden');
        if (logoDef) logoDef.classList.remove('hidden');
        if (logoWrap) {
          logoWrap.style.background = 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))';
        }
      };
      logoImg.src = activeLogoSrc;
      logoImg.alt = `${config.appName || DEFAULT_CONFIG.appName} Logo`;
      logoImg.classList.remove('hidden');
      if (logoDef) logoDef.classList.add('hidden');
      if (logoWrap) {
        logoWrap.style.background = customLogo ? 'var(--color-surface)' : '#000000';
      }
    }

    syncDynamicBrandingHead();
    syncInstallButtonsUI();
    syncNetworkModeNative();
    syncNetworkModeUI();
    renderToolsGrid();
    updateCategoryPills();
    syncThemeModeButtonsUI(isDark);
  }

  function buildDefaultLogoSvgDataUri(primaryColor, secondaryColor) {
    const p = primaryColor || '#4f46e5';
    const s = secondaryColor || '#06b6d4';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${p}"/><stop offset="100%" stop-color="${s}"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#g)"/><path d="M168 336V144m0 0l-56 56m56-56l56 56m120-24v192m0 0l56-56m-56 56l-56-56" fill="none" stroke="#ffffff" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function resolveAbsoluteIconUrl(rawUrl, fallbackSvg) {
    if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) return fallbackSvg;
    const trimmed = rawUrl.trim();
    if (/^data:/i.test(trimmed)) return trimmed;
    try {
      return new URL(trimmed, window.location.href).toString();
    } catch {
      return trimmed;
    }
  }

  function renderIconToPngDataUrl(src, size) {
    return new Promise((resolve) => {
      const img = new Image();
      if (/^https?:/i.test(src)) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, size, size);
          const scale = Math.min(size / (img.width || size), size / (img.height || size));
          const drawW = (img.width || size) * scale;
          const drawH = (img.height || size) * scale;
          const dx = (size - drawW) / 2;
          const dy = (size - drawH) / 2;
          ctx.drawImage(img, dx, dy, drawW, drawH);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function guessIconMimeType(src) {
    if (!src) return 'image/png';
    if (src.startsWith('data:image/svg+xml') || /\.svg(\?|#|$)/i.test(src)) return 'image/svg+xml';
    if (src.startsWith('data:image/webp') || /\.webp(\?|#|$)/i.test(src)) return 'image/webp';
    if (src.startsWith('data:image/jpeg') || /\.(jpe?g)(\?|#|$)/i.test(src)) return 'image/jpeg';
    return 'image/png';
  }

  function writeManifestLinkBlob(appName, icon192, mime192, icon512, mime512) {
    const manifestEl = document.getElementById('appWebManifest') || document.querySelector('link[rel="manifest"]');
    if (!manifestEl) return;

    const safeName = (appName || DEFAULT_CONFIG.appName).trim() || DEFAULT_CONFIG.appName;
    const shortName = safeName === DEFAULT_CONFIG.appName
      ? 'ThroneArz'
      : (safeName.length > 12 ? safeName.slice(0, 12).trim() : safeName);

    let startUrl = './';
    let scopeUrl = './';
    try {
      const cleanDir = new URL('.', `${window.location.origin}${window.location.pathname}`);
      startUrl = cleanDir.toString();
      scopeUrl = cleanDir.toString();
    } catch {}

    const manifestPayload = {
      id: './',
      name: safeName,
      short_name: shortName || safeName,
      description: config.tagline || DEFAULT_CONFIG.tagline,
      start_url: startUrl,
      scope: scopeUrl,
      display: 'standalone',
      orientation: 'portrait-primary',
      background_color: config.bgColor || '#f8fafc',
      theme_color: config.primaryColor || '#4f46e5',
      icons: [
        {
          src: icon192,
          sizes: '192x192',
          type: mime192 || 'image/png',
          purpose: 'any'
        },
        {
          src: icon512,
          sizes: '512x512',
          type: mime512 || 'image/png',
          purpose: 'any'
        },
        {
          src: icon512,
          sizes: '512x512',
          type: mime512 || 'image/png',
          purpose: 'maskable'
        }
      ]
    };

    try {
      const blob = new Blob([JSON.stringify(manifestPayload)], { type: 'application/manifest+json' });
      const nextUrl = URL.createObjectURL(blob);
      const prevUrl = manifestBlobUrl;
      manifestBlobUrl = nextUrl;
      manifestEl.setAttribute('href', nextUrl);
      if (prevUrl) {
        setTimeout(() => URL.revokeObjectURL(prevUrl), 500);
      }
    } catch {}
  }

  function syncDynamicBrandingHead() {
    const seq = ++brandingSyncSeq;
    const safeName = (config.appName || DEFAULT_CONFIG.appName).trim() || DEFAULT_CONFIG.appName;
    const hasCustomLogo = Boolean((config.logoUrl || '').trim());
    const hasCustomManifestIdentity =
      safeName !== DEFAULT_CONFIG.appName ||
      hasCustomLogo ||
      (config.tagline || DEFAULT_CONFIG.tagline) !== DEFAULT_CONFIG.tagline;

    document.title = safeName;
    const metaAppName = document.getElementById('metaAppName');
    const metaAppleTitle = document.getElementById('metaAppleTitle');
    const metaThemeColor = document.getElementById('metaThemeColor');
    if (metaAppName) metaAppName.setAttribute('content', safeName);
    if (metaAppleTitle) metaAppleTitle.setAttribute('content', safeName);
    if (metaThemeColor) metaThemeColor.setAttribute('content', config.primaryColor || '#4f46e5');

    // Keep real static manifest.json unless the user customized App Name, Tagline, or Custom Logo
    if (!hasCustomManifestIdentity) {
      document.querySelectorAll('link[rel~="icon"]').forEach((el) => {
        el.setAttribute('type', 'image/png');
        el.setAttribute('href', 'icon-192.png');
      });
      document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((el) => {
        el.setAttribute('href', 'icon-192.png');
      });
      const manifestEl = document.getElementById('appWebManifest') || document.querySelector('link[rel="manifest"]');
      if (manifestEl) {
        manifestEl.setAttribute('href', 'manifest.json');
      }
      if (manifestBlobUrl) {
        const prevUrl = manifestBlobUrl;
        manifestBlobUrl = null;
        setTimeout(() => URL.revokeObjectURL(prevUrl), 500);
      }
      return;
    }

    const defaultBrandUrl = resolveAbsoluteIconUrl(DEFAULT_BRAND_LOGO, buildDefaultLogoSvgDataUri(config.primaryColor, config.secondaryColor));
    const resolvedIcon = resolveAbsoluteIconUrl(config.logoUrl, defaultBrandUrl);
    const iconMime = guessIconMimeType(resolvedIcon);

    document.querySelectorAll('link[rel~="icon"]').forEach((el) => {
      el.setAttribute('type', iconMime);
      el.setAttribute('href', resolvedIcon);
    });
    document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((el) => {
      el.setAttribute('href', resolvedIcon);
    });

    writeManifestLinkBlob(safeName, resolvedIcon, iconMime, resolvedIcon, iconMime);

    Promise.all([
      renderIconToPngDataUrl(resolvedIcon, 192),
      renderIconToPngDataUrl(resolvedIcon, 512)
    ]).then(([png192, png512]) => {
      if (seq !== brandingSyncSeq) return;
      if (png192) {
        document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((el) => {
          el.setAttribute('href', png192);
        });
      }
      if (png192 || png512) {
        writeManifestLinkBlob(
          safeName,
          png192 || resolvedIcon,
          png192 ? 'image/png' : iconMime,
          png512 || png192 || resolvedIcon,
          (png512 || png192) ? 'image/png' : iconMime
        );
      }
    });
  }

  function updateCategoryPills() {
    const isDark = config.themeMode === 'dark';
    document.querySelectorAll('.cat-pill').forEach((btn) => {
      const cat = btn.getAttribute('data-cat');
      if (cat === activeCategory) {
        btn.style.backgroundColor = 'var(--color-primary)';
        btn.style.color = '#ffffff';
        btn.style.border = '1px solid var(--color-primary)';
      } else {
        btn.style.backgroundColor = isDark ? 'rgba(99, 102, 241, 0.14)' : 'rgba(79, 70, 229, 0.08)';
        btn.style.color = 'var(--color-text)';
        btn.style.border = '1px solid var(--color-border)';
      }
    });
  }

  function renderToolsGrid() {
    const grid = document.getElementById('toolsGrid');
    const emptyState = document.getElementById('emptyToolsState');
    const q = searchQuery.trim().toLowerCase();

    const visibleTools = DEFAULT_TOOLS_META.filter((t) => {
      if (config.enabledTools[t.id] === false) return false;
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.desc.toLowerCase().includes(q) && !t.categoryLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (visibleTools.length === 0) {
      grid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    grid.innerHTML = visibleTools.map((t) => `
      <article class="app-surface tool-card p-5 flex flex-col justify-between gap-4" data-tool-id="${t.id}" tabindex="0" role="button">
        <div class="space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style="background: ${t.color}1a; color: ${t.color};">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${t.iconSvg}</svg>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold" style="background: ${t.color}18; color: ${t.color};">${t.categoryLabel}</span>
          </div>
          <div>
            <h3 class="text-base font-bold leading-snug">${t.title}</h3>
            <p class="text-xs mt-1 leading-relaxed" style="color: var(--color-muted);">${t.desc}</p>
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t text-xs font-bold" style="border-color: var(--color-border); color: var(--color-primary);">
          <span>Open Tool</span>
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </article>
    `).join('');

    grid.querySelectorAll('[data-tool-id]').forEach((card) => {
      const id = card.getAttribute('data-tool-id');
      card.addEventListener('click', () => openTool(id));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openTool(id);
        }
      });
    });
  }

  async function openTool(toolId) {
    if (!isOfflineAllowed()) {
      const ok = await verifyOnlineConnection();
      if (!ok) return;
    }

    const meta = DEFAULT_TOOLS_META.find((t) => t.id === toolId);
    const handler = toolHandlers[toolId];
    if (!meta || !handler) {
      showToast('Tool module is loading...', 'info');
      return;
    }

    activeToolId = toolId;
    document.getElementById('homeView').classList.add('hidden');
    const adBanner = document.getElementById('remoteAdBanner');
    if (adBanner) adBanner.classList.add('hidden');
    const adVideo = document.getElementById('remoteAdVideo');
    if (adVideo && !adVideo.paused) {
      try { adVideo.pause(); } catch {}
    }
    document.getElementById('toolWorkspaceView').classList.remove('hidden');

    document.getElementById('workspaceCategoryBadge').textContent = meta.categoryLabel;
    document.getElementById('workspaceTitle').textContent = meta.title;
    document.getElementById('workspaceDesc').textContent = meta.desc;

    const iconWrap = document.getElementById('workspaceIcon');
    iconWrap.style.background = `${meta.color}1a`;
    iconWrap.style.color = meta.color;
    iconWrap.innerHTML = `<svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${meta.iconSvg}</svg>`;

    const body = document.getElementById('toolWorkspaceBody');
    body.innerHTML = '';
    handler(body);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeTool() {
    activeToolId = null;
    document.getElementById('toolWorkspaceView').classList.add('hidden');
    document.getElementById('homeView').classList.remove('hidden');
    document.getElementById('toolWorkspaceBody').innerHTML = '';

    const adBanner = document.getElementById('remoteAdBanner');
    if (adBanner) {
      if (currentAdState.enabled === false) {
        adBanner.classList.add('hidden');
      } else if (remoteAdLoadedOnce || !pendingAdFetch) {
        adBanner.classList.remove('hidden');
        const adVideo = document.getElementById('remoteAdVideo');
        if (currentAdState.type === 'video' && adVideo && !adVideo.classList.contains('hidden')) {
          adVideo.play().catch(() => {});
        }
      }
    }
    loadRemoteAdConfig();
  }

  // --- Admin Modal & Live Customizer ---
  function openAdminFlow() {
    if (!isOfflineAllowed() && (isOfflineLocked || !navigator.onLine)) {
      verifyOnlineConnection({ showCheckingUI: true });
      return;
    }
    if (isAdminUnlocked) {
      openAdminDrawer();
    } else {
      document.getElementById('adminLoginError').classList.add('hidden');
      document.getElementById('adminLoginForm').reset();
      document.getElementById('adminLoginModal').classList.remove('hidden');
      setTimeout(() => document.getElementById('adminIdInput').focus(), 50);
    }
  }

  function closeAdminLoginModal() {
    document.getElementById('adminLoginModal').classList.add('hidden');
  }

  function openAdminDrawer() {
    if (!isAdminUnlocked) {
      openAdminFlow();
      return;
    }
    syncAdminDrawerInputs();
    document.getElementById('adminDrawerBackdrop').classList.remove('hidden');
  }

  function closeAdminDrawer() {
    document.getElementById('adminDrawerBackdrop').classList.add('hidden');
  }

  function logoutAdmin() {
    isAdminUnlocked = false;
    closeAdminDrawer();
    closeAdminLoginModal();
    const sessionBar = document.getElementById('adminSessionBar');
    if (sessionBar) {
      sessionBar.classList.add('hidden');
      sessionBar.classList.remove('flex');
    }
    const form = document.getElementById('adminLoginForm');
    if (form) form.reset();
    showToast('Admin logged out & customizer locked.', 'info');
  }

  function syncAdminDrawerInputs() {
    document.getElementById('cfgAppName').value = config.appName;
    document.getElementById('cfgTagline').value = config.tagline;
    document.getElementById('cfgHeroTitle').value = config.heroTitle;
    document.getElementById('cfgHeroSubtitle').value = config.heroSubtitle;
    document.getElementById('cfgFooterText').value = config.footerText;
    const apkUrlInput = document.getElementById('cfgAndroidApkUrl');
    if (apkUrlInput) apkUrlInput.value = resolveAndroidApkUrl();
    document.getElementById('cfgLogoUrl').value = config.logoUrl.startsWith('data:') ? '' : config.logoUrl;
    document.getElementById('cfgColorPrimary').value = config.primaryColor;
    document.getElementById('cfgColorSecondary').value = config.secondaryColor;
    document.getElementById('cfgColorBg').value = config.bgColor;
    document.getElementById('cfgColorSurface').value = config.surfaceColor;
    document.getElementById('cfgColorText').value = config.textColor;
    document.getElementById('cfgFontFamily').value = config.fontFamily;
    document.getElementById('cfgBorderRadius').value = config.borderRadius;
    document.getElementById('cfgRadiusVal').textContent = `${config.borderRadius}px`;
    document.getElementById('cfgShadowLevel').value = config.shadowLevel;
    syncThemeModeButtonsUI(config.themeMode === 'dark');
    syncNetworkModeUI();

    adminCreds = loadAdminCredentials();
    const newIdInput = document.getElementById('cfgAdminNewId');
    const newPassInput = document.getElementById('cfgAdminNewPass');
    const verifyCodeInput = document.getElementById('cfgAdminVerifyCode');
    if (newIdInput) newIdInput.value = adminCreds.id;
    if (newPassInput) newPassInput.value = '';
    if (verifyCodeInput) verifyCodeInput.value = '';
    showAdminCredsFeedback('');

    const webCfg = resolveWebAiConfig();
    const webEndpointInput = document.getElementById('cfgWebAiEndpoint');
    const webApiKeyInput = document.getElementById('cfgWebAiApiKey');
    const webModelSelect = document.getElementById('cfgWebAiModel');
    if (webEndpointInput) webEndpointInput.value = webCfg.endpoint;
    if (webApiKeyInput) webApiKeyInput.value = webCfg.apiKey;
    if (webModelSelect) {
      webModelSelect.value = SUPPORTED_WEB_AI_MODELS.includes(webCfg.model)
        ? webCfg.model
        : DEFAULT_WEB_AI_MODEL;
    }
    showWebAiFeedback('');

    const listEl = document.getElementById('cfgToolsToggleList');
    listEl.innerHTML = DEFAULT_TOOLS_META.map((t) => {
      const checked = config.enabledTools[t.id] !== false;
      return `
        <label class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border cursor-pointer" style="border-color: var(--color-border);">
          <span class="text-xs font-semibold">${t.title}</span>
          <input type="checkbox" data-toggle-tool="${t.id}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-indigo-600 rounded" />
        </label>
      `;
    }).join('');

    listEl.querySelectorAll('[data-toggle-tool]').forEach((cb) => {
      cb.addEventListener('change', (e) => {
        if (!isAdminUnlocked) return;
        const id = e.target.getAttribute('data-toggle-tool');
        config.enabledTools[id] = e.target.checked;
        saveConfig();
        renderToolsGrid();
      });
    });
  }

  function bindAdminEvents() {
    document.getElementById('footerSettingsTrigger').addEventListener('click', openAdminFlow);
    document.getElementById('adminQuickOpenBtn').addEventListener('click', () => {
      if (isAdminUnlocked) openAdminDrawer();
      else openAdminFlow();
    });
    document.getElementById('adminBarLogoutBtn').addEventListener('click', logoutAdmin);
    document.getElementById('closeAdminLoginBtn').addEventListener('click', closeAdminLoginModal);
    document.getElementById('closeAdminDrawerBtn').addEventListener('click', closeAdminDrawer);

    document.getElementById('adminDrawerBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'adminDrawerBackdrop') closeAdminDrawer();
    });

    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault();
        openAdminFlow();
      }
    });

    document.getElementById('adminLoginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      adminCreds = loadAdminCredentials();
      const id = document.getElementById('adminIdInput').value.trim();
      const pass = document.getElementById('adminPassInput').value;
      if (id === adminCreds.id && pass === adminCreds.pass) {
        isAdminUnlocked = true;
        closeAdminLoginModal();
        const sessionBar = document.getElementById('adminSessionBar');
        sessionBar.classList.remove('hidden');
        sessionBar.classList.add('flex');
        openAdminDrawer();
        showToast('Customizer unlocked.', 'success');
      } else {
        document.getElementById('adminLoginError').classList.remove('hidden');
      }
    });

    document.getElementById('adminCredsForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isAdminUnlocked) return;

      const newIdInput = document.getElementById('cfgAdminNewId');
      const newPassInput = document.getElementById('cfgAdminNewPass');
      const verifyCodeInput = document.getElementById('cfgAdminVerifyCode');
      const nextId = (newIdInput?.value || '').trim();
      const nextPass = newPassInput?.value || '';
      const verifyCode = verifyCodeInput?.value || '';

      if (!nextId) {
        showAdminCredsFeedback('Login ID cannot be empty.', 'error');
        showToast('Login ID cannot be empty.', 'error');
        newIdInput?.focus();
        return;
      }

      adminCreds = loadAdminCredentials();
      const wantsPasswordChange = nextPass.length > 0;

      if (wantsPasswordChange) {
        if (!verifyCode) {
          showAdminCredsFeedback('Verification code is required to change the password. Existing password kept unchanged.', 'error');
          showToast('Verification code required to change password.', 'error');
          verifyCodeInput?.focus();
          return;
        }
        if (verifyCode !== PASSWORD_VERIFICATION_CODE) {
          showAdminCredsFeedback('Invalid verification code. Password update rejected and existing password remains unchanged.', 'error');
          showToast('Invalid verification code. Password unchanged.', 'error');
          if (verifyCodeInput) verifyCodeInput.value = '';
          verifyCodeInput?.focus();
          return;
        }

        const idChanged = nextId !== adminCreds.id;
        const saved = saveAdminCredentials({ id: nextId, pass: nextPass });
        if (!saved) {
          showAdminCredsFeedback('Could not save updated credentials to storage.', 'error');
          showToast('Could not save credentials.', 'error');
          return;
        }

        if (newIdInput) newIdInput.value = nextId;
        if (newPassInput) newPassInput.value = '';
        if (verifyCodeInput) verifyCodeInput.value = '';

        const msg = idChanged ? 'Login ID and password updated.' : 'Admin password updated.';
        showAdminCredsFeedback('Admin credentials updated and saved.', 'success');
        showToast(msg, 'success');
        return;
      }

      if (nextId === adminCreds.id) {
        showAdminCredsFeedback('No changes detected. Update the Login ID or enter a New Password.', 'info');
        return;
      }

      const savedIdOnly = saveAdminCredentials({ id: nextId, pass: adminCreds.pass });
      if (!savedIdOnly) {
        showAdminCredsFeedback('Could not save updated Login ID to storage.', 'error');
        showToast('Could not save Login ID.', 'error');
        return;
      }

      if (newIdInput) newIdInput.value = nextId;
      if (verifyCodeInput) verifyCodeInput.value = '';
      showAdminCredsFeedback('Admin Login ID updated. Existing password remains unchanged.', 'success');
      showToast('Admin Login ID updated.', 'success');
    });

    document.getElementById('webAiConfigForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!isAdminUnlocked) return;

      const endpointInput = document.getElementById('cfgWebAiEndpoint');
      const apiKeyInput = document.getElementById('cfgWebAiApiKey');
      const modelSelect = document.getElementById('cfgWebAiModel');

      const endpoint = (endpointInput?.value || '').trim();
      const apiKey = (apiKeyInput?.value || '').trim();
      const model = (modelSelect?.value || DEFAULT_WEB_AI_MODEL).trim() || DEFAULT_WEB_AI_MODEL;

      if (endpoint && !isValidWebAiEndpoint(endpoint)) {
        showWebAiFeedback('Enter a valid http://, https://, or relative /api/... proxy URL.', 'error');
        endpointInput?.focus();
        return;
      }

      if (!saveWebAiConfig({ endpoint, apiKey, model })) {
        showWebAiFeedback('Could not save Web AI settings to browser storage.', 'error');
        showToast('Could not save Web AI settings.', 'error');
        return;
      }

      if (!endpoint && apiKey) {
        showWebAiFeedback('Saved for this browser. For public websites, prefer a backend proxy endpoint so keys stay private.', 'info');
      } else if (endpoint) {
        showWebAiFeedback('Web AI proxy endpoint saved.', 'success');
      } else {
        showWebAiFeedback('Web AI browser override cleared.', 'info');
      }
      showToast('Web AI settings saved.', 'success');
    });

    document.getElementById('cfgWebAiClearBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      saveWebAiConfig({ endpoint: '', apiKey: '', model: '' });
      const fileCfg = resolveWebAiConfig();
      const endpointInput = document.getElementById('cfgWebAiEndpoint');
      const apiKeyInput = document.getElementById('cfgWebAiApiKey');
      const modelSelect = document.getElementById('cfgWebAiModel');
      if (endpointInput) endpointInput.value = fileCfg.endpoint;
      if (apiKeyInput) apiKeyInput.value = fileCfg.apiKey;
      if (modelSelect) modelSelect.value = fileCfg.model || DEFAULT_WEB_AI_MODEL;
      showWebAiFeedback('Saved browser Web AI settings cleared.', 'info');
      showToast('Web AI browser settings cleared.', 'info');
    });

    const liveBind = (id, key, isNumeric = false) => {
      document.getElementById(id).addEventListener('input', (e) => {
        if (!isAdminUnlocked) return;
        config[key] = isNumeric ? Number(e.target.value) : e.target.value;
        if (key === 'borderRadius') {
          document.getElementById('cfgRadiusVal').textContent = `${config.borderRadius}px`;
        }
        if (key === 'bgColor' || key === 'surfaceColor' || key === 'textColor') {
          const paletteTarget = config.themeMode === 'dark' ? config.savedDarkColors : config.savedLightColors;
          if (paletteTarget) {
            paletteTarget[key] = config[key];
          }
        }
        saveConfig();
        applyConfigToDOM();
      });
    };

    liveBind('cfgAppName', 'appName');
    liveBind('cfgTagline', 'tagline');
    liveBind('cfgHeroTitle', 'heroTitle');
    liveBind('cfgHeroSubtitle', 'heroSubtitle');
    liveBind('cfgFooterText', 'footerText');
    const apkUrlInput = document.getElementById('cfgAndroidApkUrl');
    if (apkUrlInput) {
      apkUrlInput.addEventListener('input', (e) => {
        if (!isAdminUnlocked) return;
        config.androidApkUrl = e.target.value.trim();
        saveConfig();
        syncInstallButtonsUI();
      });
    }
    liveBind('cfgLogoUrl', 'logoUrl');
    liveBind('cfgColorPrimary', 'primaryColor');
    liveBind('cfgColorSecondary', 'secondaryColor');
    liveBind('cfgColorBg', 'bgColor');
    liveBind('cfgColorSurface', 'surfaceColor');
    liveBind('cfgColorText', 'textColor');
    liveBind('cfgFontFamily', 'fontFamily');
    liveBind('cfgBorderRadius', 'borderRadius', true);
    liveBind('cfgShadowLevel', 'shadowLevel');

    document.getElementById('cfgModeLightBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      setAdminThemeMode('light');
      showToast('Light Mode enabled.', 'info');
    });

    document.getElementById('cfgModeDarkBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      setAdminThemeMode('dark');
      showToast('Dark Mode enabled.', 'info');
    });

    document.getElementById('cfgNetOnlineBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      setAdminNetworkMode('online-only');
    });

    document.getElementById('cfgNetOfflineBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      setAdminNetworkMode('offline-allowed');
    });

    document.getElementById('cfgLogoUpload').addEventListener('change', (e) => {
      if (!isAdminUnlocked) return;
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        config.logoUrl = reader.result;
        document.getElementById('cfgLogoUrl').value = '';
        saveConfig();
        applyConfigToDOM();
        showToast('Custom logo updated.', 'success');
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('cfgLogoClear').addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      config.logoUrl = '';
      document.getElementById('cfgLogoUrl').value = '';
      saveConfig();
      applyConfigToDOM();
      showToast('Custom logo cleared.', 'info');
    });

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isAdminUnlocked) return;
        const preset = THEME_PRESETS[btn.getAttribute('data-preset')];
        if (!preset) return;
        config.primaryColor = preset.primaryColor;
        config.secondaryColor = preset.secondaryColor;
        config.savedLightColors = {
          bgColor: preset.bgColor,
          surfaceColor: preset.surfaceColor,
          textColor: preset.textColor
        };
        if (config.themeMode !== 'dark') {
          config.bgColor = preset.bgColor;
          config.surfaceColor = preset.surfaceColor;
          config.textColor = preset.textColor;
        }
        saveConfig();
        applyConfigToDOM();
        syncAdminDrawerInputs();
        showToast('Theme preset applied.', 'success');
      });
    });

    document.getElementById('cfgResetBtn').addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      config = structuredCloneCompat(DEFAULT_CONFIG);
      saveConfig();
      saveWebAiConfig({ endpoint: '', apiKey: '', model: '' });
      applyConfigToDOM();
      syncAdminDrawerInputs();
      verifyOnlineConnection({ silent: true });
      showToast('Restored default settings.', 'info');
    });

    document.getElementById('cfgLogoutBtn').addEventListener('click', logoutAdmin);
  }

  // --- Global Helpers ---
  function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    const bgMap = {
      success: 'bg-emerald-600 text-white',
      error: 'bg-rose-600 text-white',
      info: 'bg-slate-900 text-white'
    };
    toast.className = `${bgMap[type] || bgMap.info} px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold pointer-events-auto animate-panel text-center`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s';
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // --- Strict Live Internet Gate (No Offline Usage) ---
  function hasLoadedCoreLibraries() {
    return (
      typeof window.tailwind !== 'undefined' &&
      typeof window.PDFLib !== 'undefined' &&
      typeof window.XLSX !== 'undefined' &&
      typeof window.JSZip !== 'undefined'
    );
  }

  async function probeUrlNoStore(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        mode: 'cors',
        credentials: 'omit',
        signal: controller.signal
      });
      return Boolean(response && response.ok);
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  async function probeLiveInternet(timeoutMs = 3500) {
    if (!navigator.onLine) return false;
    if (window.AndroidBridge && typeof window.AndroidBridge.isNetworkConnected === 'function') {
      try {
        if (!window.AndroidBridge.isNetworkConnected()) return false;
      } catch {
        return false;
      }
    }

    const nonce = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const primaryOk = await probeUrlNoStore(
      `https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/package.json?_t=${nonce}`,
      timeoutMs
    );
    if (primaryOk) {
      return navigator.onLine && (
        !window.AndroidBridge ||
        typeof window.AndroidBridge.isNetworkConnected !== 'function' ||
        window.AndroidBridge.isNetworkConnected()
      );
    }

    if (!navigator.onLine) return false;
    const backupOk = await probeUrlNoStore(
      `https://dns.google/resolve?name=google.com&type=A&_t=${nonce}`,
      timeoutMs
    );
    if (!backupOk) return false;
    return navigator.onLine && (
      !window.AndroidBridge ||
      typeof window.AndroidBridge.isNetworkConnected !== 'function' ||
      window.AndroidBridge.isNetworkConnected()
    );
  }

  function setAppRegionsLocked(locked) {
    const header = document.getElementById('appHeader');
    const main = document.getElementById('appMain');
    const footer = document.querySelector('footer');
    [header, main, footer].forEach((el) => {
      if (!el) return;
      if (locked) {
        el.setAttribute('inert', '');
        el.setAttribute('aria-hidden', 'true');
        el.classList.add('app-locked-region');
      } else {
        el.removeAttribute('inert');
        el.removeAttribute('aria-hidden');
        el.classList.remove('app-locked-region');
      }
    });
  }

  function lockOfflineGate(statusMessage = 'No active internet connection detected.') {
    if (isOfflineAllowed()) {
      unlockOnlineGate();
      return;
    }
    isOnlineVerified = false;
    isOfflineLocked = true;
    setAppRegionsLocked(true);
    closeAdminDrawer();
    closeAdminLoginModal();

    const statusEl = document.getElementById('offlineStatusText');
    if (statusEl) statusEl.textContent = statusMessage;

    const overlay = document.getElementById('offlineGateOverlay');
    if (overlay) overlay.classList.remove('hidden');
  }

  function unlockOnlineGate() {
    isOnlineVerified = true;
    isOfflineLocked = false;
    setAppRegionsLocked(false);

    const overlay = document.getElementById('offlineGateOverlay');
    if (overlay) overlay.classList.add('hidden');

    if (navigator.onLine) {
      loadRemoteAdConfig();
    }
  }

  // --- Remote Advertisement Banner (Driven by ad.json + Fallback) ---
  function looksLikeVideoUrl(url) {
    if (!url || typeof url !== 'string') return false;
    return /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/i.test(url.trim());
  }

  function resolveAdMediaUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('//')) return `http:${trimmed}`;
    try {
      return new URL(trimmed, AD_BASE_ORIGIN).toString();
    } catch {
      return trimmed;
    }
  }

  function sanitizeExternalAdUrl(raw) {
    if (!raw || typeof raw !== 'string') return FALLBACK_AD.targetUrl;
    const trimmed = raw.trim();
    if (!trimmed) return FALLBACK_AD.targetUrl;
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return FALLBACK_AD.targetUrl;
  }

  function normalizeRemoteAdPayload(payload) {
    if (!payload || typeof payload !== 'object') return null;
    const candidate = Array.isArray(payload)
      ? (payload.find((item) => item && item.enabled !== false) || payload[0])
      : payload;
    if (!candidate || typeof candidate !== 'object') return null;

    if (candidate.enabled === false || candidate.enabled === 'false') {
      return { ...FALLBACK_AD, enabled: false };
    }

    const rawMedia = candidate.mediaUrl || candidate.media || candidate.src || '';
    const rawVideo = candidate.videoUrl || candidate.video || candidate.video_url || (looksLikeVideoUrl(rawMedia) ? rawMedia : '');
    const rawImage = candidate.imageUrl || candidate.image || candidate.img || candidate.bannerUrl || (!looksLikeVideoUrl(rawMedia) ? rawMedia : '') || '';
    const rawPoster = candidate.posterUrl || candidate.poster || '';
    const rawType = String(candidate.type || candidate.mediaType || '').toLowerCase();
    const isVideo = rawType === 'video' || (Boolean(rawVideo) && rawType !== 'image');

    const titleRaw = candidate.title ?? candidate.heading;
    const subtitleRaw = candidate.subtitle ?? candidate.description ?? candidate.desc;
    const buttonRaw = candidate.buttonText ?? candidate.ctaText ?? candidate.cta ?? candidate.button;
    const badgeRaw = candidate.badge ?? candidate.label;
    const urlRaw = candidate.targetUrl ?? candidate.url ?? candidate.link ?? candidate.href;

    const title = typeof titleRaw === 'string' && titleRaw.trim()
      ? titleRaw.trim()
      : FALLBACK_AD.title;
    const subtitle = typeof subtitleRaw === 'string'
      ? subtitleRaw.trim()
      : FALLBACK_AD.subtitle;
    const buttonText = typeof buttonRaw === 'string' && buttonRaw.trim()
      ? buttonRaw.trim()
      : FALLBACK_AD.buttonText;
    const badge = typeof badgeRaw === 'string' && badgeRaw.trim()
      ? badgeRaw.trim()
      : FALLBACK_AD.badge;
    const targetUrl = sanitizeExternalAdUrl(urlRaw || FALLBACK_AD.targetUrl);

    const resolvedImage = resolveAdMediaUrl(rawImage || rawPoster) || FALLBACK_AD.imageUrl;
    const resolvedPoster = resolveAdMediaUrl(rawPoster || rawImage);
    const resolvedVideo = resolveAdMediaUrl(rawVideo);

    return {
      enabled: true,
      type: isVideo && resolvedVideo ? 'video' : 'image',
      imageUrl: resolvedImage,
      fallbackImage: FALLBACK_AD.fallbackImage,
      videoUrl: resolvedVideo,
      posterUrl: resolvedPoster,
      title,
      subtitle,
      buttonText,
      targetUrl,
      badge
    };
  }

  function openAdTargetUrl() {
    const targetUrl = sanitizeExternalAdUrl(currentAdState && currentAdState.targetUrl);
    try {
      const win = window.open(targetUrl, '_blank', 'noopener,noreferrer');
      if (!win || win.closed || typeof win.closed === 'undefined') {
        window.location.href = targetUrl;
      }
    } catch {
      window.location.href = targetUrl;
    }
  }

  function showAdMediaFallback() {
    const imgEl = document.getElementById('remoteAdImg');
    const videoEl = document.getElementById('remoteAdVideo');
    const fallbackEl = document.getElementById('remoteAdMediaFallback');
    if (imgEl) imgEl.classList.add('hidden');
    if (videoEl) {
      try { videoEl.pause(); } catch {}
      videoEl.classList.add('hidden');
    }
    if (fallbackEl) fallbackEl.classList.remove('hidden');
  }

  function renderRemoteAd(adData) {
    currentAdState = adData ? { ...FALLBACK_AD, ...adData } : { ...FALLBACK_AD };
    const bannerEl = document.getElementById('remoteAdBanner');
    const imgEl = document.getElementById('remoteAdImg');
    const videoEl = document.getElementById('remoteAdVideo');
    const fallbackEl = document.getElementById('remoteAdMediaFallback');
    const badgeEl = document.getElementById('remoteAdBadge');
    const titleEl = document.getElementById('remoteAdTitle');
    const subtitleEl = document.getElementById('remoteAdSubtitle');
    const ctaTextEl = document.getElementById('remoteAdCtaText');

    if (!bannerEl) return;

    if (currentAdState.enabled === false || activeToolId) {
      bannerEl.classList.add('hidden');
      if (videoEl && !videoEl.paused) {
        try { videoEl.pause(); } catch {}
      }
      if (currentAdState.enabled === false) return;
    } else {
      bannerEl.classList.remove('hidden');
    }

    if (badgeEl) badgeEl.textContent = currentAdState.badge || 'Sponsored';
    if (titleEl) titleEl.textContent = currentAdState.title || FALLBACK_AD.title;
    if (subtitleEl) {
      subtitleEl.textContent = currentAdState.subtitle ?? '';
      subtitleEl.classList.toggle('hidden', !subtitleEl.textContent);
    }
    if (ctaTextEl) ctaTextEl.textContent = currentAdState.buttonText || FALLBACK_AD.buttonText;

    if (fallbackEl) fallbackEl.classList.add('hidden');

    if (currentAdState.type === 'video' && currentAdState.videoUrl && videoEl) {
      if (imgEl) imgEl.classList.add('hidden');
      videoEl.classList.remove('hidden');
      videoEl.muted = true;
      videoEl.autoplay = true;
      videoEl.loop = true;
      videoEl.playsInline = true;
      videoEl.setAttribute('muted', '');
      videoEl.setAttribute('playsinline', '');
      if (currentAdState.posterUrl) {
        videoEl.setAttribute('poster', currentAdState.posterUrl);
      } else {
        videoEl.removeAttribute('poster');
      }
      videoEl.onerror = () => {
        if ((currentAdState.posterUrl || currentAdState.imageUrl) && imgEl) {
          videoEl.classList.add('hidden');
          renderAdImage(imgEl, {
            ...currentAdState,
            imageUrl: currentAdState.posterUrl || currentAdState.imageUrl
          });
        } else {
          showAdMediaFallback();
        }
      };
      if (videoEl.getAttribute('src') !== currentAdState.videoUrl) {
        videoEl.src = currentAdState.videoUrl;
      }
      if (!activeToolId) {
        videoEl.play().catch(() => {});
      }
    } else if (imgEl) {
      if (videoEl) {
        try { videoEl.pause(); } catch {}
        videoEl.removeAttribute('src');
        videoEl.removeAttribute('poster');
        videoEl.classList.add('hidden');
      }
      renderAdImage(imgEl, currentAdState);
    }
  }

  function renderAdImage(imgEl, ad) {
    let triedRelativeFallback = false;
    const primarySrc = ad.imageUrl || FALLBACK_AD.imageUrl;
    const secondarySrc = ad.fallbackImage || FALLBACK_AD.fallbackImage;

    imgEl.alt = ad.title || FALLBACK_AD.title;
    imgEl.classList.remove('hidden');
    imgEl.onload = () => {
      const fallbackEl = document.getElementById('remoteAdMediaFallback');
      if (fallbackEl) fallbackEl.classList.add('hidden');
      imgEl.classList.remove('hidden');
    };
    imgEl.onerror = () => {
      if (!triedRelativeFallback && secondarySrc && imgEl.getAttribute('src') !== secondarySrc) {
        triedRelativeFallback = true;
        imgEl.src = secondarySrc;
      } else {
        showAdMediaFallback();
      }
    };
    if (imgEl.getAttribute('src') !== primarySrc) {
      imgEl.src = primarySrc;
    } else if (imgEl.complete && imgEl.naturalWidth === 0) {
      imgEl.onerror();
    }
  }

  function bindRemoteAdEvents() {
    if (adEventsBound) return;
    adEventsBound = true;

    const cardEl = document.getElementById('remoteAdCard');
    const imgEl = document.getElementById('remoteAdImg');
    const videoEl = document.getElementById('remoteAdVideo');
    const ctaBtn = document.getElementById('remoteAdCtaBtn');

    if (cardEl) {
      cardEl.addEventListener('click', () => {
        openAdTargetUrl();
      });
      cardEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openAdTargetUrl();
        }
      });
    }

    if (imgEl) {
      imgEl.addEventListener('click', (e) => {
        e.stopPropagation();
        openAdTargetUrl();
      });
    }

    if (videoEl) {
      videoEl.addEventListener('click', (e) => {
        e.stopPropagation();
        openAdTargetUrl();
      });
    }

    if (ctaBtn) {
      ctaBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAdTargetUrl();
      });
    }
  }

  function applyRemoteNetworkFlagIfPresent(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return;
    if (config.networkModeOverride) return;

    let remoteMode = null;
    if (payload.networkMode === 'offline-allowed' || payload.networkMode === 'online-only') {
      remoteMode = payload.networkMode;
    } else if (typeof payload.offlineAllowed === 'boolean') {
      remoteMode = payload.offlineAllowed ? 'offline-allowed' : 'online-only';
    } else if (typeof payload.allowOffline === 'boolean') {
      remoteMode = payload.allowOffline ? 'offline-allowed' : 'online-only';
    } else if (typeof payload.requireInternet === 'boolean') {
      remoteMode = payload.requireInternet ? 'online-only' : 'offline-allowed';
    }

    if (remoteMode && remoteMode !== config.networkMode) {
      config.networkMode = remoteMode;
      saveConfig();
      syncNetworkModeNative();
      syncNetworkModeUI();
      if (isOfflineAllowed()) {
        unlockOnlineGate();
      } else {
        verifyOnlineConnection({ silent: true });
      }
    }
  }

  async function loadRemoteAdConfig() {
    bindRemoteAdEvents();
    if (pendingAdFetch) return pendingAdFetch;

    pendingAdFetch = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const requestUrl = `${AD_CONFIG_URL}?t=${Date.now()}`;
        const response = await fetch(requestUrl, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal
        });
        if (!response || !response.ok) {
          throw new Error(`HTTP ${response ? response.status : 'error'}`);
        }
        const text = await response.text();
        if (!text || text.trim().startsWith('<')) {
          throw new Error('Non-JSON response from ad.json');
        }
        const parsed = JSON.parse(text);
        applyRemoteNetworkFlagIfPresent(parsed);
        const normalized = normalizeRemoteAdPayload(parsed);
        if (!normalized) {
          throw new Error('Invalid ad.json payload');
        }
        remoteAdLoadedOnce = true;
        renderRemoteAd(normalized);
      } catch {
        // Only fall back to default MANSOORI VLOG ad if fetching ad.json fails completely
        if (!remoteAdLoadedOnce) {
          renderRemoteAd(FALLBACK_AD);
        }
      } finally {
        clearTimeout(timer);
        pendingAdFetch = null;
      }
    })();

    return pendingAdFetch;
  }

  async function verifyOnlineConnection({ showCheckingUI = false, silent = false } = {}) {
    if (isOfflineAllowed()) {
      unlockOnlineGate();
      return true;
    }

    if (pendingOnlineCheck) return pendingOnlineCheck;

    const retryBtn = document.getElementById('retryConnectionBtn');
    const statusEl = document.getElementById('offlineStatusText');

    pendingOnlineCheck = (async () => {
      if (showCheckingUI) {
        if (statusEl) statusEl.textContent = 'Checking live internet connection...';
        if (retryBtn) {
          retryBtn.disabled = true;
          retryBtn.textContent = 'Checking...';
        }
      }

      const ok = await probeLiveInternet(3500);
      if (isOfflineAllowed()) {
        unlockOnlineGate();
        return true;
      }
      if (ok) {
        if (!hasLoadedCoreLibraries()) {
          if (statusEl) statusEl.textContent = 'Connection restored! Loading tools...';
          window.location.reload();
          return false;
        }
        const wasLocked = isOfflineLocked;
        unlockOnlineGate();
        if (wasLocked && !silent) {
          showToast('Internet connection restored.', 'success');
        }
        return true;
      }

      lockOfflineGate('No active internet connection detected. Connect and tap Retry.');
      return false;
    })().finally(() => {
      if (retryBtn) {
        retryBtn.disabled = false;
        retryBtn.textContent = 'Retry Connection';
      }
      pendingOnlineCheck = null;
    });

    return pendingOnlineCheck;
  }

  function setupDropzone(zoneEl, inputEl, onFiles) {
    zoneEl.addEventListener('click', (e) => {
      if (!isOfflineAllowed() && (!navigator.onLine || isOfflineLocked || !isOnlineVerified)) {
        e.preventDefault();
        verifyOnlineConnection({ showCheckingUI: true });
        return;
      }
      if (e.target !== inputEl) inputEl.click();
    });
    inputEl.addEventListener('change', async () => {
      if (inputEl.files && inputEl.files.length > 0) {
        const files = Array.from(inputEl.files);
        inputEl.value = '';
        if (!isOfflineAllowed()) {
          const ok = await verifyOnlineConnection();
          if (!ok) return;
        }
        onFiles(files);
      }
    });
    zoneEl.addEventListener('dragover', (e) => {
      e.preventDefault();
      zoneEl.classList.add('drag-active');
    });
    zoneEl.addEventListener('dragleave', () => zoneEl.classList.remove('drag-active'));
    zoneEl.addEventListener('drop', async (e) => {
      e.preventDefault();
      zoneEl.classList.remove('drag-active');
      if (e.dataTransfer?.files?.length) {
        const files = Array.from(e.dataTransfer.files);
        if (!isOfflineAllowed()) {
          const ok = await verifyOnlineConnection();
          if (!ok) return;
        }
        onFiles(files);
      }
    });
  }

  async function downloadBlob(blob, filename, options = {}) {
    if (!isOfflineAllowed()) {
      const ok = await verifyOnlineConnection();
      if (!ok) {
        showToast('Active internet connection required to download.', 'error');
        return;
      }
    }

    const safeName = filename || 'converted-file';
    if (options.recordHistory !== false && window.HistoryManager && typeof window.HistoryManager.recordFile === 'function') {
      const activeMeta = DEFAULT_TOOLS_META.find((t) => t.id === activeToolId);
      window.HistoryManager.recordFile(
        blob,
        safeName,
        activeToolId || 'tool',
        activeMeta ? activeMeta.title : 'File Converter'
      );
    }

    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result || '';
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        window.AndroidBridge.saveFile(base64, safeName, blob.type || 'application/octet-stream');
      };
      reader.readAsDataURL(blob);
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1000);
    showToast(`Downloading ${safeName}`, 'success');
  }

  function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsArrayBuffer(file);
    });
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });
  }

  function isOnlineForAi() {
    if (!navigator.onLine) return false;
    if (window.AndroidBridge && typeof window.AndroidBridge.isNetworkConnected === 'function') {
      try {
        if (!window.AndroidBridge.isNetworkConnected()) return false;
      } catch {}
    }
    return true;
  }

  const EMAIL_SYSTEM_INSTRUCTION = [
    'You are an expert multilingual email assistant.',
    'Generate a complete, ready-to-send email based on the user\'s topic, tone, length, and language.',
    'Rules:',
    '1. Output strictly valid JSON matching the schema with "subject" and "body".',
    '2. Write both the subject and the entire email body strictly in the requested language:',
    '   - "English": clear, natural English.',
    '   - "Hindi": natural Hindi written in Devanagari script (हिंदी).',
    '   - "Hinglish": conversational Hindi-English blend written in Latin/Roman script.',
    '   - Any other requested language (Spanish, French, German, Arabic, Tamil, Telugu, Marathi, Bengali, Gujarati, Punjabi, Portuguese, Japanese): fluent native script/language.',
    '3. Match the requested length carefully:',
    '   - "Short": concise ~60-110 words (brief greeting, 1-2 short paragraphs, clean sign-off).',
    '   - "Medium": balanced ~130-220 words (greeting, 2-3 clear paragraphs, clean sign-off).',
    '   - "Long": detailed ~260-400 words (greeting, thorough structured paragraphs with clear next steps, clean sign-off).',
    '4. Match the requested tone ("Professional", "Formal", "Polite", or "Direct").',
    '5. Do not wrap output in markdown fences or add commentary outside the JSON fields.'
  ].join('\n');

  const GRAMMAR_SYSTEM_INSTRUCTION = [
    'You are a precise multilingual grammar, spelling, and email polishing assistant.',
    'Analyze the user\'s input (which may be a single word, a short phrase, a sentence, or a full email/paragraph) and produce strictly valid JSON matching the schema:',
    '1. "fixedText": Fix all spelling, grammar, punctuation, capitalization, and syntax mistakes in the requested language while keeping the user\'s original meaning, wording style, and approximate length intact. If the input is a single word or short phrase, return only the corrected word or phrase. If there are no mistakes, return the input cleanly as-is.',
    '2. "corrections": Provide a brief, easy-to-scan list of key fixes (up to 6 concise items like \'"teh" -> "the" (spelling)\' or \'Fixed subject-verb agreement\'). Return an empty list [] if no corrections were needed.',
    '3. "polishedEmail": Provide a stronger, clearer, and more fluent version tailored to the requested tone ("Natural", "Professional", "Polite", or "Direct") and language. If the input is an email or message draft, elevate it into a clean, ready-to-send email. If the input is a short phrase or single word, provide a clear, well-phrased email-ready sentence/expression in that tone.',
    '4. Language rules:',
    '   - "English": fluent standard English.',
    '   - "Hindi": natural Hindi in Devanagari script (हिंदी).',
    '   - "Hinglish": conversational Hindi-English blend in Latin/Roman script.',
    '   - Other requested languages: fluent native script and natural phrasing for that language.',
    '5. Never add markdown code fences or commentary outside the JSON object.'
  ].join('\n');

  const EMAIL_RESPONSE_SCHEMA = {
    type: 'OBJECT',
    properties: {
      subject: {
        type: 'STRING',
        description: 'A clear, engaging email subject line matching the requested language and tone'
      },
      body: {
        type: 'STRING',
        description: 'Complete formatted email body including greeting, well-structured paragraphs matching the requested length, and closing sign-off'
      }
    },
    required: ['subject', 'body']
  };

  const GRAMMAR_RESPONSE_SCHEMA = {
    type: 'OBJECT',
    properties: {
      fixedText: {
        type: 'STRING',
        description: 'The input text with spelling, grammar, punctuation, and syntax errors corrected while preserving original meaning and length'
      },
      corrections: {
        type: 'ARRAY',
        items: { type: 'STRING' },
        description: 'Short list of up to 6 key corrections made; empty array if no errors were found'
      },
      polishedEmail: {
        type: 'STRING',
        description: 'A stronger, clearer improved/polished email or message version matching the requested tone and language'
      }
    },
    required: ['fixedText', 'corrections', 'polishedEmail']
  };

  function extractJsonObject(rawText) {
    if (!rawText) return null;
    if (typeof rawText === 'object') return rawText;
    const cleaned = String(rawText)
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {}
      }
      return null;
    }
  }

  function extractGeminiRestText(data) {
    const candidates = data && Array.isArray(data.candidates) ? data.candidates : [];
    const parts = candidates[0] && candidates[0].content && Array.isArray(candidates[0].content.parts)
      ? candidates[0].content.parts
      : [];
    return parts.map((p) => (p && typeof p.text === 'string' ? p.text : '')).join('').trim();
  }

  function isLikelyNetworkFailure(err) {
    if (!navigator.onLine) return true;
    if (!err) return false;
    if (err.name === 'AbortError' || err.isTimeout) return true;
    const msg = String(err.message || err).toLowerCase();
    return (
      err.name === 'TypeError' ||
      msg.includes('failed to fetch') ||
      msg.includes('networkerror') ||
      msg.includes('network request failed') ||
      msg.includes('load failed') ||
      msg.includes('internet') ||
      msg.includes('offline') ||
      msg.includes('timed out')
    );
  }

  async function fetchJsonWithTimeout(url, options, timeoutMs) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        cache: 'no-store',
        signal: controller.signal
      });
      const rawText = await response.text();
      let parsed = null;
      try {
        parsed = rawText ? JSON.parse(rawText) : null;
      } catch {}
      return { response, rawText, parsed };
    } catch (err) {
      if (timedOut) {
        const timeoutErr = new Error('Request timed out. Please check your internet connection and try again.');
        timeoutErr.isTimeout = true;
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function callWebAiProxyEndpoint(endpoint, task, payload, model) {
    if (!isValidWebAiEndpoint(endpoint)) {
      return {
        ok: false,
        configRequired: true,
        error: 'Configured Web AI proxy endpoint URL is invalid. Check web-ai-config.js or Admin Settings.'
      };
    }

    const { response, parsed } = await fetchJsonWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task,
          model,
          ...payload
        })
      },
      30000
    );

    if (!response.ok) {
      const apiMsg = (parsed && (parsed.error?.message || parsed.error || parsed.message)) || '';
      const transient = response.status === 429 || response.status === 503 || response.status === 504;
      return {
        ok: false,
        error: apiMsg || (transient
          ? 'AI service is temporarily busy. Please try again in a moment.'
          : `Web AI endpoint returned HTTP ${response.status}.`)
      };
    }

    if (parsed && parsed.ok === false) {
      return { ok: false, error: parsed.error || 'Web AI endpoint failed to process the request.' };
    }

    const unwrapped = (parsed && (parsed.data || parsed.result)) || parsed;
    if (unwrapped && typeof unwrapped === 'object' && !Array.isArray(unwrapped)) {
      if (Array.isArray(unwrapped.candidates)) {
        const inner = extractJsonObject(extractGeminiRestText(unwrapped));
        if (inner) return { ok: true, data: inner };
      }
      return { ok: true, data: unwrapped };
    }

    return { ok: false, error: 'Web AI endpoint returned an unexpected response format.' };
  }

  function isModelUnavailableError(status, apiErr) {
    const msg = String(apiErr || '').toLowerCase();
    return (
      status === 404 ||
      msg.includes('no longer available') ||
      msg.includes('not found') ||
      msg.includes('is not supported for generatecontent') ||
      msg.includes('deprecated')
    );
  }

  async function callGeminiRestWithKey(apiKey, primaryModel, fallbackModel, systemInstruction, userPrompt, responseSchema) {
    const models = [];
    [
      normalizeWebAiModel(primaryModel, DEFAULT_WEB_AI_MODEL),
      normalizeWebAiModel(fallbackModel, DEFAULT_WEB_AI_FALLBACK_MODEL),
      DEFAULT_WEB_AI_MODEL
    ].forEach((m) => {
      if (m && !models.includes(m)) models.push(m);
    });

    let lastError = 'Failed to get a response from Gemini AI.';
    for (let i = 0; i < models.length; i++) {
      const modelName = models[i];
      const timeoutMs = i === 0 ? 25000 : 35000;
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;

      try {
        const { response, parsed } = await fetchJsonWithTimeout(
          url,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemInstruction }]
              },
              contents: [
                {
                  role: 'user',
                  parts: [{ text: userPrompt }]
                }
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                responseSchema,
                maxOutputTokens: 4096
              }
            })
          },
          timeoutMs
        );

        if (!response.ok) {
          const apiErr = (parsed && parsed.error && parsed.error.message) || '';
          const isTransient = response.status === 429 || response.status === 503 || response.status === 504;
          const isModelUnavailable = isModelUnavailableError(response.status, apiErr);
          if ((isTransient || isModelUnavailable) && i < models.length - 1) {
            lastError = apiErr || `HTTP ${response.status}`;
            continue;
          }
          if (response.status === 400 || response.status === 401 || response.status === 403) {
            return {
              ok: false,
              error: apiErr || 'Gemini API key was rejected. Verify your API key or proxy configuration.'
            };
          }
          return {
            ok: false,
            error: apiErr || `Gemini API returned HTTP ${response.status}.`
          };
        }

        const rawText = extractGeminiRestText(parsed);
        const obj = extractJsonObject(rawText);
        if (!obj) {
          return { ok: false, error: 'Gemini returned an empty or unreadable response. Please try again.' };
        }
        return { ok: true, data: obj };
      } catch (err) {
        if (err && err.isTimeout && i < models.length - 1) {
          lastError = err.message;
          continue;
        }
        if (isLikelyNetworkFailure(err)) {
          return {
            ok: false,
            error: err && err.isTimeout
              ? 'Request timed out. Please check your internet connection and try again.'
              : 'An active internet connection is required. Please check your network and try again.'
          };
        }
        lastError = (err && err.message) || lastError;
      }
    }

    return { ok: false, error: lastError };
  }

  async function generateAiEmailWeb(payload) {
    const cleanTopic = String(payload?.topic || '').trim();
    if (!cleanTopic) {
      return { ok: false, error: 'Please enter an email topic or details before generating.' };
    }
    const safeLength = String(payload?.length || 'Medium').trim() || 'Medium';
    const safeTone = String(payload?.tone || 'Professional').trim() || 'Professional';
    const safeLanguage = String(payload?.language || 'English').trim() || 'English';

    const webCfg = resolveWebAiConfig();
    if (!webCfg.endpoint && !webCfg.apiKey) {
      return {
        ok: false,
        configRequired: true,
        error: 'Web AI is not configured for browser use yet. Set a backend AI proxy endpoint in web-ai-config.js (recommended for public websites) or configure Web AI in Admin Settings (⚙️).'
      };
    }

    try {
      let res;
      if (webCfg.endpoint) {
        res = await callWebAiProxyEndpoint(
          webCfg.endpoint,
          'email',
          { topic: cleanTopic, length: safeLength, tone: safeTone, language: safeLanguage },
          webCfg.model
        );
      } else {
        const prompt = [
          'Write an email with the following specifications:',
          `- Language: ${safeLanguage}`,
          `- Tone: ${safeTone}`,
          `- Length: ${safeLength}`,
          `- Topic / Key Details: ${cleanTopic}`
        ].join('\n');
        res = await callGeminiRestWithKey(
          webCfg.apiKey,
          webCfg.model,
          webCfg.fallbackModel,
          EMAIL_SYSTEM_INSTRUCTION,
          prompt,
          EMAIL_RESPONSE_SCHEMA
        );
      }

      if (!res || !res.ok) return res;
      const subject = String(res.data?.subject || '').trim();
      const body = String(res.data?.body || '').trim();
      if (!subject || !body) {
        return {
          ok: false,
          error: 'Could not generate a complete subject and email body. Please try again.'
        };
      }
      return { ok: true, subject, body };
    } catch (err) {
      if (isLikelyNetworkFailure(err)) {
        return {
          ok: false,
          error: 'An active internet connection is required to generate emails. Please check your network and try again.'
        };
      }
      return { ok: false, error: (err && err.message) || 'Failed to generate email.' };
    }
  }

  async function checkGrammarWithAiWeb(payload) {
    const cleanText = String(payload?.text || '').trim();
    if (!cleanText) {
      return { ok: false, error: 'Please enter a word, phrase, or email text to check.' };
    }
    const safeLanguage = String(payload?.language || 'English').trim() || 'English';
    const safeTone = String(payload?.tone || 'Professional').trim() || 'Professional';

    const webCfg = resolveWebAiConfig();
    if (!webCfg.endpoint && !webCfg.apiKey) {
      return {
        ok: false,
        configRequired: true,
        error: 'Web AI is not configured for browser use yet. Set a backend AI proxy endpoint in web-ai-config.js (recommended for public websites) or configure Web AI in Admin Settings (⚙️).'
      };
    }

    try {
      let res;
      if (webCfg.endpoint) {
        res = await callWebAiProxyEndpoint(
          webCfg.endpoint,
          'grammar',
          { text: cleanText, language: safeLanguage, tone: safeTone },
          webCfg.model
        );
      } else {
        const prompt = [
          'Check and polish the following text:',
          `- Target Language: ${safeLanguage}`,
          `- Tone for Polished Version: ${safeTone}`,
          '- Input Text:',
          cleanText
        ].join('\n');
        res = await callGeminiRestWithKey(
          webCfg.apiKey,
          webCfg.model,
          webCfg.fallbackModel,
          GRAMMAR_SYSTEM_INSTRUCTION,
          prompt,
          GRAMMAR_RESPONSE_SCHEMA
        );
      }

      if (!res || !res.ok) return res;
      const fixedText = String(res.data?.fixedText || '').trim();
      const polishedEmail = String(res.data?.polishedEmail || '').trim();
      const corrections = Array.isArray(res.data?.corrections)
        ? res.data.corrections.map((item) => String(item || '').trim()).filter(Boolean)
        : [];

      if (!fixedText && !polishedEmail) {
        return { ok: false, error: 'Could not generate corrected text. Please try again.' };
      }

      return {
        ok: true,
        fixedText: fixedText || cleanText,
        corrections,
        polishedEmail: polishedEmail || fixedText || cleanText
      };
    } catch (err) {
      if (isLikelyNetworkFailure(err)) {
        return {
          ok: false,
          error: 'An active internet connection is required to check grammar and spelling. Please check your network and try again.'
        };
      }
      return { ok: false, error: (err && err.message) || 'Failed to check grammar and spelling.' };
    }
  }

  function generateAiEmail(payload) {
    if (!isOnlineForAi()) {
      return Promise.resolve({
        ok: false,
        error: 'An active internet connection is required to generate emails.'
      });
    }

    if (!window.AndroidBridge || typeof window.AndroidBridge.generateEmail !== 'function') {
      return generateAiEmailWeb(payload);
    }

    return new Promise((resolve) => {
      const requestId = `email_${Date.now()}_${++aiEmailRequestSeq}`;
      const timer = setTimeout(() => {
        if (pendingAiEmailCallbacks.has(requestId)) {
          pendingAiEmailCallbacks.delete(requestId);
          resolve({
            ok: false,
            error: 'Request timed out. Please check your internet connection and try again.'
          });
        }
      }, 65000);

      pendingAiEmailCallbacks.set(requestId, (result) => {
        clearTimeout(timer);
        resolve(result);
      });

      try {
        window.AndroidBridge.generateEmail(requestId, JSON.stringify(payload || {}));
      } catch (err) {
        clearTimeout(timer);
        pendingAiEmailCallbacks.delete(requestId);
        resolve({
          ok: false,
          error: (err && err.message) || 'Failed to invoke Gemini AI bridge.'
        });
      }
    });
  }

  window.onNativeAiEmailResult = (rawJson) => {
    try {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      const reqId = parsed && parsed.requestId;
      if (reqId && pendingAiEmailCallbacks.has(reqId)) {
        const cb = pendingAiEmailCallbacks.get(reqId);
        pendingAiEmailCallbacks.delete(reqId);
        cb({
          ok: Boolean(parsed.ok),
          subject: parsed.subject || '',
          body: parsed.body || '',
          error: parsed.error || ''
        });
      }
    } catch {}
  };

  function checkGrammarWithAi(payload) {
    if (!isOnlineForAi()) {
      return Promise.resolve({
        ok: false,
        error: 'An active internet connection is required to check grammar and spelling.'
      });
    }

    if (!window.AndroidBridge || typeof window.AndroidBridge.checkGrammar !== 'function') {
      return checkGrammarWithAiWeb(payload);
    }

    return new Promise((resolve) => {
      const requestId = `grammar_${Date.now()}_${++aiGrammarRequestSeq}`;
      const timer = setTimeout(() => {
        if (pendingAiGrammarCallbacks.has(requestId)) {
          pendingAiGrammarCallbacks.delete(requestId);
          resolve({
            ok: false,
            error: 'Request timed out. Please check your internet connection and try again.'
          });
        }
      }, 65000);

      pendingAiGrammarCallbacks.set(requestId, (result) => {
        clearTimeout(timer);
        resolve(result);
      });

      try {
        window.AndroidBridge.checkGrammar(requestId, JSON.stringify(payload || {}));
      } catch (err) {
        clearTimeout(timer);
        pendingAiGrammarCallbacks.delete(requestId);
        resolve({
          ok: false,
          error: (err && err.message) || 'Failed to invoke Gemini AI bridge.'
        });
      }
    });
  }

  window.onNativeAiGrammarResult = (rawJson) => {
    try {
      const parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
      const reqId = parsed && parsed.requestId;
      if (reqId && pendingAiGrammarCallbacks.has(reqId)) {
        const cb = pendingAiGrammarCallbacks.get(reqId);
        pendingAiGrammarCallbacks.delete(reqId);
        cb({
          ok: Boolean(parsed.ok),
          fixedText: parsed.fixedText || '',
          corrections: Array.isArray(parsed.corrections) ? parsed.corrections : [],
          polishedEmail: parsed.polishedEmail || '',
          error: parsed.error || ''
        });
      }
    } catch {}
  };

  window.onNativeNetworkChange = (connected) => {
    try {
      window.dispatchEvent(new CustomEvent('thronearz:network-change', { detail: { connected: Boolean(connected) } }));
    } catch {}
    if (isOfflineAllowed()) {
      unlockOnlineGate();
      return;
    }
    if (!connected) {
      lockOfflineGate('Internet connection lost. Waiting for network...');
    } else {
      verifyOnlineConnection({ showCheckingUI: true });
    }
  };

  window.handleNativeBack = () => {
    const offlineGate = document.getElementById('offlineGateOverlay');
    if (isOfflineLocked || (offlineGate && !offlineGate.classList.contains('hidden'))) {
      return 'exit';
    }
    const historyPreview = document.getElementById('historyPreviewModal');
    if (historyPreview && !historyPreview.classList.contains('hidden')) {
      if (window.HistoryManager && typeof window.HistoryManager.closeHistoryPreview === 'function') {
        window.HistoryManager.closeHistoryPreview();
      } else {
        historyPreview.classList.add('hidden');
      }
      return 'handled';
    }
    const historyDrawer = document.getElementById('historyDrawerBackdrop');
    if (historyDrawer && !historyDrawer.classList.contains('hidden')) {
      if (window.HistoryManager && typeof window.HistoryManager.closeHistoryDrawer === 'function') {
        window.HistoryManager.closeHistoryDrawer();
      } else {
        historyDrawer.classList.add('hidden');
      }
      return 'handled';
    }
    const drawer = document.getElementById('adminDrawerBackdrop');
    if (!drawer.classList.contains('hidden')) {
      closeAdminDrawer();
      return 'handled';
    }
    const modal = document.getElementById('adminLoginModal');
    if (!modal.classList.contains('hidden')) {
      closeAdminLoginModal();
      return 'handled';
    }
    if (activeToolId) {
      closeTool();
      return 'handled';
    }
    return 'exit';
  };

  window.AppCore = {
    registerTool: (id, renderFn) => {
      toolHandlers[id] = renderFn;
    },
    requireOnline: () => verifyOnlineConnection(),
    isOnlineForAi,
    hasAiBackendReady,
    generateAiEmail,
    checkGrammarWithAi,
    showToast,
    formatBytes,
    escapeHtml,
    setupDropzone,
    downloadBlob,
    readFileAsArrayBuffer,
    readFileAsDataURL
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    document.getElementById('backToToolsBtn').addEventListener('click', closeTool);
    document.getElementById('brandHomeBtn').addEventListener('click', closeTool);
    document.getElementById('toolSearchInput').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderToolsGrid();
    });

    document.querySelectorAll('.cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat');
        updateCategoryPills();
        renderToolsGrid();
      });
    });

    // Capture-phase strict online guard for tool action/export buttons
    const workspaceBody = document.getElementById('toolWorkspaceBody');
    if (workspaceBody) {
      workspaceBody.addEventListener('click', async (e) => {
        if (isOfflineAllowed()) return;
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn) return;
        if (isOfflineLocked || !navigator.onLine) {
          e.preventDefault();
          e.stopImmediatePropagation();
          verifyOnlineConnection({ showCheckingUI: true });
          return;
        }
        if (gateBypassBtn === btn) {
          gateBypassBtn = null;
          return;
        }
        const isActionBtn =
          btn.classList.contains('btn-primary') ||
          btn.classList.contains('btn-secondary') ||
          btn.hasAttribute('data-dl');
        if (!isActionBtn) return;

        e.preventDefault();
        e.stopImmediatePropagation();
        const ok = await verifyOnlineConnection();
        if (ok && document.body.contains(btn) && !btn.disabled) {
          gateBypassBtn = btn;
          btn.click();
        }
      }, true);
    }

    // Enforce strict locked state on initial load for Admin
    isAdminUnlocked = false;
    document.getElementById('adminDrawerBackdrop').classList.add('hidden');
    document.getElementById('adminLoginModal').classList.add('hidden');
    const sessionBar = document.getElementById('adminSessionBar');
    if (sessionBar) {
      sessionBar.classList.add('hidden');
      sessionBar.classList.remove('flex');
    }

    document.getElementById('retryConnectionBtn').addEventListener('click', () => {
      verifyOnlineConnection({ showCheckingUI: true });
    });

    window.addEventListener('offline', () => {
      if (isOfflineAllowed()) {
        unlockOnlineGate();
        return;
      }
      lockOfflineGate('Internet connection lost. Waiting for network...');
    });
    window.addEventListener('online', () => {
      verifyOnlineConnection({ showCheckingUI: true });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        verifyOnlineConnection({ silent: true });
        loadRemoteAdConfig();
      }
    });
    window.addEventListener('focus', () => {
      verifyOnlineConnection({ silent: true });
      loadRemoteAdConfig();
    });
    setInterval(() => {
      if (!document.hidden) verifyOnlineConnection({ silent: true });
    }, 15000);

    bindAdminEvents();
    saveConfig();
    applyConfigToDOM();
    loadRemoteAdConfig();
    registerPwaServiceWorker();

    const pwaInstallBtn = document.getElementById('installPwaBtn');
    if (pwaInstallBtn) {
      pwaInstallBtn.addEventListener('click', async () => {
        if (!deferredPwaPrompt) return;
        try {
          deferredPwaPrompt.prompt();
          await deferredPwaPrompt.userChoice;
        } catch {}
        deferredPwaPrompt = null;
        syncInstallButtonsUI();
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      if (isAndroidAppRuntime()) return;
      e.preventDefault();
      deferredPwaPrompt = e;
      syncInstallButtonsUI();
    });

    window.addEventListener('appinstalled', () => {
      deferredPwaPrompt = null;
      syncInstallButtonsUI();
      showToast('ThroneArz File Change installed as Web App!', 'success');
    });

    // Enforce active network policy on startup
    if (isOfflineAllowed()) {
      unlockOnlineGate();
    } else if (!navigator.onLine) {
      lockOfflineGate('No active internet connection detected.');
    } else {
      setAppRegionsLocked(true);
      verifyOnlineConnection({ silent: true });
    }
  });
})();
