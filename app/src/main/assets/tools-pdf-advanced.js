(() => {
  const { showToast, formatBytes, escapeHtml, setupDropzone, downloadBlob, readFileAsArrayBuffer } = window.AppCore;

  function getPdfLoadOptions(bytes, extra = {}) {
    const isWebView = window.AppCore && typeof window.AppCore.isPdfWorkerDisabled === 'function'
      ? window.AppCore.isPdfWorkerDisabled()
      : Boolean(window.AndroidBridge || location.hostname === 'appassets.androidplatform.net');
    return {
      data: bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes),
      ...(isWebView ? { disableWorker: true } : {}),
      ...extra
    };
  }

  async function openPdfJsDocument(bytes, extra = {}) {
    const copyBytes = () => new Uint8Array(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    try {
      const task = window.pdfjsLib.getDocument(getPdfLoadOptions(copyBytes(), extra));
      return await task.promise;
    } catch (err) {
      if (err && err.name === 'PasswordException') throw err;
      const fallbackTask = window.pdfjsLib.getDocument(getPdfLoadOptions(copyBytes(), { ...extra, disableWorker: true }));
      return await fallbackTask.promise;
    }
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

  // =========================================================
  // 1. PDF PAGE MANAGER (Rotate, Delete, Reorder Pages)
  // =========================================================
  AppCore.registerTool('pdf-page-manager', (root) => {
    let sourceFile = null;
    let sourceBytes = null;
    let pdfJsDoc = null;
    let pagesState = []; // { origIndex, extraRot, deleted }

    root.innerHTML = `
      <div class="space-y-4">
        <div id="pmDropzone" class="dropzone p-6 sm:p-8 text-center cursor-pointer">
          <input id="pmInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <p class="text-sm font-bold">Tap to select a PDF file</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Rotate pages 90°/180°/270°, delete unwanted pages, or reorder pages visually</p>
        </div>

        <div id="pmWorkspace" class="hidden space-y-4">
          <div class="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="min-w-0">
              <p id="pmFileMeta" class="text-xs sm:text-sm font-bold truncate"></p>
              <p id="pmCountMeta" class="text-[11px]" style="color: var(--color-muted);"></p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
              <button id="pmRotateAllBtn" type="button" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border); background-color: var(--color-surface);">Rotate All +90°</button>
              <button id="pmReverseBtn" type="button" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border); background-color: var(--color-surface);">Reverse Order</button>
              <button id="pmRestoreAllBtn" type="button" class="px-2.5 py-1.5 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border); background-color: var(--color-surface);">Restore All</button>
            </div>
          </div>

          <div id="pmPagesGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"></div>

          <button id="pmExportBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold min-h-[48px]">
            Export Clean PDF
          </button>
        </div>
      </div>
    `;

    const dropzone = root.querySelector('#pmDropzone');
    const inputEl = root.querySelector('#pmInput');
    const workspace = root.querySelector('#pmWorkspace');
    const pagesGrid = root.querySelector('#pmPagesGrid');
    const fileMetaEl = root.querySelector('#pmFileMeta');
    const countMetaEl = root.querySelector('#pmCountMeta');
    const exportBtn = root.querySelector('#pmExportBtn');

    function updateMetaCounts() {
      const activeCount = pagesState.filter((p) => !p.deleted).length;
      fileMetaEl.textContent = `${sourceFile.name} (${formatBytes(sourceFile.size)})`;
      countMetaEl.textContent = `${activeCount} active of ${pagesState.length} page(s)`;
      exportBtn.disabled = activeCount === 0;
    }

    async function renderPageThumb(item, canvas) {
      if (!pdfJsDoc || !canvas) return;
      try {
        const page = await pdfJsDoc.getPage(item.origIndex + 1);
        const vp = page.getViewport({ scale: 0.45, rotation: (page.rotate + item.extraRot) % 360 });
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
      } catch {}
    }

    function renderPagesList() {
      updateMetaCounts();
      pagesGrid.innerHTML = pagesState.map((item, idx) => `
        <div class="p-3 rounded-xl border flex flex-col gap-2.5 transition ${item.deleted ? 'opacity-50' : ''}" style="border-color: var(--color-border); background-color: var(--color-bg);" data-pm-idx="${idx}">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-extrabold">Page ${idx + 1} <span class="font-normal" style="color: var(--color-muted);">(orig #${item.origIndex + 1})</span></span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold badge-accent">${item.extraRot}°</span>
          </div>
          <div class="w-full h-44 rounded-lg overflow-hidden border flex items-center justify-center bg-slate-900/5" style="border-color: var(--color-border);">
            <canvas data-pm-canvas="${idx}" class="max-w-full max-h-full object-contain"></canvas>
          </div>
          <div class="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            <button type="button" data-pm-act="rot-left" data-idx="${idx}" class="py-1.5 rounded-lg border" style="border-color: var(--color-border); background-color: var(--color-surface);">-90°</button>
            <button type="button" data-pm-act="rot-right" data-idx="${idx}" class="py-1.5 rounded-lg border" style="border-color: var(--color-border); background-color: var(--color-surface);">+90°</button>
            <button type="button" data-pm-act="rot-180" data-idx="${idx}" class="py-1.5 rounded-lg border" style="border-color: var(--color-border); background-color: var(--color-surface);">180°</button>
          </div>
          <div class="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            <button type="button" data-pm-act="move-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} class="py-1.5 rounded-lg border disabled:opacity-35" style="border-color: var(--color-border); background-color: var(--color-surface);">&larr; Move</button>
            <button type="button" data-pm-act="move-down" data-idx="${idx}" ${idx === pagesState.length - 1 ? 'disabled' : ''} class="py-1.5 rounded-lg border disabled:opacity-35" style="border-color: var(--color-border); background-color: var(--color-surface);">Move &rarr;</button>
            <button type="button" data-pm-act="toggle-del" data-idx="${idx}" class="py-1.5 rounded-lg border font-bold ${item.deleted ? 'text-emerald-600' : 'text-rose-500'}" style="border-color: var(--color-border); background-color: var(--color-surface);">${item.deleted ? 'Restore' : 'Delete'}</button>
          </div>
        </div>
      `).join('');

      pagesState.forEach((item, idx) => {
        const canvas = pagesGrid.querySelector(`[data-pm-canvas="${idx}"]`);
        renderPageThumb(item, canvas);
      });

      pagesGrid.querySelectorAll('[data-pm-act]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-idx'));
          const act = btn.getAttribute('data-pm-act');
          const item = pagesState[idx];
          if (!item) return;

          if (act === 'rot-left') item.extraRot = (item.extraRot + 270) % 360;
          else if (act === 'rot-right') item.extraRot = (item.extraRot + 90) % 360;
          else if (act === 'rot-180') item.extraRot = (item.extraRot + 180) % 360;
          else if (act === 'toggle-del') item.deleted = !item.deleted;
          else if (act === 'move-up' && idx > 0) {
            [pagesState[idx - 1], pagesState[idx]] = [pagesState[idx], pagesState[idx - 1]];
          } else if (act === 'move-down' && idx < pagesState.length - 1) {
            [pagesState[idx + 1], pagesState[idx]] = [pagesState[idx], pagesState[idx + 1]];
          }
          renderPagesList();
        });
      });
    }

    setupDropzone(dropzone, inputEl, async (files) => {
      const f = files.find((x) => x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
      if (!f) {
        showToast('Please select a PDF file.', 'error');
        return;
      }
      try {
        sourceFile = f;
        sourceBytes = new Uint8Array(await readFileAsArrayBuffer(f));
        pdfJsDoc = await openPdfJsDocument(sourceBytes);
        pagesState = Array.from({ length: pdfJsDoc.numPages }, (_, i) => ({
          origIndex: i,
          extraRot: 0,
          deleted: false
        }));
        workspace.classList.remove('hidden');
        renderPagesList();
        showToast(`Loaded ${pdfJsDoc.numPages} page(s).`, 'success');
      } catch (err) {
        showToast(err?.name === 'PasswordException' ? 'Unlock password-protected PDF first.' : 'Could not open PDF.', 'error');
      }
    });

    root.querySelector('#pmRotateAllBtn').addEventListener('click', () => {
      pagesState.forEach((p) => { p.extraRot = (p.extraRot + 90) % 360; });
      renderPagesList();
    });

    root.querySelector('#pmReverseBtn').addEventListener('click', () => {
      pagesState.reverse();
      renderPagesList();
    });

    root.querySelector('#pmRestoreAllBtn').addEventListener('click', () => {
      pagesState.forEach((p) => { p.deleted = false; });
      renderPagesList();
    });

    exportBtn.addEventListener('click', async () => {
      if (!sourceBytes) return;
      const activeItems = pagesState.filter((p) => !p.deleted);
      if (activeItems.length === 0) {
        showToast('Keep at least 1 active page to export.', 'error');
        return;
      }
      exportBtn.disabled = true;
      exportBtn.textContent = 'Building PDF...';
      try {
        const srcDoc = await window.PDFLib.PDFDocument.load(sourceBytes);
        const outDoc = await window.PDFLib.PDFDocument.create();
        const copied = await outDoc.copyPages(srcDoc, activeItems.map((p) => p.origIndex));
        copied.forEach((page, i) => {
          const existingDeg = page.getRotation().angle || 0;
          const totalDeg = (existingDeg + activeItems[i].extraRot) % 360;
          page.setRotation(window.PDFLib.degrees(totalDeg));
          outDoc.addPage(page);
        });
        const outBytes = await outDoc.save();
        const baseName = sourceFile.name.replace(/\.pdf$/i, '');
        await downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${baseName}-managed.pdf`);
      } catch (err) {
        showToast(`Export failed: ${err?.message || 'Error'}`, 'error');
      } finally {
        exportBtn.disabled = false;
        exportBtn.textContent = 'Export Clean PDF';
      }
    });
  });

  // =========================================================
  // 2. PDF WATERMARK & PAGE NUMBERS
  // =========================================================
  AppCore.registerTool('pdf-watermark-numbers', (root) => {
    let sourceFile = null;
    let sourceBytes = null;
    let page1Image = null;

    root.innerHTML = `
      <div class="space-y-4">
        <div id="wmDropzone" class="dropzone p-6 sm:p-8 text-center cursor-pointer">
          <input id="wmInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <p class="text-sm font-bold">Tap to select a PDF document</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Stamp custom text watermarks and automatic page numbers locally</p>
        </div>

        <div id="wmWorkspace" class="hidden grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="space-y-3">
            <div class="p-3.5 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <label class="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider cursor-pointer">
                <span>Text Watermark</span>
                <input id="wmEnableCb" type="checkbox" checked class="w-4 h-4 accent-indigo-600 rounded" />
              </label>
              <div>
                <label class="block text-xs font-medium mb-1">Watermark Text</label>
                <input id="wmTextInput" type="text" value="CONFIDENTIAL" class="app-input w-full px-3 py-2 text-sm" />
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-medium mb-1">Position</label>
                  <select id="wmPosSelect" class="app-input w-full px-2.5 py-2 text-xs">
                    <option value="diagonal">Diagonal Center</option>
                    <option value="center">Horizontal Center</option>
                    <option value="top-left">Top Left</option>
                    <option value="top-right">Top Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="bottom-right">Bottom Right</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">Color</label>
                  <input id="wmColorInput" type="color" value="#4f46e5" class="w-full h-9 rounded-lg cursor-pointer bg-transparent border" style="border-color: var(--color-border);" />
                </div>
              </div>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <div class="flex justify-between text-xs font-medium mb-1">
                    <span>Opacity</span><span id="wmOpacityVal">25%</span>
                  </div>
                  <input id="wmOpacityRange" type="range" min="5" max="90" value="25" class="w-full accent-indigo-600" />
                </div>
                <div>
                  <div class="flex justify-between text-xs font-medium mb-1">
                    <span>Font Size</span><span id="wmSizeVal">42px</span>
                  </div>
                  <input id="wmSizeRange" type="range" min="14" max="92" value="42" class="w-full accent-indigo-600" />
                </div>
              </div>
            </div>

            <div class="p-3.5 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <label class="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider cursor-pointer">
                <span>Page Numbers</span>
                <input id="pnEnableCb" type="checkbox" checked class="w-4 h-4 accent-indigo-600 rounded" />
              </label>
              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-medium mb-1">Format</label>
                  <select id="pnFormatSelect" class="app-input w-full px-2.5 py-2 text-xs">
                    <option value="num">1, 2, 3...</option>
                    <option value="page">Page 1</option>
                    <option value="slash">1 / N</option>
                    <option value="of">Page 1 of N</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">Position</label>
                  <select id="pnPosSelect" class="app-input w-full px-2.5 py-2 text-xs">
                    <option value="bottom-center">Bottom Center</option>
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-center">Top Center</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </div>
              </div>
              <div class="grid grid-cols-3 gap-2">
                <div>
                  <label class="block text-xs font-medium mb-1">Start #</label>
                  <input id="pnStartInput" type="number" value="1" min="0" class="app-input w-full px-2.5 py-2 text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">Size</label>
                  <input id="pnSizeInput" type="number" value="11" min="8" max="28" class="app-input w-full px-2.5 py-2 text-xs" />
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">Color</label>
                  <input id="pnColorInput" type="color" value="#334155" class="w-full h-9 rounded-lg cursor-pointer bg-transparent border" style="border-color: var(--color-border);" />
                </div>
              </div>
            </div>

            <button id="wmExportBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold min-h-[48px]">
              Apply &amp; Export PDF
            </button>
          </div>

          <div class="p-3 rounded-xl border flex flex-col items-center justify-center gap-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <span class="text-xs font-bold" style="color: var(--color-muted);">Page 1 Live Preview</span>
            <canvas id="wmPreviewCanvas" class="max-w-full max-h-[420px] rounded-lg border bg-white" style="border-color: var(--color-border);"></canvas>
          </div>
        </div>
      </div>
    `;

    const dropzone = root.querySelector('#wmDropzone');
    const inputEl = root.querySelector('#wmInput');
    const workspace = root.querySelector('#wmWorkspace');
    const previewCanvas = root.querySelector('#wmPreviewCanvas');
    const exportBtn = root.querySelector('#wmExportBtn');

    function getSettings() {
      return {
        wmEnabled: root.querySelector('#wmEnableCb').checked,
        wmText: root.querySelector('#wmTextInput').value.trim(),
        wmPos: root.querySelector('#wmPosSelect').value,
        wmColor: root.querySelector('#wmColorInput').value,
        wmOpacity: Number(root.querySelector('#wmOpacityRange').value) / 100,
        wmSize: Number(root.querySelector('#wmSizeRange').value),
        pnEnabled: root.querySelector('#pnEnableCb').checked,
        pnFormat: root.querySelector('#pnFormatSelect').value,
        pnPos: root.querySelector('#pnPosSelect').value,
        pnStart: Number(root.querySelector('#pnStartInput').value) || 1,
        pnSize: Number(root.querySelector('#pnSizeInput').value) || 11,
        pnColor: root.querySelector('#pnColorInput').value
      };
    }

    function formatPageLabel(idx, total, cfg) {
      const n = cfg.pnStart + idx;
      const tot = cfg.pnStart + total - 1;
      if (cfg.pnFormat === 'page') return `Page ${n}`;
      if (cfg.pnFormat === 'slash') return `${n} / ${tot}`;
      if (cfg.pnFormat === 'of') return `Page ${n} of ${tot}`;
      return `${n}`;
    }

    function renderLivePreview() {
      if (!page1Image || !previewCanvas) return;
      const cfg = getSettings();
      root.querySelector('#wmOpacityVal').textContent = `${Math.round(cfg.wmOpacity * 100)}%`;
      root.querySelector('#wmSizeVal').textContent = `${cfg.wmSize}px`;

      const w = page1Image.canvas.width;
      const h = page1Image.canvas.height;
      const scale = page1Image.scale;
      previewCanvas.width = w;
      previewCanvas.height = h;
      const ctx = previewCanvas.getContext('2d');
      ctx.drawImage(page1Image.canvas, 0, 0);

      if (cfg.wmEnabled && cfg.wmText) {
        ctx.save();
        ctx.globalAlpha = cfg.wmOpacity;
        ctx.fillStyle = cfg.wmColor;
        const fontPx = cfg.wmSize * scale;
        ctx.font = `700 ${fontPx}px Helvetica, Arial, sans-serif`;
        ctx.textBaseline = 'middle';

        const margin = 28 * scale;
        if (cfg.wmPos === 'diagonal') {
          ctx.translate(w / 2, h / 2);
          ctx.rotate(-Math.PI / 4);
          ctx.textAlign = 'center';
          ctx.fillText(cfg.wmText, 0, 0);
        } else if (cfg.wmPos === 'center') {
          ctx.textAlign = 'center';
          ctx.fillText(cfg.wmText, w / 2, h / 2);
        } else if (cfg.wmPos === 'top-left') {
          ctx.textAlign = 'left';
          ctx.fillText(cfg.wmText, margin, margin + fontPx / 2);
        } else if (cfg.wmPos === 'top-right') {
          ctx.textAlign = 'right';
          ctx.fillText(cfg.wmText, w - margin, margin + fontPx / 2);
        } else if (cfg.wmPos === 'bottom-left') {
          ctx.textAlign = 'left';
          ctx.fillText(cfg.wmText, margin, h - margin - fontPx / 2);
        } else if (cfg.wmPos === 'bottom-right') {
          ctx.textAlign = 'right';
          ctx.fillText(cfg.wmText, w - margin, h - margin - fontPx / 2);
        }
        ctx.restore();
      }

      if (cfg.pnEnabled) {
        ctx.save();
        ctx.fillStyle = cfg.pnColor;
        const fontPx = cfg.pnSize * scale;
        ctx.font = `600 ${fontPx}px Helvetica, Arial, sans-serif`;
        const label = formatPageLabel(0, page1Image.numPages, cfg);
        const margin = 22 * scale;
        let x = w / 2;
        let y = h - margin;
        ctx.textAlign = 'center';
        if (cfg.pnPos === 'bottom-right') { ctx.textAlign = 'right'; x = w - margin; }
        else if (cfg.pnPos === 'bottom-left') { ctx.textAlign = 'left'; x = margin; }
        else if (cfg.pnPos === 'top-center') { y = margin + fontPx; }
        else if (cfg.pnPos === 'top-right') { ctx.textAlign = 'right'; x = w - margin; y = margin + fontPx; }
        ctx.fillText(label, x, y);
        ctx.restore();
      }
    }

    ['wmEnableCb', 'wmTextInput', 'wmPosSelect', 'wmColorInput', 'wmOpacityRange', 'wmSizeRange',
      'pnEnableCb', 'pnFormatSelect', 'pnPosSelect', 'pnStartInput', 'pnSizeInput', 'pnColorInput'
    ].forEach((id) => {
      const el = root.querySelector(`#${id}`);
      el.addEventListener('input', renderLivePreview);
      el.addEventListener('change', renderLivePreview);
    });

    setupDropzone(dropzone, inputEl, async (files) => {
      const f = files.find((x) => x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
      if (!f) {
        showToast('Please select a PDF file.', 'error');
        return;
      }
      try {
        sourceFile = f;
        sourceBytes = new Uint8Array(await readFileAsArrayBuffer(f));
        const pdf = await openPdfJsDocument(sourceBytes);
        const page = await pdf.getPage(1);
        const baseVp = page.getViewport({ scale: 1 });
        const scale = Math.min(1.2, 520 / baseVp.width);
        const vp = page.getViewport({ scale });
        const c = document.createElement('canvas');
        c.width = Math.round(vp.width);
        c.height = Math.round(vp.height);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;
        page1Image = { canvas: c, scale, numPages: pdf.numPages };
        workspace.classList.remove('hidden');
        renderLivePreview();
        showToast(`Loaded PDF (${pdf.numPages} page${pdf.numPages > 1 ? 's' : ''}).`, 'success');
      } catch {
        showToast('Could not read PDF file.', 'error');
      }
    });

    exportBtn.addEventListener('click', async () => {
      if (!sourceBytes) return;
      const cfg = getSettings();
      if (!cfg.wmEnabled && !cfg.pnEnabled) {
        showToast('Enable at least Watermark or Page Numbers.', 'error');
        return;
      }
      exportBtn.disabled = true;
      exportBtn.textContent = 'Stamping PDF...';
      try {
        const pdfDoc = await window.PDFLib.PDFDocument.load(sourceBytes);
        const fontBold = await pdfDoc.embedFont(window.PDFLib.StandardFonts.HelveticaBold);
        const fontReg = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);
        const pages = pdfDoc.getPages();
        const total = pages.length;

        const wmRgb = hexToRgb01(cfg.wmColor);
        const pnRgb = hexToRgb01(cfg.pnColor);

        pages.forEach((page, idx) => {
          const { width, height } = page.getSize();

          if (cfg.wmEnabled && cfg.wmText) {
            const textW = fontBold.widthOfTextAtSize(cfg.wmText, cfg.wmSize);
            const margin = 28;
            let x = width / 2;
            let y = height / 2;
            let rotate = window.PDFLib.degrees(0);

            if (cfg.wmPos === 'diagonal') {
              const angleRad = Math.PI / 4;
              x = width / 2 - (textW / 2) * Math.cos(angleRad);
              y = height / 2 - (textW / 2) * Math.sin(angleRad);
              rotate = window.PDFLib.degrees(45);
            } else if (cfg.wmPos === 'center') {
              x = (width - textW) / 2;
              y = height / 2 - cfg.wmSize / 3;
            } else if (cfg.wmPos === 'top-left') {
              x = margin;
              y = height - margin - cfg.wmSize;
            } else if (cfg.wmPos === 'top-right') {
              x = Math.max(margin, width - margin - textW);
              y = height - margin - cfg.wmSize;
            } else if (cfg.wmPos === 'bottom-left') {
              x = margin;
              y = margin;
            } else if (cfg.wmPos === 'bottom-right') {
              x = Math.max(margin, width - margin - textW);
              y = margin;
            }

            page.drawText(cfg.wmText, {
              x,
              y,
              size: cfg.wmSize,
              font: fontBold,
              color: window.PDFLib.rgb(wmRgb.r, wmRgb.g, wmRgb.b),
              opacity: cfg.wmOpacity,
              rotate
            });
          }

          if (cfg.pnEnabled) {
            const label = formatPageLabel(idx, total, cfg);
            const textW = fontReg.widthOfTextAtSize(label, cfg.pnSize);
            const margin = 22;
            let x = (width - textW) / 2;
            let y = margin;
            if (cfg.pnPos === 'bottom-right') x = Math.max(margin, width - margin - textW);
            else if (cfg.pnPos === 'bottom-left') x = margin;
            else if (cfg.pnPos === 'top-center') y = height - margin - cfg.pnSize;
            else if (cfg.pnPos === 'top-right') {
              x = Math.max(margin, width - margin - textW);
              y = height - margin - cfg.pnSize;
            }

            page.drawText(label, {
              x,
              y,
              size: cfg.pnSize,
              font: fontReg,
              color: window.PDFLib.rgb(pnRgb.r, pnRgb.g, pnRgb.b)
            });
          }
        });

        const outBytes = await pdfDoc.save();
        const baseName = sourceFile.name.replace(/\.pdf$/i, '');
        await downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${baseName}-stamped.pdf`);
      } catch (err) {
        showToast(`Failed: ${err?.message || 'Error'}`, 'error');
      } finally {
        exportBtn.disabled = false;
        exportBtn.textContent = 'Apply & Export PDF';
      }
    });
  });

  // =========================================================
  // 3. LOCK / UNLOCK PDF (Pure JS ISO-32000-1 RC4-128 + PDF.js Decrypt)
  // =========================================================
  function md5Bytes(input) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    const len = data.length;
    const bitLen = len * 8;
    const paddedLen = (((len + 8) >>> 6) + 1) << 6;
    const buf = new Uint8Array(paddedLen);
    buf.set(data);
    buf[len] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(paddedLen - 8, bitLen >>> 0, true);
    view.setUint32(paddedLen - 4, Math.floor(bitLen / 0x100000000), true);

    const s = [
      7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
      5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
      4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
      6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
    ];
    const K = new Uint32Array(64);
    for (let i = 0; i < 64; i++) {
      K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
    }

    let a0 = 0x67452301;
    let b0 = 0xefcdab89;
    let c0 = 0x98badcfe;
    let d0 = 0x10325476;

    for (let offset = 0; offset < paddedLen; offset += 64) {
      const M = new Uint32Array(16);
      for (let j = 0; j < 16; j++) {
        M[j] = view.getUint32(offset + j * 4, true);
      }
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) {
          F = (B & C) | (~B & D);
          g = i;
        } else if (i < 32) {
          F = (D & B) | (~D & C);
          g = (5 * i + 1) % 16;
        } else if (i < 48) {
          F = B ^ C ^ D;
          g = (3 * i + 5) % 16;
        } else {
          F = C ^ (B | ~D);
          g = (7 * i) % 16;
        }
        F = (F + A + K[i] + M[g]) >>> 0;
        A = D;
        D = C;
        C = B;
        B = (B + ((F << s[i]) | (F >>> (32 - s[i])))) >>> 0;
      }
      a0 = (a0 + A) >>> 0;
      b0 = (b0 + B) >>> 0;
      c0 = (c0 + C) >>> 0;
      d0 = (d0 + D) >>> 0;
    }

    const out = new Uint8Array(16);
    const outView = new DataView(out.buffer);
    outView.setUint32(0, a0, true);
    outView.setUint32(4, b0, true);
    outView.setUint32(8, c0, true);
    outView.setUint32(12, d0, true);
    return out;
  }

  function rc4Transform(keyBytes, dataBytes) {
    const S = new Uint8Array(256);
    for (let i = 0; i < 256; i++) S[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = (j + S[i] + keyBytes[i % keyBytes.length]) & 0xff;
      const tmp = S[i];
      S[i] = S[j];
      S[j] = tmp;
    }
    const out = new Uint8Array(dataBytes.length);
    let i = 0;
    j = 0;
    for (let k = 0; k < dataBytes.length; k++) {
      i = (i + 1) & 0xff;
      j = (j + S[i]) & 0xff;
      const tmp = S[i];
      S[i] = S[j];
      S[j] = tmp;
      out[k] = dataBytes[k] ^ S[(S[i] + S[j]) & 0xff];
    }
    return out;
  }

  function bytesToHex(bytes) {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  const PDF_PADDING = new Uint8Array([
    0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41,
    0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
    0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80,
    0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a
  ]);

  function padPdfPassword(pwd) {
    const out = new Uint8Array(32);
    const enc = new TextEncoder().encode(pwd || '');
    const copyLen = Math.min(32, enc.length);
    out.set(enc.slice(0, copyLen), 0);
    if (copyLen < 32) {
      out.set(PDF_PADDING.slice(0, 32 - copyLen), copyLen);
    }
    return out;
  }

  async function encryptPdfWithRc4128(rawBytes, userPassword, ownerPassword, permissionsInt = -4) {
    const { PDFDocument, PDFName, PDFHexString, PDFString, PDFDict, PDFArray, PDFStream, PDFRawStream } = window.PDFLib;
    // Normalize into clean indirect objects without object streams
    const preDoc = await PDFDocument.load(rawBytes, { updateMetadata: false });
    const normalizedBytes = await preDoc.save({ useObjectStreams: false });
    const doc = await PDFDocument.load(normalizedBytes, { updateMetadata: false });

    const fileId = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(fileId);
    } else {
      for (let i = 0; i < 16; i++) fileId[i] = Math.floor(Math.random() * 256);
    }

    const paddedUser = padPdfPassword(userPassword);
    const paddedOwner = padPdfPassword(ownerPassword || userPassword);

    // Algorithm 3: Owner entry (R=3, 128-bit)
    let ownerHash = md5Bytes(paddedOwner);
    for (let i = 0; i < 50; i++) ownerHash = md5Bytes(ownerHash);
    let O = rc4Transform(ownerHash, paddedUser);
    for (let i = 1; i <= 19; i++) {
      const k = ownerHash.map((b) => b ^ i);
      O = rc4Transform(k, O);
    }

    // Algorithm 2: Encryption key
    const permLe = new Uint8Array(4);
    new DataView(permLe.buffer).setInt32(0, permissionsInt, true);

    const keySeed = new Uint8Array(32 + 32 + 4 + 16);
    keySeed.set(paddedUser, 0);
    keySeed.set(O, 32);
    keySeed.set(permLe, 64);
    keySeed.set(fileId, 68);
    let encKey = md5Bytes(keySeed);
    for (let i = 0; i < 50; i++) encKey = md5Bytes(encKey);

    // Algorithm 5: User entry (R=3)
    const uSeed = new Uint8Array(32 + 16);
    uSeed.set(PDF_PADDING, 0);
    uSeed.set(fileId, 32);
    let U = rc4Transform(encKey, md5Bytes(uSeed));
    for (let i = 1; i <= 19; i++) {
      const k = encKey.map((b) => b ^ i);
      U = rc4Transform(k, U);
    }
    const UFull = new Uint8Array(32);
    UFull.set(U, 0);

    function encryptValue(val, objKey) {
      if (!val) return val;
      if (val instanceof PDFString || val instanceof PDFHexString) {
        const plain = val.asBytes();
        const cipher = rc4Transform(objKey, plain);
        return PDFHexString.of(bytesToHex(cipher));
      }
      if (val instanceof PDFArray) {
        for (let i = 0; i < val.size(); i++) {
          const item = val.get(i);
          const next = encryptValue(item, objKey);
          if (next !== item) val.set(i, next);
        }
        return val;
      }
      if (val instanceof PDFDict) {
        const keys = Array.from(val.keys());
        for (const k of keys) {
          const item = val.get(k);
          const next = encryptValue(item, objKey);
          if (next !== item) val.set(k, next);
        }
        return val;
      }
      if (val instanceof PDFStream) {
        encryptValue(val.dict, objKey);
        const contents = val instanceof PDFRawStream ? val.contents : val.getContents();
        const cipherStream = rc4Transform(objKey, contents);
        if ('contents' in val) {
          val.contents = cipherStream;
        }
        return val;
      }
      return val;
    }

    const objects = doc.context.enumerateIndirectObjects();
    for (const [ref, obj] of objects) {
      const seed = new Uint8Array(16 + 5);
      seed.set(encKey, 0);
      seed[16] = ref.objectNumber & 0xff;
      seed[17] = (ref.objectNumber >>> 8) & 0xff;
      seed[18] = (ref.objectNumber >>> 16) & 0xff;
      seed[19] = ref.generationNumber & 0xff;
      seed[20] = (ref.generationNumber >>> 8) & 0xff;
      const objKey = md5Bytes(seed);
      encryptValue(obj, objKey);
    }

    const encryptDict = doc.context.obj({
      Filter: PDFName.of('Standard'),
      V: 2,
      R: 3,
      Length: 128,
      P: permissionsInt,
      O: PDFHexString.of(bytesToHex(O)),
      U: PDFHexString.of(bytesToHex(UFull))
    });
    const encryptRef = doc.context.register(encryptDict);
    doc.context.trailerInfo.Encrypt = encryptRef;

    const idHex = PDFHexString.of(bytesToHex(fileId));
    const idArr = PDFArray.withContext(doc.context);
    idArr.push(idHex);
    idArr.push(idHex);
    doc.context.trailerInfo.ID = idArr;

    return await doc.save({ useObjectStreams: false });
  }

  AppCore.registerTool('pdf-lock-unlock', (root) => {
    let lockFile = null;
    let unlockFile = null;

    root.innerHTML = `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-2 p-1 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <button id="luTabLock" type="button" class="py-2 rounded-lg text-xs font-bold btn-primary">Lock PDF (Encrypt)</button>
          <button id="luTabUnlock" type="button" class="py-2 rounded-lg text-xs font-bold" style="color: var(--color-text);">Unlock PDF (Decrypt)</button>
        </div>

        <div id="luLockPane" class="space-y-4">
          <div id="luLockDrop" class="dropzone p-6 text-center cursor-pointer">
            <input id="luLockInput" type="file" accept="application/pdf,.pdf" class="hidden" />
            <p class="text-sm font-bold">Tap to select PDF to Password-Protect</p>
            <p id="luLockFileMeta" class="text-xs mt-1" style="color: var(--color-muted);">Encrypted 100% locally with 128-bit PDF security</p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1">Open Password (Required)</label>
              <input id="luUserPass" type="password" autocomplete="new-password" placeholder="Enter password to lock PDF" class="app-input w-full px-3 py-2 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Confirm Password</label>
              <input id="luUserPassConfirm" type="password" autocomplete="new-password" placeholder="Re-enter password" class="app-input w-full px-3 py-2 text-sm" />
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-4 p-3 rounded-xl border text-xs font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input id="luAllowPrint" type="checkbox" checked class="w-4 h-4 accent-indigo-600 rounded" />
              <span>Allow Printing</span>
            </label>
            <label class="inline-flex items-center gap-2 cursor-pointer">
              <input id="luAllowCopy" type="checkbox" checked class="w-4 h-4 accent-indigo-600 rounded" />
              <span>Allow Text Copy</span>
            </label>
          </div>

          <button id="luLockBtn" type="button" disabled class="btn-primary w-full py-3 text-sm font-bold min-h-[48px]">
            Lock &amp; Download Protected PDF
          </button>
        </div>

        <div id="luUnlockPane" class="hidden space-y-4">
          <div id="luUnlockDrop" class="dropzone p-6 text-center cursor-pointer">
            <input id="luUnlockInput" type="file" accept="application/pdf,.pdf" class="hidden" />
            <p class="text-sm font-bold">Tap to select Locked PDF to Unlock</p>
            <p id="luUnlockFileMeta" class="text-xs mt-1" style="color: var(--color-muted);">Only unlock PDFs you have permission to access</p>
          </div>

          <div>
            <label class="block text-xs font-semibold mb-1">Current PDF Password (leave blank if only edit-restricted)</label>
            <input id="luCurrentPass" type="password" autocomplete="off" placeholder="Enter PDF password" class="app-input w-full px-3 py-2 text-sm" />
          </div>

          <button id="luUnlockBtn" type="button" disabled class="btn-primary w-full py-3 text-sm font-bold min-h-[48px]">
            Unlock &amp; Download Clean PDF
          </button>
        </div>
      </div>
    `;

    const tabLock = root.querySelector('#luTabLock');
    const tabUnlock = root.querySelector('#luTabUnlock');
    const lockPane = root.querySelector('#luLockPane');
    const unlockPane = root.querySelector('#luUnlockPane');

    function setTab(mode) {
      const isLock = mode === 'lock';
      lockPane.classList.toggle('hidden', !isLock);
      unlockPane.classList.toggle('hidden', isLock);
      tabLock.className = isLock ? 'py-2 rounded-lg text-xs font-bold btn-primary' : 'py-2 rounded-lg text-xs font-bold';
      tabUnlock.className = !isLock ? 'py-2 rounded-lg text-xs font-bold btn-primary' : 'py-2 rounded-lg text-xs font-bold';
    }
    tabLock.addEventListener('click', () => setTab('lock'));
    tabUnlock.addEventListener('click', () => setTab('unlock'));

    const lockBtn = root.querySelector('#luLockBtn');
    const unlockBtn = root.querySelector('#luUnlockBtn');

    setupDropzone(root.querySelector('#luLockDrop'), root.querySelector('#luLockInput'), (files) => {
      const f = files.find((x) => x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
      if (!f) { showToast('Please pick a PDF file.', 'error'); return; }
      lockFile = f;
      root.querySelector('#luLockFileMeta').textContent = `${f.name} (${formatBytes(f.size)})`;
      lockBtn.disabled = false;
    });

    setupDropzone(root.querySelector('#luUnlockDrop'), root.querySelector('#luUnlockInput'), (files) => {
      const f = files.find((x) => x.type === 'application/pdf' || /\.pdf$/i.test(x.name));
      if (!f) { showToast('Please pick a PDF file.', 'error'); return; }
      unlockFile = f;
      root.querySelector('#luUnlockFileMeta').textContent = `${f.name} (${formatBytes(f.size)})`;
      unlockBtn.disabled = false;
    });

    lockBtn.addEventListener('click', async () => {
      if (!lockFile) return;
      const p1 = root.querySelector('#luUserPass').value;
      const p2 = root.querySelector('#luUserPassConfirm').value;
      if (!p1) {
        showToast('Enter a password to protect the PDF.', 'error');
        return;
      }
      if (p1 !== p2) {
        showToast('Passwords do not match.', 'error');
        return;
      }

      lockBtn.disabled = true;
      lockBtn.textContent = 'Encrypting PDF...';
      try {
        const rawBytes = await readFileAsArrayBuffer(lockFile);
        const allowPrint = root.querySelector('#luAllowPrint').checked;
        const allowCopy = root.querySelector('#luAllowCopy').checked;
        // ISO 32000-1 Table 22 bits: base -3904 (0xFFFFF0C0), bit 3 (4) = print, bit 5 (16) = copy, bit 12 (2048) = high quality print
        let perm = -3904;
        if (allowPrint) perm |= 4 | 2048;
        if (allowCopy) perm |= 16 | 512;

        const outBytes = await encryptPdfWithRc4128(rawBytes, p1, p1, perm);
        const baseName = lockFile.name.replace(/\.pdf$/i, '');
        await downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${baseName}-locked.pdf`);
      } catch (err) {
        showToast(`Encryption failed: ${err?.message || 'PDF may already be encrypted'}`, 'error');
      } finally {
        lockBtn.disabled = false;
        lockBtn.textContent = 'Lock & Download Protected PDF';
      }
    });

    unlockBtn.addEventListener('click', async () => {
      if (!unlockFile) return;
      const password = root.querySelector('#luCurrentPass').value;
      unlockBtn.disabled = true;
      unlockBtn.textContent = 'Unlocking PDF...';
      try {
        const rawBytes = new Uint8Array(await readFileAsArrayBuffer(unlockFile));
        const pdfJsDoc = await openPdfJsDocument(rawBytes, { password });
        const outDoc = await window.PDFLib.PDFDocument.create();

        for (let i = 1; i <= pdfJsDoc.numPages; i++) {
          const page = await pdfJsDoc.getPage(i);
          const origVp = page.getViewport({ scale: 1 });
          const renderVp = page.getViewport({ scale: 2.0 });
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(renderVp.width);
          canvas.height = Math.round(renderVp.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport: renderVp }).promise;

          const jpgDataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const jpgBytes = Uint8Array.from(atob(jpgDataUrl.split(',')[1]), (c) => c.charCodeAt(0));
          const embedded = await outDoc.embedJpg(jpgBytes);
          const pdfPage = outDoc.addPage([origVp.width, origVp.height]);
          pdfPage.drawImage(embedded, { x: 0, y: 0, width: origVp.width, height: origVp.height });
        }

        const outBytes = await outDoc.save();
        const baseName = unlockFile.name.replace(/\.pdf$/i, '');
        await downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${baseName}-unlocked.pdf`);
      } catch (err) {
        if (err && err.name === 'PasswordException') {
          showToast('Incorrect PDF password. Please check and try again.', 'error');
        } else {
          showToast(`Unlock failed: ${err?.message || 'Error'}`, 'error');
        }
      } finally {
        unlockBtn.disabled = false;
        unlockBtn.textContent = 'Unlock & Download Clean PDF';
      }
    });
  });

  if (typeof window !== 'undefined') {
    window.__ThroneArzPdfEncryptTest = encryptPdfWithRc4128;
  }
})();
