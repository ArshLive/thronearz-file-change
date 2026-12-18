(() => {
  const {
    registerTool,
    showToast,
    escapeHtml,
    setupDropzone,
    downloadBlob
  } = window.AppCore;

  const Engine = window.CvStudioEngine;
  const Ai = window.CvAiAssistant;
  const DRAFT_STORAGE_KEY = 'thronearz_cv_studio_draft_v1';

  const ACCENT_PRESETS = [
    { name: 'Indigo', hex: '#4f46e5' },
    { name: 'Cyan', hex: '#0891b2' },
    { name: 'Emerald', hex: '#0f766e' },
    { name: 'Amber', hex: '#b45309' },
    { name: 'Rose', hex: '#be123c' },
    { name: 'Slate', hex: '#1e293b' }
  ];

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return Engine.createSampleResumeData();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.personal) {
        return Engine.createSampleResumeData();
      }
      const def = Engine.createBlankResumeData();
      return {
        ...def,
        ...parsed,
        personal: { ...def.personal, ...(parsed.personal || {}) },
        experiences: Array.isArray(parsed.experiences) && parsed.experiences.length ? parsed.experiences : def.experiences,
        education: Array.isArray(parsed.education) && parsed.education.length ? parsed.education : def.education,
        projects: Array.isArray(parsed.projects) ? parsed.projects : [],
        settings: { ...def.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return Engine.createSampleResumeData();
    }
  }

  function saveDraft(data) {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  function replaceInResumeData(data, original, replacement) {
    let changed = false;
    const swap = (val) => {
      if (typeof val !== 'string' || !val) return val;
      if (val.includes(original)) {
        changed = true;
        return val.split(original).join(replacement);
      }
      const ciRe = new RegExp(original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      if (ciRe.test(val)) {
        changed = true;
        return val.replace(ciRe, replacement);
      }
      return val;
    };

    Object.keys(data.personal || {}).forEach((k) => {
      if (k === 'photoDataUrl' || k === 'showPhoto' || k === 'photoShape') return;
      data.personal[k] = swap(data.personal[k]);
    });
    (data.experiences || []).forEach((e) => {
      e.role = swap(e.role);
      e.company = swap(e.company);
      e.bullets = swap(e.bullets);
    });
    (data.projects || []).forEach((pr) => {
      pr.name = swap(pr.name);
      pr.description = swap(pr.description);
    });
    (data.education || []).forEach((ed) => {
      ed.degree = swap(ed.degree);
      ed.school = swap(ed.school);
      ed.details = swap(ed.details);
    });
    data.skills = swap(data.skills);
    data.certifications = swap(data.certifications);
    data.languages = swap(data.languages);
    return changed;
  }

  function replaceInEditorEl(editorEl, original, replacement) {
    if (!editorEl) return false;
    const walker = document.createTreeWalker(editorEl, NodeFilter.SHOW_TEXT, null);
    let node;
    let changed = false;
    const ciRe = new RegExp(original.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    while ((node = walker.nextNode())) {
      const txt = node.nodeValue || '';
      if (txt.includes(original)) {
        node.nodeValue = txt.split(original).join(replacement);
        changed = true;
      } else if (ciRe.test(txt)) {
        node.nodeValue = txt.replace(ciRe, replacement);
        changed = true;
      }
    }
    if (!changed) {
      const plain = editorEl.innerText || '';
      if (plain.includes(original)) {
        editorEl.innerHTML = Engine.extractedTextToEditorHtml(plain.split(original).join(replacement));
        changed = true;
      }
    }
    return changed;
  }

  function getEditorPlainText(editorEl) {
    if (!editorEl) return '';
    return String(editorEl.innerText || editorEl.textContent || '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function sanitizeFilenameBase(name, fallback = 'ThroneArz-Resume') {
    const clean = String(name || '').trim().replace(/[^\w\- ]+/g, '').replace(/\s+/g, '-');
    return clean || fallback;
  }

  function renderPhotoThumb(photoDataUrl, shape) {
    const radiusClass = shape === 'circle' ? 'rounded-full' : shape === 'passport' ? 'rounded-lg' : 'rounded-xl';
    const dimClass = shape === 'passport' ? 'w-16 h-20' : 'w-20 h-20';
    if (!photoDataUrl) {
      return `
        <div class="${dimClass} ${radiusClass} border-2 border-dashed flex flex-col items-center justify-center shrink-0 text-[10px] font-bold text-center px-1" style="border-color: var(--color-border); color: var(--color-muted); background-color: var(--color-bg);">
          <span class="text-lg" aria-hidden="true">🪪</span>
          <span>No Photo</span>
        </div>
      `;
    }
    return `
      <div class="${dimClass} ${radiusClass} border-2 overflow-hidden shrink-0" style="border-color: var(--color-primary); background-color: var(--color-bg);">
        <img src="${photoDataUrl}" alt="Profile preview" class="w-full h-full object-cover block">
      </div>
    `;
  }

  registerTool('cv-resume-studio', (container) => {
    if (!Engine || !Ai) {
      container.innerHTML = '<div class="p-4 text-sm text-rose-500">CV Studio modules failed to load. Please refresh the page.</div>';
      return;
    }

    let resumeData = loadDraft();
    let activeMode = 'builder'; // 'builder' | 'scanner' | 'enhancer'
    let builderStep = 0; // 0..3
    let enhanceSource = 'builder'; // 'builder' | 'scanner'
    let a4ZoomFactor = 0; // 0 = auto fit width
    let scanA4ZoomFactor = 0;
    let showScanA4Preview = false;
    let targetRoleFocus = resumeData.personal?.jobTitle || '';
    let yearsExpHint = '';
    let lastScanResult = null;
    let isBusy = false;

    // Optional separate photo config for Scanned/Word mode (defaults to linking builder photo if available)
    let scannerPhoto = {
      useBuilderPhoto: true,
      customDataUrl: '',
      showPhoto: true,
      photoShape: 'passport'
    };

    container.innerHTML = `
      <div class="space-y-4">
        <!-- AI & Mode Status Strip -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="flex items-center gap-2 min-w-0">
            <span id="cvAiStatusDot" class="w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500"></span>
            <span id="cvAiStatusLabel" class="text-xs font-bold truncate">Checking AI mode...</span>
          </div>
          <span class="text-[11px] font-semibold" style="color: var(--color-muted);">Client-Side A4 PDF &amp; Word Studio</span>
        </div>

        <!-- Studio Mode Switcher -->
        <div class="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border" style="border-color: var(--color-border); background-color: var(--color-bg);" role="tablist" aria-label="CV Studio Modes">
          <button type="button" data-cv-mode="builder" role="tab" class="cv-mode-btn min-h-[46px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5">
            <span aria-hidden="true">📝</span><span class="truncate">Guided Builder</span>
          </button>
          <button type="button" data-cv-mode="scanner" role="tab" class="cv-mode-btn min-h-[46px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5">
            <span aria-hidden="true">📷</span><span class="truncate">Scanner &amp; Word</span>
          </button>
          <button type="button" data-cv-mode="enhancer" role="tab" class="cv-mode-btn min-h-[46px] px-2 py-2 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5">
            <span aria-hidden="true">✨</span><span class="truncate">Check &amp; Improve</span>
          </button>
        </div>

        <!-- MODE 1: GUIDED CV BUILDER -->
        <section id="cvModeBuilder" class="space-y-4">
          <!-- Top Layout & Action Bar -->
          <div class="p-3.5 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="cvLoadSampleBtn" class="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition hover:opacity-90" style="border-color: var(--color-border); background-color: var(--color-surface);">
                  Load Sample CV
                </button>
                <button type="button" id="cvStartBlankBtn" class="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold transition hover:opacity-90" style="border-color: var(--color-border); background-color: var(--color-surface);">
                  Start Blank
                </button>
              </div>
              <div id="cvFitBadge" class="px-3 py-1.5 rounded-xl text-xs font-bold badge-accent">
                1-Page Fit
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label for="cvPageLengthSel" class="block text-[11px] font-bold uppercase tracking-wider mb-1" style="color: var(--color-muted);">Page Length</label>
                <select id="cvPageLengthSel" class="app-input w-full px-3 py-2 text-xs sm:text-sm font-semibold min-h-[44px]">
                  <option value="1page">1 Page (Compact Standard)</option>
                  <option value="2pages">2 Pages (Detailed CV)</option>
                  <option value="autofit">Auto Fit</option>
                </select>
              </div>
              <div>
                <label for="cvTemplateSel" class="block text-[11px] font-bold uppercase tracking-wider mb-1" style="color: var(--color-muted);">Template Style</label>
                <select id="cvTemplateSel" class="app-input w-full px-3 py-2 text-xs sm:text-sm font-semibold min-h-[44px]">
                  <option value="modern">Modern Clean</option>
                  <option value="classic">Classic ATS</option>
                  <option value="compact">Compact Executive</option>
                </select>
              </div>
              <div>
                <span class="block text-[11px] font-bold uppercase tracking-wider mb-1" style="color: var(--color-muted);">Accent Color</span>
                <div class="flex items-center gap-1.5 min-h-[44px] overflow-x-auto">
                  ${ACCENT_PRESETS.map((c) => `
                    <button type="button" data-cv-accent="${c.hex}" aria-label="Accent color ${c.name}" class="cv-accent-dot w-8 h-8 rounded-full border-2 transition shrink-0" style="background-color:${c.hex}; border-color: var(--color-surface);"></button>
                  `).join('')}
                  <input type="color" id="cvAccentPicker" aria-label="Custom accent color" class="w-9 h-9 rounded-lg border cursor-pointer bg-transparent p-0.5 shrink-0" style="border-color: var(--color-border);">
                </div>
              </div>
            </div>
          </div>

          <!-- Guided Step Pills -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <button type="button" data-cv-step="0" class="cv-step-btn min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold transition truncate">1. Basics &amp; Photo</button>
            <button type="button" data-cv-step="1" class="cv-step-btn min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold transition truncate">2. Work &amp; Projects</button>
            <button type="button" data-cv-step="2" class="cv-step-btn min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold transition truncate">3. Education &amp; Skills</button>
            <button type="button" data-cv-step="3" class="cv-step-btn min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold transition truncate">4. A4 Preview &amp; Export</button>
          </div>

          <!-- Step Containers -->
          <div id="cvStepPanel" class="space-y-4"></div>

          <!-- Step Footer Navigation -->
          <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style="border-color: var(--color-border);">
            <button type="button" id="cvPrevStepBtn" class="min-h-[46px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold transition" style="border-color: var(--color-border);">
              ← Previous
            </button>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" id="cvBuilderCheckBtn" class="min-h-[46px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold transition" style="border-color: var(--color-primary); color: var(--color-primary);">
                ✨ Check &amp; Improve
              </button>
              <button type="button" id="cvNextStepBtn" class="btn-primary min-h-[46px] px-4 py-2 text-xs sm:text-sm font-bold">
                Next Step →
              </button>
            </div>
          </div>
        </section>

        <!-- MODE 2: EXISTING CV SCANNER & WORD-STYLE EDITOR -->
        <section id="cvModeScanner" class="hidden space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div id="cvScanDropzone" class="md:col-span-8 dropzone p-5 text-center cursor-pointer flex flex-col items-center justify-center gap-2 min-h-[140px]">
              <input id="cvScanFileInput" type="file" accept="application/pdf,image/*,.pdf" class="hidden">
              <div class="text-2xl" aria-hidden="true">📄</div>
              <p class="text-sm font-bold">Upload Existing CV (PDF or Photo / Scanned Page)</p>
              <p class="text-xs" style="color: var(--color-muted);">Extracts PDF text or runs local browser OCR on scanned pages &amp; printed resumes.</p>
            </div>
            <div class="md:col-span-4 flex flex-col justify-between gap-2 p-3.5 rounded-2xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <input id="cvCameraFileInput" type="file" accept="image/*" capture="environment" class="hidden">
              <button type="button" id="cvCameraSnapBtn" class="btn-secondary w-full min-h-[48px] px-3 py-2.5 text-xs sm:text-sm font-bold flex items-center justify-center gap-2">
                <span aria-hidden="true">📸</span><span>Take Photo / Camera Scan</span>
              </button>
              <label class="flex items-center gap-2 text-xs font-medium cursor-pointer py-1">
                <input id="cvEnhanceOcrToggle" type="checkbox" checked class="w-4 h-4 accent-indigo-600">
                <span>Auto-enhance contrast for printed pages</span>
              </label>
              <p class="text-[11px] leading-snug" style="color: var(--color-muted);">Tip: Use flat, well-lit photos for clearest text recognition.</p>
            </div>
          </div>

          <!-- Optional Profile Photo Bar for Scanned/Edited CV -->
          <div class="p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="text-xs font-bold">🪪 Resume Photo in A4 / PDF:</span>
              <label class="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer min-h-[40px]">
                <input id="cvScanPhotoToggle" type="checkbox" checked class="w-4 h-4 accent-indigo-600">
                <span>Include Photo</span>
              </label>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select id="cvScanPhotoShape" aria-label="Scanned CV photo shape" class="app-input px-2.5 py-1.5 text-xs font-semibold min-h-[40px]">
                <option value="passport">Passport (3:4)</option>
                <option value="square">Square</option>
                <option value="circle">Circle</option>
              </select>
              <input id="cvScanPhotoInput" type="file" accept="image/*" class="hidden">
              <button type="button" id="cvScanPhotoUploadBtn" class="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">
                Upload Photo
              </button>
              <button type="button" id="cvScanPhotoClearBtn" class="hidden min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold text-rose-500" style="border-color: var(--color-border);">
                Remove
              </button>
            </div>
          </div>

          <!-- Scanner Status / Warning Banner -->
          <div id="cvScanStatus" class="hidden px-3.5 py-2.5 rounded-xl border text-xs font-semibold"></div>

          <!-- Rich Word-Style Editor -->
          <div class="rounded-2xl border overflow-hidden" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <div class="flex flex-wrap items-center justify-between gap-2 p-2.5 border-b" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <div class="flex flex-wrap items-center gap-1" role="toolbar" aria-label="CV Word Editor Formatting">
                <button type="button" data-ed-cmd="heading" aria-label="Format as Heading" title="Section Heading (H2)" class="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border text-xs font-extrabold" style="border-color: var(--color-border); background-color: var(--color-surface);">H2</button>
                <button type="button" data-ed-cmd="bold" aria-label="Bold" title="Bold" class="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border text-xs font-black" style="border-color: var(--color-border); background-color: var(--color-surface);">B</button>
                <button type="button" data-ed-cmd="italic" aria-label="Italic" title="Italic" class="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border text-xs italic font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">I</button>
                <button type="button" data-ed-cmd="insertUnorderedList" aria-label="Bullet List" title="Bullet List" class="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">• List</button>
                <button type="button" data-ed-cmd="addSection" aria-label="Add Resume Section" title="Insert New Section" class="min-h-[44px] px-2.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">+ Section</button>
                <button type="button" data-ed-cmd="clear" aria-label="Clear Editor" title="Clear Editor" class="min-h-[44px] px-2.5 rounded-lg border text-xs font-bold text-rose-500" style="border-color: var(--color-border); background-color: var(--color-surface);">Clear</button>
              </div>
              <span id="cvEditorStats" class="text-[11px] font-semibold px-2" style="color: var(--color-muted);">0 words</span>
            </div>

            <div id="cvRichEditor" contenteditable="true" class="rich-editor p-4 text-sm min-h-[260px] max-h-[420px] overflow-y-auto" aria-label="CV Word-style rich text editor">
              <h2>YOUR NAME</h2>
              <p>email@example.com | +1 555-0100 | City, Country</p>
              <h2>PROFESSIONAL SUMMARY</h2>
              <p>Upload an existing PDF or camera photo above, or paste/type your resume here to edit headings, bullets, preview A4 pages, and export cleanly to Word (.docx) or PDF.</p>
              <h2>WORK EXPERIENCE</h2>
              <ul>
                <li>Led key initiatives and delivered measurable results across cross-functional teams.</li>
              </ul>
            </div>
          </div>

          <!-- Scanner Export & A4 Preview Bar -->
          <div class="p-3.5 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex-1 min-w-0">
                <label for="cvScanExportName" class="block text-[11px] font-bold uppercase tracking-wider mb-1" style="color: var(--color-muted);">Export File Name</label>
                <input id="cvScanExportName" type="text" value="Updated-Resume" class="app-input w-full px-3 py-2 text-sm min-h-[44px]">
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" id="cvScanToggleA4Btn" class="min-h-[46px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">
                  📄 Preview A4 Pages
                </button>
                <button type="button" id="cvScanCheckBtn" class="min-h-[46px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold" style="border-color: var(--color-primary); color: var(--color-primary);">
                  ✨ Check &amp; Improve
                </button>
                <button type="button" id="cvScanDocxBtn" class="btn-secondary min-h-[46px] px-4 py-2 text-xs sm:text-sm font-bold">
                  ⬇ Word (.docx)
                </button>
                <button type="button" id="cvScanPdfBtn" class="btn-primary min-h-[46px] px-4 py-2 text-xs sm:text-sm font-bold">
                  ⬇ Save PDF
                </button>
              </div>
            </div>

            <div id="cvScanA4Container" class="hidden space-y-2 pt-2 border-t" style="border-color: var(--color-border);">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-extrabold">Exact A4 Page Preview (210 × 297 mm)</span>
                <div class="flex items-center gap-1.5">
                  <button type="button" data-scan-zoom="0" class="cv-scan-zoom-btn min-h-[38px] px-2.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">Fit</button>
                  <button type="button" data-scan-zoom="0.7" class="cv-scan-zoom-btn min-h-[38px] px-2.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">70%</button>
                  <button type="button" data-scan-zoom="1" class="cv-scan-zoom-btn min-h-[38px] px-2.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">100%</button>
                </div>
              </div>
              <div id="cvScanA4Tray" class="cv-a4-tray p-3 sm:p-4 overflow-x-auto"></div>
            </div>
          </div>
        </section>

        <!-- MODE 3: GRAMMAR, SENTENCE UPGRADE & QUALITY ENHANCER -->
        <section id="cvModeEnhancer" class="hidden space-y-4">
          <div class="p-3.5 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Reviewing:</span>
                <button type="button" data-enh-src="builder" class="cv-enh-src-btn min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold transition">Guided Builder CV</button>
                <button type="button" data-enh-src="scanner" class="cv-enh-src-btn min-h-[44px] px-3 py-1.5 rounded-xl border text-xs font-bold transition">Scanned / Word Editor</button>
              </div>
              <button type="button" id="cvRunAnalyzeBtn" class="btn-primary min-h-[44px] px-4 py-2 text-xs sm:text-sm font-bold">
                🔍 Run Check &amp; Improve
              </button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div class="sm:col-span-7">
                <label for="cvEnhTargetRole" class="block text-[11px] font-bold uppercase tracking-wider mb-1" style="color: var(--color-muted);">Target Role (For AI / Tailoring)</label>
                <input id="cvEnhTargetRole" type="text" value="${escapeHtml(targetRoleFocus)}" placeholder="e.g., Senior Frontend Engineer, Data Analyst..." class="app-input w-full px-3 py-2 text-sm min-h-[44px]">
              </div>
              <div class="sm:col-span-5">
                <button type="button" id="cvRunAiPolishBtn" class="btn-secondary w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-bold">
                  🤖 AI / Smart Polish &amp; Tailor
                </button>
              </div>
            </div>
          </div>

          <div id="cvEnhancerBody" class="space-y-4"></div>
        </section>
      </div>
    `;

    const els = {
      aiDot: container.querySelector('#cvAiStatusDot'),
      aiLabel: container.querySelector('#cvAiStatusLabel'),
      modeBtns: () => container.querySelectorAll('.cv-mode-btn'),
      stepBtns: () => container.querySelectorAll('.cv-step-btn'),
      builderSec: container.querySelector('#cvModeBuilder'),
      scannerSec: container.querySelector('#cvModeScanner'),
      enhancerSec: container.querySelector('#cvModeEnhancer'),
      stepPanel: container.querySelector('#cvStepPanel'),
      prevStepBtn: container.querySelector('#cvPrevStepBtn'),
      nextStepBtn: container.querySelector('#cvNextStepBtn'),
      builderCheckBtn: container.querySelector('#cvBuilderCheckBtn'),
      loadSampleBtn: container.querySelector('#cvLoadSampleBtn'),
      startBlankBtn: container.querySelector('#cvStartBlankBtn'),
      pageLengthSel: container.querySelector('#cvPageLengthSel'),
      templateSel: container.querySelector('#cvTemplateSel'),
      accentPicker: container.querySelector('#cvAccentPicker'),
      fitBadge: container.querySelector('#cvFitBadge'),
      scanDropzone: container.querySelector('#cvScanDropzone'),
      scanFileInput: container.querySelector('#cvScanFileInput'),
      cameraFileInput: container.querySelector('#cvCameraFileInput'),
      cameraSnapBtn: container.querySelector('#cvCameraSnapBtn'),
      enhanceOcrToggle: container.querySelector('#cvEnhanceOcrToggle'),
      scanPhotoToggle: container.querySelector('#cvScanPhotoToggle'),
      scanPhotoShape: container.querySelector('#cvScanPhotoShape'),
      scanPhotoInput: container.querySelector('#cvScanPhotoInput'),
      scanPhotoUploadBtn: container.querySelector('#cvScanPhotoUploadBtn'),
      scanPhotoClearBtn: container.querySelector('#cvScanPhotoClearBtn'),
      scanStatus: container.querySelector('#cvScanStatus'),
      richEditor: container.querySelector('#cvRichEditor'),
      editorStats: container.querySelector('#cvEditorStats'),
      scanExportName: container.querySelector('#cvScanExportName'),
      scanToggleA4Btn: container.querySelector('#cvScanToggleA4Btn'),
      scanA4Container: container.querySelector('#cvScanA4Container'),
      scanA4Tray: container.querySelector('#cvScanA4Tray'),
      scanCheckBtn: container.querySelector('#cvScanCheckBtn'),
      scanDocxBtn: container.querySelector('#cvScanDocxBtn'),
      scanPdfBtn: container.querySelector('#cvScanPdfBtn'),
      enhSrcBtns: () => container.querySelectorAll('.cv-enh-src-btn'),
      enhTargetRole: container.querySelector('#cvEnhTargetRole'),
      runAnalyzeBtn: container.querySelector('#cvRunAnalyzeBtn'),
      runAiPolishBtn: container.querySelector('#cvRunAiPolishBtn'),
      enhancerBody: container.querySelector('#cvEnhancerBody')
    };

    function refreshAiStatusBadge() {
      const st = Ai.getAiStatus();
      els.aiLabel.textContent = st.label;
      els.aiDot.className = `w-2.5 h-2.5 rounded-full shrink-0 ${st.active ? 'bg-emerald-500' : 'bg-amber-500'}`;
    }

    function getScannerEffectivePhotoOpts() {
      const dataUrl = scannerPhoto.customDataUrl || (scannerPhoto.useBuilderPhoto ? resumeData.personal?.photoDataUrl : '');
      return {
        photoDataUrl: dataUrl || '',
        showPhoto: Boolean(scannerPhoto.showPhoto && dataUrl),
        photoShape: scannerPhoto.photoShape || resumeData.personal?.photoShape || 'passport'
      };
    }

    function syncScannerPhotoControls() {
      const opts = getScannerEffectivePhotoOpts();
      els.scanPhotoToggle.checked = scannerPhoto.showPhoto;
      els.scanPhotoShape.value = scannerPhoto.photoShape;
      els.scanPhotoClearBtn.classList.toggle('hidden', !scannerPhoto.customDataUrl);
      if (showScanA4Preview) refreshScannerA4Preview();
      return opts;
    }

    function syncTopControls() {
      els.pageLengthSel.value = resumeData.settings?.pageLength || '1page';
      els.templateSel.value = resumeData.settings?.template || 'modern';
      const accent = resumeData.settings?.accentColor || '#4f46e5';
      els.accentPicker.value = accent;
      container.querySelectorAll('.cv-accent-dot').forEach((dot) => {
        const active = dot.dataset.cvAccent?.toLowerCase() === accent.toLowerCase();
        dot.style.outline = active ? `2px solid ${accent}` : 'none';
        dot.style.outlineOffset = '2px';
      });
      updateFitBadge();
    }

    function updateFitBadge() {
      const prof = Engine.getLayoutProfile(resumeData);
      els.fitBadge.textContent = prof.fitMessage;
      els.fitBadge.style.backgroundColor = '';
      els.fitBadge.style.color = '';
      if (prof.fitStatus === 'overflow') {
        els.fitBadge.style.backgroundColor = 'rgba(244, 63, 94, 0.14)';
        els.fitBadge.style.color = '#e11d48';
      } else if (prof.fitStatus === 'tight') {
        els.fitBadge.style.backgroundColor = 'rgba(245, 158, 11, 0.16)';
        els.fitBadge.style.color = '#d97706';
      }
    }

    function refreshBuilderA4Preview() {
      const prevEl = container.querySelector('#cvLivePreviewWrap');
      if (!prevEl) return;
      prevEl.innerHTML = Engine.renderStructuredA4PagesHtml(resumeData);
      Engine.applyResponsiveA4Scale(prevEl, a4ZoomFactor);
    }

    function refreshScannerA4Preview() {
      if (!showScanA4Preview || !els.scanA4Tray) return;
      els.scanA4Tray.innerHTML = Engine.renderEditorA4PagesHtml(els.richEditor, getScannerEffectivePhotoOpts());
      Engine.applyResponsiveA4Scale(els.scanA4Tray, scanA4ZoomFactor);
    }

    function switchMode(mode) {
      activeMode = mode;
      els.builderSec.classList.toggle('hidden', mode !== 'builder');
      els.scannerSec.classList.toggle('hidden', mode !== 'scanner');
      els.enhancerSec.classList.toggle('hidden', mode !== 'enhancer');

      els.modeBtns().forEach((btn) => {
        const active = btn.dataset.cvMode === mode;
        btn.style.backgroundColor = active ? 'var(--color-primary)' : 'transparent';
        btn.style.color = active ? '#ffffff' : 'var(--color-text)';
      });

      if (mode === 'builder' && builderStep === 3) {
        requestAnimationFrame(refreshBuilderA4Preview);
      } else if (mode === 'scanner') {
        syncScannerPhotoControls();
        if (showScanA4Preview) requestAnimationFrame(refreshScannerA4Preview);
      } else if (mode === 'enhancer') {
        if (!els.enhTargetRole.value.trim() && resumeData.personal?.jobTitle) {
          els.enhTargetRole.value = resumeData.personal.jobTitle;
        }
        renderEnhancer();
      }
    }

    function renderStepButtons() {
      els.stepBtns().forEach((btn) => {
        const stepIdx = Number(btn.dataset.cvStep);
        const active = stepIdx === builderStep;
        btn.style.backgroundColor = active ? 'var(--color-primary)' : 'var(--color-surface)';
        btn.style.color = active ? '#ffffff' : 'var(--color-text)';
        btn.style.borderColor = active ? 'var(--color-primary)' : 'var(--color-border)';
      });
      els.prevStepBtn.disabled = builderStep === 0;
      els.prevStepBtn.style.opacity = builderStep === 0 ? '0.45' : '1';
      els.nextStepBtn.textContent = builderStep === 3 ? 'Download PDF →' : 'Next Step →';
    }

    function renderBuilderStep() {
      renderStepButtons();
      syncTopControls();
      const p = resumeData.personal;

      if (builderStep === 0) {
        els.stepPanel.innerHTML = `
          <!-- Profile / Passport Photo Card -->
          <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 class="text-sm font-extrabold">Profile / Passport Photo (Optional)</h3>
                <p class="text-xs" style="color: var(--color-muted);">Automatically framed in the A4 preview and exported PDF/Word CV.</p>
              </div>
              <label class="inline-flex items-center gap-2 text-xs font-bold cursor-pointer min-h-[40px] px-2">
                <input type="checkbox" id="cvShowPhotoToggle" ${p.showPhoto !== false ? 'checked' : ''} class="w-4 h-4 accent-indigo-600">
                <span>Show Photo in CV</span>
              </label>
            </div>

            <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div id="cvPhotoPreviewBox">${renderPhotoThumb(p.photoDataUrl, p.photoShape || 'passport')}</div>
              <div class="flex-1 space-y-2.5 w-full">
                <div class="flex flex-wrap items-center gap-2">
                  <input type="file" id="cvPhotoUploadInput" accept="image/*" class="hidden">
                  <input type="file" id="cvPhotoCameraInput" accept="image/*" capture="user" class="hidden">
                  <button type="button" id="cvPhotoUploadBtn" class="btn-primary min-h-[44px] px-3.5 py-2 text-xs font-bold">
                    📁 Upload Photo
                  </button>
                  <button type="button" id="cvPhotoCameraBtn" class="btn-secondary min-h-[44px] px-3.5 py-2 text-xs font-bold">
                    📷 Take Photo
                  </button>
                  ${p.photoDataUrl ? `
                    <button type="button" id="cvPhotoRemoveBtn" class="min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold text-rose-500" style="border-color: var(--color-border);">
                      Remove
                    </button>
                  ` : ''}
                </div>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-xs font-bold" style="color: var(--color-muted);">Frame:</span>
                  <select id="cvPhotoShapeSel" aria-label="Profile photo frame shape" class="app-input px-3 py-1.5 text-xs font-semibold min-h-[40px]">
                    <option value="passport" ${p.photoShape === 'passport' ? 'selected' : ''}>Passport (3:4 Portrait)</option>
                    <option value="square" ${p.photoShape === 'square' ? 'selected' : ''}>Rounded Square (1:1)</option>
                    <option value="circle" ${p.photoShape === 'circle' ? 'selected' : ''}>Circle Avatar</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <!-- Personal Details & AI Summary Card -->
          <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <h3 class="text-sm font-extrabold">Personal &amp; Contact Details</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Full Name *</label>
                <input type="text" data-p-field="fullName" value="${escapeHtml(p.fullName)}" placeholder="e.g., Aarav Sharma" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Job Title / Target Role *</label>
                <input type="text" data-p-field="jobTitle" value="${escapeHtml(p.jobTitle)}" placeholder="e.g., Full-Stack Developer" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Email Address *</label>
                <input type="email" data-p-field="email" value="${escapeHtml(p.email)}" placeholder="you@example.com" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Phone Number *</label>
                <input type="tel" data-p-field="phone" value="${escapeHtml(p.phone)}" placeholder="+91 98765 43210" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">City / Location</label>
                <input type="text" data-p-field="location" value="${escapeHtml(p.location)}" placeholder="Bengaluru, India" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">LinkedIn / Portfolio URL</label>
                <input type="text" data-p-field="portfolio" value="${escapeHtml(p.portfolio)}" placeholder="linkedin.com/in/yourname" class="app-input w-full px-3 py-2.5 text-sm min-h-[44px]">
              </div>
            </div>

            <div class="pt-1 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <label class="block text-xs font-bold" style="color: var(--color-muted);">Professional Summary</label>
                <div class="flex flex-wrap items-center gap-2">
                  <input type="text" id="cvYearsExpInput" value="${escapeHtml(yearsExpHint)}" placeholder="Years exp (e.g., 4+ yrs)" class="app-input px-2.5 py-1.5 text-xs min-h-[40px] w-36">
                  <button type="button" id="cvAiDraftSummaryBtn" class="btn-secondary min-h-[40px] px-3 py-1.5 text-xs font-bold">
                    ✨ AI / Smart Draft Summary
                  </button>
                </div>
              </div>
              <textarea id="cvSummaryInput" rows="3" data-p-field="summary" placeholder="2–3 concise sentences highlighting experience, strengths, and measurable impact..." class="app-input w-full px-3 py-2.5 text-sm leading-relaxed">${escapeHtml(p.summary)}</textarea>
            </div>
          </div>
        `;

        const handlePhotoSelection = async (file) => {
          if (!file || isBusy) return;
          isBusy = true;
          try {
            const shape = resumeData.personal.photoShape || 'passport';
            const dataUrl = await Ai.processProfilePhotoFile(file, shape);
            resumeData.personal.photoDataUrl = dataUrl;
            resumeData.personal.showPhoto = true;
            saveDraft(resumeData);
            renderBuilderStep();
            showToast('Profile photo added cleanly!', 'success');
          } catch (err) {
            showToast(err?.message || 'Could not process selected photo.', 'error');
          } finally {
            isBusy = false;
          }
        };

        els.stepPanel.querySelector('#cvPhotoUploadBtn').addEventListener('click', () => {
          els.stepPanel.querySelector('#cvPhotoUploadInput').click();
        });
        els.stepPanel.querySelector('#cvPhotoCameraBtn').addEventListener('click', () => {
          els.stepPanel.querySelector('#cvPhotoCameraInput').click();
        });
        els.stepPanel.querySelector('#cvPhotoUploadInput').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handlePhotoSelection(f);
        });
        els.stepPanel.querySelector('#cvPhotoCameraInput').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) handlePhotoSelection(f);
        });
        const remBtn = els.stepPanel.querySelector('#cvPhotoRemoveBtn');
        if (remBtn) {
          remBtn.addEventListener('click', () => {
            resumeData.personal.photoDataUrl = '';
            saveDraft(resumeData);
            renderBuilderStep();
            showToast('Profile photo removed.', 'info');
          });
        }
        els.stepPanel.querySelector('#cvShowPhotoToggle').addEventListener('change', (e) => {
          resumeData.personal.showPhoto = Boolean(e.target.checked);
          saveDraft(resumeData);
        });
        els.stepPanel.querySelector('#cvPhotoShapeSel').addEventListener('change', async (e) => {
          resumeData.personal.photoShape = e.target.value;
          saveDraft(resumeData);
          els.stepPanel.querySelector('#cvPhotoPreviewBox').innerHTML = renderPhotoThumb(resumeData.personal.photoDataUrl, e.target.value);
        });

        els.stepPanel.querySelector('#cvYearsExpInput').addEventListener('input', (e) => {
          yearsExpHint = e.target.value;
        });
        els.stepPanel.querySelector('#cvAiDraftSummaryBtn').addEventListener('click', async () => {
          if (isBusy) return;
          const btn = els.stepPanel.querySelector('#cvAiDraftSummaryBtn');
          isBusy = true;
          btn.disabled = true;
          btn.textContent = 'Drafting...';
          try {
            const res = await Ai.draftResumeSummary({
              fullName: resumeData.personal.fullName,
              jobTitle: resumeData.personal.jobTitle,
              targetRole: targetRoleFocus || resumeData.personal.jobTitle,
              yearsExp: yearsExpHint,
              skills: resumeData.skills,
              experiences: resumeData.experiences,
              extraNotes: resumeData.personal.summary
            });
            if (res && res.ok && res.text) {
              resumeData.personal.summary = res.text;
              els.stepPanel.querySelector('#cvSummaryInput').value = res.text;
              saveDraft(resumeData);
              updateFitBadge();
              showToast(res.note || 'Summary drafted!', 'success');
            }
          } catch (err) {
            showToast(err?.message || 'Could not draft summary.', 'error');
          } finally {
            isBusy = false;
            btn.disabled = false;
            btn.textContent = '✨ AI / Smart Draft Summary';
          }
        });

        els.stepPanel.querySelectorAll('[data-p-field]').forEach((input) => {
          input.addEventListener('input', () => {
            resumeData.personal[input.dataset.pField] = input.value;
            if (input.dataset.pField === 'jobTitle' && !targetRoleFocus) {
              targetRoleFocus = input.value;
            }
            saveDraft(resumeData);
            updateFitBadge();
          });
        });
      } else if (builderStep === 1) {
        els.stepPanel.innerHTML = `
          <div class="space-y-4">
            <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-extrabold">Work Experience</h3>
                <button type="button" id="cvAddExpBtn" class="btn-primary min-h-[44px] px-3 py-1.5 text-xs font-bold">+ Add Experience</button>
              </div>
              <div class="space-y-3">
                ${resumeData.experiences.map((exp, idx) => `
                  <div class="p-3.5 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Position #${idx + 1}</span>
                      ${resumeData.experiences.length > 1 ? `<button type="button" data-del-exp="${exp.id}" class="min-h-[40px] px-2.5 rounded-lg text-xs font-bold text-rose-500 border" style="border-color: var(--color-border);">Remove</button>` : ''}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input type="text" data-exp-id="${exp.id}" data-exp-k="role" value="${escapeHtml(exp.role)}" placeholder="Job Role / Title" class="app-input px-3 py-2 text-sm min-h-[44px]">
                      <input type="text" data-exp-id="${exp.id}" data-exp-k="company" value="${escapeHtml(exp.company)}" placeholder="Company Name" class="app-input px-3 py-2 text-sm min-h-[44px]">
                      <input type="text" data-exp-id="${exp.id}" data-exp-k="dates" value="${escapeHtml(exp.dates)}" placeholder="e.g., 2023 - Present" class="app-input px-3 py-2 text-sm min-h-[44px]">
                    </div>
                    <div>
                      <div class="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <label class="block text-[11px] font-bold" style="color: var(--color-muted);">Raw Notes or Achievement Bullets (one per line)</label>
                        <button type="button" data-ai-bullets="${exp.id}" class="btn-secondary min-h-[38px] px-3 py-1 text-[11px] font-bold">
                          ✨ Turn Notes into Action Bullets
                        </button>
                      </div>
                      <textarea rows="3" data-exp-id="${exp.id}" data-exp-k="bullets" placeholder="Paste rough notes (e.g., worked on sales dashboard, helped 4 teammates, fixed slow queries) and tap Turn Notes into Action Bullets..." class="app-input w-full px-3 py-2 text-sm leading-relaxed">${escapeHtml(exp.bullets)}</textarea>
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-extrabold">Projects (Optional)</h3>
                <button type="button" id="cvAddProjBtn" class="btn-secondary min-h-[44px] px-3 py-1.5 text-xs font-bold">+ Add Project</button>
              </div>
              ${resumeData.projects.length === 0 ? `<p class="text-xs" style="color: var(--color-muted);">No projects added yet. Tap "+ Add Project" to showcase portfolio work.</p>` : ''}
              <div class="space-y-3">
                ${resumeData.projects.map((pr, idx) => `
                  <div class="p-3.5 rounded-xl border space-y-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Project #${idx + 1}</span>
                      <button type="button" data-del-proj="${pr.id}" class="min-h-[40px] px-2.5 rounded-lg text-xs font-bold text-rose-500 border" style="border-color: var(--color-border);">Remove</button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input type="text" data-proj-id="${pr.id}" data-proj-k="name" value="${escapeHtml(pr.name)}" placeholder="Project Title" class="app-input px-3 py-2 text-sm min-h-[44px]">
                      <input type="text" data-proj-id="${pr.id}" data-proj-k="link" value="${escapeHtml(pr.link)}" placeholder="GitHub / Live Link (optional)" class="app-input px-3 py-2 text-sm min-h-[44px]">
                    </div>
                    <textarea rows="2" data-proj-id="${pr.id}" data-proj-k="description" placeholder="Brief outcome & tech stack used..." class="app-input w-full px-3 py-2 text-sm">${escapeHtml(pr.description)}</textarea>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        `;

        els.stepPanel.querySelector('#cvAddExpBtn').addEventListener('click', () => {
          resumeData.experiences.push({ id: Engine.uid(), role: '', company: '', dates: '', bullets: '' });
          saveDraft(resumeData);
          renderBuilderStep();
        });
        els.stepPanel.querySelectorAll('[data-del-exp]').forEach((btn) => {
          btn.addEventListener('click', () => {
            resumeData.experiences = resumeData.experiences.filter((e) => e.id !== btn.dataset.delExp);
            saveDraft(resumeData);
            renderBuilderStep();
          });
        });
        els.stepPanel.querySelectorAll('[data-exp-id]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const item = resumeData.experiences.find((e) => e.id === inp.dataset.expId);
            if (item) {
              item[inp.dataset.expK] = inp.value;
              saveDraft(resumeData);
              updateFitBadge();
            }
          });
        });
        els.stepPanel.querySelectorAll('[data-ai-bullets]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            if (isBusy) return;
            const exp = resumeData.experiences.find((e) => e.id === btn.dataset.aiBullets);
            if (!exp) return;
            if (!String(exp.bullets || '').trim()) {
              showToast('Type a few notes in the achievements box first.', 'info');
              return;
            }
            isBusy = true;
            btn.disabled = true;
            btn.textContent = 'Converting...';
            try {
              const res = await Ai.convertNotesToBullets({
                rawNotes: exp.bullets,
                role: exp.role,
                targetRole: resumeData.personal?.jobTitle
              });
              if (res && res.ok && res.bulletsText) {
                exp.bullets = res.bulletsText;
                const ta = els.stepPanel.querySelector(`textarea[data-exp-id="${exp.id}"][data-exp-k="bullets"]`);
                if (ta) ta.value = res.bulletsText;
                saveDraft(resumeData);
                updateFitBadge();
                showToast(res.note || 'Action bullets ready!', 'success');
              } else {
                showToast(res?.error || 'Could not convert notes.', 'error');
              }
            } catch (err) {
              showToast(err?.message || 'Conversion failed.', 'error');
            } finally {
              isBusy = false;
              btn.disabled = false;
              btn.textContent = '✨ Turn Notes into Action Bullets';
            }
          });
        });

        els.stepPanel.querySelector('#cvAddProjBtn').addEventListener('click', () => {
          resumeData.projects.push({ id: Engine.uid(), name: '', link: '', description: '' });
          saveDraft(resumeData);
          renderBuilderStep();
        });
        els.stepPanel.querySelectorAll('[data-del-proj]').forEach((btn) => {
          btn.addEventListener('click', () => {
            resumeData.projects = resumeData.projects.filter((p) => p.id !== btn.dataset.delProj);
            saveDraft(resumeData);
            renderBuilderStep();
          });
        });
        els.stepPanel.querySelectorAll('[data-proj-id]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const item = resumeData.projects.find((p) => p.id === inp.dataset.projId);
            if (item) {
              item[inp.dataset.projK] = inp.value;
              saveDraft(resumeData);
              updateFitBadge();
            }
          });
        });
      } else if (builderStep === 2) {
        els.stepPanel.innerHTML = `
          <div class="space-y-4">
            <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
              <div class="flex items-center justify-between gap-2">
                <h3 class="text-sm font-extrabold">Education</h3>
                <button type="button" id="cvAddEduBtn" class="btn-primary min-h-[44px] px-3 py-1.5 text-xs font-bold">+ Add Education</button>
              </div>
              <div class="space-y-3">
                ${resumeData.education.map((ed, idx) => `
                  <div class="p-3.5 rounded-xl border space-y-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Education #${idx + 1}</span>
                      ${resumeData.education.length > 1 ? `<button type="button" data-del-edu="${ed.id}" class="min-h-[40px] px-2.5 rounded-lg text-xs font-bold text-rose-500 border" style="border-color: var(--color-border);">Remove</button>` : ''}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input type="text" data-edu-id="${ed.id}" data-edu-k="degree" value="${escapeHtml(ed.degree)}" placeholder="Degree / Diploma" class="app-input px-3 py-2 text-sm min-h-[44px]">
                      <input type="text" data-edu-id="${ed.id}" data-edu-k="school" value="${escapeHtml(ed.school)}" placeholder="University / School" class="app-input px-3 py-2 text-sm min-h-[44px]">
                      <input type="text" data-edu-id="${ed.id}" data-edu-k="dates" value="${escapeHtml(ed.dates)}" placeholder="e.g., 2018 - 2022" class="app-input px-3 py-2 text-sm min-h-[44px]">
                    </div>
                    <input type="text" data-edu-id="${ed.id}" data-edu-k="details" value="${escapeHtml(ed.details)}" placeholder="Optional GPA, honors, or relevant coursework" class="app-input w-full px-3 py-2 text-sm min-h-[44px]">
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
              <h3 class="text-sm font-extrabold">Skills, Certifications &amp; Languages</h3>
              <div>
                <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Skills (comma-separated)</label>
                <textarea rows="2" id="cvSkillsInput" placeholder="JavaScript, TypeScript, Project Management, SQL, Excel..." class="app-input w-full px-3 py-2 text-sm">${escapeHtml(resumeData.skills)}</textarea>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Certifications (one per line)</label>
                  <textarea rows="3" id="cvCertsInput" placeholder="AWS Cloud Practitioner (2024)" class="app-input w-full px-3 py-2 text-sm">${escapeHtml(resumeData.certifications)}</textarea>
                </div>
                <div>
                  <label class="block text-xs font-bold mb-1" style="color: var(--color-muted);">Languages (comma-separated)</label>
                  <textarea rows="3" id="cvLangsInput" placeholder="English (Fluent), Hindi (Native)" class="app-input w-full px-3 py-2 text-sm">${escapeHtml(resumeData.languages)}</textarea>
                </div>
              </div>
            </div>
          </div>
        `;

        els.stepPanel.querySelector('#cvAddEduBtn').addEventListener('click', () => {
          resumeData.education.push({ id: Engine.uid(), degree: '', school: '', dates: '', details: '' });
          saveDraft(resumeData);
          renderBuilderStep();
        });
        els.stepPanel.querySelectorAll('[data-del-edu]').forEach((btn) => {
          btn.addEventListener('click', () => {
            resumeData.education = resumeData.education.filter((e) => e.id !== btn.dataset.delEdu);
            saveDraft(resumeData);
            renderBuilderStep();
          });
        });
        els.stepPanel.querySelectorAll('[data-edu-id]').forEach((inp) => {
          inp.addEventListener('input', () => {
            const item = resumeData.education.find((e) => e.id === inp.dataset.eduId);
            if (item) {
              item[inp.dataset.eduK] = inp.value;
              saveDraft(resumeData);
              updateFitBadge();
            }
          });
        });
        els.stepPanel.querySelector('#cvSkillsInput').addEventListener('input', (e) => {
          resumeData.skills = e.target.value;
          saveDraft(resumeData);
          updateFitBadge();
        });
        els.stepPanel.querySelector('#cvCertsInput').addEventListener('input', (e) => {
          resumeData.certifications = e.target.value;
          saveDraft(resumeData);
          updateFitBadge();
        });
        els.stepPanel.querySelector('#cvLangsInput').addEventListener('input', (e) => {
          resumeData.languages = e.target.value;
          saveDraft(resumeData);
          updateFitBadge();
        });
      } else {
        els.stepPanel.innerHTML = `
          <div class="space-y-3">
            <div class="p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2.5" style="border-color: var(--color-border); background-color: var(--color-surface);">
              <div>
                <h3 class="text-sm font-extrabold">Exact A4 Page Preview &amp; Export</h3>
                <p class="text-xs" style="color: var(--color-muted);">True 210 × 297 mm A4 sheets matching your PDF export margins &amp; pagination.</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <div class="flex items-center gap-1" role="group" aria-label="A4 Preview Zoom">
                  <button type="button" data-a4-zoom="0" class="cv-a4-zoom-btn min-h-[42px] px-2.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border);">Fit</button>
                  <button type="button" data-a4-zoom="0.7" class="cv-a4-zoom-btn min-h-[42px] px-2.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border);">70%</button>
                  <button type="button" data-a4-zoom="1" class="cv-a4-zoom-btn min-h-[42px] px-2.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border);">100%</button>
                </div>
                <button type="button" id="cvExportDocxBtn" class="btn-secondary min-h-[46px] px-4 py-2 text-xs sm:text-sm font-bold">
                  ⬇ Word (.docx)
                </button>
                <button type="button" id="cvExportPdfBtn" class="btn-primary min-h-[46px] px-4 py-2 text-xs sm:text-sm font-bold">
                  ⬇ Download PDF
                </button>
              </div>
            </div>
            <div id="cvLivePreviewWrap" class="cv-a4-tray p-3 sm:p-5 overflow-x-auto">
              ${Engine.renderStructuredA4PagesHtml(resumeData)}
            </div>
          </div>
        `;

        const syncZoomBtns = () => {
          els.stepPanel.querySelectorAll('.cv-a4-zoom-btn').forEach((b) => {
            const active = Number(b.dataset.a4Zoom) === a4ZoomFactor;
            b.style.backgroundColor = active ? 'var(--color-primary)' : 'var(--color-bg)';
            b.style.color = active ? '#ffffff' : 'var(--color-text)';
          });
        };
        syncZoomBtns();
        els.stepPanel.querySelectorAll('.cv-a4-zoom-btn').forEach((b) => {
          b.addEventListener('click', () => {
            a4ZoomFactor = Number(b.dataset.a4Zoom);
            syncZoomBtns();
            Engine.applyResponsiveA4Scale(els.stepPanel.querySelector('#cvLivePreviewWrap'), a4ZoomFactor);
          });
        });
        els.stepPanel.querySelector('#cvExportPdfBtn').addEventListener('click', exportGuidedPdf);
        els.stepPanel.querySelector('#cvExportDocxBtn').addEventListener('click', exportGuidedDocx);
        requestAnimationFrame(refreshBuilderA4Preview);
      }
    }

    async function exportGuidedPdf() {
      if (isBusy) return;
      isBusy = true;
      try {
        showToast('Building your A4 PDF resume...', 'info');
        const blob = await Engine.exportResumeToPdfBlob(resumeData);
        const fname = `${sanitizeFilenameBase(resumeData.personal?.fullName, 'Resume')}-${resumeData.settings?.pageLength || '1page'}.pdf`;
        await downloadBlob(blob, fname);
        showToast('PDF resume exported!', 'success');
      } catch (err) {
        showToast(err?.message || 'Failed to generate PDF resume.', 'error');
      } finally {
        isBusy = false;
      }
    }

    async function exportGuidedDocx() {
      if (isBusy) return;
      isBusy = true;
      try {
        showToast('Building editable Word (.docx)...', 'info');
        const blob = await Engine.exportResumeToDocxBlob(resumeData);
        const fname = `${sanitizeFilenameBase(resumeData.personal?.fullName, 'Resume')}.docx`;
        await downloadBlob(blob, fname);
        showToast('Word (.docx) resume exported!', 'success');
      } catch (err) {
        showToast(err?.message || 'Failed to generate Word (.docx).', 'error');
      } finally {
        isBusy = false;
      }
    }

    // Mode 1 listeners
    els.modeBtns().forEach((btn) => {
      btn.addEventListener('click', () => switchMode(btn.dataset.cvMode));
    });
    els.stepBtns().forEach((btn) => {
      btn.addEventListener('click', () => {
        builderStep = Number(btn.dataset.cvStep);
        renderBuilderStep();
      });
    });
    els.prevStepBtn.addEventListener('click', () => {
      if (builderStep > 0) {
        builderStep--;
        renderBuilderStep();
      }
    });
    els.nextStepBtn.addEventListener('click', () => {
      if (builderStep < 3) {
        builderStep++;
        renderBuilderStep();
      } else {
        exportGuidedPdf();
      }
    });
    els.builderCheckBtn.addEventListener('click', () => {
      enhanceSource = 'builder';
      switchMode('enhancer');
    });
    els.loadSampleBtn.addEventListener('click', () => {
      resumeData = Engine.createSampleResumeData();
      targetRoleFocus = resumeData.personal.jobTitle;
      saveDraft(resumeData);
      renderBuilderStep();
      showToast('Sample resume loaded!', 'success');
    });
    els.startBlankBtn.addEventListener('click', () => {
      resumeData = Engine.createBlankResumeData();
      targetRoleFocus = '';
      builderStep = 0;
      saveDraft(resumeData);
      renderBuilderStep();
      showToast('Started a clean blank CV.', 'info');
    });
    els.pageLengthSel.addEventListener('change', (e) => {
      resumeData.settings.pageLength = e.target.value;
      saveDraft(resumeData);
      updateFitBadge();
      if (builderStep === 3) refreshBuilderA4Preview();
    });
    els.templateSel.addEventListener('change', (e) => {
      resumeData.settings.template = e.target.value;
      saveDraft(resumeData);
      updateFitBadge();
      if (builderStep === 3) refreshBuilderA4Preview();
    });
    container.querySelectorAll('.cv-accent-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        resumeData.settings.accentColor = dot.dataset.cvAccent;
        saveDraft(resumeData);
        syncTopControls();
        if (builderStep === 3) refreshBuilderA4Preview();
      });
    });
    els.accentPicker.addEventListener('input', (e) => {
      resumeData.settings.accentColor = e.target.value;
      saveDraft(resumeData);
      syncTopControls();
      if (builderStep === 3) refreshBuilderA4Preview();
    });

    // =========================================================
    // MODE 2: SCANNER & WORD-STYLE EDITOR
    // =========================================================
    function setScanStatus(message, tone = 'info') {
      if (!message) {
        els.scanStatus.classList.add('hidden');
        els.scanStatus.textContent = '';
        return;
      }
      els.scanStatus.classList.remove('hidden');
      els.scanStatus.textContent = message;
      els.scanStatus.style.backgroundColor = '';
      els.scanStatus.style.color = '';
      els.scanStatus.style.borderColor = '';
      if (tone === 'warning') {
        els.scanStatus.style.backgroundColor = 'rgba(245, 158, 11, 0.14)';
        els.scanStatus.style.color = '#d97706';
        els.scanStatus.style.borderColor = 'rgba(245, 158, 11, 0.35)';
      } else if (tone === 'error') {
        els.scanStatus.style.backgroundColor = 'rgba(244, 63, 94, 0.14)';
        els.scanStatus.style.color = '#e11d48';
        els.scanStatus.style.borderColor = 'rgba(244, 63, 94, 0.35)';
      } else if (tone === 'success') {
        els.scanStatus.style.backgroundColor = 'rgba(16, 185, 129, 0.14)';
        els.scanStatus.style.color = '#059669';
        els.scanStatus.style.borderColor = 'rgba(16, 185, 129, 0.35)';
      } else {
        els.scanStatus.style.backgroundColor = 'rgba(79, 70, 229, 0.10)';
        els.scanStatus.style.color = 'var(--color-primary)';
        els.scanStatus.style.borderColor = 'var(--color-border)';
      }
    }

    function updateEditorStats() {
      const text = getEditorPlainText(els.richEditor);
      const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
      els.editorStats.textContent = `${words} words • ${text.length} chars`;
      if (showScanA4Preview) refreshScannerA4Preview();
    }

    async function handleScannedFile(file) {
      if (!file || isBusy) return;
      isBusy = true;
      const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
      const enhance = Boolean(els.enhanceOcrToggle.checked);
      const baseName = file.name.replace(/\.[^/.]+$/, '');
      if (baseName) els.scanExportName.value = `${baseName}-Edited`;

      try {
        setScanStatus(isPdf ? 'Opening PDF & reading text...' : 'Scanning photo with client-side OCR...', 'info');
        const res = isPdf
          ? await Engine.extractTextFromPdfFile(file, (msg) => setScanStatus(msg, 'info'))
          : await Engine.extractTextFromImageFile(file, enhance, (msg) => setScanStatus(msg, 'info'));

        if (res.text && res.text.trim()) {
          els.richEditor.innerHTML = Engine.extractedTextToEditorHtml(res.text);
          updateEditorStats();
        }

        if (res.warning) {
          setScanStatus(res.warning, 'warning');
        } else if (res.text) {
          setScanStatus(`Loaded ${res.text.split(/\s+/).filter(Boolean).length} words cleanly into the Word editor.`, 'success');
        } else {
          setScanStatus('No text detected — photo may be too blurry or blank. Try another photo or type directly below.', 'warning');
        }
      } catch (err) {
        setScanStatus(err?.message || 'Could not scan this file. You can type or paste your CV text below.', 'error');
      } finally {
        isBusy = false;
      }
    }

    setupDropzone(els.scanDropzone, els.scanFileInput, (files) => {
      if (files && files[0]) handleScannedFile(files[0]);
    });

    els.cameraSnapBtn.addEventListener('click', () => els.cameraFileInput.click());
    els.cameraFileInput.addEventListener('change', () => {
      if (els.cameraFileInput.files && els.cameraFileInput.files[0]) {
        const file = els.cameraFileInput.files[0];
        els.cameraFileInput.value = '';
        handleScannedFile(file);
      }
    });

    els.scanPhotoToggle.addEventListener('change', (e) => {
      scannerPhoto.showPhoto = Boolean(e.target.checked);
      syncScannerPhotoControls();
    });
    els.scanPhotoShape.addEventListener('change', (e) => {
      scannerPhoto.photoShape = e.target.value;
      syncScannerPhotoControls();
    });
    els.scanPhotoUploadBtn.addEventListener('click', () => els.scanPhotoInput.click());
    els.scanPhotoInput.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      e.target.value = '';
      if (!f || isBusy) return;
      isBusy = true;
      try {
        scannerPhoto.customDataUrl = await Ai.processProfilePhotoFile(f, scannerPhoto.photoShape);
        scannerPhoto.showPhoto = true;
        syncScannerPhotoControls();
        showToast('Photo added to scanned CV!', 'success');
      } catch (err) {
        showToast(err?.message || 'Could not load photo.', 'error');
      } finally {
        isBusy = false;
      }
    });
    els.scanPhotoClearBtn.addEventListener('click', () => {
      scannerPhoto.customDataUrl = '';
      syncScannerPhotoControls();
      showToast('Custom photo removed.', 'info');
    });

    els.scanToggleA4Btn.addEventListener('click', () => {
      showScanA4Preview = !showScanA4Preview;
      els.scanA4Container.classList.toggle('hidden', !showScanA4Preview);
      els.scanToggleA4Btn.textContent = showScanA4Preview ? 'Hide A4 Preview' : '📄 Preview A4 Pages';
      if (showScanA4Preview) refreshScannerA4Preview();
    });
    container.querySelectorAll('.cv-scan-zoom-btn').forEach((b) => {
      b.addEventListener('click', () => {
        scanA4ZoomFactor = Number(b.dataset.scanZoom);
        Engine.applyResponsiveA4Scale(els.scanA4Tray, scanA4ZoomFactor);
      });
    });

    container.querySelectorAll('[data-ed-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.edCmd;
        els.richEditor.focus();
        if (cmd === 'heading') {
          document.execCommand('formatBlock', false, 'h2');
        } else if (cmd === 'addSection') {
          document.execCommand('insertHTML', false, '<h2>NEW SECTION</h2><ul><li>Add bullet achievement here...</li></ul>');
        } else if (cmd === 'clear') {
          els.richEditor.innerHTML = '<p></p>';
        } else {
          document.execCommand(cmd, false, null);
        }
        updateEditorStats();
      });
    });

    els.richEditor.addEventListener('input', updateEditorStats);

    els.scanCheckBtn.addEventListener('click', () => {
      enhanceSource = 'scanner';
      switchMode('enhancer');
    });

    els.scanDocxBtn.addEventListener('click', async () => {
      if (isBusy) return;
      isBusy = true;
      try {
        const fname = `${sanitizeFilenameBase(els.scanExportName.value, 'Updated-Resume')}.docx`;
        const blob = await Engine.exportRichEditorToDocxBlob(fname, els.richEditor, getScannerEffectivePhotoOpts());
        await downloadBlob(blob, fname);
        showToast('Updated Word (.docx) saved!', 'success');
      } catch (err) {
        showToast(err?.message || 'Editor is empty or failed to export.', 'error');
      } finally {
        isBusy = false;
      }
    });

    els.scanPdfBtn.addEventListener('click', async () => {
      if (isBusy) return;
      isBusy = true;
      try {
        const fname = `${sanitizeFilenameBase(els.scanExportName.value, 'Updated-Resume')}.pdf`;
        const blob = await Engine.exportRichEditorToPdfBlob(fname, els.richEditor, getScannerEffectivePhotoOpts());
        await downloadBlob(blob, fname);
        showToast('Updated A4 PDF saved!', 'success');
      } catch (err) {
        showToast(err?.message || 'Editor is empty or failed to export.', 'error');
      } finally {
        isBusy = false;
      }
    });

    // =========================================================
    // MODE 3: GRAMMAR, SENTENCE UPGRADE & QUALITY ENHANCER
    // =========================================================
    function getEnhancerTextAndStruct() {
      if (enhanceSource === 'scanner') {
        return { raw: getEditorPlainText(els.richEditor), struct: null };
      }
      return { raw: Engine.getResumeFlatText(resumeData), struct: resumeData };
    }

    function applySuggestionFix(sugg) {
      let applied = false;
      if (enhanceSource === 'builder') {
        applied = replaceInResumeData(resumeData, sugg.original, sugg.replacement);
        if (applied) saveDraft(resumeData);
      } else {
        applied = replaceInEditorEl(els.richEditor, sugg.original, sugg.replacement);
        if (applied) updateEditorStats();
      }
      if (applied) {
        showToast('Improvement applied!', 'success');
        renderEnhancer();
      } else {
        showToast('Text already updated or modified manually.', 'info');
      }
    }

    function renderEnhancer() {
      els.enhSrcBtns().forEach((btn) => {
        const active = btn.dataset.enhSrc === enhanceSource;
        btn.style.backgroundColor = active ? 'var(--color-primary)' : 'var(--color-surface)';
        btn.style.color = active ? '#ffffff' : 'var(--color-text)';
        btn.style.borderColor = active ? 'var(--color-primary)' : 'var(--color-border)';
      });

      const { raw, struct } = getEnhancerTextAndStruct();
      if (!raw || raw.length < 15) {
        els.enhancerBody.innerHTML = `
          <div class="p-5 rounded-2xl border text-center space-y-2" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <p class="text-sm font-bold">No resume text found in ${enhanceSource === 'builder' ? 'Guided Builder' : 'Scanned Editor'} yet.</p>
            <p class="text-xs" style="color: var(--color-muted);">Fill in your details in Guided Builder or upload a CV in Scanner &amp; Word Editor, then return here to run quality checks.</p>
          </div>
        `;
        return;
      }

      const report = Engine.analyzeResumeQuality(raw, struct);
      lastScanResult = report;
      const scoreColor = report.score >= 80 ? '#10b981' : report.score >= 55 ? '#f59e0b' : '#f43f5e';
      const tierLabel = report.score >= 80 ? 'Strong, Recruiter-Ready CV' : report.score >= 55 ? 'Good Foundation — Polish Suggested' : 'Needs Stronger Impact & Details';
      const grammarFixCount = report.suggestions.filter((s) => s.category.startsWith('Grammar') || s.category.startsWith('Formatting')).length;

      els.enhancerBody.innerHTML = `
        <!-- Score & Checklist -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div class="lg:col-span-4 p-4 rounded-2xl border flex flex-col items-center justify-center text-center gap-2" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <div class="w-24 h-24 rounded-full flex items-center justify-center border-4 text-2xl font-black" style="border-color: ${scoreColor}; color: ${scoreColor};">
              ${report.score}%
            </div>
            <div class="text-sm font-extrabold">${tierLabel}</div>
            <p class="text-xs" style="color: var(--color-muted);">${report.suggestions.length} actionable improvement${report.suggestions.length === 1 ? '' : 's'} detected</p>
          </div>

          <div class="lg:col-span-8 p-4 rounded-2xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-surface);">
            <h3 class="text-sm font-extrabold">Resume Strength Checklist</h3>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              ${report.checklist.map((item) => `
                <div class="p-2.5 rounded-xl border flex items-start gap-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
                  <span class="text-sm shrink-0" aria-hidden="true">${item.passed ? '✅' : '⚠️'}</span>
                  <div class="min-w-0">
                    <div class="text-xs font-bold">${escapeHtml(item.label)}</div>
                    <div class="text-[11px] leading-snug" style="color: var(--color-muted);">${escapeHtml(item.detail)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- AI / Smart Polish Result Container -->
        <div id="cvAiPolishOut" class="hidden p-4 rounded-2xl border space-y-2.5" style="border-color: var(--color-secondary); background-color: var(--color-surface);"></div>

        <!-- Grammar, Action Verbs & Metric Prompts -->
        <div class="p-4 rounded-2xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-surface);">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-extrabold">Suggested Fixes &amp; Sentence Upgrades (${report.suggestions.length})</h3>
            ${grammarFixCount > 1 ? `<button type="button" id="cvApplyAllGrammarBtn" class="btn-secondary min-h-[42px] px-3 py-1.5 text-xs font-bold">Apply All Grammar Fixes (${grammarFixCount})</button>` : ''}
          </div>
          ${report.suggestions.length === 0 ? `
            <div class="p-4 rounded-xl border text-xs font-semibold text-emerald-600" style="border-color: rgba(16,185,129,0.3); background-color: rgba(16,185,129,0.08);">
              Looking sharp! All major grammar, action verb, and quantified metric checks passed.
            </div>
          ` : `
            <div class="space-y-2.5">
              ${report.suggestions.map((s) => `
                <div class="p-3.5 rounded-xl border space-y-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold badge-accent">${escapeHtml(s.category)}</span>
                    <button type="button" data-apply-sugg="${escapeHtml(s.id)}" class="btn-primary min-h-[40px] px-3 py-1.5 text-xs font-bold">
                      Apply Fix
                    </button>
                  </div>
                  <div class="text-xs space-y-1">
                    <div><span class="font-bold text-rose-500">Original:</span> <span class="line-through opacity-80">${escapeHtml(s.original)}</span></div>
                    <div><span class="font-bold text-emerald-600">Upgrade:</span> <span class="font-semibold">${escapeHtml(s.replacement)}</span></div>
                  </div>
                  <p class="text-[11px]" style="color: var(--color-muted);">${escapeHtml(s.reason)}${s.metricsPrompt ? ` — <strong>${escapeHtml(s.metricsPrompt)}</strong>` : ''}</p>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      `;

      els.enhancerBody.querySelectorAll('[data-apply-sugg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const item = (lastScanResult?.suggestions || []).find((s) => s.id === btn.dataset.applySugg);
          if (item) applySuggestionFix(item);
        });
      });

      const applyAllBtn = els.enhancerBody.querySelector('#cvApplyAllGrammarBtn');
      if (applyAllBtn) {
        applyAllBtn.addEventListener('click', () => {
          let count = 0;
          (lastScanResult?.suggestions || [])
            .filter((s) => s.category.startsWith('Grammar') || s.category.startsWith('Formatting'))
            .forEach((s) => {
              const ok = enhanceSource === 'builder'
                ? replaceInResumeData(resumeData, s.original, s.replacement)
                : replaceInEditorEl(els.richEditor, s.original, s.replacement);
              if (ok) count++;
            });
          if (enhanceSource === 'builder') saveDraft(resumeData);
          else updateEditorStats();
          showToast(`Applied ${count} grammar & formatting fix${count === 1 ? '' : 'es'}!`, 'success');
          renderEnhancer();
        });
      }
    }

    els.enhSrcBtns().forEach((btn) => {
      btn.addEventListener('click', () => {
        enhanceSource = btn.dataset.enhSrc;
        renderEnhancer();
      });
    });

    els.enhTargetRole.addEventListener('input', (e) => {
      targetRoleFocus = e.target.value;
    });

    els.runAnalyzeBtn.addEventListener('click', () => {
      renderEnhancer();
      showToast('Resume quality check updated!', 'success');
    });

    els.runAiPolishBtn.addEventListener('click', async () => {
      if (isBusy) return;
      const { raw } = getEnhancerTextAndStruct();
      if (!raw) return;
      const outBox = els.enhancerBody.querySelector('#cvAiPolishOut');
      isBusy = true;
      els.runAiPolishBtn.disabled = true;
      els.runAiPolishBtn.textContent = 'Polishing...';
      try {
        const res = await Ai.polishResumeText({
          text: raw,
          targetRole: els.enhTargetRole.value.trim(),
          tone: 'Professional'
        });
        if (!res || !res.ok) {
          showToast(res?.error || 'Could not polish CV.', 'error');
          return;
        }
        if (outBox) {
          outBox.classList.remove('hidden');
          const modeLabel = res.mode === 'ai' ? 'Gemini AI Polish' : 'Local Offline Polish';
          outBox.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-secondary">${escapeHtml(modeLabel)}</span>
                <h3 class="text-sm font-extrabold">Grammar &amp; Role-Tailored Polish</h3>
              </div>
              <button type="button" id="cvApplyAiToScannerBtn" class="btn-secondary min-h-[42px] px-3 py-1.5 text-xs font-bold">Load into Word Editor</button>
            </div>
            ${Array.isArray(res.roleTips) && res.roleTips.length ? `
              <div class="p-2.5 rounded-xl border text-xs space-y-1" style="border-color: var(--color-border); background-color: var(--color-bg);">
                <div class="font-bold">Role-Tailoring Tips${els.enhTargetRole.value ? ` for ${escapeHtml(els.enhTargetRole.value)}` : ''}:</div>
                <ul class="list-disc pl-4 space-y-0.5" style="color: var(--color-muted);">
                  ${res.roleTips.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
            ${Array.isArray(res.corrections) && res.corrections.length ? `
              <ul class="list-disc pl-5 text-xs space-y-1" style="color: var(--color-muted);">
                ${res.corrections.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
              </ul>
            ` : ''}
            <textarea readonly rows="6" class="app-input w-full px-3 py-2 text-xs leading-relaxed">${escapeHtml(res.polishedText || res.fixedText)}</textarea>
          `;
          outBox.querySelector('#cvApplyAiToScannerBtn').addEventListener('click', () => {
            els.richEditor.innerHTML = Engine.extractedTextToEditorHtml(res.polishedText || res.fixedText);
            updateEditorStats();
            enhanceSource = 'scanner';
            switchMode('scanner');
            showToast('Polished CV loaded into Word editor!', 'success');
          });
        }
      } catch (err) {
        showToast(err?.message || 'Failed to polish CV.', 'error');
      } finally {
        isBusy = false;
        els.runAiPolishBtn.disabled = false;
        els.runAiPolishBtn.textContent = '🤖 AI / Smart Polish & Tailor';
      }
    });

    // Responsive A4 re-scaling on viewport / container resize
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (activeMode === 'builder' && builderStep === 3) {
          Engine.applyResponsiveA4Scale(container.querySelector('#cvLivePreviewWrap'), a4ZoomFactor);
        }
        if (activeMode === 'scanner' && showScanA4Preview) {
          Engine.applyResponsiveA4Scale(els.scanA4Tray, scanA4ZoomFactor);
        }
      });
      ro.observe(container);
    }

    window.addEventListener('online', refreshAiStatusBadge);
    window.addEventListener('offline', refreshAiStatusBadge);
    window.addEventListener('thronearz:web-ai-config-changed', refreshAiStatusBadge);
    window.addEventListener('thronearz:network-change', refreshAiStatusBadge);

    // Initial render
    refreshAiStatusBadge();
    switchMode('builder');
    renderBuilderStep();
    updateEditorStats();
  });
})();
