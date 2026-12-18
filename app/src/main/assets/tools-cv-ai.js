(() => {
  const WEAK_STARTERS = [
    { re: /^(?:i\s+was\s+|we\s+were\s+)?responsible\s+for\s+(?:managing|leading|overseeing)\b/i, verb: 'Managed' },
    { re: /^(?:i\s+was\s+|we\s+were\s+)?responsible\s+for\b/i, verb: 'Led' },
    { re: /^(?:my\s+)?duties\s+included\b/i, verb: 'Executed' },
    { re: /^(?:i\s+|we\s+)?worked\s+(?:closely\s+)?on\b/i, verb: 'Developed' },
    { re: /^(?:i\s+|we\s+)?helped\s+(?:the\s+team\s+)?(?:with|to|in)\b/i, verb: 'Collaborated to' },
    { re: /^(?:i\s+|we\s+)?helped\b/i, verb: 'Supported' },
    { re: /^(?:i\s+|we\s+)?assisted\s+(?:with|in|on)\b/i, verb: 'Supported' },
    { re: /^(?:i\s+|we\s+)?handled\b/i, verb: 'Streamlined' },
    { re: /^(?:i\s+|we\s+)?managed\b/i, verb: 'Managed' },
    { re: /^(?:i\s+|we\s+)?fixed\b/i, verb: 'Resolved' },
    { re: /^(?:i\s+|we\s+)?built\b/i, verb: 'Built' },
    { re: /^(?:i\s+|we\s+)?created\b/i, verb: 'Created' },
    { re: /^(?:i\s+|we\s+)?made\b/i, verb: 'Engineered' },
    { re: /^(?:i\s+|we\s+)?did\b/i, verb: 'Executed' },
    { re: /^(?:i\s+|we\s+)?used\b/i, verb: 'Utilized' },
    { re: /^(?:i\s+|we\s+)?wrote\b/i, verb: 'Authored' },
    { re: /^(?:i\s+|we\s+)?tested\b/i, verb: 'Validated' },
    { re: /^(?:i\s+|we\s+)?designed\b/i, verb: 'Designed' },
    { re: /^(?:i\s+|we\s+)?improved\b/i, verb: 'Optimized' }
  ];

  const STRONG_OPENERS = [
    'Delivered', 'Engineered', 'Spearheaded', 'Executed', 'Implemented',
    'Optimized', 'Streamlined', 'Architected', 'Coordinated', 'Accelerated'
  ];

  function capitalizeFirst(str) {
    const s = String(str || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  function getAiStatus() {
    const app = window.AppCore || {};
    const aiReady = typeof app.hasAiBackendReady === 'function' ? app.hasAiBackendReady() : false;
    const online = typeof app.isOnlineForAi === 'function' ? app.isOnlineForAi() : Boolean(navigator.onLine);
    const active = Boolean(aiReady && online);
    let label = 'Local Smart Mode (Offline Fallback)';
    if (active) {
      label = window.AndroidBridge ? 'AI Ready (Native Gemini)' : 'AI Ready (Web Proxy)';
    } else if (!online) {
      label = 'Offline — Local Fallback Active';
    } else if (!aiReady) {
      label = 'Local Mode (Configure Web AI for Gemini)';
    }
    return { aiReady, online, active, label };
  }

  function stripEmailArtifacts(raw) {
    const lines = String(raw || '').split(/\r?\n/);
    const filtered = lines.filter((line) => {
      const t = line.trim();
      if (!t) return true;
      if (/^(subject|dear|hi|hello|greetings|sincerely|best regards|kind regards|warm regards|regards|thanks|thank you)[,:!\s]/i.test(t) && t.length < 60) {
        return false;
      }
      if (/^(best|yours truly|cheers),?$/i.test(t)) return false;
      return true;
    });
    return filtered.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function buildLocalSummary(opts = {}) {
    const jobTitle = String(opts.jobTitle || opts.targetRole || 'Dedicated Professional').trim();
    const targetRole = String(opts.targetRole || '').trim();
    const yearsExp = String(opts.yearsExp || '').trim();
    const skillsArr = String(opts.skills || '')
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5);
    const expCompanies = Array.isArray(opts.experiences)
      ? opts.experiences.map((e) => (e.company || e.role || '').trim()).filter(Boolean).slice(0, 2)
      : [];
    const notes = String(opts.extraNotes || '').trim();

    const expPhrase = yearsExp ? ` with ${yearsExp} of hands-on experience` : ' with a strong track record of delivery';
    const skillsPhrase = skillsArr.length ? ` specializing in ${skillsArr.join(', ')}` : '';
    const s1 = `Results-driven ${jobTitle}${expPhrase}${skillsPhrase}.`;

    let s2 = '';
    if (notes) {
      s2 = notes.replace(/[.!?]+$/, '') + '.';
    } else if (expCompanies.length) {
      s2 = `Experienced in collaborating across teams at ${expCompanies.join(' and ')} to streamline workflows and deliver measurable outcomes.`;
    } else {
      s2 = 'Proven ability to solve complex problems, maintain high quality standards, and drive measurable performance gains.';
    }

    const s3 = targetRole && targetRole.toLowerCase() !== jobTitle.toLowerCase()
      ? `Focused on bringing reliable execution and impact as a ${targetRole}.`
      : 'Committed to continuous improvement, clear communication, and impactful results.';

    return `${s1} ${s2} ${s3}`.replace(/\s{2,}/g, ' ').trim();
  }

  async function draftResumeSummary(opts = {}) {
    const localDraft = buildLocalSummary(opts);
    const status = getAiStatus();
    if (!status.active || typeof window.AppCore?.checkGrammarWithAi !== 'function') {
      return { ok: true, text: localDraft, mode: 'local', note: 'Drafted locally (offline / fallback mode).' };
    }

    try {
      const res = await window.AppCore.checkGrammarWithAi({
        text: localDraft,
        language: 'English',
        tone: 'Professional'
      });
      if (res && res.ok) {
        const candidate = stripEmailArtifacts(res.polishedEmail || res.fixedText || '');
        if (candidate && candidate.length >= 40 && !/^(dear|hello)\b/i.test(candidate)) {
          return { ok: true, text: candidate, mode: 'ai', note: 'Polished with Gemini AI.' };
        }
      }
    } catch {}

    return { ok: true, text: localDraft, mode: 'local', note: 'Drafted locally (AI fallback).' };
  }

  function convertNotesLocally(rawNotes) {
    const chunks = String(rawNotes || '')
      .split(/\r?\n|(?<=[.!?;])\s+/)
      .map((s) => s.replace(/^[\s•\-\*▪▸\d.)]+/, '').trim())
      .filter((s) => s.length >= 4);

    if (!chunks.length) return [];

    return chunks.map((chunk, idx) => {
      let text = chunk.replace(/\s{2,}/g, ' ').trim();
      text = text.replace(/^(i|we|my team and i)\s+/i, '');

      let matched = false;
      for (const rule of WEAK_STARTERS) {
        if (rule.re.test(text)) {
          const rest = text.replace(rule.re, '').trim();
          text = rest ? `${rule.verb} ${rest}` : `${rule.verb} key project deliverables`;
          matched = true;
          break;
        }
      }

      if (!matched) {
        const first = text.split(/\s+/)[0].replace(/[^a-z]/gi, '');
        if (!first || first.length < 3) {
          text = `${STRONG_OPENERS[idx % STRONG_OPENERS.length]} ${text}`;
        } else {
          text = capitalizeFirst(text);
        }
      }

      text = capitalizeFirst(text).replace(/[.;,]+$/, '');
      const hasNumber = /\d/.test(text);
      if (!hasNumber) {
        text += ', improving efficiency by [X%]';
      }
      return `${text}.`;
    });
  }

  async function convertNotesToBullets({ rawNotes, role = '', targetRole = '' }) {
    const localBullets = convertNotesLocally(rawNotes);
    if (!localBullets.length) {
      return { ok: false, error: 'Enter a few words or notes about your work experience first.' };
    }

    const status = getAiStatus();
    if (!status.active || typeof window.AppCore?.checkGrammarWithAi !== 'function') {
      return {
        ok: true,
        bullets: localBullets,
        bulletsText: localBullets.join('\n'),
        mode: 'local',
        note: 'Converted to action bullets locally (offline / fallback mode).'
      };
    }

    try {
      const contextPrefix = role || targetRole ? `Experience for ${role || targetRole}:\n` : '';
      const inputBlock = contextPrefix + localBullets.map((b) => `- ${b}`).join('\n');
      const res = await window.AppCore.checkGrammarWithAi({
        text: inputBlock,
        language: 'English',
        tone: 'Professional'
      });
      if (res && res.ok) {
        const rawOut = stripEmailArtifacts(res.polishedEmail || res.fixedText || '');
        const lines = rawOut
          .split(/\r?\n/)
          .map((l) => l.replace(/^[\s•\-\*▪▸\d.)]+/, '').trim())
          .filter((l) => l.length >= 10 && !/^experience for\b/i.test(l));
        if (lines.length >= 1) {
          return {
            ok: true,
            bullets: lines,
            bulletsText: lines.join('\n'),
            mode: 'ai',
            note: 'Action bullets refined with Gemini AI.'
          };
        }
      }
    } catch {}

    return {
      ok: true,
      bullets: localBullets,
      bulletsText: localBullets.join('\n'),
      mode: 'local',
      note: 'Converted locally (AI fallback).'
    };
  }

  function extractRoleTips(rawText, targetRole) {
    const role = String(targetRole || '').trim();
    if (!role) return [];
    const lowerText = String(rawText || '').toLowerCase();
    const roleWords = role.toLowerCase().split(/\s+/).filter((w) => w.length >= 3);
    const tips = [];
    const missingWords = roleWords.filter((w) => !lowerText.includes(w));
    if (missingWords.length) {
      tips.push(`Include exact target role phrasing (${role}) in your headline or summary for ATS matching.`);
    }
    if (!/\d+%|\$\d+|\d+\+/.test(rawText)) {
      tips.push(`Quantify at least 2–3 achievements relevant to ${role} (e.g., % growth, response time, revenue, team size).`);
    }
    if (!/skills/i.test(lowerText)) {
      tips.push(`Ensure a dedicated Skills section highlights core tools for ${role}.`);
    }
    return tips;
  }

  async function polishResumeText({ text, targetRole = '', tone = 'Professional' }) {
    const clean = String(text || '').trim();
    if (!clean) return { ok: false, error: 'No resume text provided.' };

    const roleTips = extractRoleTips(clean, targetRole);
    const status = getAiStatus();

    if (status.active && typeof window.AppCore?.checkGrammarWithAi === 'function') {
      try {
        const res = await window.AppCore.checkGrammarWithAi({
          text: clean.slice(0, 3200),
          language: 'English',
          tone
        });
        if (res && res.ok) {
          const polished = stripEmailArtifacts(res.polishedEmail || res.fixedText || '');
          if (polished) {
            return {
              ok: true,
              mode: 'ai',
              fixedText: stripEmailArtifacts(res.fixedText || polished),
              polishedText: polished,
              corrections: Array.isArray(res.corrections) ? res.corrections : [],
              roleTips
            };
          }
        }
      } catch {}
    }

    // Local fallback polish using quality engine
    const Engine = window.CvStudioEngine;
    let localPolished = clean;
    const corrections = [];
    if (Engine && typeof Engine.analyzeResumeQuality === 'function') {
      const report = Engine.analyzeResumeQuality(clean, null);
      report.suggestions.forEach((s) => {
        if (localPolished.includes(s.original)) {
          localPolished = localPolished.split(s.original).join(s.replacement);
          corrections.push(`${s.category}: "${s.original}" -> "${s.replacement}"`);
        }
      });
    }

    return {
      ok: true,
      mode: 'local',
      fixedText: localPolished,
      polishedText: localPolished,
      corrections,
      roleTips
    };
  }

  // =========================================================
  // PROFILE / PASSPORT PHOTO PROCESSOR (HTML + PDF + DOCX)
  // =========================================================
  async function processProfilePhotoFile(fileOrBlob, shape = 'passport') {
    const dataUrl = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Could not read photo file.'));
      r.readAsDataURL(fileOrBlob);
    });

    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      el.src = dataUrl;
    });

    const targetW = shape === 'passport' ? 270 : 300;
    const targetH = shape === 'passport' ? 350 : 300;
    const targetRatio = targetW / targetH;
    const srcW = img.naturalWidth || 1;
    const srcH = img.naturalHeight || 1;
    const srcRatio = srcW / srcH;

    let cropW = srcW;
    let cropH = srcH;
    let sx = 0;
    let sy = 0;
    if (srcRatio > targetRatio) {
      cropW = srcH * targetRatio;
      sx = (srcW - cropW) / 2;
    } else {
      cropH = srcW / targetRatio;
      // Bias slightly upward for portrait faces
      sy = Math.max(0, (srcH - cropH) * 0.25);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.88);
  }

  async function preparePhotoBytesForPdf(photoDataUrl, shape = 'passport') {
    if (!photoDataUrl) return null;
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load profile photo.'));
      el.src = photoDataUrl;
    });

    const w = shape === 'passport' ? 270 : 300;
    const h = shape === 'passport' ? 350 : 300;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // Clip to frame shape
    ctx.save();
    ctx.beginPath();
    if (shape === 'circle') {
      const r = Math.min(w, h) / 2 - 2;
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    } else {
      const rad = shape === 'passport' ? 12 : 28;
      ctx.roundRect(1, 1, w - 2, h - 2, rad);
    }
    ctx.clip();

    const srcRatio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
    const dstRatio = w / h;
    let cw = img.naturalWidth;
    let ch = img.naturalHeight;
    let sx = 0;
    let sy = 0;
    if (srcRatio > dstRatio) {
      cw = ch * dstRatio;
      sx = (img.naturalWidth - cw) / 2;
    } else {
      ch = cw / dstRatio;
      sy = Math.max(0, (img.naturalHeight - ch) * 0.25);
    }
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, w, h);
    ctx.restore();

    // Subtle crisp frame stroke
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(w / 2, h / 2, Math.min(w, h) / 2 - 2, 0, Math.PI * 2);
    } else {
      const rad = shape === 'passport' ? 12 : 28;
      ctx.roundRect(2, 2, w - 4, h - 4, rad);
    }
    ctx.stroke();

    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const buf = await blob.arrayBuffer();
    return { bytes: new Uint8Array(buf), width: w, height: h };
  }

  window.CvAiAssistant = {
    getAiStatus,
    draftResumeSummary,
    convertNotesToBullets,
    polishResumeText,
    processProfilePhotoFile,
    preparePhotoBytesForPdf
  };
})();
