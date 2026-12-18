(() => {
  const { escapeHtml } = window.AppCore;

  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  function createBlankResumeData() {
    return {
      personal: {
        fullName: '',
        jobTitle: '',
        email: '',
        phone: '',
        location: '',
        portfolio: '',
        summary: '',
        photoDataUrl: '',
        showPhoto: true,
        photoShape: 'passport'
      },
      experiences: [
        { id: uid(), role: '', company: '', dates: '', bullets: '' }
      ],
      education: [
        { id: uid(), degree: '', school: '', dates: '', details: '' }
      ],
      skills: '',
      projects: [],
      certifications: '',
      languages: '',
      settings: {
        pageLength: '1page',
        template: 'modern',
        accentColor: '#4f46e5'
      }
    };
  }

  function createSampleResumeData() {
    return {
      personal: {
        fullName: 'Aarav Sharma',
        jobTitle: 'Full-Stack Software Engineer',
        email: 'aarav.sharma@example.com',
        phone: '+91 98765 43210',
        location: 'Bengaluru, India',
        portfolio: 'linkedin.com/in/aaravsharma',
        summary: 'Results-driven software engineer with 4+ years of experience building fast web and mobile applications. Skilled in JavaScript, TypeScript, and cloud APIs with a track record of improving performance and user retention.',
        photoDataUrl: '',
        showPhoto: true,
        photoShape: 'passport'
      },
      experiences: [
        {
          id: uid(),
          role: 'Software Engineer',
          company: 'NovaTech Solutions',
          dates: '2023 - Present',
          bullets: [
            'Led frontend migration to modular components, reducing page load time by 38%.',
            'Built automated document workflows serving 25,000+ monthly active users.',
            'Collaborated with product designers to launch mobile-first accessibility updates.'
          ].join('\n')
        },
        {
          id: uid(),
          role: 'Junior Web Developer',
          company: 'BrightPixel Studio',
          dates: '2021 - 2023',
          bullets: [
            'Engineered responsive client dashboards and REST integrations across 12 releases.',
            'Reduced API error rates by 27% by adding client-side validation and retry queues.'
          ].join('\n')
        }
      ],
      education: [
        {
          id: uid(),
          degree: 'B.Tech in Computer Science',
          school: 'National Institute of Technology',
          dates: '2017 - 2021',
          details: 'CGPA: 8.7 / 10'
        }
      ],
      skills: 'JavaScript, TypeScript, React, Kotlin, Node.js, SQL, REST APIs, Tailwind CSS, Git',
      projects: [
        {
          id: uid(),
          name: 'Client-Side PDF & OCR Suite',
          link: 'github.com/aarav/pdf-studio',
          description: 'Built an offline-first document converter supporting instant PDF merges, compression, and OCR.'
        }
      ],
      certifications: 'AWS Certified Cloud Practitioner (2024)\nGoogle UX Design Foundations (2023)',
      languages: 'English (Fluent), Hindi (Native)',
      settings: {
        pageLength: '1page',
        template: 'modern',
        accentColor: '#4f46e5'
      }
    };
  }

  function toPdfSafeText(str) {
    return String(str ?? '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\u2014/g, '--')
      .replace(/\u2013/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
  }

  function hexToRgb01(hex) {
    const clean = String(hex || '#4f46e5').replace('#', '');
    if (clean.length !== 6) return { r: 0.31, g: 0.27, b: 0.9 };
    return {
      r: parseInt(clean.slice(0, 2), 16) / 255,
      g: parseInt(clean.slice(2, 4), 16) / 255,
      b: parseInt(clean.slice(4, 6), 16) / 255
    };
  }

  function parseBullets(raw) {
    return String(raw || '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s•\-\*▪▸]+/, '').trim())
      .filter(Boolean);
  }

  function parseListItems(raw) {
    return String(raw || '')
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function getResumeFlatText(data) {
    const parts = [];
    const p = data.personal || {};
    if (p.fullName) parts.push(p.fullName);
    if (p.jobTitle) parts.push(p.jobTitle);
    const contact = [p.email, p.phone, p.location, p.portfolio].filter(Boolean).join(' | ');
    if (contact) parts.push(contact);
    if (p.summary) parts.push('Summary\n' + p.summary);

    if (Array.isArray(data.experiences)) {
      data.experiences.forEach((exp) => {
        const hdr = [exp.role, exp.company, exp.dates].filter(Boolean).join(' — ');
        if (hdr) parts.push(hdr);
        if (exp.bullets) parts.push(exp.bullets);
      });
    }
    if (Array.isArray(data.projects)) {
      data.projects.forEach((pr) => {
        if (pr.name || pr.description) {
          parts.push([pr.name, pr.link].filter(Boolean).join(' — ') + '\n' + (pr.description || ''));
        }
      });
    }
    if (Array.isArray(data.education)) {
      data.education.forEach((ed) => {
        const line = [ed.degree, ed.school, ed.dates, ed.details].filter(Boolean).join(' | ');
        if (line) parts.push(line);
      });
    }
    if (data.skills) parts.push('Skills: ' + data.skills);
    if (data.certifications) parts.push('Certifications:\n' + data.certifications);
    if (data.languages) parts.push('Languages: ' + data.languages);
    return parts.join('\n\n').trim();
  }

  function getLayoutProfile(data) {
    const settings = data.settings || {};
    const pageLength = settings.pageLength || '1page';
    const template = settings.template || 'modern';

    // Estimate visual units (each line ~1 unit, headers ~2 units)
    let units = 5; // Header + contact
    const p = data.personal || {};
    if (p.summary) units += 2 + Math.ceil(p.summary.length / 82);
    (data.experiences || []).forEach((e) => {
      if (e.role || e.company || e.bullets) {
        units += 2.2;
        parseBullets(e.bullets).forEach((b) => {
          units += Math.max(1, Math.ceil(b.length / 76)) * 1.05;
        });
      }
    });
    (data.projects || []).forEach((pr) => {
      if (pr.name || pr.description) {
        units += 1.8 + Math.ceil((pr.description || '').length / 80);
      }
    });
    (data.education || []).forEach((ed) => {
      if (ed.degree || ed.school) units += 2.2;
    });
    if (data.skills && data.skills.trim()) units += 2 + Math.ceil(data.skills.length / 85);
    if (data.certifications && data.certifications.trim()) {
      units += 1.6 + data.certifications.split(/\r?\n/).filter(Boolean).length;
    }
    if (data.languages && data.languages.trim()) units += 1.6;

    const capacityPerPage = template === 'compact' ? 46 : pageLength === '1page' ? 42 : 38;
    const estPages = Math.max(0.2, units / capacityPerPage);

    let density = 'normal';
    let fontSize = 10.2;
    let margin = 38;
    let lineMult = 1.38;
    let sectionGap = 11;

    if (pageLength === '1page') {
      if (estPages > 1.02) {
        density = 'ultra-tight';
        fontSize = 9.0;
        margin = 26;
        lineMult = 1.24;
        sectionGap = 7;
      } else {
        density = 'tight';
        fontSize = 9.6;
        margin = 32;
        lineMult = 1.30;
        sectionGap = 9;
      }
    } else if (pageLength === '2pages') {
      density = 'spacious';
      fontSize = 10.6;
      margin = 42;
      lineMult = 1.44;
      sectionGap = 13;
    } else {
      // autofit
      if (estPages > 1.0 && estPages <= 1.22) {
        density = 'tight';
        fontSize = 9.4;
        margin = 30;
        lineMult = 1.28;
        sectionGap = 8;
      }
    }

    if (template === 'compact') {
      fontSize = Math.max(8.8, fontSize - 0.5);
      margin = Math.max(24, margin - 6);
      lineMult = Math.max(1.22, lineMult - 0.06);
      sectionGap = Math.max(6, sectionGap - 2);
    }

    let fitStatus = 'ok';
    let fitMessage = '';
    if (pageLength === '1page') {
      if (estPages > 1.18) {
        fitStatus = 'overflow';
        fitMessage = `Estimated ~${estPages.toFixed(1)} pages — trim 2–3 bullets or switch to 2 Pages.`;
      } else if (estPages > 0.92) {
        fitStatus = 'tight';
        fitMessage = `1-Page Tight Fit (${Math.min(100, Math.round(estPages * 100))}% full)`;
      } else {
        fitMessage = `Fits cleanly on 1 Page (${Math.round(estPages * 100)}% full)`;
      }
    } else if (pageLength === '2pages') {
      if (estPages < 1.15) {
        fitStatus = 'tight';
        fitMessage = `Currently ~${estPages.toFixed(1)} pages — add details or switch to 1 Page.`;
      } else if (estPages > 2.08) {
        fitStatus = 'overflow';
        fitMessage = `Estimated ~${estPages.toFixed(1)} pages — trim older bullets to stay within 2 pages.`;
      } else {
        fitMessage = `Balanced 2-Page Layout (~${Math.min(2, estPages).toFixed(1)} pages)`;
      }
    } else {
      fitMessage = `Auto Fit: ~${Math.max(1, Math.ceil(estPages))} page${estPages > 1.15 ? 's' : ''}`;
    }

    return {
      pageLength,
      template,
      density,
      fontSize,
      margin,
      lineMult,
      sectionGap,
      estPages,
      fitStatus,
      fitMessage
    };
  }

  // =========================================================
  // TRUE A4 SHEET PAGINATED PREVIEW (595.28pt x 841.89pt -> 794px x 1123px)
  // =========================================================
  const A4_PT_W = 595.28;
  const A4_PT_H = 841.89;
  const A4_PX_W = 794;
  const A4_PX_H = 1123;
  const PT_TO_PX = A4_PX_W / A4_PT_W; // ~1.3338

  function getPhotoMetricsPt(personal) {
    const p = personal || {};
    const hasPhoto = Boolean(p.photoDataUrl && p.showPhoto !== false);
    if (!hasPhoto) return { hasPhoto: false, w: 0, h: 0, reserveW: 0, shape: 'passport' };
    const shape = p.photoShape === 'circle' ? 'circle' : p.photoShape === 'square' ? 'square' : 'passport';
    const w = shape === 'passport' ? 54 : 60;
    const h = shape === 'passport' ? 70 : 60;
    return { hasPhoto: true, w, h, reserveW: w + 14, shape };
  }

  function estimateWrappedLinesCount(text, fontSizePt, availPt, bold = false) {
    const s = String(text || '').trim();
    if (!s) return 0;
    const avgCharW = fontSizePt * (bold ? 0.56 : 0.50);
    const charsPerLine = Math.max(12, Math.floor(availPt / avgCharW));
    const words = s.split(/\s+/);
    let lines = 1;
    let curLen = 0;
    for (const w of words) {
      const add = curLen ? w.length + 1 : w.length;
      if (curLen + add > charsPerLine) {
        lines++;
        curLen = w.length;
      } else {
        curLen += add;
      }
    }
    return lines;
  }

  function renderPhotoImgHtml(photoDataUrl, photoShape, pxW, pxH, accent) {
    const radius = photoShape === 'circle' ? '9999px' : photoShape === 'passport' ? '6px' : '10px';
    return `<div style="width:${pxW}px;height:${pxH}px;flex-shrink:0;border-radius:${radius};overflow:hidden;border:2px solid ${accent || '#cbd5e1'};box-shadow:0 2px 8px rgba(15,23,42,0.12);background:#f8fafc;"><img src="${photoDataUrl}" alt="Profile Photo" style="width:100%;height:100%;object-fit:cover;display:block;"></div>`;
  }

  function renderStructuredA4PagesHtml(data) {
    const p = data.personal || {};
    const layout = getLayoutProfile(data);
    const template = layout.template;
    const isClassic = template === 'classic';
    const accent = data.settings?.accentColor || '#4f46e5';
    const marginPt = layout.margin;
    const marginPx = Math.round(marginPt * PT_TO_PX);
    const maxWPt = A4_PT_W - marginPt * 2;
    const bottomReservePt = marginPt + 16;
    const contentHeightPt = A4_PT_H - marginPt - bottomReservePt;
    const photoMeta = getPhotoMetricsPt(p);

    const contacts = [p.email, p.phone, p.location, p.portfolio].filter(Boolean);
    const exps = (data.experiences || []).filter((e) => e.role || e.company || e.bullets);
    const projs = (data.projects || []).filter((pr) => pr.name || pr.description);
    const edus = (data.education || []).filter((e) => e.degree || e.school || e.details);
    const skillsList = parseListItems(data.skills);
    const certsList = String(data.certifications || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const langsList = parseListItems(data.languages);

    const fontFam = isClassic ? 'Georgia, "Times New Roman", serif' : 'Inter, system-ui, -apple-system, sans-serif';
    const basePx = (layout.fontSize * PT_TO_PX).toFixed(1);
    const lhPt = layout.fontSize * layout.lineMult;

    // Build header HTML & exact height in pt
    const nameSizePt = template === 'compact' ? 18 : 21;
    const contactAvailPt = maxWPt - photoMeta.reserveW - (template === 'modern' ? 10 : 0);
    const contactLines = contacts.length ? estimateWrappedLinesCount(contacts.join(' | '), 9.2, contactAvailPt) : 0;
    let hdrTextHeightPt = nameSizePt + 5 + (p.jobTitle ? 16 : 0) + contactLines * 12.5 + 10;
    const hdrTotalHeightPt = Math.max(hdrTextHeightPt, photoMeta.hasPhoto ? photoMeta.h + 10 : 0);

    const photoHtml = photoMeta.hasPhoto
      ? renderPhotoImgHtml(p.photoDataUrl, photoMeta.shape, Math.round(photoMeta.w * PT_TO_PX), Math.round(photoMeta.h * PT_TO_PX), isClassic ? '#0f172a' : accent)
      : '';

    const buildHeaderHtml = () => {
      if (isClassic) {
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:2px solid #0f172a;padding-bottom:11px;margin-bottom:8px;">
            <div style="flex:1;min-width:0;text-align:${photoMeta.hasPhoto ? 'left' : 'center'};">
              <div style="font-size:${Math.round(nameSizePt * PT_TO_PX)}px;font-weight:800;color:#0f172a;line-height:1.15;">${escapeHtml(p.fullName || 'Your Full Name')}</div>
              ${p.jobTitle ? `<div style="font-size:15.5px;font-weight:700;color:#334155;margin-top:3px;">${escapeHtml(p.jobTitle)}</div>` : ''}
              ${contacts.length ? `<div style="font-size:12.2px;color:#475569;margin-top:6px;line-height:1.35;">${contacts.map(escapeHtml).join(' &bull; ')}</div>` : ''}
            </div>
            ${photoHtml}
          </div>
        `;
      }
      if (template === 'compact') {
        return `
          <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:16px;border-bottom:2px solid ${accent};padding-bottom:10px;margin-bottom:8px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:${Math.round(nameSizePt * PT_TO_PX)}px;font-weight:800;color:#0f172a;line-height:1.15;">${escapeHtml(p.fullName || 'Your Full Name')}</div>
              ${p.jobTitle ? `<div style="font-size:14.5px;font-weight:700;color:${accent};margin-top:3px;">${escapeHtml(p.jobTitle)}</div>` : ''}
              ${contacts.length ? `<div style="font-size:11.8px;color:#475569;margin-top:5px;line-height:1.35;">${contacts.map(escapeHtml).join(' &bull; ')}</div>` : ''}
            </div>
            ${photoHtml}
          </div>
        `;
      }
      return `
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:10px;">
          <div style="flex:1;min-width:0;border-left:4.5px solid ${accent};padding-left:13px;">
            <div style="font-size:${Math.round(nameSizePt * PT_TO_PX)}px;font-weight:800;color:#0f172a;line-height:1.15;">${escapeHtml(p.fullName || 'Your Full Name')}</div>
            ${p.jobTitle ? `<div style="font-size:15.5px;font-weight:700;color:${accent};margin-top:3px;">${escapeHtml(p.jobTitle)}</div>` : ''}
            ${contacts.length ? `<div style="font-size:12.2px;color:#475569;margin-top:6px;line-height:1.35;">${contacts.map(escapeHtml).join(' &bull; ')}</div>` : ''}
          </div>
          ${photoHtml}
        </div>
      `;
    };

    const sectionHeaderHtml = (label) => {
      const szPx = ((layout.fontSize + 0.8) * PT_TO_PX).toFixed(1);
      const topPx = Math.round(layout.sectionGap * 0.55 * PT_TO_PX);
      if (isClassic) {
        return `<div style="font-size:${szPx}px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#0f172a;border-bottom:1.4px solid #0f172a;padding-bottom:3px;margin-top:${topPx}px;margin-bottom:7px;">${escapeHtml(label)}</div>`;
      }
      if (template === 'compact') {
        return `<div style="font-size:${szPx}px;font-weight:800;letter-spacing:0.05em;text-transform:uppercase;color:${accent};border-bottom:1px solid #cbd5e1;padding-bottom:2px;margin-top:${topPx}px;margin-bottom:6px;">${escapeHtml(label)}</div>`;
      }
      return `<div style="font-size:${szPx}px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:${accent};border-bottom:1px solid ${accent}40;padding-bottom:3px;margin-top:${topPx}px;margin-bottom:7px;">${escapeHtml(label)}</div>`;
    };

    // Build atomic flow items with exact heightPt matching PDF layout
    const flowItems = [];
    const addSec = (title) => {
      flowItems.push({ heightPt: layout.sectionGap * 0.55 + layout.fontSize + 11, html: sectionHeaderHtml(title), isSection: true });
    };
    const addPara = (text, opts = {}) => {
      const sz = opts.size || layout.fontSize;
      const indent = opts.indent || 0;
      const lines = Math.max(1, estimateWrappedLinesCount(text, sz, maxWPt - indent, Boolean(opts.bold)));
      const h = lines * (sz * layout.lineMult) + (opts.gapAfter || 2);
      const pxSz = (sz * PT_TO_PX).toFixed(1);
      if (opts.bullet) {
        flowItems.push({
          heightPt: h,
          html: `<div style="display:flex;align-items:flex-start;gap:8px;padding-left:8px;margin-bottom:2.5px;font-size:${pxSz}px;line-height:${layout.lineMult};color:#1e293b;"><span style="font-weight:800;color:#0f172a;">&bull;</span><span style="flex:1;">${escapeHtml(text)}</span></div>`
        });
      } else {
        flowItems.push({
          heightPt: h,
          html: `<p style="margin:0 0 3px 0;padding-left:${Math.round(indent * PT_TO_PX)}px;font-size:${pxSz}px;line-height:${layout.lineMult};font-weight:${opts.bold ? '700' : '400'};color:${opts.color || '#1e293b'};">${escapeHtml(text)}</p>`
        });
      }
    };

    if (p.summary && p.summary.trim()) {
      addSec('Professional Summary');
      addPara(p.summary.trim());
    }

    if (exps.length) {
      addSec('Work Experience');
      exps.forEach((exp) => {
        const titleStr = [exp.role || 'Role', exp.company ? `— ${exp.company}` : ''].filter(Boolean).join(' ');
        const lines = Math.max(1, estimateWrappedLinesCount(titleStr, layout.fontSize + 0.3, maxWPt - (exp.dates ? 90 : 0), true));
        flowItems.push({
          heightPt: lines * lhPt + 2,
          html: `
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-top:3px;margin-bottom:2px;">
              <div style="font-size:${((layout.fontSize + 0.3) * PT_TO_PX).toFixed(1)}px;font-weight:700;color:#0f172a;line-height:${layout.lineMult};">${escapeHtml(exp.role || 'Role')}${exp.company ? ` <span style="font-weight:600;color:#475569;">— ${escapeHtml(exp.company)}</span>` : ''}</div>
              ${exp.dates ? `<div style="font-size:${((layout.fontSize - 0.5) * PT_TO_PX).toFixed(1)}px;font-style:italic;color:#64748b;white-space:nowrap;">${escapeHtml(exp.dates)}</div>` : ''}
            </div>
          `
        });
        parseBullets(exp.bullets).forEach((b) => addPara(b, { indent: 14, bullet: true }));
        flowItems.push({ heightPt: 3, html: '<div style="height:4px;"></div>' });
      });
    }

    if (projs.length) {
      addSec('Projects');
      projs.forEach((pr) => {
        const hdr = [pr.name, pr.link ? `(${pr.link})` : ''].filter(Boolean).join(' ');
        if (hdr) addPara(hdr, { bold: true, color: '#0f172a' });
        if (pr.description) addPara(pr.description, { indent: 8 });
      });
    }

    if (edus.length) {
      addSec('Education');
      edus.forEach((ed) => {
        const titleStr = [ed.degree || 'Degree', ed.school ? `— ${ed.school}` : ''].filter(Boolean).join(' ');
        const lines = Math.max(1, estimateWrappedLinesCount(titleStr, layout.fontSize, maxWPt - (ed.dates ? 80 : 0), true));
        flowItems.push({
          heightPt: lines * lhPt + 2,
          html: `
            <div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-top:2px;margin-bottom:2px;">
              <div style="font-size:${basePx}px;font-weight:700;color:#0f172a;line-height:${layout.lineMult};">${escapeHtml(ed.degree || 'Degree')}${ed.school ? ` <span style="font-weight:600;color:#475569;">— ${escapeHtml(ed.school)}</span>` : ''}</div>
              ${ed.dates ? `<div style="font-size:${((layout.fontSize - 0.5) * PT_TO_PX).toFixed(1)}px;font-style:italic;color:#64748b;white-space:nowrap;">${escapeHtml(ed.dates)}</div>` : ''}
            </div>
          `
        });
        if (ed.details) addPara(ed.details, { size: layout.fontSize - 0.6, color: '#475569' });
      });
    }

    if (skillsList.length) {
      addSec('Skills');
      addPara(skillsList.join(' • '));
    }
    if (certsList.length) {
      addSec('Certifications');
      certsList.forEach((c) => addPara(c, { indent: 14, bullet: true }));
    }
    if (langsList.length) {
      addSec('Languages');
      addPara(langsList.join(' • '));
    }

    // Paginate cleanly across A4 sheets
    const pages = [{ itemsHtml: [buildHeaderHtml()], usedPt: hdrTotalHeightPt }];
    flowItems.forEach((item, idx) => {
      let curPage = pages[pages.length - 1];
      const nextItemH = item.isSection && flowItems[idx + 1] ? item.heightPt + flowItems[idx + 1].heightPt : item.heightPt;
      if (curPage.usedPt + nextItemH > contentHeightPt && curPage.itemsHtml.length > 0) {
        curPage = { itemsHtml: [], usedPt: 0 };
        pages.push(curPage);
      }
      curPage.itemsHtml.push(item.html);
      curPage.usedPt += item.heightPt;
    });

    const totalPages = pages.length;
    const footerName = escapeHtml(p.fullName || 'Resume');

    return `
      <div class="cv-a4-stack">
        ${pages.map((pg, idx) => `
          <div class="cv-a4-sheet-block">
            <div class="cv-a4-sheet-meta">
              <span>A4 Sheet &bull; Page ${idx + 1} of ${totalPages}</span>
              <span>210 &times; 297 mm &bull; ${Math.round(marginPt)}pt margin</span>
            </div>
            <div class="cv-a4-sheet-outer">
              <div class="cv-a4-page" style="width:${A4_PX_W}px;height:${A4_PX_H}px;padding:${marginPx}px;font-family:${fontFam};font-size:${basePx}px;">
                <div style="height:100%;overflow:hidden;">
                  ${pg.itemsHtml.join('')}
                </div>
                ${totalPages > 1 ? `
                  <div style="position:absolute;bottom:18px;right:${marginPx}px;font-size:11px;color:#64748b;">
                    ${footerName} — Page ${idx + 1} of ${totalPages}
                  </div>
                ` : `
                  <div style="position:absolute;bottom:16px;right:${marginPx}px;font-size:10px;color:#94a3b8;">
                    A4 Page 1 of 1
                  </div>
                `}
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderEditorA4PagesHtml(editorEl, photoOpts = {}) {
    const blocks = editorEl ? extractBlocksFromRichEditor(editorEl) : [];
    const marginPt = 44;
    const marginPx = Math.round(marginPt * PT_TO_PX);
    const maxWPt = A4_PT_W - marginPt * 2;
    const contentH = A4_PT_H - marginPt * 2 - 14;
    const hasPhoto = Boolean(photoOpts && photoOpts.photoDataUrl && photoOpts.showPhoto !== false);
    const shape = photoOpts?.photoShape || 'passport';
    const photoW = shape === 'passport' ? 52 : 58;
    const photoH = shape === 'passport' ? 68 : 58;

    const pages = [{ itemsHtml: [], usedPt: 0 }];

    blocks.forEach((b, idx) => {
      const sz = b.heading ? 13 : 10.5;
      const avail = idx === 0 && hasPhoto ? maxWPt - photoW - 14 : maxWPt - (b.bullet ? 14 : 0);
      const lines = Math.max(1, estimateWrappedLinesCount(b.text, sz, avail, b.heading || b.bold));
      const hPt = lines * (sz * 1.42) + (b.heading ? 7 : 4);
      const pxSz = (sz * PT_TO_PX).toFixed(1);

      let html = '';
      if (b.heading) {
        html = `<div style="font-size:${pxSz}px;font-weight:800;color:#2e387a;margin-top:8px;margin-bottom:4px;border-bottom:1px solid #e2e8f0;padding-bottom:2px;">${escapeHtml(b.text)}</div>`;
      } else if (b.bullet) {
        html = `<div style="display:flex;gap:8px;padding-left:10px;margin-bottom:3px;font-size:${pxSz}px;line-height:1.42;color:#1e293b;"><span>&bull;</span><span>${escapeHtml(b.text)}</span></div>`;
      } else {
        html = `<p style="margin:0 0 4px 0;font-size:${pxSz}px;line-height:1.42;font-weight:${b.bold ? '700' : '400'};font-style:${b.italic ? 'italic' : 'normal'};color:#1e293b;">${escapeHtml(b.text)}</p>`;
      }

      let cur = pages[pages.length - 1];
      if (cur.usedPt + hPt > contentH && cur.itemsHtml.length > 0) {
        cur = { itemsHtml: [], usedPt: 0 };
        pages.push(cur);
      }
      cur.itemsHtml.push(html);
      cur.usedPt += hPt;
    });

    if (hasPhoto && pages[0]) {
      const pHtml = renderPhotoImgHtml(photoOpts.photoDataUrl, shape, Math.round(photoW * PT_TO_PX), Math.round(photoH * PT_TO_PX), '#4f46e5');
      pages[0].itemsHtml.unshift(`<div style="float:right;margin:0 0 10px 14px;">${pHtml}</div>`);
    }

    const total = pages.length;
    return `
      <div class="cv-a4-stack">
        ${pages.map((pg, idx) => `
          <div class="cv-a4-sheet-block">
            <div class="cv-a4-sheet-meta">
              <span>A4 Sheet &bull; Page ${idx + 1} of ${total}</span>
              <span>210 &times; 297 mm &bull; Scanned/Edited View</span>
            </div>
            <div class="cv-a4-sheet-outer">
              <div class="cv-a4-page" style="width:${A4_PX_W}px;height:${A4_PX_H}px;padding:${marginPx}px;font-family:Inter, system-ui, sans-serif;font-size:14px;">
                <div style="height:100%;overflow:hidden;">
                  ${pg.itemsHtml.join('') || '<p style="color:#64748b;">No text content yet.</p>'}
                </div>
                <div style="position:absolute;bottom:16px;right:${marginPx}px;font-size:10.5px;color:#64748b;">
                  Page ${idx + 1} of ${total}
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  function applyResponsiveA4Scale(containerEl, zoomFactor = 0) {
    if (!containerEl) return;
    const availW = Math.max(240, (containerEl.clientWidth || 360) - 16);
    const autoScale = Math.min(1, availW / A4_PX_W);
    const scale = zoomFactor > 0 ? zoomFactor : autoScale;

    containerEl.querySelectorAll('.cv-a4-sheet-outer').forEach((outer) => {
      const page = outer.querySelector('.cv-a4-page');
      if (!page) return;
      outer.style.width = `${Math.round(A4_PX_W * scale)}px`;
      outer.style.height = `${Math.round(A4_PX_H * scale)}px`;
      page.style.transform = `scale(${scale})`;
      page.style.transformOrigin = 'top left';
    });
  }

  function renderResumePreviewHtml(data) {
    return renderStructuredA4PagesHtml(data);
  }

  // =========================================================
  // DIRECT PDF & WORD (.docx) EXPORTS FOR STRUCTURED RESUME
  // =========================================================
  async function exportResumeToPdfBlob(data) {
    if (!window.PDFLib) throw new Error('PDF library is still loading.');
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();
    const layout = getLayoutProfile(data);
    const isClassic = layout.template === 'classic';

    const fontReg = await pdfDoc.embedFont(isClassic ? StandardFonts.TimesRoman : StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(isClassic ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold);
    const fontItalic = await pdfDoc.embedFont(isClassic ? StandardFonts.TimesRomanItalic : StandardFonts.HelveticaOblique);

    const pageW = A4_PT_W;
    const pageH = A4_PT_H;
    const margin = layout.margin;
    const maxW = pageW - margin * 2;
    const accentRgb = hexToRgb01(data.settings?.accentColor || '#4f46e5');
    const accent = isClassic ? rgb(0.08, 0.1, 0.16) : rgb(accentRgb.r, accentRgb.g, accentRgb.b);
    const darkText = rgb(0.07, 0.1, 0.16);
    const bodyText = rgb(0.15, 0.2, 0.28);
    const mutedText = rgb(0.36, 0.42, 0.5);

    let page = pdfDoc.addPage([pageW, pageH]);
    let y = pageH - margin;

    const ensureSpace = (needed) => {
      if (y - needed < margin + 16) {
        page = pdfDoc.addPage([pageW, pageH]);
        y = pageH - margin;
      }
    };

    const wrapLines = (text, font, size, availW) => {
      const words = toPdfSafeText(text).split(/\s+/).filter(Boolean);
      const lines = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (font.widthOfTextAtSize(test, size) <= availW) {
          cur = test;
        } else {
          if (cur) lines.push(cur);
          cur = w;
        }
      }
      if (cur) lines.push(cur);
      return lines;
    };

    const p = data.personal || {};
    const photoMeta = getPhotoMetricsPt(p);
    let photoBottomY = y;

    if (photoMeta.hasPhoto && window.CvAiAssistant && typeof window.CvAiAssistant.preparePhotoBytesForPdf === 'function') {
      try {
        const photoObj = await window.CvAiAssistant.preparePhotoBytesForPdf(p.photoDataUrl, photoMeta.shape);
        if (photoObj && photoObj.bytes) {
          const embeddedPhoto = await pdfDoc.embedPng(photoObj.bytes);
          const photoX = pageW - margin - photoMeta.w;
          const photoY = y - photoMeta.h;
          page.drawImage(embeddedPhoto, { x: photoX, y: photoY, width: photoMeta.w, height: photoMeta.h });
          photoBottomY = photoY - 8;
        }
      } catch {}
    }

    const nameText = toPdfSafeText(p.fullName || 'Your Name');
    const roleText = toPdfSafeText(p.jobTitle || '');
    const contactParts = [p.email, p.phone, p.location, p.portfolio].filter(Boolean).map(toPdfSafeText);
    const headerMaxW = maxW - photoMeta.reserveW;

    const nameSize = layout.template === 'compact' ? 18 : 21;
    if (isClassic) {
      if (photoMeta.hasPhoto) {
        wrapLines(nameText, fontBold, nameSize, headerMaxW).forEach((ln) => {
          page.drawText(ln, { x: margin, y: y - nameSize, size: nameSize, font: fontBold, color: darkText });
          y -= nameSize + 4;
        });
        if (roleText) {
          wrapLines(roleText, fontBold, 11.5, headerMaxW).forEach((ln) => {
            page.drawText(ln, { x: margin, y: y - 11.5, size: 11.5, font: fontBold, color: mutedText });
            y -= 15;
          });
        }
        if (contactParts.length) {
          wrapLines(contactParts.join(' | '), fontReg, 9.2, headerMaxW).forEach((ln) => {
            page.drawText(ln, { x: margin, y: y - 9.2, size: 9.2, font: fontReg, color: mutedText });
            y -= 12.5;
          });
        }
        y = Math.min(y, photoBottomY);
      } else {
        const nw = fontBold.widthOfTextAtSize(nameText, nameSize);
        page.drawText(nameText, { x: Math.max(margin, (pageW - nw) / 2), y: y - nameSize, size: nameSize, font: fontBold, color: darkText });
        y -= nameSize + 4;
        if (roleText) {
          const rw = fontBold.widthOfTextAtSize(roleText, 11.5);
          page.drawText(roleText, { x: Math.max(margin, (pageW - rw) / 2), y: y - 11.5, size: 11.5, font: fontBold, color: mutedText });
          y -= 16;
        }
        if (contactParts.length) {
          const cLine = contactParts.join(' | ');
          const cw = fontReg.widthOfTextAtSize(cLine, 9.2);
          if (cw <= maxW) {
            page.drawText(cLine, { x: Math.max(margin, (pageW - cw) / 2), y: y - 9.2, size: 9.2, font: fontReg, color: mutedText });
            y -= 14;
          } else {
            wrapLines(cLine, fontReg, 9.2, maxW).forEach((ln) => {
              page.drawText(ln, { x: margin, y: y - 9.2, size: 9.2, font: fontReg, color: mutedText });
              y -= 12.5;
            });
          }
        }
      }
      page.drawLine({ start: { x: margin, y: y - 2 }, end: { x: pageW - margin, y: y - 2 }, thickness: 1.4, color: darkText });
      y -= 10;
    } else {
      if (layout.template === 'modern') {
        const hdrStartY = y;
        wrapLines(nameText, fontBold, nameSize, headerMaxW - 10).forEach((ln) => {
          page.drawText(ln, { x: margin + 10, y: y - nameSize, size: nameSize, font: fontBold, color: darkText });
          y -= nameSize + 4;
        });
        if (roleText) {
          wrapLines(roleText, fontBold, 11.5, headerMaxW - 10).forEach((ln) => {
            page.drawText(ln, { x: margin + 10, y: y - 11.5, size: 11.5, font: fontBold, color: accent });
            y -= 15.5;
          });
        }
        if (contactParts.length) {
          wrapLines(contactParts.join(' | '), fontReg, 9.2, headerMaxW - 10).forEach((ln) => {
            page.drawText(ln, { x: margin + 10, y: y - 9.2, size: 9.2, font: fontReg, color: mutedText });
            y -= 12.5;
          });
        }
        page.drawRectangle({ x: margin, y: y - 2, width: 3.5, height: Math.max(24, hdrStartY - y + 2), color: accent });
        y = Math.min(y - 8, photoBottomY);
      } else {
        wrapLines(nameText, fontBold, nameSize, headerMaxW).forEach((ln) => {
          page.drawText(ln, { x: margin, y: y - nameSize, size: nameSize, font: fontBold, color: darkText });
          y -= nameSize + 3;
        });
        if (roleText) {
          wrapLines(roleText, fontBold, 10.5, headerMaxW).forEach((ln) => {
            page.drawText(ln, { x: margin, y: y - 10.5, size: 10.5, font: fontBold, color: accent });
            y -= 14;
          });
        }
        if (contactParts.length) {
          wrapLines(contactParts.join(' | '), fontReg, 8.8, headerMaxW).forEach((ln) => {
            page.drawText(ln, { x: margin, y: y - 8.8, size: 8.8, font: fontReg, color: mutedText });
            y -= 11.5;
          });
        }
        y = Math.min(y, photoBottomY);
        page.drawLine({ start: { x: margin, y: y - 2 }, end: { x: pageW - margin, y: y - 2 }, thickness: 1.2, color: accent });
        y -= 8;
      }
    }

    const drawSectionHeader = (title) => {
      y -= layout.sectionGap * 0.55;
      ensureSpace(26);
      const sz = layout.fontSize + 0.8;
      page.drawText(toPdfSafeText(title).toUpperCase(), { x: margin, y: y - sz, size: sz, font: fontBold, color: accent });
      y -= sz + 3;
      page.drawLine({
        start: { x: margin, y },
        end: { x: pageW - margin, y },
        thickness: isClassic ? 1.0 : 0.75,
        color: isClassic ? darkText : rgb(0.82, 0.86, 0.92)
      });
      y -= 6;
    };

    const drawParagraph = (text, opts = {}) => {
      const sz = opts.size || layout.fontSize;
      const font = opts.font || fontReg;
      const indent = opts.indent || 0;
      const lh = sz * layout.lineMult;
      const lines = wrapLines(text, font, sz, maxW - indent);
      lines.forEach((ln, idx) => {
        ensureSpace(lh + 2);
        if (opts.bullet && idx === 0) {
          page.drawCircle({ x: margin + indent - 7, y: y - sz * 0.62, size: 1.6, color: darkText });
        }
        page.drawText(ln, { x: margin + indent, y: y - sz, size: sz, font, color: opts.color || bodyText });
        y -= lh;
      });
    };

    if (p.summary && p.summary.trim()) {
      drawSectionHeader('Professional Summary');
      drawParagraph(p.summary);
    }

    const exps = (data.experiences || []).filter((e) => e.role || e.company || e.bullets);
    if (exps.length) {
      drawSectionHeader('Work Experience');
      exps.forEach((exp) => {
        const lh = layout.fontSize * layout.lineMult;
        ensureSpace(lh * 2);
        const titleStr = toPdfSafeText([exp.role, exp.company ? `— ${exp.company}` : ''].filter(Boolean).join(' '));
        const dateStr = toPdfSafeText(exp.dates || '');
        const dateW = dateStr ? fontItalic.widthOfTextAtSize(dateStr, layout.fontSize - 0.5) : 0;
        const leftAvail = maxW - (dateW ? dateW + 12 : 0);
        const titleLines = wrapLines(titleStr, fontBold, layout.fontSize + 0.3, leftAvail);
        titleLines.forEach((ln, idx) => {
          ensureSpace(lh);
          page.drawText(ln, { x: margin, y: y - layout.fontSize, size: layout.fontSize + 0.3, font: fontBold, color: darkText });
          if (idx === 0 && dateStr) {
            page.drawText(dateStr, { x: pageW - margin - dateW, y: y - layout.fontSize, size: layout.fontSize - 0.5, font: fontItalic, color: mutedText });
          }
          y -= lh;
        });
        parseBullets(exp.bullets).forEach((b) => {
          drawParagraph(b, { indent: 14, bullet: true });
        });
        y -= 3;
      });
    }

    const projs = (data.projects || []).filter((pr) => pr.name || pr.description);
    if (projs.length) {
      drawSectionHeader('Projects');
      projs.forEach((pr) => {
        const hdr = [pr.name, pr.link ? `(${pr.link})` : ''].filter(Boolean).join(' ');
        if (hdr) drawParagraph(hdr, { font: fontBold, color: darkText });
        if (pr.description) drawParagraph(pr.description, { indent: 8 });
        y -= 2;
      });
    }

    const edus = (data.education || []).filter((e) => e.degree || e.school || e.details);
    if (edus.length) {
      drawSectionHeader('Education');
      edus.forEach((ed) => {
        const lh = layout.fontSize * layout.lineMult;
        ensureSpace(lh + 4);
        const titleStr = toPdfSafeText([ed.degree, ed.school ? `— ${ed.school}` : ''].filter(Boolean).join(' '));
        const dateStr = toPdfSafeText(ed.dates || '');
        const dateW = dateStr ? fontItalic.widthOfTextAtSize(dateStr, layout.fontSize - 0.5) : 0;
        const lines = wrapLines(titleStr, fontBold, layout.fontSize, maxW - (dateW ? dateW + 10 : 0));
        lines.forEach((ln, idx) => {
          ensureSpace(lh);
          page.drawText(ln, { x: margin, y: y - layout.fontSize, size: layout.fontSize, font: fontBold, color: darkText });
          if (idx === 0 && dateStr) {
            page.drawText(dateStr, { x: pageW - margin - dateW, y: y - layout.fontSize, size: layout.fontSize - 0.5, font: fontItalic, color: mutedText });
          }
          y -= lh;
        });
        if (ed.details) drawParagraph(ed.details, { size: layout.fontSize - 0.6, color: mutedText });
        y -= 2;
      });
    }

    const skillsList = parseListItems(data.skills);
    if (skillsList.length) {
      drawSectionHeader('Skills');
      drawParagraph(skillsList.join(' • '));
    }

    const certsList = String(data.certifications || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (certsList.length) {
      drawSectionHeader('Certifications');
      certsList.forEach((c) => drawParagraph(c, { indent: 14, bullet: true }));
    }

    const langsList = parseListItems(data.languages);
    if (langsList.length) {
      drawSectionHeader('Languages');
      drawParagraph(langsList.join(' • '));
    }

    const allPages = pdfDoc.getPages();
    if (allPages.length > 1) {
      allPages.forEach((pg, i) => {
        const footerStr = `${toPdfSafeText(p.fullName || 'Resume')} - Page ${i + 1} of ${allPages.length}`;
        const fw = fontReg.widthOfTextAtSize(footerStr, 8.5);
        pg.drawText(footerStr, { x: pageW - margin - fw, y: 16, size: 8.5, font: fontReg, color: mutedText });
      });
    }

    const outBytes = await pdfDoc.save();
    return new Blob([outBytes], { type: 'application/pdf' });
  }

  async function buildDocxFallbackFromBlocks(blocks) {
    if (!window.JSZip) throw new Error('Document packer unavailable.');
    const xmlEsc = (s) => String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const bodyXml = blocks.map((b) => {
      const sz = b.title ? '36' : b.heading ? '26' : '21';
      const bold = b.title || b.heading || b.bold ? '<w:b/>' : '';
      const italic = b.italic ? '<w:i/>' : '';
      const prefix = b.bullet ? '• ' : '';
      return `<w:p><w:r><w:rPr>${bold}${italic}<w:sz w:val="${sz}"/></w:rPr><w:t xml:space="preserve">${xmlEsc(prefix + b.text)}</w:t></w:r></w:p>`;
    }).join('');

    const zip = new window.JSZip();
    zip.file('[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '</Types>');
    zip.folder('_rels').file('.rels',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>');
    zip.folder('word').file('document.xml',
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      bodyXml +
      '<w:sectPr/></w:body></w:document>');
    return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  async function exportResumeToDocxBlob(data) {
    const p = data.personal || {};
    const layout = getLayoutProfile(data);
    const accentHex = String(data.settings?.accentColor || '#4f46e5').replace('#', '').toUpperCase();
    const isClassic = layout.template === 'classic';
    const szPt = layout.pageLength === '1page' ? 20 : 21; // half-points (10pt / 10.5pt)
    const spaceAfter = layout.pageLength === '1page' ? 60 : 100;

    const exps = (data.experiences || []).filter((e) => e.role || e.company || e.bullets);
    const projs = (data.projects || []).filter((pr) => pr.name || pr.description);
    const edus = (data.education || []).filter((e) => e.degree || e.school || e.details);
    const skillsList = parseListItems(data.skills);
    const certsList = String(data.certifications || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const langsList = parseListItems(data.languages);
    const contacts = [p.email, p.phone, p.location, p.portfolio].filter(Boolean);

    if (window.docx && window.docx.Document && window.docx.Packer) {
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle, ImageRun } = window.docx;
      const children = [];

      if (p.photoDataUrl && p.showPhoto !== false && ImageRun && window.CvAiAssistant?.preparePhotoBytesForPdf) {
        try {
          const photoObj = await window.CvAiAssistant.preparePhotoBytesForPdf(p.photoDataUrl, p.photoShape || 'passport');
          if (photoObj && photoObj.bytes) {
            const wPx = p.photoShape === 'passport' ? 76 : 84;
            const hPx = p.photoShape === 'passport' ? 98 : 84;
            children.push(new Paragraph({
              alignment: isClassic ? AlignmentType.CENTER : AlignmentType.RIGHT,
              spacing: { after: 60 },
              children: [new ImageRun({ data: photoObj.bytes, transformation: { width: wPx, height: hPx } })]
            }));
          }
        } catch {}
      }

      children.push(new Paragraph({
        alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 40 },
        children: [new TextRun({ text: p.fullName || 'Your Name', bold: true, size: 36, color: '0F172A' })]
      }));
      if (p.jobTitle) {
        children.push(new Paragraph({
          alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: 40 },
          children: [new TextRun({ text: p.jobTitle, bold: true, size: 24, color: isClassic ? '334155' : accentHex })]
        }));
      }
      if (contacts.length) {
        children.push(new Paragraph({
          alignment: isClassic ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { after: 140 },
          children: [new TextRun({ text: contacts.join(' | '), size: 19, color: '475569' })]
        }));
      }

      const addHeading = (title) => {
        children.push(new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 140, after: 70 },
          border: {
            bottom: {
              color: isClassic ? '0F172A' : accentHex,
              space: 2,
              style: BorderStyle.SINGLE,
              size: 6
            }
          },
          children: [new TextRun({ text: title.toUpperCase(), bold: true, size: 22, color: isClassic ? '0F172A' : accentHex })]
        }));
      };

      if (p.summary) {
        addHeading('Professional Summary');
        children.push(new Paragraph({
          spacing: { after: spaceAfter },
          children: [new TextRun({ text: p.summary, size: szPt, color: '1E293B' })]
        }));
      }

      if (exps.length) {
        addHeading('Work Experience');
        exps.forEach((exp) => {
          const runs = [new TextRun({ text: [exp.role || 'Role', exp.company ? ` — ${exp.company}` : ''].join(''), bold: true, size: szPt + 1, color: '0F172A' })];
          if (exp.dates) runs.push(new TextRun({ text: `   (${exp.dates})`, italics: true, size: szPt - 1, color: '64748B' }));
          children.push(new Paragraph({ spacing: { before: 60, after: 40 }, children: runs }));
          parseBullets(exp.bullets).forEach((b) => {
            children.push(new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 35 },
              children: [new TextRun({ text: b, size: szPt, color: '1E293B' })]
            }));
          });
        });
      }

      if (projs.length) {
        addHeading('Projects');
        projs.forEach((pr) => {
          children.push(new Paragraph({
            spacing: { after: 30 },
            children: [
              new TextRun({ text: pr.name || 'Project', bold: true, size: szPt, color: '0F172A' }),
              ...(pr.link ? [new TextRun({ text: ` (${pr.link})`, size: szPt - 1, color: accentHex })] : [])
            ]
          }));
          if (pr.description) {
            children.push(new Paragraph({
              spacing: { after: spaceAfter },
              children: [new TextRun({ text: pr.description, size: szPt, color: '1E293B' })]
            }));
          }
        });
      }

      if (edus.length) {
        addHeading('Education');
        edus.forEach((ed) => {
          const runs = [new TextRun({ text: [ed.degree || 'Degree', ed.school ? ` — ${ed.school}` : ''].join(''), bold: true, size: szPt, color: '0F172A' })];
          if (ed.dates) runs.push(new TextRun({ text: `   (${ed.dates})`, italics: true, size: szPt - 1, color: '64748B' }));
          children.push(new Paragraph({ spacing: { after: ed.details ? 25 : spaceAfter }, children: runs }));
          if (ed.details) {
            children.push(new Paragraph({ spacing: { after: spaceAfter }, children: [new TextRun({ text: ed.details, size: szPt - 1, color: '475569' })] }));
          }
        });
      }

      if (skillsList.length) {
        addHeading('Skills');
        children.push(new Paragraph({
          spacing: { after: spaceAfter },
          children: [new TextRun({ text: skillsList.join(' • '), size: szPt, color: '1E293B' })]
        }));
      }

      if (certsList.length) {
        addHeading('Certifications');
        certsList.forEach((c) => {
          children.push(new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [new TextRun({ text: c, size: szPt, color: '1E293B' })]
          }));
        });
      }

      if (langsList.length) {
        addHeading('Languages');
        children.push(new Paragraph({
          spacing: { after: spaceAfter },
          children: [new TextRun({ text: langsList.join(' • '), size: szPt, color: '1E293B' })]
        }));
      }

      const marginTwip = layout.pageLength === '1page' ? 720 : 960;
      const doc = new Document({
        sections: [{
          properties: {
            page: { margin: { top: marginTwip, right: marginTwip, bottom: marginTwip, left: marginTwip } }
          },
          children
        }]
      });
      return await Packer.toBlob(doc);
    }

    const fallbackBlocks = [{ title: true, text: p.fullName || 'Resume' }];
    if (p.jobTitle) fallbackBlocks.push({ bold: true, text: p.jobTitle });
    if (contacts.length) fallbackBlocks.push({ text: contacts.join(' | ') });
    if (p.summary) { fallbackBlocks.push({ heading: true, text: 'PROFESSIONAL SUMMARY' }); fallbackBlocks.push({ text: p.summary }); }
    if (exps.length) {
      fallbackBlocks.push({ heading: true, text: 'WORK EXPERIENCE' });
      exps.forEach((e) => {
        fallbackBlocks.push({ bold: true, text: [e.role, e.company, e.dates].filter(Boolean).join(' — ') });
        parseBullets(e.bullets).forEach((b) => fallbackBlocks.push({ bullet: true, text: b }));
      });
    }
    if (edus.length) {
      fallbackBlocks.push({ heading: true, text: 'EDUCATION' });
      edus.forEach((ed) => fallbackBlocks.push({ text: [ed.degree, ed.school, ed.dates, ed.details].filter(Boolean).join(' — ') }));
    }
    if (skillsList.length) {
      fallbackBlocks.push({ heading: true, text: 'SKILLS' });
      fallbackBlocks.push({ text: skillsList.join(' • ') });
    }
    return buildDocxFallbackFromBlocks(fallbackBlocks);
  }

  // =========================================================
  // PDF TEXT EXTRACTION & CLIENT-SIDE OCR SCANNER
  // =========================================================
  function isPdfWorkerDisabled() {
    return window.AppCore && typeof window.AppCore.isPdfWorkerDisabled === 'function'
      ? window.AppCore.isPdfWorkerDisabled()
      : Boolean(window.AndroidBridge || location.hostname === 'appassets.androidplatform.net');
  }

  async function openPdfJsDoc(bytes) {
    const u8 = () => new Uint8Array(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    const opts = { data: u8(), ...(isPdfWorkerDisabled() ? { disableWorker: true } : {}) };
    try {
      return await window.pdfjsLib.getDocument(opts).promise;
    } catch {
      return await window.pdfjsLib.getDocument({ data: u8(), disableWorker: true }).promise;
    }
  }

  function preprocessCanvasForOcr(srcCanvas, enhance = true) {
    const maxDim = 2000;
    const scale = Math.min(1.6, maxDim / Math.max(srcCanvas.width || 1, srcCanvas.height || 1));
    const w = Math.max(1, Math.round(srcCanvas.width * scale));
    const h = Math.max(1, Math.round(srcCanvas.height * scale));
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(srcCanvas, 0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    let sum = 0;
    let sumSq = 0;
    const count = w * h;

    for (let i = 0; i < d.length; i += 4) {
      let gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      sum += gray;
      sumSq += gray * gray;
      if (enhance) {
        gray = 1.35 * (gray - 128) + 128;
        if (gray > 200) gray = 255;
        else if (gray < 65) gray = Math.max(0, gray * 0.65);
        gray = Math.max(0, Math.min(255, gray));
        d[i] = d[i + 1] = d[i + 2] = gray;
      }
    }
    if (enhance) ctx.putImageData(imgData, 0, 0);

    const mean = sum / count;
    const stdDev = Math.sqrt(Math.max(0, sumSq / count - mean * mean));
    const lowContrast = stdDev < 18 || mean < 38 || mean > 246;
    return { canvas: out, lowContrast };
  }

  async function runOcrOnCanvas(canvas, enhance = true, onStatus) {
    if (!window.Tesseract || typeof window.Tesseract.recognize !== 'function') {
      throw new Error('OCR engine is unavailable (check internet connection for first load).');
    }
    const { canvas: prepCanvas, lowContrast } = preprocessCanvasForOcr(canvas, enhance);
    const result = await window.Tesseract.recognize(prepCanvas, 'eng', {
      logger: (m) => {
        if (m && m.status === 'recognizing text' && typeof m.progress === 'number' && onStatus) {
          onStatus(`Scanning text via OCR (${Math.round(m.progress * 100)}%)...`);
        }
      }
    });
    const text = (result?.data?.text || '').trim();
    const confidence = Number(result?.data?.confidence || 0);
    return { text, confidence, lowContrast };
  }

  async function extractTextFromImageFile(fileOrBlob, enhance = true, onStatus) {
    if (onStatus) onStatus('Preparing photo for text scan...');
    const url = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Could not read image file.'));
      r.readAsDataURL(fileOrBlob);
    });
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Unreadable or unsupported image format.'));
      el.src = url;
    });

    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    const res = await runOcrOnCanvas(c, enhance, onStatus);
    return {
      ...res,
      warning: res.lowContrast || res.confidence < 45 || res.text.length < 30
        ? 'Image appears blurry, dim, or low-contrast. Review & edit the extracted text manually below if needed.'
        : ''
    };
  }

  async function extractTextFromPdfFile(file, onStatus) {
    if (!window.pdfjsLib) throw new Error('PDF reader is still loading.');
    if (onStatus) onStatus('Reading PDF text layers...');
    const buf = await AppCore.readFileAsArrayBuffer(file);
    const doc = await openPdfJsDoc(buf);
    const allLines = [];

    for (let pNum = 1; pNum <= doc.numPages; pNum++) {
      const page = await doc.getPage(pNum);
      const tc = await page.getTextContent();
      const rows = [];
      tc.items.forEach((item) => {
        if (!item.str || !item.str.trim()) return;
        const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
        const x = item.transform?.[4] || 0;
        let row = rows.find((r) => Math.abs(r.y - y) <= 5);
        if (!row) {
          row = { y, items: [] };
          rows.push(row);
        }
        row.items.push({ x, str: item.str });
      });
      rows.sort((a, b) => b.y - a.y);
      rows.forEach((r) => {
        r.items.sort((a, b) => a.x - b.x);
        const line = r.items.map((it) => it.str).join(' ').replace(/\s{2,}/g, ' ').trim();
        if (line) allLines.push(line);
      });
      if (pNum < doc.numPages) allLines.push('');
    }

    const joined = allLines.join('\n').trim();
    if (joined.length >= 45) {
      return { text: joined, sourceType: 'pdf-text', warning: '' };
    }

    // Fallback: PDF is likely scanned images — OCR up to 3 pages
    const ocrTexts = [];
    const scanPages = Math.min(3, doc.numPages);
    for (let pNum = 1; pNum <= scanPages; pNum++) {
      if (onStatus) onStatus(`Scanned PDF detected — running OCR on page ${pNum}/${scanPages}...`);
      const page = await doc.getPage(pNum);
      const vp = page.getViewport({ scale: 2.0 });
      const c = document.createElement('canvas');
      c.width = Math.round(vp.width);
      c.height = Math.round(vp.height);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: ctx, viewport: vp }).promise;
      const res = await runOcrOnCanvas(c, true, onStatus);
      if (res.text) ocrTexts.push(res.text);
    }

    const combinedOcr = ocrTexts.join('\n\n').trim();
    return {
      text: combinedOcr,
      sourceType: 'pdf-ocr',
      warning: combinedOcr.length < 35
        ? 'Scanned PDF has very little readable text. You can type or paste your CV text into the editor below.'
        : 'Extracted text from scanned PDF via OCR — review and polish formatting below.'
    };
  }

  const KNOWN_CV_HEADINGS = /^(summary|professional summary|profile|objective|about me|experience|work experience|employment|education|skills|technical skills|core competencies|projects|certifications|certificates|languages|achievements|awards)$/i;

  function extractedTextToEditorHtml(rawText) {
    const lines = String(rawText || '').split(/\r?\n/);
    const out = [];
    let inList = false;
    const closeList = () => {
      if (inList) {
        out.push('</ul>');
        inList = false;
      }
    };

    lines.forEach((raw, idx) => {
      const line = raw.trim();
      if (!line) {
        closeList();
        return;
      }
      const cleanHeading = line.replace(/[:\-]+$/, '').trim();
      if (idx === 0 && line.length <= 45 && !line.includes('@') && !/^[\•\-\*]/.test(line)) {
        closeList();
        out.push(`<h2>${escapeHtml(line)}</h2>`);
        return;
      }
      if (KNOWN_CV_HEADINGS.test(cleanHeading) || (line.length <= 36 && line === line.toUpperCase() && /[A-Z]{3,}/.test(line) && !/\d{4}/.test(line))) {
        closeList();
        out.push(`<h2>${escapeHtml(cleanHeading)}</h2>`);
        return;
      }
      if (/^([•\-\*▪▸]|\d+\.)\s+/.test(line)) {
        if (!inList) {
          out.push('<ul>');
          inList = true;
        }
        const cleaned = line.replace(/^([•\-\*▪▸]|\d+\.)\s+/, '').trim();
        out.push(`<li>${escapeHtml(cleaned)}</li>`);
        return;
      }
      closeList();
      out.push(`<p>${escapeHtml(line)}</p>`);
    });
    closeList();
    return out.join('') || '<p></p>';
  }

  function extractBlocksFromRichEditor(editorEl) {
    const blocks = [];
    const walk = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const t = node.textContent.trim();
        if (t) blocks.push({ text: t, heading: false, bullet: false, bold: false, italic: false });
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName.toUpperCase();
      if (/^H[1-3]$/.test(tag)) {
        const t = node.textContent.trim();
        if (t) blocks.push({ text: t, heading: true, bullet: false, bold: true, italic: false });
      } else if (tag === 'LI') {
        const t = node.textContent.trim();
        if (t) blocks.push({ text: t, heading: false, bullet: true, bold: false, italic: false });
      } else if (tag === 'UL' || tag === 'OL') {
        Array.from(node.children).forEach(walk);
      } else if (tag === 'P' || tag === 'DIV') {
        const innerUl = node.querySelector('ul, ol');
        if (innerUl) {
          Array.from(node.childNodes).forEach(walk);
        } else {
          const t = node.textContent.trim();
          if (t) {
            const hasBold = Boolean(node.querySelector('b, strong'));
            const hasItalic = Boolean(node.querySelector('i, em'));
            blocks.push({ text: t, heading: false, bullet: false, bold: hasBold, italic: hasItalic });
          }
        }
      } else {
        Array.from(node.childNodes).forEach(walk);
      }
    };
    Array.from(editorEl.childNodes).forEach(walk);
    return blocks;
  }

  async function exportRichEditorToDocxBlob(title, editorEl, photoOpts = {}) {
    const blocks = extractBlocksFromRichEditor(editorEl);
    if (!blocks.length) throw new Error('Editor is empty.');
    if (window.docx && window.docx.Document && window.docx.Packer) {
      const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, ImageRun } = window.docx;
      const children = [];
      if (photoOpts?.photoDataUrl && photoOpts.showPhoto !== false && ImageRun && window.CvAiAssistant?.preparePhotoBytesForPdf) {
        try {
          const photoObj = await window.CvAiAssistant.preparePhotoBytesForPdf(photoOpts.photoDataUrl, photoOpts.photoShape || 'passport');
          if (photoObj && photoObj.bytes) {
            const wPx = photoOpts.photoShape === 'passport' ? 76 : 84;
            const hPx = photoOpts.photoShape === 'passport' ? 98 : 84;
            children.push(new Paragraph({
              alignment: AlignmentType.RIGHT,
              spacing: { after: 60 },
              children: [new ImageRun({ data: photoObj.bytes, transformation: { width: wPx, height: hPx } })]
            }));
          }
        } catch {}
      }
      blocks.forEach((b) => {
        if (b.heading) {
          children.push(new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 140, after: 60 },
            children: [new TextRun({ text: b.text, bold: true, size: 26, color: '1E293B' })]
          }));
        } else if (b.bullet) {
          children.push(new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: b.text, size: 21, color: '1E293B' })]
          }));
        } else {
          children.push(new Paragraph({
            spacing: { after: 70 },
            children: [new TextRun({ text: b.text, bold: b.bold, italics: b.italic, size: 21, color: '1E293B' })]
          }));
        }
      });
      const doc = new Document({ sections: [{ children }] });
      return await Packer.toBlob(doc);
    }
    return buildDocxFallbackFromBlocks(blocks);
  }

  async function exportRichEditorToPdfBlob(title, editorEl, photoOpts = {}) {
    const blocks = extractBlocksFromRichEditor(editorEl);
    if (!blocks.length) throw new Error('Editor is empty.');
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const pdfDoc = await PDFDocument.create();
    const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

    const pageW = A4_PT_W;
    const pageH = A4_PT_H;
    const margin = 44;
    const maxW = pageW - margin * 2;
    let page = pdfDoc.addPage([pageW, pageH]);
    let y = pageH - margin;

    const hasPhoto = Boolean(photoOpts && photoOpts.photoDataUrl && photoOpts.showPhoto !== false);
    const shape = photoOpts?.photoShape || 'passport';
    const photoW = shape === 'passport' ? 52 : 58;
    const photoH = shape === 'passport' ? 68 : 58;
    let photoClearY = y;

    if (hasPhoto && window.CvAiAssistant?.preparePhotoBytesForPdf) {
      try {
        const photoObj = await window.CvAiAssistant.preparePhotoBytesForPdf(photoOpts.photoDataUrl, shape);
        if (photoObj && photoObj.bytes) {
          const emb = await pdfDoc.embedPng(photoObj.bytes);
          const py = y - photoH;
          page.drawImage(emb, { x: pageW - margin - photoW, y: py, width: photoW, height: photoH });
          photoClearY = py - 8;
        }
      } catch {}
    }

    const wrap = (text, font, sz, avail) => {
      const words = toPdfSafeText(text).split(/\s+/).filter(Boolean);
      const lines = [];
      let cur = '';
      for (const w of words) {
        const test = cur ? `${cur} ${w}` : w;
        if (font.widthOfTextAtSize(test, sz) <= avail) cur = test;
        else { if (cur) lines.push(cur); cur = w; }
      }
      if (cur) lines.push(cur);
      return lines;
    };

    for (let bIdx = 0; bIdx < blocks.length; bIdx++) {
      const b = blocks[bIdx];
      const sz = b.heading ? 13 : 10.5;
      const font = b.heading || b.bold ? fontBold : b.italic ? fontItalic : fontReg;
      const indent = b.bullet ? 14 : 0;
      const lh = sz * 1.42;
      const avail = (pdfDoc.getPageCount() === 1 && hasPhoto && y > photoClearY) ? maxW - indent - photoW - 14 : maxW - indent;
      const lines = wrap(b.text, font, sz, Math.max(120, avail));
      for (let i = 0; i < lines.length; i++) {
        if (y - lh < margin + 16) {
          page = pdfDoc.addPage([pageW, pageH]);
          y = pageH - margin;
        }
        if (b.bullet && i === 0) {
          page.drawCircle({ x: margin + 6, y: y - sz * 0.62, size: 1.6, color: rgb(0.12, 0.16, 0.24) });
        }
        page.drawText(lines[i], {
          x: margin + indent,
          y: y - sz,
          size: sz,
          font,
          color: b.heading ? rgb(0.18, 0.22, 0.48) : rgb(0.12, 0.16, 0.24)
        });
        y -= lh;
      }
      y -= b.heading ? 6 : 4;
    }

    const allPages = pdfDoc.getPages();
    allPages.forEach((pg, idx) => {
      const lbl = `Page ${idx + 1} of ${allPages.length}`;
      const lw = fontReg.widthOfTextAtSize(lbl, 8.5);
      pg.drawText(lbl, { x: pageW - margin - lw, y: 16, size: 8.5, font: fontReg, color: rgb(0.4, 0.45, 0.55) });
    });

    const bytes = await pdfDoc.save();
    return new Blob([bytes], { type: 'application/pdf' });
  }

  // =========================================================
  // GRAMMAR, SENTENCE UPGRADE & QUALITY STRENGTH ENGINE
  // =========================================================
  const TYPO_MAP = {
    recieve: 'receive', recieved: 'received', seperate: 'separate', occured: 'occurred',
    managment: 'management', mangement: 'management', responsable: 'responsible',
    experiance: 'experience', sucessful: 'successful', succesful: 'successful',
    acheive: 'achieve', acheived: 'achieved', developement: 'development',
    communiction: 'communication', teh: 'the', adn: 'and', occured: 'occurred',
    independant: 'independent', knowledgable: 'knowledgeable', proffesional: 'professional',
    enviroment: 'environment', refered: 'referred', maintenence: 'maintenance',
    immediatly: 'immediately', untill: 'until', accomodate: 'accommodate',
    calender: 'calendar', commited: 'committed', publically: 'publicly',
    buisness: 'business', goverment: 'government', teamates: 'teammates'
  };

  const WEAK_PHRASE_RULES = [
    { re: /^responsible for (managing|leading|overseeing)\b/i, verb: 'Managed', hint: 'Add team size or KPI metric (e.g., "...for a 6-person team, boosting output by 20%").' },
    { re: /^responsible for\b/i, verb: 'Led', hint: 'Replace passive "Responsible for" with a strong action verb and measurable outcome.' },
    { re: /^duties included\b/i, verb: 'Executed', hint: 'Convert duty list into impact-focused achievement.' },
    { re: /^worked on\b/i, verb: 'Developed', hint: 'Specify what you built and the measurable impact (e.g., speed, revenue, or users).' },
    { re: /^helped (with|to)\b/i, verb: 'Collaborated to', hint: 'Highlight your specific contribution and result.' },
    { re: /^assisted (with|in)\b/i, verb: 'Supported', hint: 'Clarify the outcome achieved (e.g., "...reducing turnaround by 15%").' },
    { re: /^was in charge of\b/i, verb: 'Directed', hint: 'Use direct active leadership phrasing and add scope/numbers.' },
    { re: /^in charge of\b/i, verb: 'Directed', hint: 'Specify scope, scale, or metric.' },
    { re: /^tasked with\b/i, verb: 'Delivered', hint: 'Focus on results delivered rather than assigned tasks.' },
    { re: /^handled\b/i, verb: 'Streamlined', hint: 'Quantify volume handled (e.g., "...50+ daily tickets with 98% CSAT").' },
    { re: /^made\b/i, verb: 'Created', hint: 'Use stronger engineering/creation verbs like Created, Built, or Designed.' },
    { re: /^did\b/i, verb: 'Executed', hint: 'Replace generic "Did" with a specific action verb and outcome.' }
  ];

  const STRONG_VERBS = new Set([
    'led', 'managed', 'built', 'engineered', 'designed', 'launched', 'delivered', 'streamlined',
    'developed', 'created', 'spearheaded', 'directed', 'implemented', 'optimized', 'increased',
    'reduced', 'accelerated', 'automated', 'coordinated', 'executed', 'improved', 'architected',
    'analyzed', 'achieved', 'resolved', 'mentored', 'established', 'drove', 'expanded', 'authored'
  ]);

  function capitalizeFirst(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  function analyzeResumeQuality(rawText, structuredData = null) {
    const text = String(rawText || '').trim();
    const suggestions = [];
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    // 1. Typo & Grammar checks
    const seenTypos = new Set();
    const wordsMatch = text.match(/\b[a-zA-Z]+\b/g) || [];
    wordsMatch.forEach((w) => {
      const lower = w.toLowerCase();
      if (TYPO_MAP[lower] && !seenTypos.has(lower)) {
        seenTypos.add(lower);
        const fixed = w[0] === w[0].toUpperCase() ? capitalizeFirst(TYPO_MAP[lower]) : TYPO_MAP[lower];
        suggestions.push({
          id: `typo-${lower}`,
          category: 'Grammar & Spelling',
          original: w,
          replacement: fixed,
          reason: `Possible misspelling: "${w}" should be "${fixed}".`,
          metricsPrompt: ''
        });
      }
    });

    if (/\bi\b/.test(text)) {
      suggestions.push({
        id: 'pronoun-i',
        category: 'Grammar & Punctuation',
        original: ' i ',
        replacement: ' I ',
        reason: 'Capitalize standalone pronoun "I" (or better yet, drop first-person pronouns in resume bullets).',
        metricsPrompt: ''
      });
    }
    if (/ {2,}/.test(text)) {
      suggestions.push({
        id: 'double-spaces',
        category: 'Formatting & Spacing',
        original: '  ',
        replacement: ' ',
        reason: 'Extra consecutive spaces detected — clean up spacing for neat alignment.',
        metricsPrompt: ''
      });
    }
    const repeatedMatch = text.match(/\b([a-zA-Z]+)\s+\1\b/i);
    if (repeatedMatch) {
      suggestions.push({
        id: 'repeat-word',
        category: 'Grammar & Spelling',
        original: repeatedMatch[0],
        replacement: repeatedMatch[1],
        reason: `Repeated word "${repeatedMatch[1]}" found.`,
        metricsPrompt: ''
      });
    }

    // 2. Weak / passive bullet upgrades & metrics prompts
    const bulletCandidates = [];
    if (structuredData && Array.isArray(structuredData.experiences)) {
      structuredData.experiences.forEach((exp) => {
        parseBullets(exp.bullets).forEach((b) => bulletCandidates.push(b));
      });
    }
    if (bulletCandidates.length === 0) {
      lines.forEach((l) => {
        const cleaned = l.replace(/^[\•\-\*▪▸\d\.]+\s*/, '').trim();
        if (cleaned.split(/\s+/).length >= 4 && !KNOWN_CV_HEADINGS.test(cleaned)) {
          bulletCandidates.push(cleaned);
        }
      });
    }

    let actionVerbCount = 0;
    let metricCount = 0;
    let conciseCount = 0;

    bulletCandidates.forEach((bullet, idx) => {
      const words = bullet.split(/\s+/).filter(Boolean);
      const firstWord = (words[0] || '').toLowerCase().replace(/[^a-z]/g, '');
      const hasNum = /(\d+%|\$\d+|\d+\+?)/.test(bullet);
      if (STRONG_VERBS.has(firstWord)) actionVerbCount++;
      if (hasNum) metricCount++;
      if (words.length >= 6 && words.length <= 28) conciseCount++;

      let matchedWeak = false;
      for (const rule of WEAK_PHRASE_RULES) {
        if (rule.re.test(bullet)) {
          matchedWeak = true;
          const rest = bullet.replace(rule.re, '').trim();
          let upgraded = capitalizeFirst(`${rule.verb} ${rest}`.trim());
          if (!/[.!?]$/.test(upgraded)) upgraded += '.';
          if (!hasNum) {
            upgraded = upgraded.replace(/\.$/, '') + ', achieving [X% / $X] improvement.';
          }
          suggestions.push({
            id: `weak-${idx}`,
            category: 'Action-Oriented Upgrade',
            original: bullet,
            replacement: upgraded,
            reason: rule.hint,
            metricsPrompt: hasNum ? '' : 'Tip: Replace [X% / $X] with your real number, percentage, or team count.'
          });
          break;
        }
      }

      if (!matchedWeak && !hasNum && words.length >= 5 && suggestions.filter((s) => s.category === 'Impact & Metrics').length < 4) {
        const cleanEnd = bullet.replace(/\.$/, '');
        suggestions.push({
          id: `metric-${idx}`,
          category: 'Impact & Metrics',
          original: bullet,
          replacement: `${capitalizeFirst(cleanEnd)}, resulting in [X% / time saved / revenue].`,
          reason: 'Bullet lacks measurable impact. Recruiters look for numbers (%, $, time saved, users served).',
          metricsPrompt: 'Add a concrete metric where indicated in brackets.'
        });
      }
    });

    // 3. Resume Strength Checklist
    const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text);
    const hasPhone = /(\+?\d[\d\s\-()]{7,}\d)/.test(text);
    const hasSummary = /(summary|profile|objective|years of experience)/i.test(text) || Boolean(structuredData?.personal?.summary?.trim());
    const hasExp = /(experience|employment|engineer|manager|developer|analyst|present|\b20\d{2}\b)/i.test(text);
    const hasEdu = /(education|university|college|b\.tech|bachelor|master|degree|cgpa|gpa)/i.test(text);
    const hasSkills = /(skills|javascript|python|excel|management|react|sql)/i.test(text) || Boolean(structuredData?.skills?.trim());

    const verbRatio = bulletCandidates.length ? actionVerbCount / bulletCandidates.length : 0;
    const metricRatio = bulletCandidates.length ? metricCount / bulletCandidates.length : 0;
    const conciseRatio = bulletCandidates.length ? conciseCount / bulletCandidates.length : 0.7;

    const checklist = [
      {
        label: 'Contact Details Clarity',
        passed: hasEmail && hasPhone,
        detail: hasEmail && hasPhone ? 'Email and phone number detected.' : 'Include both a valid email address and phone number.'
      },
      {
        label: 'Section Completeness',
        passed: hasSummary && hasExp && hasEdu && hasSkills,
        detail: [hasSummary ? null : 'Summary', hasExp ? null : 'Experience', hasEdu ? null : 'Education', hasSkills ? null : 'Skills'].filter(Boolean).length === 0
          ? 'Core sections (Summary, Experience, Education, Skills) present.'
          : 'Missing: ' + [hasSummary ? null : 'Summary', hasExp ? null : 'Experience', hasEdu ? null : 'Education', hasSkills ? null : 'Skills'].filter(Boolean).join(', ')
      },
      {
        label: 'Action-Oriented Verbs',
        passed: verbRatio >= 0.5,
        detail: bulletCandidates.length
          ? `${actionVerbCount} of ${bulletCandidates.length} bullets start with a strong action verb.`
          : 'Add bullet points starting with strong verbs like Led, Built, Optimized.'
      },
      {
        label: 'Quantified Results (Metrics)',
        passed: metricRatio >= 0.35,
        detail: bulletCandidates.length
          ? `${metricCount} of ${bulletCandidates.length} bullets include numbers, %, or $ impact.`
          : 'Add measurable numbers (e.g., 30% faster, $15K saved, 10+ projects).'
      },
      {
        label: 'Concise Bullet Length',
        passed: conciseRatio >= 0.6,
        detail: 'Ideal resume bullets stay concise between 8 and 26 words.'
      },
      {
        label: 'Spelling & Formatting Cleanliness',
        passed: suggestions.filter((s) => s.category.startsWith('Grammar') || s.category.startsWith('Formatting')).length === 0,
        detail: suggestions.filter((s) => s.category.startsWith('Grammar') || s.category.startsWith('Formatting')).length === 0
          ? 'No common typos or spacing issues detected.'
          : 'Review spelling/spacing fixes listed below.'
      }
    ];

    const passedCount = checklist.filter((c) => c.passed).length;
    const score = Math.round((passedCount / checklist.length) * 100);

    return { score, checklist, suggestions, bulletCount: bulletCandidates.length };
  }

  window.CvStudioEngine = {
    A4_PX_W,
    A4_PX_H,
    uid,
    createBlankResumeData,
    createSampleResumeData,
    parseBullets,
    parseListItems,
    getResumeFlatText,
    getLayoutProfile,
    renderResumePreviewHtml,
    renderStructuredA4PagesHtml,
    renderEditorA4PagesHtml,
    applyResponsiveA4Scale,
    exportResumeToPdfBlob,
    exportResumeToDocxBlob,
    extractTextFromPdfFile,
    extractTextFromImageFile,
    extractedTextToEditorHtml,
    exportRichEditorToDocxBlob,
    exportRichEditorToPdfBlob,
    analyzeResumeQuality
  };
})();
