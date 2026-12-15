(() => {
  const {
    registerTool,
    showToast,
    formatBytes,
    escapeHtml,
    setupDropzone,
    downloadBlob,
    readFileAsArrayBuffer,
    readFileAsDataURL
  } = window.AppCore;

  // Helper: load image dimensions & optionally convert to JPEG/PNG bytes for PDFLib
  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode image.'));
      img.src = src;
    });
  }

  async function imageFileToPdfEmbeddable(file) {
    const dataUrl = await readFileAsDataURL(file);
    const img = await loadImageElement(dataUrl);
    if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      return { type: 'jpg', bytes: await readFileAsArrayBuffer(file), width: img.width, height: img.height, preview: dataUrl };
    }
    if (file.type === 'image/png') {
      return { type: 'png', bytes: await readFileAsArrayBuffer(file), width: img.width, height: img.height, preview: dataUrl };
    }
    // Convert WebP/other formats via canvas to JPEG
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
    return { type: 'jpg', bytes: await blob.arrayBuffer(), width: img.width, height: img.height, preview: dataUrl };
  }

  // 1. JPG / IMAGES TO PDF
  registerTool('img-to-pdf', (container) => {
    let items = [];
    let dragIdx = null;

    container.innerHTML = `
      <div class="space-y-5">
        <div id="i2pDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="i2pInput" type="file" accept="image/*" multiple class="hidden" />
          <div class="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-2 badge-accent">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </div>
          <p class="text-sm font-bold">Tap or drag images here (JPG, PNG, WEBP)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Select multiple images, then drag or tap arrows to reorder pages.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold mb-1">Page Size</label>
            <select id="i2pPageSize" class="app-input w-full px-3 py-2.5 text-sm">
              <option value="fit">Fit to Image (Original Aspect)</option>
              <option value="a4-portrait">A4 Portrait (595 × 842 pt)</option>
              <option value="a4-landscape">A4 Landscape (842 × 595 pt)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold mb-1">Page Margin</label>
            <select id="i2pMargin" class="app-input w-full px-3 py-2.5 text-sm">
              <option value="0">No Margin (Full Bleed)</option>
              <option value="20" selected>Small Margin (20pt)</option>
              <option value="42">Large Margin (42pt)</option>
            </select>
          </div>
        </div>

        <div id="i2pList" class="grid grid-cols-2 sm:grid-cols-4 gap-3"></div>

        <div id="i2pActions" class="hidden flex flex-wrap items-center justify-between gap-3 pt-2">
          <button id="i2pClear" type="button" class="px-4 py-2.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border);">Clear All</button>
          <button id="i2pGenerate" type="button" class="btn-primary px-6 py-3 text-sm font-bold flex items-center gap-2">
            <span>Convert &amp; Download PDF</span>
          </button>
        </div>
      </div>
    `;

    const listEl = container.querySelector('#i2pList');
    const actionsEl = container.querySelector('#i2pActions');
    const genBtn = container.querySelector('#i2pGenerate');

    function renderList() {
      if (items.length === 0) {
        listEl.innerHTML = '';
        actionsEl.classList.add('hidden');
        return;
      }
      actionsEl.classList.remove('hidden');
      listEl.innerHTML = items.map((item, idx) => `
        <div draggable="true" data-idx="${idx}" class="app-surface p-2 flex flex-col gap-2 cursor-move select-none">
          <div class="relative aspect-[3/4] rounded-lg overflow-hidden bg-slate-900/10">
            <img src="${item.preview}" alt="${escapeHtml(item.file.name)}" class="w-full h-full object-cover" />
            <span class="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/70 text-white">Page ${idx + 1}</span>
            <button type="button" data-remove="${idx}" class="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-bold flex items-center justify-center" title="Remove">×</button>
          </div>
          <p class="text-[11px] font-semibold truncate">${escapeHtml(item.file.name)}</p>
          <div class="flex items-center justify-between gap-1">
            <button type="button" data-move="up" data-idx="${idx}" class="flex-1 py-1 rounded-lg border text-[11px] font-bold ${idx === 0 ? 'opacity-30' : ''}" style="border-color: var(--color-border);" ${idx === 0 ? 'disabled' : ''}>← Prev</button>
            <button type="button" data-move="down" data-idx="${idx}" class="flex-1 py-1 rounded-lg border text-[11px] font-bold ${idx === items.length - 1 ? 'opacity-30' : ''}" style="border-color: var(--color-border);" ${idx === items.length - 1 ? 'disabled' : ''}>Next →</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-remove]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          items.splice(Number(btn.getAttribute('data-remove')), 1);
          renderList();
        });
      });

      listEl.querySelectorAll('[data-move]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = Number(btn.getAttribute('data-idx'));
          const dir = btn.getAttribute('data-move') === 'up' ? -1 : 1;
          const target = idx + dir;
          if (target < 0 || target >= items.length) return;
          [items[idx], items[target]] = [items[target], items[idx]];
          renderList();
        });
      });

      listEl.querySelectorAll('[draggable="true"]').forEach((card) => {
        card.addEventListener('dragstart', () => {
          dragIdx = Number(card.getAttribute('data-idx'));
          card.style.opacity = '0.5';
        });
        card.addEventListener('dragend', () => {
          card.style.opacity = '1';
        });
        card.addEventListener('dragover', (e) => e.preventDefault());
        card.addEventListener('drop', (e) => {
          e.preventDefault();
          const targetIdx = Number(card.getAttribute('data-idx'));
          if (dragIdx === null || dragIdx === targetIdx) return;
          const [moved] = items.splice(dragIdx, 1);
          items.splice(targetIdx, 0, moved);
          dragIdx = null;
          renderList();
        });
      });
    }

    setupDropzone(container.querySelector('#i2pDrop'), container.querySelector('#i2pInput'), async (files) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (!imageFiles.length) {
        showToast('Please choose image files.', 'error');
        return;
      }
      for (const f of imageFiles) {
        const preview = await readFileAsDataURL(f);
        items.push({ file: f, preview });
      }
      renderList();
    });

    container.querySelector('#i2pClear').addEventListener('click', () => {
      items = [];
      renderList();
    });

    genBtn.addEventListener('click', async () => {
      if (!items.length || !window.PDFLib) return;
      genBtn.disabled = true;
      genBtn.textContent = 'Building PDF...';
      try {
        const pdfDoc = await window.PDFLib.PDFDocument.create();
        const pageMode = container.querySelector('#i2pPageSize').value;
        const margin = Number(container.querySelector('#i2pMargin').value);

        for (const item of items) {
          const data = await imageFileToPdfEmbeddable(item.file);
          const embedded = data.type === 'png'
            ? await pdfDoc.embedPng(data.bytes)
            : await pdfDoc.embedJpg(data.bytes);

          let pageW, pageH;
          if (pageMode === 'a4-portrait') {
            pageW = 595.28; pageH = 841.89;
          } else if (pageMode === 'a4-landscape') {
            pageW = 841.89; pageH = 595.28;
          } else {
            pageW = data.width + margin * 2;
            pageH = data.height + margin * 2;
          }

          const page = pdfDoc.addPage([pageW, pageH]);
          const availW = Math.max(10, pageW - margin * 2);
          const availH = Math.max(10, pageH - margin * 2);
          const scale = Math.min(availW / data.width, availH / data.height);
          const drawW = data.width * scale;
          const drawH = data.height * scale;
          const x = (pageW - drawW) / 2;
          const y = (pageH - drawH) / 2;

          page.drawImage(embedded, { x, y, width: drawW, height: drawH });
        }

        const pdfBytes = await pdfDoc.save();
        downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `images-to-pdf-${Date.now()}.pdf`);
      } catch (err) {
        showToast(err.message || 'Failed to build PDF.', 'error');
      } finally {
        genBtn.disabled = false;
        genBtn.textContent = 'Convert & Download PDF';
      }
    });
  });

  // 2. PDF TO JPG
  registerTool('pdf-to-jpg', (container) => {
    let renderedPages = [];
    let sourceName = 'document';

    container.innerHTML = `
      <div class="space-y-5">
        <div id="p2jDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="p2jInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <div class="mx-auto w-12 h-12 rounded-2xl flex items-center justify-center mb-2 badge-accent">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
          <p class="text-sm font-bold">Tap or drop a PDF file to render crisp JPG pages</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">High-DPI rendering with individual downloads and 1-click ZIP bundle.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-bold mb-1">Render Quality (DPI Scale)</label>
            <select id="p2jScale" class="app-input w-full px-3 py-2.5 text-sm">
              <option value="1.5">Standard Sharp (150 DPI)</option>
              <option value="2.2" selected>High-DPI Crisp (220 DPI)</option>
              <option value="3.0">Ultra HD (300 DPI)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold mb-1">JPG Quality</label>
            <select id="p2jQuality" class="app-input w-full px-3 py-2.5 text-sm">
              <option value="0.85">Balanced (85%)</option>
              <option value="0.95" selected>High Clarity (95%)</option>
            </select>
          </div>
        </div>

        <div id="p2jStatus" class="hidden text-xs font-semibold"></div>
        <div id="p2jZipBar" class="hidden flex items-center justify-between gap-3 p-3 rounded-xl border" style="border-color: var(--color-border);">
          <span id="p2jPageCountLabel" class="text-xs font-bold"></span>
          <button id="p2jDownloadZip" type="button" class="btn-primary px-4 py-2 text-xs font-bold">Download All as ZIP</button>
        </div>
        <div id="p2jGrid" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4"></div>
      </div>
    `;

    const statusEl = container.querySelector('#p2jStatus');
    const zipBar = container.querySelector('#p2jZipBar');
    const gridEl = container.querySelector('#p2jGrid');

    setupDropzone(container.querySelector('#p2jDrop'), container.querySelector('#p2jInput'), async (files) => {
      const file = files[0];
      if (!file) return;
      if (!window.pdfjsLib) {
        showToast('PDF renderer library is still loading.', 'error');
        return;
      }

      sourceName = file.name.replace(/\.pdf$/i, '') || 'pdf';
      renderedPages = [];
      gridEl.innerHTML = '';
      zipBar.classList.add('hidden');
      statusEl.classList.remove('hidden');
      statusEl.textContent = 'Loading PDF pages...';

      try {
        const buffer = await readFileAsArrayBuffer(file);
        const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
        const scale = Number(container.querySelector('#p2jScale').value);
        const quality = Number(container.querySelector('#p2jQuality').value);

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          statusEl.textContent = `Rendering page ${pageNum} of ${pdf.numPages}...`;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;

          const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
          const previewUrl = URL.createObjectURL(blob);
          renderedPages.push({ pageNum, blob, previewUrl, filename: `${sourceName}-page-${pageNum}.jpg` });
        }

        statusEl.classList.add('hidden');
        container.querySelector('#p2jPageCountLabel').textContent = `${renderedPages.length} page(s) rendered`;
        zipBar.classList.remove('hidden');

        gridEl.innerHTML = renderedPages.map((p, idx) => `
          <div class="app-surface p-3 flex flex-col gap-2.5">
            <img src="${p.previewUrl}" alt="Page ${p.pageNum}" class="w-full rounded-lg border object-contain max-h-64 bg-white" style="border-color: var(--color-border);" />
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="font-bold">Page ${p.pageNum} (${formatBytes(p.blob.size)})</span>
              <button type="button" data-dl="${idx}" class="btn-primary px-3 py-1.5 text-xs font-bold">Download JPG</button>
            </div>
          </div>
        `).join('');

        gridEl.querySelectorAll('[data-dl]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const p = renderedPages[Number(btn.getAttribute('data-dl'))];
            downloadBlob(p.blob, p.filename);
          });
        });
      } catch (err) {
        statusEl.textContent = `Error: ${err.message || 'Could not parse PDF.'}`;
        showToast('Failed to render PDF.', 'error');
      }
    });

    container.querySelector('#p2jDownloadZip').addEventListener('click', async () => {
      if (!renderedPages.length || !window.JSZip) return;
      const zip = new window.JSZip();
      renderedPages.forEach((p) => zip.file(p.filename, p.blob));
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(zipBlob, `${sourceName}-pages.zip`);
    });
  });

  // 3. MERGE PDF
  registerTool('merge-pdf', (container) => {
    let pdfItems = [];

    container.innerHTML = `
      <div class="space-y-5">
        <div id="mpDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="mpInput" type="file" accept="application/pdf,.pdf" multiple class="hidden" />
          <p class="text-sm font-bold">Tap or drop multiple PDF files to combine</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Reorder documents freely before merging.</p>
        </div>

        <div id="mpList" class="space-y-2.5"></div>

        <div id="mpActions" class="hidden flex items-center justify-between gap-3">
          <button id="mpClear" type="button" class="px-4 py-2.5 rounded-xl border text-xs font-bold" style="border-color: var(--color-border);">Clear</button>
          <button id="mpMergeBtn" type="button" class="btn-primary px-6 py-3 text-sm font-bold">Merge &amp; Download PDF</button>
        </div>
      </div>
    `;

    const listEl = container.querySelector('#mpList');
    const actionsEl = container.querySelector('#mpActions');

    function renderPdfList() {
      if (!pdfItems.length) {
        listEl.innerHTML = '';
        actionsEl.classList.add('hidden');
        return;
      }
      actionsEl.classList.remove('hidden');
      listEl.innerHTML = pdfItems.map((item, idx) => `
        <div class="app-surface p-3 flex items-center justify-between gap-3">
          <div class="min-w-0">
            <p class="text-sm font-bold truncate">${idx + 1}. ${escapeHtml(item.file.name)}</p>
            <p class="text-xs" style="color: var(--color-muted);">${item.pageCount} pages • ${formatBytes(item.file.size)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-up="${idx}" class="px-2.5 py-1.5 rounded-lg border text-xs font-bold ${idx === 0 ? 'opacity-30' : ''}" style="border-color: var(--color-border);" ${idx === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" data-down="${idx}" class="px-2.5 py-1.5 rounded-lg border text-xs font-bold ${idx === pdfItems.length - 1 ? 'opacity-30' : ''}" style="border-color: var(--color-border);" ${idx === pdfItems.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" data-del="${idx}" class="px-2.5 py-1.5 rounded-lg bg-rose-500/15 text-rose-500 text-xs font-bold">×</button>
          </div>
        </div>
      `).join('');

      listEl.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-up'));
        [pdfItems[i], pdfItems[i - 1]] = [pdfItems[i - 1], pdfItems[i]];
        renderPdfList();
      }));
      listEl.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => {
        const i = Number(b.getAttribute('data-down'));
        [pdfItems[i], pdfItems[i + 1]] = [pdfItems[i + 1], pdfItems[i]];
        renderPdfList();
      }));
      listEl.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
        pdfItems.splice(Number(b.getAttribute('data-del')), 1);
        renderPdfList();
      }));
    }

    setupDropzone(container.querySelector('#mpDrop'), container.querySelector('#mpInput'), async (files) => {
      for (const file of files) {
        try {
          const bytes = await readFileAsArrayBuffer(file);
          const doc = await window.PDFLib.PDFDocument.load(bytes);
          pdfItems.push({ file, bytes, pageCount: doc.getPageCount() });
        } catch {
          showToast(`Could not load ${file.name}`, 'error');
        }
      }
      renderPdfList();
    });

    container.querySelector('#mpClear').addEventListener('click', () => {
      pdfItems = [];
      renderPdfList();
    });

    container.querySelector('#mpMergeBtn').addEventListener('click', async () => {
      if (pdfItems.length < 2) {
        showToast('Add at least 2 PDF files to merge.', 'info');
        return;
      }
      const btn = container.querySelector('#mpMergeBtn');
      btn.disabled = true;
      btn.textContent = 'Merging...';
      try {
        const merged = await window.PDFLib.PDFDocument.create();
        for (const item of pdfItems) {
          const src = await window.PDFLib.PDFDocument.load(item.bytes);
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const out = await merged.save();
        downloadBlob(new Blob([out], { type: 'application/pdf' }), `merged-${Date.now()}.pdf`);
      } catch (err) {
        showToast(err.message || 'Merge failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Merge & Download PDF';
      }
    });
  });

  // 4. SPLIT / EXTRACT PDF
  registerTool('split-pdf', (container) => {
    let loadedBytes = null;
    let totalPages = 0;
    let fileName = 'document';

    container.innerHTML = `
      <div class="space-y-5">
        <div id="spDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="spInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a PDF to extract specific pages</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Supports ranges like 1-3, 5, 8-10</p>
        </div>

        <div id="spControls" class="hidden space-y-4">
          <div class="p-3.5 rounded-xl border flex items-center justify-between gap-2" style="border-color: var(--color-border);">
            <span id="spFileInfo" class="text-xs font-bold"></span>
            <span id="spPagesBadge" class="px-2.5 py-1 rounded-full text-xs font-bold badge-accent"></span>
          </div>

          <div>
            <label for="spRangeInput" class="block text-xs font-bold mb-1">Page Ranges to Extract</label>
            <input id="spRangeInput" type="text" placeholder="e.g. 1-3, 5" class="app-input w-full px-3.5 py-2.5 text-sm" />
            <div class="flex flex-wrap gap-2 mt-2">
              <button type="button" data-quick="all" class="px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">All Pages</button>
              <button type="button" data-quick="odd" class="px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">Odd Pages</button>
              <button type="button" data-quick="even" class="px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">Even Pages</button>
              <button type="button" data-quick="first" class="px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">First Page Only</button>
            </div>
          </div>

          <button id="spExtractBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">Extract Pages &amp; Download PDF</button>
        </div>
      </div>
    `;

    function parsePageRanges(expr, max) {
      const indices = new Set();
      const parts = expr.split(',').map((s) => s.trim()).filter(Boolean);
      for (const part of parts) {
        if (part.includes('-')) {
          const [aStr, bStr] = part.split('-');
          const start = Math.max(1, parseInt(aStr, 10));
          const end = Math.min(max, parseInt(bStr, 10));
          if (!isNaN(start) && !isNaN(end) && start <= end) {
            for (let p = start; p <= end; p++) indices.add(p - 1);
          }
        } else {
          const p = parseInt(part, 10);
          if (!isNaN(p) && p >= 1 && p <= max) indices.add(p - 1);
        }
      }
      return Array.from(indices).sort((a, b) => a - b);
    }

    setupDropzone(container.querySelector('#spDrop'), container.querySelector('#spInput'), async (files) => {
      const file = files[0];
      if (!file) return;
      try {
        loadedBytes = await readFileAsArrayBuffer(file);
        const doc = await window.PDFLib.PDFDocument.load(loadedBytes);
        totalPages = doc.getPageCount();
        fileName = file.name.replace(/\.pdf$/i, '');
        container.querySelector('#spFileInfo').textContent = `${file.name} (${formatBytes(file.size)})`;
        container.querySelector('#spPagesBadge').textContent = `${totalPages} Pages`;
        container.querySelector('#spRangeInput').value = totalPages > 1 ? `1-${Math.min(3, totalPages)}` : '1';
        container.querySelector('#spControls').classList.remove('hidden');
      } catch {
        showToast('Could not open PDF file.', 'error');
      }
    });

    container.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-quick');
        const input = container.querySelector('#spRangeInput');
        if (mode === 'all') input.value = `1-${totalPages}`;
        else if (mode === 'first') input.value = '1';
        else if (mode === 'odd') {
          input.value = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 1).join(', ');
        } else if (mode === 'even') {
          input.value = Array.from({ length: totalPages }, (_, i) => i + 1).filter((n) => n % 2 === 0).join(', ') || '1';
        }
      });
    });

    container.querySelector('#spExtractBtn').addEventListener('click', async () => {
      if (!loadedBytes) return;
      const expr = container.querySelector('#spRangeInput').value;
      const indices = parsePageRanges(expr, totalPages);
      if (!indices.length) {
        showToast(`Enter valid page numbers between 1 and ${totalPages}.`, 'error');
        return;
      }
      const btn = container.querySelector('#spExtractBtn');
      btn.disabled = true;
      btn.textContent = 'Extracting...';
      try {
        const src = await window.PDFLib.PDFDocument.load(loadedBytes);
        const outDoc = await window.PDFLib.PDFDocument.create();
        const copied = await outDoc.copyPages(src, indices);
        copied.forEach((p) => outDoc.addPage(p));
        const outBytes = await outDoc.save();
        downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${fileName}-extracted.pdf`);
      } catch (err) {
        showToast(err.message || 'Extraction failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Extract Pages & Download PDF';
      }
    });
  });

  // 5. COMPRESS PDF
  registerTool('compress-pdf', (container) => {
    let sourceFile = null;
    let sourceBytes = null;

    container.innerHTML = `
      <div class="space-y-5">
        <div id="cpDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="cpInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a PDF file to compress</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Optimize stream structure or re-encode heavy pages locally.</p>
        </div>

        <div id="cpControls" class="hidden space-y-4">
          <div class="p-3.5 rounded-xl border flex items-center justify-between" style="border-color: var(--color-border);">
            <span id="cpSourceMeta" class="text-xs font-bold"></span>
            <span id="cpOrigSize" class="px-2.5 py-1 rounded-full text-xs font-bold badge-secondary"></span>
          </div>

          <div>
            <label class="block text-xs font-bold mb-1">Compression Preset</label>
            <select id="cpMode" class="app-input w-full px-3 py-2.5 text-sm">
              <option value="balanced" selected>Balanced Compression (Sharp Pages • 1.35x DPI, 72% Quality)</option>
              <option value="strong">Maximum Compression (Smallest Size • 1.0x DPI, 52% Quality)</option>
              <option value="lossless">Lossless Stream Optimize (Keep Selectable Vector Text)</option>
            </select>
          </div>

          <div id="cpProgress" class="hidden text-xs font-semibold"></div>
          <div id="cpResultBox" class="hidden p-4 rounded-xl border space-y-3" style="border-color: var(--color-border);"></div>

          <button id="cpRunBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">Compress PDF</button>
        </div>
      </div>
    `;

    setupDropzone(container.querySelector('#cpDrop'), container.querySelector('#cpInput'), async (files) => {
      sourceFile = files[0];
      if (!sourceFile) return;
      sourceBytes = await readFileAsArrayBuffer(sourceFile);
      container.querySelector('#cpSourceMeta').textContent = sourceFile.name;
      container.querySelector('#cpOrigSize').textContent = `Original: ${formatBytes(sourceFile.size)}`;
      container.querySelector('#cpResultBox').classList.add('hidden');
      container.querySelector('#cpControls').classList.remove('hidden');
    });

    container.querySelector('#cpRunBtn').addEventListener('click', async () => {
      if (!sourceBytes) return;
      const mode = container.querySelector('#cpMode').value;
      const btn = container.querySelector('#cpRunBtn');
      const prog = container.querySelector('#cpProgress');
      const resultBox = container.querySelector('#cpResultBox');

      btn.disabled = true;
      prog.classList.remove('hidden');
      resultBox.classList.add('hidden');

      try {
        let outBytes;
        if (mode === 'lossless') {
          prog.textContent = 'Optimizing PDF object streams...';
          const doc = await window.PDFLib.PDFDocument.load(sourceBytes);
          doc.setTitle('');
          doc.setProducer('');
          doc.setCreator('');
          outBytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });
        } else {
          const scale = mode === 'strong' ? 1.0 : 1.35;
          const quality = mode === 'strong' ? 0.52 : 0.72;
          const pdf = await window.pdfjsLib.getDocument({ data: sourceBytes.slice(0) }).promise;
          const outDoc = await window.PDFLib.PDFDocument.create();

          for (let i = 1; i <= pdf.numPages; i++) {
            prog.textContent = `Compressing page ${i} of ${pdf.numPages}...`;
            const page = await pdf.getPage(i);
            const origVp = page.getViewport({ scale: 1.0 });
            const renderVp = page.getViewport({ scale });
            const canvas = document.createElement('canvas');
            canvas.width = Math.floor(renderVp.width);
            canvas.height = Math.floor(renderVp.height);
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvasContext: ctx, viewport: renderVp }).promise;

            const jpgBlob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
            const jpgBytes = await jpgBlob.arrayBuffer();
            const embedded = await outDoc.embedJpg(jpgBytes);
            const outPage = outDoc.addPage([origVp.width, origVp.height]);
            outPage.drawImage(embedded, { x: 0, y: 0, width: origVp.width, height: origVp.height });
          }
          outBytes = await outDoc.save({ useObjectStreams: true });
        }

        const finalBlob = new Blob([outBytes], { type: 'application/pdf' });
        const savedPct = Math.max(0, Math.round(((sourceFile.size - finalBlob.size) / sourceFile.size) * 100));
        const outName = `${sourceFile.name.replace(/\.pdf$/i, '')}-compressed.pdf`;

        prog.classList.add('hidden');
        resultBox.classList.remove('hidden');
        resultBox.innerHTML = `
          <div class="flex items-center justify-between text-xs">
            <span>Compressed Size: <strong>${formatBytes(finalBlob.size)}</strong></span>
            <span class="px-2.5 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-500">${savedPct > 0 ? `-${savedPct}% smaller` : 'Optimized'}</span>
          </div>
          <button id="cpDownloadBtn" type="button" class="btn-secondary w-full py-2.5 text-xs font-bold">Download Compressed PDF</button>
        `;
        resultBox.querySelector('#cpDownloadBtn').addEventListener('click', () => {
          downloadBlob(finalBlob, outName);
        });
      } catch (err) {
        prog.classList.add('hidden');
        showToast(err.message || 'Compression failed.', 'error');
      } finally {
        btn.disabled = false;
      }
    });
  });
})();
