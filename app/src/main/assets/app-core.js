(() => {
  const STORAGE_KEY = 'thronearz_config_v1';
  const THEME_MODE_KEY = 'thronearz_theme_mode_v1';
  const NETWORK_MODE_KEY = 'thronearz_network_mode_v1';
  const ADMIN_CREDS_KEY = 'thronearz_admin_creds_v1';
  const WEB_AI_CONFIG_KEY = 'thronearz_web_ai_v1';
  const REMOTE_SYNC_KEY = 'thronearz_remote_sync_v1';
  const UPDATE_GRACE_KEY = 'thronearz_update_grace_v1';
  const INSTALLED_VERSION_OVERRIDE_KEY = 'thronearz_installed_version_override_v1';
  const DEFAULT_REMOTE_CONFIG_URL = 'https://raw.githubusercontent.com/ArshLive/thronearz-file-change/main/config.json';
  const REMOTE_CONFIG_TIMEOUT_MS = 5000;
  const AUTO_REMOTE_SYNC_RESUME_THROTTLE_MS = 5 * 1000;
  const AUTO_REMOTE_SYNC_INTERVAL_MS = 10 * 60 * 1000;
  const DEFAULT_INSTALLED_APP_VERSION = 'v1.1.0';
  const DEFAULT_OFFICIAL_SITE_URL = 'https://convert.unaux.com/';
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
  let promoSlideIndex = 0;
  let promoRotateTimer = null;
  let adminSelectedBannerIdx = 0;
  let apkNoticeDismissed = false;
  let manifestBlobUrl = null;
  let brandingSyncSeq = 0;
  let pendingRemoteConfigSync = null;
  let remoteConfigSyncedThisSession = false;
  let lastRemoteSyncAttemptAt = 0;
  let updateModalShownThisSession = false;
  let updateModalDismissedThisSession = false;
  let isUpdateHardLocked = false;
  let startupSyncSettled = false;
  let apkUpdateDownloadState = {
    phase: 'idle',
    statusText: '',
    hintText: '',
    percent: null,
    indeterminate: false,
    loadedBytes: 0,
    totalBytes: 0,
    activeRunId: 0
  };
  let apkUpdateAbortController = null;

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
    },
    {
      id: 'pdf-page-manager',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'PDF Page Manager',
      desc: 'Rotate pages (90°/180°/270°), delete unwanted pages, and reorder pages visually before exporting.',
      color: '#ec4899',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 10h16M4 14h10m-6 4h12M9 4v16" />'
    },
    {
      id: 'pdf-watermark-numbers',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'PDF Watermark & Page Numbers',
      desc: 'Stamp custom text watermarks (position, opacity, size, color) and automatic page numbers on PDFs.',
      color: '#7c3aed',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />'
    },
    {
      id: 'pdf-lock-unlock',
      category: 'pdf',
      categoryLabel: 'PDF Suite',
      title: 'Lock / Unlock PDF',
      desc: 'Password-protect PDF documents or remove passwords from permitted PDFs 100% locally.',
      color: '#be123c',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />'
    },
    {
      id: 'doc-scanner',
      category: 'image',
      categoryLabel: 'Exact KB & Image',
      title: 'Document / Signature Cropper & Scanner',
      desc: 'Crop documents or signatures, whiten & boost contrast for crisp form uploads, and strip EXIF.',
      color: '#0891b2',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M3 7V5a2 2 0 012-2h2m10 0h2a2 2 0 012 2v2m0 10v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2M7 12h10" />'
    },
    {
      id: 'image-exif-converter',
      category: 'image',
      categoryLabel: 'Exact KB & Image',
      title: 'Image Format Converter & EXIF Stripper',
      desc: 'Convert between JPG, PNG, and WEBP locally while inspecting & stripping camera/GPS EXIF metadata.',
      color: '#0284c7',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />'
    },
    {
      id: 'audio-trimmer',
      category: 'media',
      categoryLabel: 'Media & Audio',
      title: 'Audio Cutter & Trimmer',
      desc: 'Trim start & end timestamps of MP3 or audio tracks with waveform preview and local export.',
      color: '#d97706',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664zM21 12a9 9 0 11-18 0 9 9 0 0118 0z" />'
    },
    {
      id: 'qr-barcode-suite',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'QR Code & Barcode Generator / Scanner',
      desc: 'Create downloadable QR codes & barcodes (CODE128, EAN-13) or scan them from image & camera.',
      color: '#0d9488',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />'
    },
    {
      id: 'cv-resume-studio',
      category: 'office',
      categoryLabel: 'Office & Docs',
      title: 'Smart CV / Resume Builder & Scanner Studio',
      desc: 'Build 1 or 2-page resumes (Modern, Classic ATS, Compact), scan PDF/photo CVs into a Word editor, and upgrade wording.',
      color: '#4f46e5',
      iconSvg: '<path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />'
    }
  ];

  const DEFAULT_TOOL_ORDER = DEFAULT_TOOLS_META.map((t) => t.id);

  const DEFAULT_PROMO_BANNER = {
    badge: FALLBACK_AD.badge,
    title: FALLBACK_AD.title,
    subtitle: FALLBACK_AD.subtitle,
    imageUrl: FALLBACK_AD.imageUrl,
    buttonText: FALLBACK_AD.buttonText,
    targetUrl: FALLBACK_AD.targetUrl
  };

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
    }, {}),
    toolOrder: [...DEFAULT_TOOL_ORDER],
    toolBadges: {
      'target-kb': 'Popular',
      'pdf-page-manager': 'New',
      'pdf-watermark-numbers': 'New',
      'pdf-lock-unlock': 'New',
      'doc-scanner': 'New',
      'image-exif-converter': 'New',
      'audio-trimmer': 'New',
      'qr-barcode-suite': 'New',
      'cv-resume-studio': 'New'
    },
    pinnedTools: [],
    promoManager: {
      visible: true,
      useCustomBanners: false,
      rotateIntervalSec: 6,
      banners: [{ ...DEFAULT_PROMO_BANNER }]
    },
    apkRelease: {
      latestVersion: 'v1.1.0',
      versionLabel: 'v1.1.0',
      noticeTitle: 'New Update Available',
      releaseNotes: 'Includes new PDF Page Manager, Watermark, Lock/Unlock, Document Scanner, EXIF Stripper, Audio Trimmer, Smart CV Studio, and QR/Barcode tools.',
      updateEnabled: false,
      showUpdateNotice: true,
      gracePeriodDays: 5,
      officialSiteUrl: 'https://convert.unaux.com/'
    }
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
    if (typeof window === 'undefined') return false;
    const cap = window.Capacitor;
    const isCapacitorNative = Boolean(
      cap && (
        typeof cap.isNativePlatform === 'function'
          ? cap.isNativePlatform()
          : Boolean(cap.platform && cap.platform !== 'web')
      )
    );
    const proto = window.location && window.location.protocol;
    const host = window.location && window.location.hostname;
    return Boolean(
      window.AndroidBridge ||
      window.AndroidInstaller ||
      isCapacitorNative ||
      window.cordova ||
      window.PhoneGap ||
      window.ReactNativeWebView ||
      host === 'appassets.androidplatform.net' ||
      proto === 'file:' ||
      proto === 'capacitor:'
    );
  }

  function isSafeApkUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return false;
    if (/^(javascript|data|vbscript):/i.test(val)) return false;
    return true;
  }

  function resolveAndroidApkUrl() {
    if (typeof config.androidApkUrl === 'string' && config.androidApkUrl.trim()) {
      return config.androidApkUrl.trim();
    }
    const rel = config.apkRelease;
    if (rel && typeof rel.apkUrl === 'string' && rel.apkUrl.trim()) {
      return rel.apkUrl.trim();
    }
    if (rel && typeof rel.downloadUrl === 'string' && rel.downloadUrl.trim() && /\.apk(?:[?#]|$)/i.test(rel.downloadUrl.trim())) {
      return rel.downloadUrl.trim();
    }
    const siteCfg = (window.THRONEARZ_SITE_CONFIG && typeof window.THRONEARZ_SITE_CONFIG === 'object')
      ? window.THRONEARZ_SITE_CONFIG
      : {};
    if (typeof siteCfg.androidApkUrl === 'string' && siteCfg.androidApkUrl.trim()) {
      return siteCfg.androidApkUrl.trim();
    }
    return '/ThroneArz-File-Change.apk';
  }

  function normalizeSemverString(raw) {
    return String(raw || '').trim().replace(/^v/i, '');
  }

  function formatVersionLabel(raw) {
    const norm = normalizeSemverString(raw);
    return norm ? `v${norm}` : DEFAULT_INSTALLED_APP_VERSION;
  }

  function parseSemverParts(raw) {
    const norm = normalizeSemverString(raw).split(/[-+]/)[0];
    if (!norm) return [0, 0, 0];
    const parts = norm.split('.').map((seg) => {
      const m = String(seg || '').match(/\d+/);
      return m ? parseInt(m[0], 10) : 0;
    });
    while (parts.length < 3) parts.push(0);
    return parts;
  }

  function compareSemver(a, b) {
    const pa = parseSemverParts(a);
    const pb = parseSemverParts(b);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const va = pa[i] || 0;
      const vb = pb[i] || 0;
      if (va > vb) return 1;
      if (va < vb) return -1;
    }
    return 0;
  }

  function loadInstalledVersionOverride() {
    try {
      return String(localStorage.getItem(INSTALLED_VERSION_OVERRIDE_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  function saveInstalledVersionOverride(raw) {
    const clean = String(raw || '').trim();
    try {
      if (clean) localStorage.setItem(INSTALLED_VERSION_OVERRIDE_KEY, clean);
      else localStorage.removeItem(INSTALLED_VERSION_OVERRIDE_KEY);
    } catch {}
    return clean;
  }

  function getNativeOrBuildAppVersion() {
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.getAppVersionName === 'function') {
        const nativeVer = String(window.AndroidBridge.getAppVersionName() || '').trim();
        if (nativeVer) return formatVersionLabel(nativeVer);
      }
    } catch {}
    const siteCfg = (window.THRONEARZ_SITE_CONFIG && typeof window.THRONEARZ_SITE_CONFIG === 'object')
      ? window.THRONEARZ_SITE_CONFIG
      : {};
    if (typeof siteCfg.appVersion === 'string' && siteCfg.appVersion.trim()) {
      return formatVersionLabel(siteCfg.appVersion.trim());
    }
    return DEFAULT_INSTALLED_APP_VERSION;
  }

  function resolveInstalledAppVersion() {
    const override = loadInstalledVersionOverride();
    if (override) return formatVersionLabel(override);
    return getNativeOrBuildAppVersion();
  }

  function resolveOfficialSiteUrl() {
    const rel = config?.apkRelease || DEFAULT_CONFIG.apkRelease;
    const relUrl = typeof rel?.officialSiteUrl === 'string' ? rel.officialSiteUrl.trim() : '';
    if (relUrl && isSafeApkUrl(relUrl)) return relUrl;
    const siteCfg = (window.THRONEARZ_SITE_CONFIG && typeof window.THRONEARZ_SITE_CONFIG === 'object')
      ? window.THRONEARZ_SITE_CONFIG
      : {};
    const siteUrl = typeof siteCfg.officialSiteUrl === 'string' ? siteCfg.officialSiteUrl.trim() : '';
    if (siteUrl && isSafeApkUrl(siteUrl)) return siteUrl;
    return DEFAULT_OFFICIAL_SITE_URL;
  }

  function resolveDirectApkActionUrl() {
    const rawApkUrl = resolveAndroidApkUrl();
    if (!isSafeApkUrl(rawApkUrl)) return '';
    if (/^https?:\/\//i.test(rawApkUrl)) return rawApkUrl;
    if (isAndroidAppRuntime()) {
      try {
        return new URL(rawApkUrl, resolveOfficialSiteUrl()).toString();
      } catch {
        return resolveOfficialSiteUrl();
      }
    }
    return rawApkUrl;
  }

  function loadUpdateGraceMap() {
    try {
      const raw = localStorage.getItem(UPDATE_GRACE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveUpdateGraceMap(mapObj) {
    try {
      localStorage.setItem(UPDATE_GRACE_KEY, JSON.stringify(mapObj || {}));
    } catch {}
  }

  function clearSatisfiedGraceLocks(installedVer) {
    const map = loadUpdateGraceMap();
    let changed = false;
    Object.keys(map).forEach((targetKey) => {
      if (compareSemver(installedVer, targetKey) >= 0) {
        delete map[targetKey];
        changed = true;
      }
    });
    if (changed) saveUpdateGraceMap(map);
  }

  function evaluateApkUpdateStatus() {
    const installedVersion = resolveInstalledAppVersion();
    clearSatisfiedGraceLocks(installedVersion);

    const rel = config.apkRelease || DEFAULT_CONFIG.apkRelease;
    const latestVersion = formatVersionLabel(rel.latestVersion || rel.versionLabel || DEFAULT_INSTALLED_APP_VERSION);
    const graceRaw = Number(rel.gracePeriodDays);
    const gracePeriodDays = Number.isFinite(graceRaw) && graceRaw >= 0
      ? Math.min(365, Math.floor(graceRaw))
      : 5;

    if (!isAndroidAppRuntime()) {
      return {
        required: false,
        reason: 'web_runtime',
        installedVersion,
        latestVersion,
        gracePeriodDays,
        remainingDays: null,
        isHardLocked: false,
        showBanner: false
      };
    }

    if (compareSemver(latestVersion, installedVersion) <= 0) {
      return {
        required: false,
        reason: 'up_to_date',
        installedVersion,
        latestVersion,
        gracePeriodDays,
        remainingDays: null,
        isHardLocked: false,
        showBanner: false
      };
    }

    if (!rel.updateEnabled) {
      return {
        required: false,
        reason: 'disabled',
        installedVersion,
        latestVersion,
        gracePeriodDays,
        remainingDays: null,
        isHardLocked: false,
        showBanner: false
      };
    }

    const targetKey = normalizeSemverString(latestVersion);
    const map = loadUpdateGraceMap();
    let firstSeen = Number(map[targetKey]);
    if (!Number.isFinite(firstSeen) || firstSeen <= 0) {
      firstSeen = Date.now();
      map[targetKey] = firstSeen;
      saveUpdateGraceMap(map);
    }

    const DAY_MS = 86400000;
    const remainingMs = (firstSeen + gracePeriodDays * DAY_MS) - Date.now();
    const remainingDays = gracePeriodDays <= 0 || remainingMs <= 0
      ? 0
      : Math.ceil(remainingMs / DAY_MS);
    const isHardLocked = remainingDays <= 0;

    return {
      required: true,
      reason: isHardLocked ? 'locked' : 'grace_active',
      installedVersion,
      latestVersion,
      gracePeriodDays,
      firstSeen,
      remainingDays,
      isHardLocked,
      showBanner: Boolean(rel.showUpdateNotice)
    };
  }

  function syncAdminUpdateStatusUI(statusOverride = null) {
    const status = statusOverride || evaluateApkUpdateStatus();
    const verEl = document.getElementById('cfgInstalledVersionDisplay');
    const badgeEl = document.getElementById('cfgApkCompareStatusBadge');
    const override = loadInstalledVersionOverride();
    if (verEl) {
      verEl.textContent = override ? `${status.installedVersion} (Test)` : status.installedVersion;
    }
    if (!badgeEl) return;
    badgeEl.classList.remove('bg-rose-500/15', 'text-rose-500', 'badge-accent', 'badge-secondary');
    if (status.reason === 'web_runtime') {
      const rel = config.apkRelease || DEFAULT_CONFIG.apkRelease;
      const appUpdatePending = Boolean(rel.updateEnabled) && compareSemver(status.latestVersion, status.installedVersion) > 0;
      badgeEl.classList.add(appUpdatePending ? 'badge-secondary' : 'badge-accent');
      badgeEl.textContent = appUpdatePending
        ? `App-Only Armed (${status.installedVersion} → ${status.latestVersion})`
        : 'Website (App Update Hidden)';
    } else if (!status.required) {
      badgeEl.classList.add('badge-accent');
      badgeEl.textContent = status.reason === 'disabled'
        ? `Notice Off (${status.latestVersion})`
        : `Up to date (${status.installedVersion})`;
    } else if (status.isHardLocked) {
      badgeEl.classList.add('bg-rose-500/15', 'text-rose-500');
      badgeEl.textContent = `Hard Lock Active (${status.installedVersion} < ${status.latestVersion})`;
    } else {
      badgeEl.classList.add('badge-secondary');
      const dayWord = status.remainingDays === 1 ? 'day' : 'days';
      badgeEl.textContent = `Update Active (${status.remainingDays} ${dayWord} left)`;
    }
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
      syncAppUpdateModalAndLock({ allowStartupPopup: false });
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
    syncAppUpdateModalAndLock({ allowStartupPopup: false });
  }

  function openExternalSiteUrl(url, event = null) {
    const cleanUrl = String(url || '').trim();
    if (!isSafeApkUrl(cleanUrl)) return false;
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === 'function') {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      try {
        window.AndroidBridge.openExternalUrl(cleanUrl);
        return true;
      } catch {}
    }
    if (!event) {
      try {
        window.open(cleanUrl, '_blank', 'noopener,noreferrer');
        return true;
      } catch {}
    }
    return true;
  }

  function detectNativeApkInstallerHook() {
    if (window.AndroidBridge && typeof window.AndroidBridge.installApk === 'function') {
      return {
        name: 'AndroidBridge.installApk',
        invoke: (url, meta) => window.AndroidBridge.installApk(url, meta?.filename || 'ThroneArz-File-Change.apk')
      };
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallApk === 'function') {
      return {
        name: 'AndroidBridge.downloadAndInstallApk',
        invoke: (url, meta) => window.AndroidBridge.downloadAndInstallApk(url, meta?.filename || 'ThroneArz-File-Change.apk')
      };
    }
    if (window.AndroidInstaller && typeof window.AndroidInstaller.installApk === 'function') {
      return {
        name: 'AndroidInstaller.installApk',
        invoke: (url, meta) => window.AndroidInstaller.installApk(url, meta?.filename || 'ThroneArz-File-Change.apk')
      };
    }
    const capPlugins = window.Capacitor && window.Capacitor.Plugins;
    if (capPlugins && capPlugins.AppUpdater && typeof capPlugins.AppUpdater.installApk === 'function') {
      return {
        name: 'Capacitor.Plugins.AppUpdater.installApk',
        invoke: (url, meta) => capPlugins.AppUpdater.installApk({
          url,
          version: meta?.version || '',
          filename: meta?.filename || 'ThroneArz-File-Change.apk'
        })
      };
    }
    if (capPlugins && capPlugins.ApkInstaller && typeof capPlugins.ApkInstaller.installApk === 'function') {
      return {
        name: 'Capacitor.Plugins.ApkInstaller.installApk',
        invoke: (url, meta) => capPlugins.ApkInstaller.installApk({
          url,
          version: meta?.version || '',
          filename: meta?.filename || 'ThroneArz-File-Change.apk'
        })
      };
    }
    return null;
  }

  function triggerBrowserApkHandoff(directUrl, filename) {
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === 'function') {
      window.AndroidBridge.openExternalUrl(directUrl);
      return;
    }
    const a = document.createElement('a');
    a.href = directUrl;
    a.download = filename || 'ThroneArz-File-Change.apk';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 400);
  }

  function resetApkUpdateDownloadState({ abortActive = false } = {}) {
    if (abortActive && apkUpdateAbortController) {
      try {
        apkUpdateAbortController.abort();
      } catch {}
      apkUpdateAbortController = null;
    }
    apkUpdateDownloadState = {
      phase: 'idle',
      statusText: '',
      hintText: '',
      percent: null,
      indeterminate: false,
      loadedBytes: 0,
      totalBytes: 0,
      activeRunId: apkUpdateDownloadState.activeRunId + 1
    };
    syncApkUpdateProgressUI();
  }

  function syncApkUpdateProgressUI() {
    const officialUrl = resolveOfficialSiteUrl();
    const state = apkUpdateDownloadState;
    const isLoading = state.phase === 'loading';
    const isIdle = state.phase === 'idle';
    const isError = state.phase === 'error';
    const showFallbackActions = isError || state.phase === 'handoff' || state.phase === 'complete';
    const showTrack = isLoading || state.phase === 'complete';

    const surfaces = [
      {
        btnId: 'appUpdateDirectBtn',
        btnLabelId: 'appUpdateDirectBtnLabel',
        btnSpinnerId: 'appUpdateDirectBtnSpinner',
        btnIconId: 'appUpdateDirectBtnIcon',
        boxId: 'appUpdateProgressBox',
        spinnerId: 'appUpdateProgressSpinner',
        statusId: 'appUpdateProgressStatus',
        percentId: 'appUpdateProgressPercent',
        trackId: 'appUpdateProgressTrack',
        fillId: 'appUpdateProgressFill',
        hintId: 'appUpdateProgressHint',
        actionsId: 'appUpdateErrorActions',
        siteLinkId: 'appUpdateFallbackSiteLink'
      },
      {
        btnId: 'apkNoticeDownloadBtn',
        btnLabelId: 'apkNoticeBtnLabel',
        btnSpinnerId: 'apkNoticeBtnSpinner',
        btnIconId: 'apkNoticeBtnIcon',
        boxId: 'apkNoticeProgressBox',
        spinnerId: 'apkNoticeProgressSpinner',
        statusId: 'apkNoticeProgressStatus',
        percentId: 'apkNoticeProgressPercent',
        trackId: 'apkNoticeProgressTrack',
        fillId: 'apkNoticeProgressFill',
        hintId: 'apkNoticeProgressHint',
        actionsId: 'apkNoticeErrorActions',
        siteLinkId: 'apkNoticeFallbackSiteLink'
      }
    ];

    const btnText = isLoading
      ? (state.percent != null ? `Downloading (${state.percent}%)...` : 'Downloading...')
      : 'Update';

    let percentLabel = '';
    if (isLoading) {
      percentLabel = state.percent != null
        ? `${state.percent}%`
        : (state.loadedBytes > 0 ? formatBytes(state.loadedBytes) : '');
    } else if (state.phase === 'complete') {
      percentLabel = '100%';
    }

    surfaces.forEach((s) => {
      const btn = document.getElementById(s.btnId);
      const btnLabel = document.getElementById(s.btnLabelId);
      const btnSpinner = document.getElementById(s.btnSpinnerId);
      const btnIcon = document.getElementById(s.btnIconId);
      if (btn) {
        btn.disabled = isLoading;
        btn.setAttribute('aria-busy', isLoading ? 'true' : 'false');
      }
      if (btnLabel) btnLabel.textContent = btnText;
      if (btnSpinner) {
        btnSpinner.classList.toggle('hidden', !isLoading);
        btnSpinner.style.display = isLoading ? 'inline-block' : 'none';
      }
      if (btnIcon) {
        btnIcon.classList.toggle('hidden', isLoading);
        btnIcon.style.display = isLoading ? 'none' : 'inline-flex';
      }

      const box = document.getElementById(s.boxId);
      if (box) {
        box.classList.toggle('hidden', isIdle);
        box.style.display = isIdle ? 'none' : (box.id === 'appUpdateProgressBox' ? 'flex' : 'block');
      }

      const spinner = document.getElementById(s.spinnerId);
      if (spinner) {
        spinner.classList.toggle('hidden', !isLoading);
        spinner.style.display = isLoading ? 'inline-block' : 'none';
      }

      const statusEl = document.getElementById(s.statusId);
      if (statusEl) {
        statusEl.textContent = state.statusText || '';
        statusEl.classList.toggle('text-rose-500', isError);
      }

      const percentEl = document.getElementById(s.percentId);
      if (percentEl) percentEl.textContent = percentLabel;

      const track = document.getElementById(s.trackId);
      const fill = document.getElementById(s.fillId);
      if (track) {
        track.classList.toggle('hidden', !showTrack);
        track.style.display = showTrack ? 'block' : 'none';
      }
      if (fill) {
        const indet = isLoading && (state.indeterminate || state.percent == null);
        fill.classList.toggle('is-indeterminate', indet);
        if (state.phase === 'complete') {
          fill.style.width = '100%';
        } else if (!indet && state.percent != null) {
          fill.style.width = `${Math.max(0, Math.min(100, state.percent))}%`;
        } else if (isIdle) {
          fill.style.width = '0%';
        }
      }

      const hintEl = document.getElementById(s.hintId);
      if (hintEl) {
        hintEl.textContent = state.hintText || '';
        hintEl.classList.toggle('hidden', !state.hintText);
        hintEl.style.display = state.hintText ? 'block' : 'none';
      }

      const actionsEl = document.getElementById(s.actionsId);
      if (actionsEl) {
        actionsEl.classList.toggle('hidden', !showFallbackActions);
        actionsEl.style.display = showFallbackActions ? 'flex' : 'none';
      }

      const siteLink = document.getElementById(s.siteLinkId);
      if (siteLink && isSafeApkUrl(officialUrl)) {
        siteLink.setAttribute('href', officialUrl);
      }
    });
  }

  function updateDownloadProgressState(runId, patch) {
    if (runId !== apkUpdateDownloadState.activeRunId) return;
    apkUpdateDownloadState = {
      ...apkUpdateDownloadState,
      ...patch
    };
    syncApkUpdateProgressUI();
  }

  function saveDownloadedApkBlob(blob, filename, fallbackDirectUrl) {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      const maxBridgeBytes = 30 * 1024 * 1024;
      if (blob.size <= maxBridgeBytes) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            try {
              const result = String(reader.result || '');
              const base64 = result.includes(',') ? result.split(',')[1] : result;
              window.AndroidBridge.saveFile(
                base64,
                filename,
                'application/vnd.android.package-archive'
              );
              resolve(true);
            } catch (err) {
              reject(err);
            }
          };
          reader.onerror = () => reject(new Error('Could not save APK file to Downloads.'));
          reader.readAsDataURL(blob);
        });
      }
      if (typeof window.AndroidBridge.openExternalUrl === 'function') {
        window.AndroidBridge.openExternalUrl(fallbackDirectUrl);
        return Promise.resolve(true);
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
    return Promise.resolve(true);
  }

  async function startApkDirectUpdate() {
    if (apkUpdateDownloadState.phase === 'loading') return false;
    const status = evaluateApkUpdateStatus();
    if (!status.required) {
      resetApkUpdateDownloadState();
      return false;
    }

    const runId = apkUpdateDownloadState.activeRunId + 1;
    const rawDirectUrl = resolveDirectApkActionUrl();
    const officialUrl = resolveOfficialSiteUrl();
    const cleanVer = normalizeSemverString(status.latestVersion) || 'latest';
    const apkFilename = `ThroneArz-File-Change-v${cleanVer}.apk`;

    if (!rawDirectUrl || !isSafeApkUrl(rawDirectUrl)) {
      apkUpdateDownloadState = {
        phase: 'error',
        statusText: 'Direct APK download URL is missing.',
        hintText: `Configure a valid Direct APK URL in Admin or open the official site (${officialUrl}).`,
        percent: null,
        indeterminate: false,
        loadedBytes: 0,
        totalBytes: 0,
        activeRunId: runId
      };
      syncApkUpdateProgressUI();
      return false;
    }

    let resolvedDirectUrl = rawDirectUrl;
    try {
      resolvedDirectUrl = new URL(rawDirectUrl, window.location.href).toString();
    } catch {}

    if (navigator.onLine === false) {
      apkUpdateDownloadState = {
        phase: 'error',
        statusText: 'No active internet connection.',
        hintText: 'Connect to Wi-Fi or mobile data, then tap Retry or Open Official Site.',
        percent: null,
        indeterminate: false,
        loadedBytes: 0,
        totalBytes: 0,
        activeRunId: runId
      };
      syncApkUpdateProgressUI();
      return false;
    }

    apkUpdateDownloadState = {
      phase: 'loading',
      statusText: 'Downloading update...',
      hintText: 'Connecting to APK release server...',
      percent: null,
      indeterminate: true,
      loadedBytes: 0,
      totalBytes: 0,
      activeRunId: runId
    };
    syncApkUpdateProgressUI();

    const nativeHook = detectNativeApkInstallerHook();
    if (nativeHook) {
      try {
        await Promise.resolve(nativeHook.invoke(resolvedDirectUrl, {
          version: status.latestVersion,
          filename: apkFilename
        }));
        updateDownloadProgressState(runId, {
          phase: 'complete',
          statusText: 'Android package installer opened',
          hintText: 'Tap Install on Android\'s system installer prompt when it appears (one tap is required — no silent auto-reinstall).',
          percent: 100,
          indeterminate: false
        });
        return true;
      } catch (err) {
        updateDownloadProgressState(runId, {
          phase: 'error',
          statusText: err?.message || 'Installer launch failed.',
          hintText: 'Tap Retry or Open Official Site to download manually.',
          percent: null,
          indeterminate: false
        });
        return false;
      }
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    apkUpdateAbortController = controller;
    let connectTimedOut = false;
    const connectTimer = controller
      ? setTimeout(() => {
        connectTimedOut = true;
        try { controller.abort(); } catch {}
      }, 15000)
      : null;

    try {
      const response = await fetch(resolvedDirectUrl, {
        method: 'GET',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined
      });
      if (connectTimer) clearTimeout(connectTimer);

      if (!response || !response.ok) {
        const httpErr = new Error(`Download failed (HTTP ${response ? response.status : 'error'}).`);
        httpErr.isHttpError = true;
        throw httpErr;
      }

      const contentLengthHeader = response.headers && typeof response.headers.get === 'function'
        ? response.headers.get('content-length')
        : null;
      const totalBytes = Number(contentLengthHeader || 0) || 0;
      let loadedBytes = 0;
      let blob = null;

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const chunks = [];
        let lastUiPaintAt = 0;
        updateDownloadProgressState(runId, {
          phase: 'loading',
          statusText: totalBytes > 0 ? 'Downloading update... 0%' : 'Downloading update...',
          hintText: totalBytes > 0
            ? `0 B of ${formatBytes(totalBytes)}`
            : 'Receiving APK update package...',
          percent: totalBytes > 0 ? 0 : null,
          indeterminate: totalBytes <= 0,
          loadedBytes: 0,
          totalBytes
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (runId !== apkUpdateDownloadState.activeRunId) return false;
          if (value && value.byteLength) {
            chunks.push(value);
            loadedBytes += value.byteLength;
            const now = Date.now();
            if (now - lastUiPaintAt >= 100 || (totalBytes > 0 && loadedBytes >= totalBytes)) {
              lastUiPaintAt = now;
              const pct = totalBytes > 0
                ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
                : null;
              updateDownloadProgressState(runId, {
                phase: 'loading',
                statusText: pct != null
                  ? `Downloading update... ${pct}%`
                  : `Downloading update... ${formatBytes(loadedBytes)}`,
                hintText: totalBytes > 0
                  ? `${formatBytes(loadedBytes)} of ${formatBytes(totalBytes)}`
                  : `Downloaded ${formatBytes(loadedBytes)}...`,
                percent: pct,
                indeterminate: pct == null,
                loadedBytes,
                totalBytes
              });
            }
          }
        }
        blob = new Blob(chunks, { type: 'application/vnd.android.package-archive' });
      } else {
        blob = await response.blob();
        loadedBytes = blob.size || 0;
      }

      if (runId !== apkUpdateDownloadState.activeRunId) return false;
      await saveDownloadedApkBlob(blob, apkFilename, resolvedDirectUrl);

      updateDownloadProgressState(runId, {
        phase: 'complete',
        statusText: `Update APK downloaded (${formatBytes(blob.size || loadedBytes)})`,
        hintText: 'Open the downloaded APK and tap Install once on Android\'s system package installer prompt (Android requires one tap — no silent auto-reinstall).',
        percent: 100,
        indeterminate: false,
        loadedBytes: blob.size || loadedBytes,
        totalBytes: totalBytes || blob.size || loadedBytes
      });
      return true;
    } catch (err) {
      if (connectTimer) clearTimeout(connectTimer);
      if (runId !== apkUpdateDownloadState.activeRunId) return false;

      const isHttpErr = Boolean(err && err.isHttpError);
      const isAbort = Boolean(err && err.name === 'AbortError');
      const errMsg = String(err?.message || '');
      const isCorsOrBlocked = !isHttpErr && !isAbort && navigator.onLine !== false && (
        err instanceof TypeError || /cors|failed to fetch|networkerror|load failed/i.test(errMsg)
      );

      if (isCorsOrBlocked) {
        triggerBrowserApkHandoff(resolvedDirectUrl, apkFilename);
        updateDownloadProgressState(runId, {
          phase: 'handoff',
          statusText: 'Opened APK download in browser',
          hintText: 'Live progress tracking is blocked by this host\'s browser security policy, so the APK was handed to your browser/system downloader. Once downloaded, tap the APK once to run Android\'s installer (no silent auto-reinstall).',
          percent: null,
          indeterminate: false
        });
        return true;
      }

      updateDownloadProgressState(runId, {
        phase: 'error',
        statusText: connectTimedOut
          ? 'Download connection timed out.'
          : (errMsg || 'Could not download the APK update.'),
        hintText: 'Tap Retry to try again, or Open Official Site to download directly.',
        percent: null,
        indeterminate: false
      });
      return false;
    } finally {
      if (apkUpdateAbortController === controller) {
        apkUpdateAbortController = null;
      }
    }
  }

  function syncApkUpdateNoticeUI(statusOverride = null) {
    const noticeBanner = document.getElementById('apkUpdateNoticeBanner');
    if (!noticeBanner) return;

    const status = statusOverride || evaluateApkUpdateStatus();
    const release = config.apkRelease || DEFAULT_CONFIG.apkRelease;
    const officialUrl = resolveOfficialSiteUrl();
    const shouldShow =
      isAndroidAppRuntime() &&
      status.required &&
      status.showBanner &&
      (!apkNoticeDismissed || status.isHardLocked) &&
      !activeToolId;

    noticeBanner.classList.toggle('hidden', !shouldShow);
    if (!shouldShow) return;

    const verEl = document.getElementById('apkNoticeVersionBadge');
    const titleEl = document.getElementById('apkNoticeTitle');
    const notesEl = document.getElementById('apkNoticeNotes');
    const dismissBtn = document.getElementById('apkNoticeDismissBtn');
    const officialBtn = document.getElementById('apkNoticeOfficialBtn');
    const fallbackSite = document.getElementById('apkNoticeFallbackSiteLink');

    if (verEl) verEl.textContent = status.latestVersion;
    if (titleEl) titleEl.textContent = release.noticeTitle || 'New Update Available';
    if (notesEl) {
      const countdownNote = status.isHardLocked
        ? 'Update required to continue.'
        : `${status.remainingDays} ${status.remainingDays === 1 ? 'day' : 'days'} left to update.`;
      const baseNotes = (release.releaseNotes || '').trim();
      notesEl.textContent = baseNotes ? `${baseNotes} (${countdownNote})` : countdownNote;
      notesEl.classList.toggle('hidden', !notesEl.textContent);
    }
    if (dismissBtn) {
      dismissBtn.classList.toggle('hidden', Boolean(status.isHardLocked));
    }
    if (officialBtn && isSafeApkUrl(officialUrl)) {
      officialBtn.setAttribute('href', officialUrl);
    }
    if (fallbackSite && isSafeApkUrl(officialUrl)) {
      fallbackSite.setAttribute('href', officialUrl);
    }
  }

  function bindAppUpdateModalEvents(modal) {
    if (!modal || modal.dataset.updateEventsBound === '1') return;
    modal.dataset.updateEventsBound = '1';

    ['appUpdateDirectBtn', 'appUpdateRetryBtn'].forEach((btnId) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        startApkDirectUpdate();
      });
    });

    ['appUpdateOfficialBtn', 'appUpdateFallbackSiteLink'].forEach((linkId) => {
      document.getElementById(linkId)?.addEventListener('click', (e) => {
        openExternalSiteUrl(resolveOfficialSiteUrl(), e);
      });
    });

    document.getElementById('appUpdateCloseBtn')?.addEventListener('click', () => {
      if (isUpdateHardLocked) return;
      updateModalDismissedThisSession = true;
      setAppUpdateModalVisible(false);
    });

    modal.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'appUpdateModal' && !isUpdateHardLocked) {
        updateModalDismissedThisSession = true;
        setAppUpdateModalVisible(false);
      }
    });
  }

  function ensureAppUpdateModalMounted() {
    if (typeof document === 'undefined') return null;
    let modal = null;
    if (window.UpdateNoticeModalPortal && typeof window.UpdateNoticeModalPortal.ensureMounted === 'function') {
      modal = window.UpdateNoticeModalPortal.ensureMounted();
    } else {
      modal = document.getElementById('appUpdateModal');
      const target = document.body || document.documentElement;
      if (modal && target && modal.parentNode !== target) {
        target.appendChild(modal);
      }
    }
    if (modal) bindAppUpdateModalEvents(modal);
    return modal;
  }

  function setAppUpdateModalVisible(visible) {
    const isVisible = Boolean(visible);
    const modal = isVisible ? ensureAppUpdateModalMounted() : document.getElementById('appUpdateModal');
    if (modal) {
      modal.classList.toggle('hidden', !isVisible);
      modal.style.display = isVisible ? 'flex' : 'none';
      modal.setAttribute('aria-hidden', isVisible ? 'false' : 'true');
    }
    if (typeof document !== 'undefined') {
      if (document.documentElement) {
        document.documentElement.classList.toggle('modal-scroll-lock', isVisible);
        document.documentElement.style.overflow = isVisible ? 'hidden' : '';
      }
      if (document.body) {
        document.body.classList.toggle('modal-scroll-lock', isVisible);
        document.body.style.overflow = isVisible ? 'hidden' : '';
      }
    }
  }

  function syncAppUpdateModalAndLock({ allowStartupPopup = false } = {}) {
    const modal = ensureAppUpdateModalMounted();
    const status = evaluateApkUpdateStatus();
    syncApkUpdateNoticeUI(status);
    syncAdminUpdateStatusUI(status);
    syncApkUpdateProgressUI();

    if (!modal) {
      isUpdateHardLocked = isAndroidAppRuntime() && status.required && status.isHardLocked;
      setAppUpdateModalVisible(false);
      return status;
    }

    if (!isAndroidAppRuntime() || !status.required) {
      isUpdateHardLocked = false;
      setAppUpdateModalVisible(false);
      if (apkUpdateDownloadState.phase !== 'idle') {
        resetApkUpdateDownloadState({ abortActive: true });
      }
      if (!isOfflineLocked && (isOfflineAllowed() || isOnlineVerified)) {
        setAppRegionsLocked(false);
      }
      return status;
    }

    const release = config.apkRelease || DEFAULT_CONFIG.apkRelease;
    const officialUrl = resolveOfficialSiteUrl();

    const typeBadge = document.getElementById('appUpdateTypeBadge');
    const verPairBadge = document.getElementById('appUpdateVersionPairBadge');
    const titleEl = document.getElementById('appUpdateModalTitle');
    const notesEl = document.getElementById('appUpdateModalNotes');
    const countdownBox = document.getElementById('appUpdateCountdownBox');
    const countdownText = document.getElementById('appUpdateCountdownText');
    const directBtn = document.getElementById('appUpdateDirectBtn');
    const officialBtn = document.getElementById('appUpdateOfficialBtn');
    const fallbackSite = document.getElementById('appUpdateFallbackSiteLink');
    const closeBtn = document.getElementById('appUpdateCloseBtn');

    if (verPairBadge) verPairBadge.textContent = `${status.installedVersion} → ${status.latestVersion}`;
    if (titleEl) titleEl.textContent = release.noticeTitle || 'New Update Available';
    if (notesEl) {
      notesEl.textContent = release.releaseNotes || 'A newer version of ThroneArz File Change is ready with new tools, fixes, and security improvements.';
    }

    if (directBtn) {
      directBtn.classList.remove('hidden');
      directBtn.style.display = 'inline-flex';
    }
    if (officialBtn && isSafeApkUrl(officialUrl)) {
      officialBtn.setAttribute('href', officialUrl);
    }
    if (fallbackSite && isSafeApkUrl(officialUrl)) {
      fallbackSite.setAttribute('href', officialUrl);
    }

    const adminDrawerEl = document.getElementById('adminDrawerBackdrop');
    const isAdminDrawerOpen = isAdminUnlocked && adminDrawerEl && !adminDrawerEl.classList.contains('hidden');

    if (status.isHardLocked) {
      isUpdateHardLocked = true;
      if (typeBadge) {
        typeBadge.textContent = 'Update Required';
        typeBadge.classList.remove('badge-accent');
        typeBadge.classList.add('bg-rose-500/15', 'text-rose-500');
        typeBadge.style.backgroundColor = 'rgba(244, 63, 94, 0.15)';
        typeBadge.style.color = '#f43f5e';
      }
      if (countdownBox) {
        countdownBox.style.borderColor = 'rgba(244, 63, 94, 0.35)';
        countdownBox.style.color = '#f43f5e';
        countdownBox.classList.add('text-rose-500');
      }
      if (countdownText) {
        countdownText.textContent = status.gracePeriodDays === 0
          ? `Mandatory update required (${status.latestVersion}) before using tools.`
          : `Grace period expired — update to ${status.latestVersion} to unlock all tools.`;
      }
      if (closeBtn) {
        closeBtn.classList.add('hidden');
        closeBtn.style.display = 'none';
        closeBtn.disabled = true;
        closeBtn.setAttribute('aria-hidden', 'true');
      }

      if (!isAdminDrawerOpen) {
        setAppRegionsLocked(true);
        setAppUpdateModalVisible(true);
      } else {
        setAppUpdateModalVisible(false);
      }
      return status;
    }

    // Grace period active (remainingDays > 0)
    isUpdateHardLocked = false;
    if (typeBadge) {
      typeBadge.textContent = 'Update Available';
      typeBadge.classList.remove('bg-rose-500/15', 'text-rose-500');
      typeBadge.classList.add('badge-accent');
      typeBadge.style.backgroundColor = '';
      typeBadge.style.color = '';
    }
    if (countdownBox) {
      countdownBox.style.borderColor = 'var(--color-border)';
      countdownBox.style.color = '';
      countdownBox.classList.remove('text-rose-500');
    }
    if (countdownText) {
      const dayWord = status.remainingDays === 1 ? 'day' : 'days';
      countdownText.textContent = `${status.remainingDays} ${dayWord} left to update before app lock`;
    }
    if (closeBtn) {
      closeBtn.classList.remove('hidden');
      closeBtn.style.display = 'inline-flex';
      closeBtn.disabled = false;
      closeBtn.removeAttribute('aria-hidden');
    }
    if (!isOfflineLocked && (isOfflineAllowed() || isOnlineVerified)) {
      setAppRegionsLocked(false);
    }

    const canShowStartupPopup =
      allowStartupPopup &&
      !updateModalShownThisSession &&
      !updateModalDismissedThisSession &&
      !activeToolId &&
      !isAdminDrawerOpen &&
      !isOfflineLocked;

    if (canShowStartupPopup) {
      updateModalShownThisSession = true;
      setAppUpdateModalVisible(true);
    } else if (updateModalDismissedThisSession) {
      setAppUpdateModalVisible(false);
    }

    return status;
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

  function reconcileToolOrder(rawOrder) {
    const validSet = new Set(DEFAULT_TOOL_ORDER);
    const seen = new Set();
    const result = [];
    if (Array.isArray(rawOrder)) {
      rawOrder.forEach((id) => {
        if (typeof id === 'string' && validSet.has(id) && !seen.has(id)) {
          seen.add(id);
          result.push(id);
        }
      });
    }
    DEFAULT_TOOL_ORDER.forEach((id) => {
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    });
    return result;
  }

  function reconcileToolBadges(rawBadges) {
    const validSet = new Set(DEFAULT_TOOL_ORDER);
    const out = {};
    if (rawBadges && typeof rawBadges === 'object') {
      Object.keys(rawBadges).forEach((id) => {
        if (!validSet.has(id)) return;
        const val = rawBadges[id];
        if (val === 'New' || val === 'Popular') {
          out[id] = val;
        }
      });
    }
    return out;
  }

  function reconcilePinnedTools(rawPinned) {
    const validSet = new Set(DEFAULT_TOOL_ORDER);
    const out = [];
    if (Array.isArray(rawPinned)) {
      rawPinned.forEach((id) => {
        if (typeof id === 'string' && validSet.has(id) && !out.includes(id) && out.length < 4) {
          out.push(id);
        }
      });
    }
    return out;
  }

  function reconcilePromoManager(rawPromo) {
    const def = DEFAULT_CONFIG.promoManager;
    if (!rawPromo || typeof rawPromo !== 'object') return structuredCloneCompat(def);
    const rawBanners = Array.isArray(rawPromo.banners) ? rawPromo.banners : [];
    const banners = rawBanners
      .filter((b) => b && typeof b === 'object')
      .map((b) => ({
        badge: typeof b.badge === 'string' ? b.badge.trim() : DEFAULT_PROMO_BANNER.badge,
        title: typeof b.title === 'string' ? b.title.trim() : DEFAULT_PROMO_BANNER.title,
        subtitle: typeof b.subtitle === 'string' ? b.subtitle.trim() : '',
        imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl.trim() : '',
        buttonText: typeof b.buttonText === 'string' ? b.buttonText.trim() : 'Learn More',
        targetUrl: typeof b.targetUrl === 'string' ? b.targetUrl.trim() : DEFAULT_PROMO_BANNER.targetUrl
      }));
    if (banners.length === 0) banners.push({ ...DEFAULT_PROMO_BANNER });
    const rot = Number(rawPromo.rotateIntervalSec);
    return {
      visible: rawPromo.visible !== false,
      useCustomBanners: Boolean(rawPromo.useCustomBanners),
      rotateIntervalSec: Number.isFinite(rot) && rot >= 0 && rot <= 120 ? rot : def.rotateIntervalSec,
      banners
    };
  }

  function reconcileApkRelease(rawApk) {
    const def = DEFAULT_CONFIG.apkRelease;
    if (!rawApk || typeof rawApk !== 'object') return { ...def };
    const rawVer = (typeof rawApk.latestVersion === 'string' && rawApk.latestVersion.trim())
      ? rawApk.latestVersion.trim()
      : (typeof rawApk.versionLabel === 'string' && rawApk.versionLabel.trim())
        ? rawApk.versionLabel.trim()
        : def.latestVersion;
    const latestVersion = formatVersionLabel(rawVer);
    const hasUpdateEnabled = typeof rawApk.updateEnabled === 'boolean';
    const hasShowNotice = typeof rawApk.showUpdateNotice === 'boolean';
    const showNotice = hasShowNotice ? Boolean(rawApk.showUpdateNotice) : def.showUpdateNotice;
    const hasReleaseDetails = Boolean(
      (typeof rawApk.latestVersion === 'string' && rawApk.latestVersion.trim()) ||
      (typeof rawApk.apkUrl === 'string' && rawApk.apkUrl.trim()) ||
      (typeof rawApk.downloadUrl === 'string' && rawApk.downloadUrl.trim()) ||
      (typeof rawApk.releaseNotes === 'string' && rawApk.releaseNotes.trim())
    );
    const updateEnabled = hasUpdateEnabled
      ? Boolean(rawApk.updateEnabled)
      : (hasShowNotice ? Boolean(rawApk.showUpdateNotice) : hasReleaseDetails);
    const graceRaw = Number(rawApk.gracePeriodDays);
    const gracePeriodDays = Number.isFinite(graceRaw) && graceRaw >= 0
      ? Math.min(365, Math.floor(graceRaw))
      : def.gracePeriodDays;
    const rawApkUrl = typeof rawApk.apkUrl === 'string' ? rawApk.apkUrl.trim() : '';
    const rawDownloadUrl = typeof rawApk.downloadUrl === 'string' ? rawApk.downloadUrl.trim() : '';
    const rawOfficial = typeof rawApk.officialSiteUrl === 'string' ? rawApk.officialSiteUrl.trim() : '';
    const officialSiteUrl = (rawOfficial && isSafeApkUrl(rawOfficial))
      ? rawOfficial
      : (rawDownloadUrl && !/\.apk(?:[?#]|$)/i.test(rawDownloadUrl) && isSafeApkUrl(rawDownloadUrl))
        ? rawDownloadUrl
        : def.officialSiteUrl;
    return {
      latestVersion,
      versionLabel: latestVersion,
      apkUrl: (rawApkUrl && isSafeApkUrl(rawApkUrl)) ? rawApkUrl : '',
      downloadUrl: (rawDownloadUrl && isSafeApkUrl(rawDownloadUrl)) ? rawDownloadUrl : '',
      noticeTitle: typeof rawApk.noticeTitle === 'string' && rawApk.noticeTitle.trim()
        ? rawApk.noticeTitle.trim()
        : def.noticeTitle,
      releaseNotes: typeof rawApk.releaseNotes === 'string'
        ? rawApk.releaseNotes.trim()
        : def.releaseNotes,
      updateEnabled,
      showUpdateNotice: showNotice,
      gracePeriodDays,
      officialSiteUrl
    };
  }

  function normalizeImportedConfig(parsed, savedMode = null, savedNetMode = null) {
    const base = structuredCloneCompat(DEFAULT_CONFIG);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return base;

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
      },
      toolOrder: reconcileToolOrder(parsed.toolOrder),
      toolBadges: parsed.toolBadges ? reconcileToolBadges(parsed.toolBadges) : { ...base.toolBadges },
      pinnedTools: reconcilePinnedTools(parsed.pinnedTools),
      promoManager: reconcilePromoManager(parsed.promoManager),
      apkRelease: reconcileApkRelease(parsed.apkRelease)
    };

    const activePalette = resolvedMode === 'dark' ? merged.savedDarkColors : merged.savedLightColors;
    merged.bgColor = activePalette.bgColor;
    merged.surfaceColor = activePalette.surfaceColor;
    merged.textColor = activePalette.textColor;
    merged.borderRadius = Math.min(28, Math.max(4, Number(merged.borderRadius) || base.borderRadius));

    const resolvedTopApk =
      (typeof merged.androidApkUrl === 'string' && merged.androidApkUrl.trim())
        ? merged.androidApkUrl.trim()
        : (merged.apkRelease.apkUrl || (merged.apkRelease.downloadUrl && /\.apk(?:[?#]|$)/i.test(merged.apkRelease.downloadUrl) ? merged.apkRelease.downloadUrl : '') || '');
    merged.androidApkUrl = resolvedTopApk && isSafeApkUrl(resolvedTopApk) ? resolvedTopApk : null;

    if (typeof merged.logoUrl === 'string' && /^(javascript|vbscript):/i.test(merged.logoUrl.trim())) {
      merged.logoUrl = '';
    }
    if (merged.appName === LEGACY_APP_NAME || typeof merged.appName !== 'string' || !merged.appName.trim()) {
      merged.appName = base.appName;
    }
    if (merged.footerText === LEGACY_FOOTER_TEXT || merged.footerText === 'Video to MP3 Audio' || typeof merged.footerText !== 'string') {
      merged.footerText = base.footerText;
    }

    return merged;
  }

  const RECOGNIZED_CONFIG_KEYS = [
    'appName',
    'tagline',
    'heroTitle',
    'heroSubtitle',
    'footerText',
    'logoUrl',
    'androidApkUrl',
    'apkUrl',
    'downloadUrl',
    'themeMode',
    'networkMode',
    'primaryColor',
    'secondaryColor',
    'bgColor',
    'surfaceColor',
    'textColor',
    'savedLightColors',
    'savedDarkColors',
    'fontFamily',
    'borderRadius',
    'shadowLevel',
    'enabledTools',
    'toolOrder',
    'toolBadges',
    'pinnedTools',
    'promoManager',
    'apkRelease',
    'latestVersion',
    'updateEnabled',
    'showUpdateNotice',
    'gracePeriodDays',
    'noticeTitle',
    'releaseNotes',
    'officialSiteUrl'
  ];

  function extractValidatedRemoteConfig(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Remote config JSON must be an object.');
    }
    const rawConfig = parsed.config && typeof parsed.config === 'object' && !Array.isArray(parsed.config)
      ? parsed.config
      : parsed;

    const hasRecognizedKey = RECOGNIZED_CONFIG_KEYS.some((key) => Object.prototype.hasOwnProperty.call(rawConfig, key));
    if (!hasRecognizedKey) {
      throw new Error('Remote JSON does not contain valid ThroneArz config fields.');
    }

    const sanitized = { ...rawConfig };
    const mergedApkRel = (sanitized.apkRelease && typeof sanitized.apkRelease === 'object')
      ? { ...sanitized.apkRelease }
      : {};

    if (sanitized.latestVersion !== undefined && mergedApkRel.latestVersion === undefined) {
      mergedApkRel.latestVersion = sanitized.latestVersion;
    }
    if (sanitized.updateEnabled !== undefined && mergedApkRel.updateEnabled === undefined) {
      mergedApkRel.updateEnabled = sanitized.updateEnabled;
    }
    if (sanitized.showUpdateNotice !== undefined && mergedApkRel.showUpdateNotice === undefined) {
      mergedApkRel.showUpdateNotice = sanitized.showUpdateNotice;
    }
    if (sanitized.gracePeriodDays !== undefined && mergedApkRel.gracePeriodDays === undefined) {
      mergedApkRel.gracePeriodDays = sanitized.gracePeriodDays;
    }
    if (sanitized.noticeTitle !== undefined && mergedApkRel.noticeTitle === undefined) {
      mergedApkRel.noticeTitle = sanitized.noticeTitle;
    }
    if (sanitized.releaseNotes !== undefined && mergedApkRel.releaseNotes === undefined) {
      mergedApkRel.releaseNotes = sanitized.releaseNotes;
    }
    if (sanitized.officialSiteUrl !== undefined && mergedApkRel.officialSiteUrl === undefined) {
      mergedApkRel.officialSiteUrl = sanitized.officialSiteUrl;
    }
    if (sanitized.apkUrl !== undefined && mergedApkRel.apkUrl === undefined) {
      mergedApkRel.apkUrl = sanitized.apkUrl;
    }
    if (sanitized.downloadUrl !== undefined && mergedApkRel.downloadUrl === undefined) {
      mergedApkRel.downloadUrl = sanitized.downloadUrl;
    }
    sanitized.apkRelease = mergedApkRel;

    if (!sanitized.androidApkUrl) {
      const candidateApk =
        (typeof mergedApkRel.apkUrl === 'string' && mergedApkRel.apkUrl.trim())
          ? mergedApkRel.apkUrl.trim()
          : (typeof sanitized.apkUrl === 'string' && sanitized.apkUrl.trim())
            ? sanitized.apkUrl.trim()
            : (typeof mergedApkRel.downloadUrl === 'string' && mergedApkRel.downloadUrl.trim())
              ? mergedApkRel.downloadUrl.trim()
              : (typeof sanitized.downloadUrl === 'string' && sanitized.downloadUrl.trim())
                ? sanitized.downloadUrl.trim()
                : '';
      if (candidateApk && isSafeApkUrl(candidateApk)) {
        sanitized.androidApkUrl = candidateApk;
      }
    }

    delete sanitized.latestVersion;
    delete sanitized.updateEnabled;
    delete sanitized.showUpdateNotice;
    delete sanitized.gracePeriodDays;
    delete sanitized.noticeTitle;
    delete sanitized.releaseNotes;
    delete sanitized.officialSiteUrl;
    delete sanitized.apkUrl;
    delete sanitized.downloadUrl;
    delete sanitized.adminCreds;
    delete sanitized.password;
    delete sanitized.pass;
    delete sanitized.adminId;
    delete sanitized.adminPassword;
    delete sanitized.verificationCode;
    delete sanitized.ownerText;
    delete sanitized.copyrightText;
    delete sanitized.remoteConfigUrl;

    const savedMode = (() => {
      try {
        return localStorage.getItem(THEME_MODE_KEY);
      } catch {
        return null;
      }
    })();
    const savedNetMode = (() => {
      try {
        return localStorage.getItem(NETWORK_MODE_KEY);
      } catch {
        return null;
      }
    })();
    return normalizeImportedConfig(sanitized, savedMode, savedNetMode);
  }

  function getDefaultRemoteConfigUrl() {
    const siteCfg = (window.THRONEARZ_SITE_CONFIG && typeof window.THRONEARZ_SITE_CONFIG === 'object')
      ? window.THRONEARZ_SITE_CONFIG
      : {};
    const fromSite = typeof siteCfg.remoteConfigUrl === 'string' ? siteCfg.remoteConfigUrl.trim() : '';
    return fromSite || String(DEFAULT_REMOTE_CONFIG_URL || '').trim();
  }

  function loadRemoteSyncMeta() {
    const fallback = {
      hasOverride: false,
      overrideUrl: '',
      lastSyncedAt: null,
      lastStatus: 'idle',
      lastMessage: '',
      lastSyncedUrl: ''
    };
    try {
      const raw = localStorage.getItem(REMOTE_SYNC_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
      return {
        hasOverride: Boolean(parsed.hasOverride),
        overrideUrl: typeof parsed.overrideUrl === 'string' ? parsed.overrideUrl.trim() : '',
        lastSyncedAt: Number.isFinite(Number(parsed.lastSyncedAt)) ? Number(parsed.lastSyncedAt) : null,
        lastStatus: parsed.lastStatus === 'success' || parsed.lastStatus === 'error' ? parsed.lastStatus : 'idle',
        lastMessage: typeof parsed.lastMessage === 'string' ? parsed.lastMessage : '',
        lastSyncedUrl: typeof parsed.lastSyncedUrl === 'string' ? parsed.lastSyncedUrl : ''
      };
    } catch {
      return fallback;
    }
  }

  function saveRemoteSyncMeta(patch) {
    const next = {
      ...loadRemoteSyncMeta(),
      ...(patch || {})
    };
    try {
      localStorage.setItem(REMOTE_SYNC_KEY, JSON.stringify(next));
      return next;
    } catch {
      return next;
    }
  }

  function resolveRemoteConfigUrl() {
    const meta = loadRemoteSyncMeta();
    if (meta.hasOverride) {
      return (meta.overrideUrl || '').trim();
    }
    return getDefaultRemoteConfigUrl();
  }

  function isValidRemoteConfigUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return false;
    if (/^(javascript|data|vbscript):/i.test(val)) return false;
    try {
      const parsed = new URL(val, window.location.href);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function formatSyncTimestamp(ts) {
    if (!ts || !Number.isFinite(ts)) return '';
    try {
      return new Date(ts).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return new Date(ts).toISOString();
    }
  }

  function renderRemoteSyncStatusUI() {
    const statusEl = document.getElementById('cfgRemoteSyncStatus');
    if (!statusEl) return;
    const meta = loadRemoteSyncMeta();
    const activeUrl = resolveRemoteConfigUrl();
    const timeLabel = meta.lastSyncedAt ? formatSyncTimestamp(meta.lastSyncedAt) : '';

    statusEl.classList.remove('text-emerald-600', 'text-rose-600');
    if (meta.lastStatus === 'success') {
      statusEl.classList.add('text-emerald-600');
      statusEl.style.color = '';
      statusEl.textContent = timeLabel
        ? `Last synced: ${timeLabel}${meta.lastMessage ? ` — ${meta.lastMessage}` : ''}`
        : (meta.lastMessage || 'Synced live config successfully.');
      return;
    }

    if (meta.lastStatus === 'error') {
      statusEl.classList.add('text-rose-600');
      statusEl.style.color = '';
      const suffix = timeLabel ? ` (last good sync: ${timeLabel})` : '';
      statusEl.textContent = `${meta.lastMessage || 'Sync failed — using cached config.'}${suffix}`;
      return;
    }

    statusEl.style.color = 'var(--color-muted)';
    if (!activeUrl) {
      statusEl.textContent = 'Not configured — using local config.';
    } else if (timeLabel) {
      statusEl.textContent = `Ready • Last synced: ${timeLabel}`;
    } else {
      statusEl.textContent = 'Configured — auto-sync runs on startup when online.';
    }
  }

  async function syncRemoteConfig({ manual = false, urlOverride = null, minIntervalMs = 0 } = {}) {
    if (pendingRemoteConfigSync) return pendingRemoteConfigSync;

    if (!manual && minIntervalMs > 0 && lastRemoteSyncAttemptAt > 0 && (Date.now() - lastRemoteSyncAttemptAt) < minIntervalMs) {
      return { ok: false, reason: 'throttled' };
    }

    const targetUrl = typeof urlOverride === 'string'
      ? urlOverride.trim()
      : resolveRemoteConfigUrl();

    if (!targetUrl) {
      if (manual) {
        saveRemoteSyncMeta({
          lastStatus: 'error',
          lastMessage: 'No Remote Config URL configured.'
        });
        renderRemoteSyncStatusUI();
        showToast('Enter a Remote Config JSON URL first.', 'error');
      }
      return { ok: false, reason: 'empty_url' };
    }

    if (!isValidRemoteConfigUrl(targetUrl)) {
      if (manual) {
        saveRemoteSyncMeta({
          lastStatus: 'error',
          lastMessage: 'Invalid URL. Use an https:// or http:// JSON URL.'
        });
        renderRemoteSyncStatusUI();
        showToast('Invalid Remote Config URL.', 'error');
      }
      return { ok: false, reason: 'invalid_url' };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      config = loadConfig();
      if (manual) {
        saveRemoteSyncMeta({
          lastStatus: 'error',
          lastMessage: 'Offline — kept cached config safely.'
        });
        renderRemoteSyncStatusUI();
        showToast('Device is offline. Using cached config.', 'info');
      }
      return { ok: false, reason: 'offline' };
    }

    lastRemoteSyncAttemptAt = Date.now();
    pendingRemoteConfigSync = (async () => {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      let timer = null;
      try {
        const reqUrl = new URL(targetUrl, window.location.href);
        reqUrl.searchParams.set('_ts', String(Date.now()));

        const fetchPromise = fetch(reqUrl.toString(), {
          method: 'GET',
          cache: 'no-store',
          signal: controller ? controller.signal : undefined
        });

        const timeoutPromise = new Promise((_, reject) => {
          timer = setTimeout(() => {
            try {
              if (controller) controller.abort();
            } catch {}
            const timeoutErr = new Error('Remote config request timed out.');
            timeoutErr.name = 'AbortError';
            reject(timeoutErr);
          }, REMOTE_CONFIG_TIMEOUT_MS);
        });

        const response = await Promise.race([fetchPromise, timeoutPromise]);
        if (!response || !response.ok) {
          throw new Error(`HTTP ${response ? response.status : 'error'}`);
        }
        const text = await response.text();
        const trimmed = String(text || '').trim();
        if (!trimmed || trimmed.startsWith('<')) {
          throw new Error('Response is not JSON');
        }
        const parsed = JSON.parse(trimmed);
        const nextConfig = extractValidatedRemoteConfig(parsed);

        const prevVer = formatVersionLabel(config?.apkRelease?.latestVersion || '');
        const nextVer = formatVersionLabel(nextConfig?.apkRelease?.latestVersion || '');
        if (nextVer && nextVer !== prevVer) {
          updateModalShownThisSession = false;
          updateModalDismissedThisSession = false;
          apkNoticeDismissed = false;
        }

        config = nextConfig;
        saveConfig();
        applyConfigToDOM();
        if (isOfflineAllowed()) {
          unlockOnlineGate();
        } else {
          verifyOnlineConnection({ silent: true });
        }
        remoteConfigSyncedThisSession = true;
        syncAppUpdateModalAndLock({ allowStartupPopup: true });

        saveRemoteSyncMeta({
          lastSyncedAt: Date.now(),
          lastStatus: 'success',
          lastMessage: 'Applied live remote config.',
          lastSyncedUrl: targetUrl
        });
        if (isAdminUnlocked) {
          syncAdminDrawerInputs();
        } else {
          renderRemoteSyncStatusUI();
        }
        if (manual) {
          showToast('Remote config synced and applied!', 'success');
        }
        return { ok: true };
      } catch (err) {
        // Immediately fall back to last saved localStorage config on fetch failure or 5s timeout
        config = loadConfig();
        applyConfigToDOM();
        syncAppUpdateModalAndLock({ allowStartupPopup: startupSyncSettled });

        const errMsg = err && err.name === 'AbortError'
          ? 'Request timed out (5s) — using cached config.'
          : `${err?.message || 'Fetch/JSON error'} — using cached config.`;
        if (manual || loadRemoteSyncMeta().lastStatus !== 'idle') {
          saveRemoteSyncMeta({
            lastStatus: 'error',
            lastMessage: errMsg
          });
        }
        renderRemoteSyncStatusUI();
        if (manual) {
          showToast(`Sync failed: ${err?.message || 'Keeping cached config'}`, 'error');
        }
        return { ok: false, reason: 'fetch_or_parse_failed', error: errMsg };
      } finally {
        if (timer) clearTimeout(timer);
        pendingRemoteConfigSync = null;
      }
    })();

    return pendingRemoteConfigSync;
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
      return normalizeImportedConfig(parsed, savedMode, savedNetMode);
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
    renderPromoFromManager();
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

  function getOrderedToolsMeta() {
    const map = new Map(DEFAULT_TOOLS_META.map((t) => [t.id, t]));
    const order = reconcileToolOrder(config.toolOrder);
    return order.map((id) => map.get(id)).filter(Boolean);
  }

  function renderToolCardHtml(t, { isPinnedCard = false } = {}) {
    const badge = config.toolBadges && config.toolBadges[t.id];
    const badgeHtml = badge === 'New'
      ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-emerald-500/15 text-emerald-500">New</span>'
      : badge === 'Popular'
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide bg-amber-500/15 text-amber-500">Popular</span>'
        : '';

    return `
      <article class="app-surface tool-card ${isPinnedCard ? 'p-4' : 'p-5'} flex flex-col justify-between gap-3.5" data-tool-id="${t.id}" tabindex="0" role="button">
        <div class="space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="w-11 h-11 rounded-xl flex items-center justify-center shrink-0" style="background: ${t.color}1a; color: ${t.color};">
              <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">${t.iconSvg}</svg>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap justify-end">
              ${badgeHtml}
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold" style="background: ${t.color}18; color: ${t.color};">${t.categoryLabel}</span>
            </div>
          </div>
          <div>
            <h3 class="${isPinnedCard ? 'text-sm' : 'text-base'} font-bold leading-snug">${t.title}</h3>
            <p class="text-xs mt-1 leading-relaxed ${isPinnedCard ? 'line-clamp-2' : ''}" style="color: var(--color-muted);">${t.desc}</p>
          </div>
        </div>
        <div class="flex items-center justify-between pt-2 border-t text-xs font-bold" style="border-color: var(--color-border); color: var(--color-primary);">
          <span>Open Tool</span>
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </article>
    `;
  }

  function bindToolCardsClick(containerEl) {
    if (!containerEl) return;
    containerEl.querySelectorAll('[data-tool-id]').forEach((card) => {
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

  function renderToolsGrid() {
    const grid = document.getElementById('toolsGrid');
    const emptyState = document.getElementById('emptyToolsState');
    const pinnedSection = document.getElementById('pinnedToolsSection');
    const pinnedGrid = document.getElementById('pinnedToolsGrid');
    const q = searchQuery.trim().toLowerCase();

    const orderedTools = getOrderedToolsMeta();
    const visibleTools = orderedTools.filter((t) => {
      if (config.enabledTools[t.id] === false) return false;
      if (activeCategory !== 'all' && t.category !== activeCategory) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.desc.toLowerCase().includes(q) && !t.categoryLabel.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (pinnedSection && pinnedGrid) {
      const pinnedIds = Array.isArray(config.pinnedTools) ? config.pinnedTools : [];
      const pinnedList = pinnedIds
        .map((id) => visibleTools.find((t) => t.id === id))
        .filter(Boolean);
      if (pinnedList.length > 0 && activeCategory === 'all' && !q) {
        pinnedSection.classList.remove('hidden');
        pinnedGrid.innerHTML = pinnedList.map((t) => renderToolCardHtml(t, { isPinnedCard: true })).join('');
        bindToolCardsClick(pinnedGrid);
      } else {
        pinnedGrid.innerHTML = '';
        pinnedSection.classList.add('hidden');
      }
    }

    if (visibleTools.length === 0) {
      grid.innerHTML = '';
      emptyState.classList.remove('hidden');
      return;
    }

    emptyState.classList.add('hidden');
    grid.innerHTML = visibleTools.map((t) => renderToolCardHtml(t)).join('');
    bindToolCardsClick(grid);
  }

  async function openTool(toolId) {
    if (isUpdateHardLocked) {
      syncAppUpdateModalAndLock({ allowStartupPopup: true });
      return;
    }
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
    syncApkUpdateNoticeUI();
    renderPromoFromManager();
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
    syncAppUpdateModalAndLock({ allowStartupPopup: false });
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

  function syncPromoAdminFields() {
    const promo = config.promoManager || DEFAULT_CONFIG.promoManager;
    const banners = Array.isArray(promo.banners) && promo.banners.length ? promo.banners : [{ ...DEFAULT_PROMO_BANNER }];
    if (adminSelectedBannerIdx >= banners.length) adminSelectedBannerIdx = banners.length - 1;
    if (adminSelectedBannerIdx < 0) adminSelectedBannerIdx = 0;

    const visCb = document.getElementById('cfgBannerVisible');
    const customCb = document.getElementById('cfgBannerUseCustom');
    const rotInput = document.getElementById('cfgBannerRotateSec');
    const selectEl = document.getElementById('cfgBannerSelect');
    const delBtn = document.getElementById('cfgBannerDeleteBtn');

    if (visCb) visCb.checked = promo.visible !== false;
    if (customCb) customCb.checked = Boolean(promo.useCustomBanners);
    if (rotInput) rotInput.value = String(promo.rotateIntervalSec ?? 6);
    if (selectEl) {
      selectEl.innerHTML = banners.map((b, i) => (
        `<option value="${i}">Banner ${i + 1}: ${escapeHtml((b.title || 'Untitled').slice(0, 28))}</option>`
      )).join('');
      selectEl.value = String(adminSelectedBannerIdx);
    }
    if (delBtn) delBtn.disabled = banners.length <= 1;

    const cur = banners[adminSelectedBannerIdx] || banners[0];
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    setVal('cfgBannerBadge', cur.badge);
    setVal('cfgBannerTitle', cur.title);
    setVal('cfgBannerSubtitle', cur.subtitle);
    setVal('cfgBannerImageUrl', cur.imageUrl);
    setVal('cfgBannerButtonText', cur.buttonText);
    setVal('cfgBannerTargetUrl', cur.targetUrl);
  }

  function renderAdminToolsList() {
    const listEl = document.getElementById('cfgToolsToggleList');
    if (!listEl) return;
    const ordered = getOrderedToolsMeta();
    const pinned = Array.isArray(config.pinnedTools) ? config.pinnedTools : [];

    listEl.innerHTML = ordered.map((t, idx) => {
      const checked = config.enabledTools[t.id] !== false;
      const isPinned = pinned.includes(t.id);
      const badge = (config.toolBadges && config.toolBadges[t.id]) || '';
      return `
        <div class="p-2.5 rounded-xl border space-y-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="flex items-center justify-between gap-2">
            <label class="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
              <input type="checkbox" data-toggle-tool="${t.id}" ${checked ? 'checked' : ''} class="w-4 h-4 accent-indigo-600 rounded shrink-0" />
              <span class="text-xs font-bold truncate">${escapeHtml(t.title)}</span>
            </label>
            <button type="button" data-pin-tool="${t.id}" title="${isPinned ? 'Unpin Quick Tool' : 'Pin to Quick Access (max 4)'}" aria-label="Pin ${escapeHtml(t.title)}" class="px-2 py-1 rounded-lg border text-xs font-extrabold transition shrink-0" style="border-color: var(--color-border); ${isPinned ? 'background-color: var(--color-primary); color: #ffffff; border-color: var(--color-primary);' : 'background-color: var(--color-surface); color: var(--color-muted);'}">&#9733;</button>
          </div>
          <div class="flex items-center justify-between gap-2">
            <select data-badge-tool="${t.id}" aria-label="Badge for ${escapeHtml(t.title)}" class="app-input px-2 py-1 text-[11px] font-semibold">
              <option value="" ${badge === '' ? 'selected' : ''}>Badge: None</option>
              <option value="New" ${badge === 'New' ? 'selected' : ''}>Badge: New</option>
              <option value="Popular" ${badge === 'Popular' ? 'selected' : ''}>Badge: Popular</option>
            </select>
            <div class="flex items-center gap-1 shrink-0">
              <button type="button" data-move-tool="${t.id}" data-dir="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Move up" class="px-2 py-1 rounded-lg border text-[11px] font-bold disabled:opacity-35" style="border-color: var(--color-border); background-color: var(--color-surface);">&uarr;</button>
              <button type="button" data-move-tool="${t.id}" data-dir="1" ${idx === ordered.length - 1 ? 'disabled' : ''} aria-label="Move down" class="px-2 py-1 rounded-lg border text-[11px] font-bold disabled:opacity-35" style="border-color: var(--color-border); background-color: var(--color-surface);">&darr;</button>
            </div>
          </div>
        </div>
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

    listEl.querySelectorAll('[data-pin-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isAdminUnlocked) return;
        const id = btn.getAttribute('data-pin-tool');
        const next = Array.isArray(config.pinnedTools) ? [...config.pinnedTools] : [];
        const existingIdx = next.indexOf(id);
        if (existingIdx !== -1) {
          next.splice(existingIdx, 1);
        } else {
          if (next.length >= 4) {
            showToast('Maximum 4 Quick Pin tools allowed. Unpin one first.', 'info');
            return;
          }
          next.push(id);
        }
        config.pinnedTools = next;
        saveConfig();
        renderToolsGrid();
        renderAdminToolsList();
      });
    });

    listEl.querySelectorAll('[data-badge-tool]').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        if (!isAdminUnlocked) return;
        const id = e.target.getAttribute('data-badge-tool');
        const val = e.target.value;
        config.toolBadges = config.toolBadges || {};
        if (val === 'New' || val === 'Popular') {
          config.toolBadges[id] = val;
        } else {
          delete config.toolBadges[id];
        }
        saveConfig();
        renderToolsGrid();
      });
    });

    listEl.querySelectorAll('[data-move-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isAdminUnlocked) return;
        const id = btn.getAttribute('data-move-tool');
        const dir = Number(btn.getAttribute('data-dir'));
        const order = reconcileToolOrder(config.toolOrder);
        const i = order.indexOf(id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= order.length) return;
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
        config.toolOrder = order;
        saveConfig();
        renderToolsGrid();
        renderAdminToolsList();
      });
    });
  }

  function syncAdminDrawerInputs() {
    document.getElementById('cfgAppName').value = config.appName;
    document.getElementById('cfgTagline').value = config.tagline;
    document.getElementById('cfgHeroTitle').value = config.heroTitle;
    document.getElementById('cfgHeroSubtitle').value = config.heroSubtitle;
    document.getElementById('cfgFooterText').value = config.footerText;
    const apkUrlInput = document.getElementById('cfgAndroidApkUrl');
    if (apkUrlInput) apkUrlInput.value = resolveAndroidApkUrl();

    const rel = config.apkRelease || DEFAULT_CONFIG.apkRelease;
    const updateEnabledEl = document.getElementById('cfgApkUpdateEnabled');
    const showNoticeEl = document.getElementById('cfgShowUpdateNotice');
    const officialUrlInput = document.getElementById('cfgApkOfficialSiteUrl');
    const verInput = document.getElementById('cfgApkVersion');
    const graceInput = document.getElementById('cfgApkGraceDays');
    const noticeTitleInput = document.getElementById('cfgApkNoticeTitle');
    const notesInput = document.getElementById('cfgApkNotes');
    const testVerInput = document.getElementById('cfgTestInstalledVersion');

    if (updateEnabledEl) updateEnabledEl.checked = Boolean(rel.updateEnabled);
    if (showNoticeEl) showNoticeEl.checked = Boolean(rel.showUpdateNotice);
    if (officialUrlInput) officialUrlInput.value = rel.officialSiteUrl || DEFAULT_OFFICIAL_SITE_URL;
    if (verInput) verInput.value = rel.latestVersion || rel.versionLabel || '';
    if (graceInput) graceInput.value = String(rel.gracePeriodDays ?? 5);
    if (noticeTitleInput) noticeTitleInput.value = rel.noticeTitle || '';
    if (notesInput) notesInput.value = rel.releaseNotes || '';
    if (testVerInput) testVerInput.value = loadInstalledVersionOverride();
    syncAdminUpdateStatusUI();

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
    syncPromoAdminFields();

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

    const remoteUrlInput = document.getElementById('cfgRemoteConfigUrl');
    if (remoteUrlInput) remoteUrlInput.value = resolveRemoteConfigUrl();
    renderRemoteSyncStatusUI();

    renderAdminToolsList();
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

    const bindApkRelField = (elId, key, kind = 'text') => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener(kind === 'bool' ? 'change' : 'input', (e) => {
        if (!isAdminUnlocked) return;
        config.apkRelease = config.apkRelease || { ...DEFAULT_CONFIG.apkRelease };
        if (kind === 'bool') {
          config.apkRelease[key] = Boolean(e.target.checked);
          if (e.target.checked) apkNoticeDismissed = false;
        } else if (kind === 'num') {
          const parsedNum = Number(e.target.value);
          config.apkRelease[key] = Number.isFinite(parsedNum) && parsedNum >= 0
            ? Math.min(365, Math.floor(parsedNum))
            : 0;
        } else {
          config.apkRelease[key] = e.target.value;
          if (key === 'latestVersion') {
            config.apkRelease.versionLabel = e.target.value;
          }
        }
        saveConfig();
        syncAppUpdateModalAndLock({ allowStartupPopup: false });
      });
    };
    bindApkRelField('cfgApkUpdateEnabled', 'updateEnabled', 'bool');
    bindApkRelField('cfgShowUpdateNotice', 'showUpdateNotice', 'bool');
    bindApkRelField('cfgApkOfficialSiteUrl', 'officialSiteUrl');
    bindApkRelField('cfgApkVersion', 'latestVersion');
    bindApkRelField('cfgApkGraceDays', 'gracePeriodDays', 'num');
    bindApkRelField('cfgApkNoticeTitle', 'noticeTitle');
    bindApkRelField('cfgApkNotes', 'releaseNotes');

    document.getElementById('cfgTestInstalledVersion')?.addEventListener('input', (e) => {
      if (!isAdminUnlocked) return;
      saveInstalledVersionOverride(e.target.value);
      syncAppUpdateModalAndLock({ allowStartupPopup: false });
    });

    document.getElementById('cfgTestInstalledVersionClearBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      saveInstalledVersionOverride('');
      const inputEl = document.getElementById('cfgTestInstalledVersion');
      if (inputEl) inputEl.value = '';
      syncAppUpdateModalAndLock({ allowStartupPopup: false });
      showToast('Cleared test version override.', 'info');
    });

    document.getElementById('apkNoticeDismissBtn')?.addEventListener('click', () => {
      if (isUpdateHardLocked) return;
      apkNoticeDismissed = true;
      syncApkUpdateNoticeUI();
    });

    ensureAppUpdateModalMounted();

    [
      'apkNoticeDownloadBtn',
      'apkNoticeRetryBtn'
    ].forEach((btnId) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        startApkDirectUpdate();
      });
    });

    [
      'apkNoticeOfficialBtn',
      'apkNoticeFallbackSiteLink'
    ].forEach((linkId) => {
      document.getElementById(linkId)?.addEventListener('click', (e) => {
        openExternalSiteUrl(resolveOfficialSiteUrl(), e);
      });
    });

    const bindPromoToggle = (elId, key, isNum = false) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener(isNum ? 'input' : 'change', (e) => {
        if (!isAdminUnlocked) return;
        config.promoManager = config.promoManager || structuredCloneCompat(DEFAULT_CONFIG.promoManager);
        config.promoManager[key] = isNum
          ? Math.max(0, Math.min(120, Number(e.target.value) || 0))
          : Boolean(e.target.checked);
        saveConfig();
        renderPromoFromManager();
      });
    };
    bindPromoToggle('cfgBannerVisible', 'visible', false);
    bindPromoToggle('cfgBannerUseCustom', 'useCustomBanners', false);
    bindPromoToggle('cfgBannerRotateSec', 'rotateIntervalSec', true);

    document.getElementById('cfgBannerSelect')?.addEventListener('change', (e) => {
      adminSelectedBannerIdx = Number(e.target.value) || 0;
      promoSlideIndex = adminSelectedBannerIdx;
      syncPromoAdminFields();
      if (config.promoManager?.useCustomBanners) renderPromoFromManager();
    });

    document.getElementById('cfgBannerAddBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      config.promoManager = config.promoManager || structuredCloneCompat(DEFAULT_CONFIG.promoManager);
      config.promoManager.banners = config.promoManager.banners || [];
      config.promoManager.banners.push({
        badge: 'Promo',
        title: `New Promo Banner ${config.promoManager.banners.length + 1}`,
        subtitle: 'Custom promotional highlight for visitors',
        imageUrl: '',
        buttonText: 'Explore',
        targetUrl: 'https://example.com'
      });
      adminSelectedBannerIdx = config.promoManager.banners.length - 1;
      promoSlideIndex = adminSelectedBannerIdx;
      config.promoManager.useCustomBanners = true;
      saveConfig();
      syncPromoAdminFields();
      renderPromoFromManager();
      showToast('Added new promo banner.', 'success');
    });

    document.getElementById('cfgBannerDeleteBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      const banners = config.promoManager?.banners;
      if (!banners || banners.length <= 1) {
        showToast('At least one banner slot is required.', 'info');
        return;
      }
      banners.splice(adminSelectedBannerIdx, 1);
      adminSelectedBannerIdx = Math.max(0, adminSelectedBannerIdx - 1);
      promoSlideIndex = adminSelectedBannerIdx;
      saveConfig();
      syncPromoAdminFields();
      renderPromoFromManager();
      showToast('Banner deleted.', 'info');
    });

    const bindBannerField = (elId, key) => {
      const el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener('input', (e) => {
        if (!isAdminUnlocked) return;
        config.promoManager = config.promoManager || structuredCloneCompat(DEFAULT_CONFIG.promoManager);
        if (!config.promoManager.banners?.length) config.promoManager.banners = [{ ...DEFAULT_PROMO_BANNER }];
        const target = config.promoManager.banners[adminSelectedBannerIdx] || config.promoManager.banners[0];
        target[key] = e.target.value;
        if (key === 'title') {
          const selOpt = document.getElementById('cfgBannerSelect')?.options?.[adminSelectedBannerIdx];
          if (selOpt) selOpt.textContent = `Banner ${adminSelectedBannerIdx + 1}: ${(e.target.value || 'Untitled').slice(0, 28)}`;
        }
        saveConfig();
        if (config.promoManager.useCustomBanners) {
          promoSlideIndex = adminSelectedBannerIdx;
          renderPromoFromManager();
        }
      });
    };
    bindBannerField('cfgBannerBadge', 'badge');
    bindBannerField('cfgBannerTitle', 'title');
    bindBannerField('cfgBannerSubtitle', 'subtitle');
    bindBannerField('cfgBannerImageUrl', 'imageUrl');
    bindBannerField('cfgBannerButtonText', 'buttonText');
    bindBannerField('cfgBannerTargetUrl', 'targetUrl');

    document.getElementById('cfgToolsResetOrderBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      config.toolOrder = [...DEFAULT_TOOL_ORDER];
      saveConfig();
      renderToolsGrid();
      renderAdminToolsList();
      showToast('Tool display order reset.', 'info');
    });

    document.getElementById('cfgExportJsonBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      const exportPayload = {
        schema: 'thronearz-config-v2',
        exportedAt: new Date().toISOString(),
        config: structuredCloneCompat(config)
      };
      const jsonText = JSON.stringify(exportPayload, null, 2);
      const blob = new Blob([jsonText], { type: 'application/json' });
      const fileName = `thronearz-config-${new Date().toISOString().slice(0, 10)}.json`;
      if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
        const reader = new FileReader();
        reader.onloadend = () => {
          const res = String(reader.result || '');
          const b64 = res.includes(',') ? res.split(',')[1] : res;
          window.AndroidBridge.saveFile(b64, fileName, 'application/json');
        };
        reader.readAsDataURL(blob);
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          a.remove();
          URL.revokeObjectURL(url);
        }, 1000);
        showToast('Exported config JSON.', 'success');
      }
    });

    document.getElementById('cfgImportJsonBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      document.getElementById('cfgImportJsonInput')?.click();
    });

    document.getElementById('cfgImportJsonInput')?.addEventListener('change', async (e) => {
      if (!isAdminUnlocked) return;
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const rawConfig = parsed && typeof parsed === 'object' && parsed.config && typeof parsed.config === 'object'
          ? parsed.config
          : parsed;
        if (!rawConfig || typeof rawConfig !== 'object' || Array.isArray(rawConfig)) {
          throw new Error('Invalid config JSON structure.');
        }
        delete rawConfig.adminCreds;
        delete rawConfig.password;
        delete rawConfig.pass;
        config = normalizeImportedConfig(rawConfig);
        saveConfig();
        applyConfigToDOM();
        syncAdminDrawerInputs();
        showToast('Imported config JSON successfully.', 'success');
      } catch (err) {
        showToast(`Import failed: ${err?.message || 'Invalid JSON file'}`, 'error');
      }
    });

    document.getElementById('cfgSaveRemoteUrlBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      const input = document.getElementById('cfgRemoteConfigUrl');
      const nextUrl = (input?.value || '').trim();
      if (nextUrl && !isValidRemoteConfigUrl(nextUrl)) {
        saveRemoteSyncMeta({
          lastStatus: 'error',
          lastMessage: 'Invalid URL. Enter an https:// or http:// URL.'
        });
        renderRemoteSyncStatusUI();
        showToast('Enter a valid https:// or http:// config URL.', 'error');
        input?.focus();
        return;
      }
      saveRemoteSyncMeta({
        hasOverride: true,
        overrideUrl: nextUrl,
        lastStatus: 'idle',
        lastMessage: ''
      });
      renderRemoteSyncStatusUI();
      showToast(nextUrl ? 'Remote config URL saved.' : 'Remote config URL cleared.', 'success');
    });

    document.getElementById('cfgResetRemoteUrlBtn')?.addEventListener('click', () => {
      if (!isAdminUnlocked) return;
      saveRemoteSyncMeta({
        hasOverride: false,
        overrideUrl: '',
        lastStatus: 'idle',
        lastMessage: ''
      });
      const defUrl = getDefaultRemoteConfigUrl();
      const input = document.getElementById('cfgRemoteConfigUrl');
      if (input) input.value = defUrl;
      renderRemoteSyncStatusUI();
      showToast(defUrl ? 'Restored default remote config URL.' : 'Cleared custom remote URL.', 'info');
    });

    const triggerManualRemoteSyncFromAdmin = async (btnEl) => {
      if (!isAdminUnlocked) return;
      const input = document.getElementById('cfgRemoteConfigUrl');
      const typedUrl = (input?.value || '').trim();
      const currentResolved = resolveRemoteConfigUrl();

      if (typedUrl && !isValidRemoteConfigUrl(typedUrl)) {
        saveRemoteSyncMeta({
          lastStatus: 'error',
          lastMessage: 'Invalid URL. Enter an https:// or http:// URL.'
        });
        renderRemoteSyncStatusUI();
        showToast('Enter a valid https:// or http:// config URL.', 'error');
        input?.focus();
        return;
      }

      if (typedUrl !== currentResolved) {
        saveRemoteSyncMeta({
          hasOverride: true,
          overrideUrl: typedUrl
        });
      }

      const prevLabel = btnEl ? btnEl.textContent : 'Sync Now';
      if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = 'Syncing...';
      }
      try {
        await syncRemoteConfig({ manual: true, urlOverride: typedUrl });
      } finally {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.textContent = prevLabel || 'Sync Now';
        }
      }
    };

    document.getElementById('cfgSyncNowBtn')?.addEventListener('click', () => {
      triggerManualRemoteSyncFromAdmin(document.getElementById('cfgSyncNowBtn'));
    });

    document.getElementById('cfgApkSyncNowBtn')?.addEventListener('click', () => {
      triggerManualRemoteSyncFromAdmin(document.getElementById('cfgApkSyncNowBtn'));
    });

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
      apkNoticeDismissed = false;
      adminSelectedBannerIdx = 0;
      promoSlideIndex = 0;
      saveConfig();
      saveWebAiConfig({ endpoint: '', apiKey: '', model: '' });
      saveRemoteSyncMeta({ hasOverride: false, overrideUrl: '', lastStatus: 'idle', lastMessage: '' });
      saveInstalledVersionOverride('');
      saveUpdateGraceMap({});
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
    setAppRegionsLocked(isUpdateHardLocked);

    const overlay = document.getElementById('offlineGateOverlay');
    if (overlay) overlay.classList.add('hidden');

    if (navigator.onLine) {
      loadRemoteAdConfig();
    }
    if (startupSyncSettled) {
      syncAppUpdateModalAndLock({ allowStartupPopup: true });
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

  function clearPromoRotationTimer() {
    if (promoRotateTimer) {
      clearInterval(promoRotateTimer);
      promoRotateTimer = null;
    }
  }

  function renderPromoNavControls(totalBanners) {
    const navBar = document.getElementById('promoNavBar');
    const dotsEl = document.getElementById('promoDots');
    if (!navBar || !dotsEl) return;

    if (totalBanners <= 1) {
      navBar.classList.add('hidden');
      dotsEl.innerHTML = '';
      return;
    }

    navBar.classList.remove('hidden');
    dotsEl.innerHTML = Array.from({ length: totalBanners }, (_, idx) => {
      const active = idx === promoSlideIndex;
      return `<button type="button" data-promo-dot="${idx}" aria-label="Show banner ${idx + 1}" class="h-2 rounded-full transition-all" style="width: ${active ? '18px' : '8px'}; background-color: ${active ? 'var(--color-primary)' : 'var(--color-border)'};"></button>`;
    }).join('');

    dotsEl.querySelectorAll('[data-promo-dot]').forEach((dot) => {
      dot.addEventListener('click', (e) => {
        e.stopPropagation();
        promoSlideIndex = Number(dot.getAttribute('data-promo-dot')) || 0;
        renderPromoFromManager();
      });
    });
  }

  function renderPromoFromManager() {
    bindRemoteAdEvents();
    clearPromoRotationTimer();
    const promo = config.promoManager || DEFAULT_CONFIG.promoManager;
    const bannerEl = document.getElementById('remoteAdBanner');

    if (promo.visible === false) {
      if (bannerEl) bannerEl.classList.add('hidden');
      const adVideo = document.getElementById('remoteAdVideo');
      if (adVideo && !adVideo.paused) {
        try { adVideo.pause(); } catch {}
      }
      renderPromoNavControls(0);
      return;
    }

    if (promo.useCustomBanners && Array.isArray(promo.banners) && promo.banners.length > 0) {
      if (promoSlideIndex >= promo.banners.length) promoSlideIndex = 0;
      const b = promo.banners[promoSlideIndex] || promo.banners[0];
      renderRemoteAd({
        enabled: true,
        type: 'image',
        imageUrl: b.imageUrl || FALLBACK_AD.imageUrl,
        fallbackImage: FALLBACK_AD.fallbackImage,
        videoUrl: '',
        posterUrl: '',
        title: b.title || FALLBACK_AD.title,
        subtitle: b.subtitle ?? '',
        buttonText: b.buttonText || 'Learn More',
        targetUrl: sanitizeExternalAdUrl(b.targetUrl),
        badge: b.badge || 'Sponsored'
      });
      renderPromoNavControls(promo.banners.length);

      const sec = Number(promo.rotateIntervalSec);
      if (promo.banners.length > 1 && Number.isFinite(sec) && sec > 0) {
        promoRotateTimer = setInterval(() => {
          if (activeToolId || document.hidden) return;
          promoSlideIndex = (promoSlideIndex + 1) % promo.banners.length;
          renderPromoFromManager();
        }, sec * 1000);
      }
      return;
    }

    renderPromoNavControls(0);
    if (remoteAdLoadedOnce) {
      renderRemoteAd(currentAdState);
    } else {
      loadRemoteAdConfig();
    }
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

    const promoVisible = config.promoManager?.visible !== false;
    if (!promoVisible || currentAdState.enabled === false || activeToolId) {
      bannerEl.classList.add('hidden');
      if (videoEl && !videoEl.paused) {
        try { videoEl.pause(); } catch {}
      }
      if (!promoVisible || currentAdState.enabled === false) return;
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
    const prevBtn = document.getElementById('promoPrevBtn');
    const nextBtn = document.getElementById('promoNextBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const banners = config.promoManager?.banners || [];
        if (banners.length <= 1) return;
        promoSlideIndex = (promoSlideIndex - 1 + banners.length) % banners.length;
        renderPromoFromManager();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const banners = config.promoManager?.banners || [];
        if (banners.length <= 1) return;
        promoSlideIndex = (promoSlideIndex + 1) % banners.length;
        renderPromoFromManager();
      });
    }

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
    if (config.promoManager?.visible === false) {
      document.getElementById('remoteAdBanner')?.classList.add('hidden');
      return;
    }
    if (config.promoManager?.useCustomBanners) {
      return;
    }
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
        if (!config.promoManager?.useCustomBanners) {
          renderRemoteAd(normalized);
        }
      } catch {
        // Only fall back to default MANSOORI VLOG ad if fetching ad.json fails completely
        if (!remoteAdLoadedOnce && !config.promoManager?.useCustomBanners) {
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
    const updateModal = document.getElementById('appUpdateModal');
    if (updateModal && !updateModal.classList.contains('hidden')) {
      if (isUpdateHardLocked) {
        return 'exit';
      }
      updateModalDismissedThisSession = true;
      setAppUpdateModalVisible(false);
      return 'handled';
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
    isAndroidAppRuntime,
    isPdfWorkerDisabled: () => isAndroidAppRuntime(),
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
    readFileAsDataURL,
    startApkDirectUpdate,
    resetApkUpdateDownloadState,
    getApkUpdateDownloadState: () => ({ ...apkUpdateDownloadState }),
    openOfficialSiteDownload: () => openExternalSiteUrl(resolveOfficialSiteUrl()),
    syncRemoteConfigNow: (opts) => syncRemoteConfig({ manual: true, ...(opts || {}) })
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

    const handleForegroundResync = () => {
      verifyOnlineConnection({ silent: true });
      loadRemoteAdConfig();
      syncRemoteConfig({ manual: false, minIntervalMs: AUTO_REMOTE_SYNC_RESUME_THROTTLE_MS });
    };

    window.addEventListener('offline', () => {
      if (isOfflineAllowed()) {
        unlockOnlineGate();
        return;
      }
      lockOfflineGate('Internet connection lost. Waiting for network...');
    });
    window.addEventListener('online', () => {
      verifyOnlineConnection({ showCheckingUI: true });
      syncRemoteConfig({ manual: false, minIntervalMs: 3000 });
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        handleForegroundResync();
      }
    });
    document.addEventListener('resume', handleForegroundResync);
    window.addEventListener('focus', handleForegroundResync);
    window.onNativeAppResume = handleForegroundResync;
    try {
      const capApp = window.Capacitor?.Plugins?.App;
      if (capApp && typeof capApp.addListener === 'function') {
        capApp.addListener('appStateChange', (state) => {
          if (state && state.isActive) {
            handleForegroundResync();
          }
        });
      }
    } catch {}
    setInterval(() => {
      if (!document.hidden) verifyOnlineConnection({ silent: true });
    }, 15000);
    setInterval(() => {
      if (!document.hidden && navigator.onLine !== false) {
        syncRemoteConfig({ manual: false, minIntervalMs: AUTO_REMOTE_SYNC_INTERVAL_MS });
      }
    }, AUTO_REMOTE_SYNC_INTERVAL_MS);

    bindAdminEvents();
    saveConfig();
    applyConfigToDOM();
    syncRemoteConfig({ manual: false }).finally(() => {
      startupSyncSettled = true;
      syncAppUpdateModalAndLock({ allowStartupPopup: true });
    });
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
