(() => {
  const {
    registerTool,
    showToast,
    formatBytes,
    setupDropzone,
    downloadBlob,
    readFileAsArrayBuffer,
    readFileAsDataURL
  } = window.AppCore;

  registerTool('pdf-editor', (container) => {
    let pdfBytes = null;
    let pdfDocProxy = null;
    let totalPages = 0;
    let currentPage = 1;
    let baseName = 'document';

    // Tool state
    let activeTool = 'text'; // 'text' | 'pen' | 'highlight' | 'rect' | 'erase' | 'stamp'
    let activeColor = '#ef4444';
    let fontSize = 22;
    let strokeSize = 4;
    let stampImg = null;
    let stampWidth = 180;

    // Drawing state
    let isDrawing = false;
    let startPt = null;
    let lastPt = null;
    let rectSnapshot = null;
    let pendingTextPt = null;

    // Per-page saved overlay state: { [pageNum]: { dataUrl: string|null, undoStack: string[], hasEdits: boolean } }
    const pageStates = {};

    container.innerHTML = `
      <div class="space-y-4">
        <div id="peDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="peInput" type="file" accept="application/pdf,.pdf" class="hidden" />
          <p class="text-sm font-bold">Tap or drop a PDF file to edit visually</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Add text, draw freehand, highlight areas, insert signatures/stamps, and export a new PDF.</p>
        </div>

        <div id="peWorkspace" class="hidden space-y-3">
          <!-- Toolbar -->
          <div class="p-3 rounded-xl border space-y-3" style="border-color: var(--color-border); background: color-mix(in srgb, var(--color-primary) 4%, var(--color-surface));">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" data-pe-tool="text" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">T Add Text</button>
              <button type="button" data-pe-tool="pen" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">✎ Draw</button>
              <button type="button" data-pe-tool="highlight" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">🖍 Highlight</button>
              <button type="button" data-pe-tool="rect" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">▭ Box</button>
              <button type="button" data-pe-tool="stamp" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">✒ Stamp / Sign</button>
              <button type="button" data-pe-tool="erase" class="pe-tool-btn px-3 py-1.5 rounded-lg border text-xs font-bold">⌫ Eraser</button>

              <div class="ml-auto flex items-center gap-1.5">
                <button id="peUndoBtn" type="button" class="px-2.5 py-1.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">Undo</button>
                <button id="peClearPageBtn" type="button" class="px-2.5 py-1.5 rounded-lg border text-xs font-bold text-rose-500" style="border-color: var(--color-border);">Clear Page</button>
              </div>
            </div>

            <!-- Context Controls -->
            <div class="flex flex-wrap items-center gap-3 text-xs pt-1 border-t" style="border-color: var(--color-border);">
              <label class="flex items-center gap-1.5 font-semibold">
                <span>Color</span>
                <input id="peColor" type="color" value="#ef4444" class="w-7 h-6 rounded cursor-pointer border-0 bg-transparent" />
              </label>

              <label id="peFontSizeWrap" class="flex items-center gap-1.5 font-semibold">
                <span>Font Size</span>
                <input id="peFontSize" type="number" min="10" max="72" value="22" class="app-input w-16 px-2 py-1 text-xs font-bold" />
              </label>

              <label id="peStrokeWrap" class="hidden flex items-center gap-1.5 font-semibold">
                <span>Size</span>
                <input id="peStrokeSize" type="range" min="2" max="24" value="4" class="w-20 accent-indigo-600" />
                <span id="peStrokeVal">4px</span>
              </label>

              <div id="peStampControls" class="hidden flex flex-wrap items-center gap-2">
                <label class="px-3 py-1 rounded-lg border font-bold cursor-pointer" style="border-color: var(--color-border);">
                  Choose Signature / Stamp
                  <input id="peStampInput" type="file" accept="image/*" class="hidden" />
                </label>
                <label class="flex items-center gap-1 font-semibold">
                  <span>Width</span>
                  <input id="peStampWidth" type="range" min="60" max="380" value="180" class="w-20 accent-indigo-600" />
                </label>
                <span id="peStampStatus" style="color: var(--color-muted);">No image chosen</span>
              </div>

              <span id="peHintText" class="ml-auto text-[11px] font-medium" style="color: var(--color-muted);">Tap anywhere on page to place text</span>
            </div>
          </div>

          <!-- Page Navigation & Export Header -->
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <button id="pePrevPage" type="button" class="px-3 py-1.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">← Prev</button>
              <span id="pePageLabel" class="text-xs font-bold px-2">Page 1 / 1</span>
              <button id="peNextPage" type="button" class="px-3 py-1.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">Next →</button>
            </div>
            <div class="flex items-center gap-2">
              <button id="peNewFileBtn" type="button" class="px-3 py-1.5 rounded-lg border text-xs font-bold" style="border-color: var(--color-border);">Load Another PDF</button>
              <button id="peExportBtn" type="button" class="btn-primary px-4 py-2 text-xs font-bold">Export Edited PDF</button>
            </div>
          </div>

          <!-- Interactive Canvas Stage -->
          <div class="pe-stage-wrap overflow-auto rounded-xl border p-2 sm:p-4 flex justify-center">
            <div id="peStage" class="relative inline-block shadow-lg bg-white">
              <canvas id="peBaseCanvas" class="block max-w-full h-auto"></canvas>
              <canvas id="peDrawCanvas" class="absolute inset-0 w-full h-full cursor-crosshair" style="touch-action: none;"></canvas>

              <!-- Floating Inline Text Input Popover -->
              <div id="peTextPopover" class="hidden absolute z-20 p-2 rounded-xl shadow-xl border flex items-center gap-1.5" style="background-color: var(--color-surface); color: var(--color-text); border-color: var(--color-border); min-width: 210px;">
                <input id="peInlineText" type="text" placeholder="Type text here..." class="app-input px-2.5 py-1.5 text-xs flex-1" />
                <button id="peApplyTextBtn" type="button" class="btn-primary px-2.5 py-1.5 text-xs font-bold">Add</button>
                <button id="peCancelTextBtn" type="button" class="px-2 py-1.5 rounded-lg text-xs font-bold" style="color: var(--color-muted);">×</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const baseCanvas = container.querySelector('#peBaseCanvas');
    const drawCanvas = container.querySelector('#peDrawCanvas');
    const baseCtx = baseCanvas.getContext('2d');
    const drawCtx = drawCanvas.getContext('2d');
    const textPopover = container.querySelector('#peTextPopover');
    const inlineText = container.querySelector('#peInlineText');

    function ensurePageState(p) {
      if (!pageStates[p]) {
        pageStates[p] = { dataUrl: null, undoStack: [], hasEdits: false };
      }
      return pageStates[p];
    }

    function snapshotCurrentOverlay() {
      const state = ensurePageState(currentPage);
      state.undoStack.push(drawCanvas.toDataURL('image/png'));
      if (state.undoStack.length > 25) state.undoStack.shift();
      state.hasEdits = true;
    }

    function saveCurrentPageToMemory() {
      if (!totalPages) return;
      const state = ensurePageState(currentPage);
      if (state.hasEdits) {
        state.dataUrl = drawCanvas.toDataURL('image/png');
      }
    }

    function updateToolButtonsUI() {
      container.querySelectorAll('.pe-tool-btn').forEach((btn) => {
        const t = btn.getAttribute('data-pe-tool');
        if (t === activeTool) {
          btn.style.backgroundColor = 'var(--color-primary)';
          btn.style.color = '#ffffff';
          btn.style.borderColor = 'var(--color-primary)';
        } else {
          btn.style.backgroundColor = 'transparent';
          btn.style.color = 'var(--color-text)';
          btn.style.borderColor = 'var(--color-border)';
        }
      });

      container.querySelector('#peFontSizeWrap').classList.toggle('hidden', activeTool !== 'text');
      container.querySelector('#peStrokeWrap').classList.toggle('hidden', !['pen', 'highlight', 'rect', 'erase'].includes(activeTool));
      container.querySelector('#peStampControls').classList.toggle('hidden', activeTool !== 'stamp');

      const hints = {
        text: 'Tap anywhere on page to place text',
        pen: 'Draw freehand anywhere on the page',
        highlight: 'Drag across text to highlight',
        rect: 'Drag to draw a highlight box',
        stamp: 'Upload signature/stamp, then tap page to place',
        erase: 'Drag over marks to erase edits'
      };
      container.querySelector('#peHintText').textContent = hints[activeTool] || '';
      textPopover.classList.add('hidden');
    }

    async function renderPage(pageNum) {
      if (!pdfDocProxy) return;
      currentPage = pageNum;
      textPopover.classList.add('hidden');

      const page = await pdfDocProxy.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.65 });
      baseCanvas.width = Math.floor(viewport.width);
      baseCanvas.height = Math.floor(viewport.height);
      drawCanvas.width = baseCanvas.width;
      drawCanvas.height = baseCanvas.height;

      baseCtx.fillStyle = '#ffffff';
      baseCtx.fillRect(0, 0, baseCanvas.width, baseCanvas.height);
      await page.render({ canvasContext: baseCtx, viewport }).promise;

      drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
      const state = ensurePageState(pageNum);
      if (state.dataUrl) {
        const img = new Image();
        img.onload = () => {
          drawCtx.drawImage(img, 0, 0, drawCanvas.width, drawCanvas.height);
        };
        img.src = state.dataUrl;
      }

      container.querySelector('#pePageLabel').textContent = `Page ${currentPage} / ${totalPages}`;
      container.querySelector('#pePrevPage').disabled = currentPage <= 1;
      container.querySelector('#peNextPage').disabled = currentPage >= totalPages;
    }

    function getCanvasPoint(e) {
      const rect = drawCanvas.getBoundingClientRect();
      const scaleX = drawCanvas.width / rect.width;
      const scaleY = drawCanvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
        cssX: e.clientX - rect.left,
        cssY: e.clientY - rect.top,
        rectW: rect.width,
        rectH: rect.height
      };
    }

    drawCanvas.addEventListener('pointerdown', (e) => {
      if (!pdfDocProxy) return;
      const pt = getCanvasPoint(e);

      if (activeTool === 'text') {
        pendingTextPt = pt;
        const left = Math.min(Math.max(8, pt.cssX), Math.max(8, pt.rectW - 220));
        const top = Math.min(Math.max(8, pt.cssY), Math.max(8, pt.rectH - 52));
        textPopover.style.left = `${left}px`;
        textPopover.style.top = `${top}px`;
        textPopover.classList.remove('hidden');
        inlineText.value = '';
        setTimeout(() => inlineText.focus(), 20);
        return;
      }

      if (activeTool === 'stamp') {
        if (!stampImg) {
          showToast('Choose a signature or stamp image first.', 'info');
          return;
        }
        snapshotCurrentOverlay();
        const aspect = stampImg.height / stampImg.width;
        const w = stampWidth * 1.4;
        const h = w * aspect;
        drawCtx.save();
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.globalAlpha = 1;
        drawCtx.drawImage(stampImg, pt.x - w / 2, pt.y - h / 2, w, h);
        drawCtx.restore();
        saveCurrentPageToMemory();
        return;
      }

      drawCanvas.setPointerCapture(e.pointerId);
      isDrawing = true;
      startPt = pt;
      lastPt = pt;
      snapshotCurrentOverlay();

      if (activeTool === 'rect') {
        rectSnapshot = drawCtx.getImageData(0, 0, drawCanvas.width, drawCanvas.height);
      } else {
        drawCtx.save();
        drawCtx.lineCap = 'round';
        drawCtx.lineJoin = 'round';
        if (activeTool === 'erase') {
          drawCtx.globalCompositeOperation = 'destination-out';
          drawCtx.lineWidth = strokeSize * 4;
        } else if (activeTool === 'highlight') {
          drawCtx.globalCompositeOperation = 'source-over';
          drawCtx.globalAlpha = 0.32;
          drawCtx.strokeStyle = activeColor;
          drawCtx.lineWidth = strokeSize * 4.5;
        } else {
          drawCtx.globalCompositeOperation = 'source-over';
          drawCtx.globalAlpha = 1;
          drawCtx.strokeStyle = activeColor;
          drawCtx.lineWidth = strokeSize * 1.25;
        }
        drawCtx.beginPath();
        drawCtx.moveTo(pt.x, pt.y);
        drawCtx.lineTo(pt.x + 0.1, pt.y + 0.1);
        drawCtx.stroke();
        drawCtx.restore();
      }
    });

    drawCanvas.addEventListener('pointermove', (e) => {
      if (!isDrawing) return;
      const pt = getCanvasPoint(e);

      if (activeTool === 'rect') {
        if (rectSnapshot) drawCtx.putImageData(rectSnapshot, 0, 0);
        const x = Math.min(startPt.x, pt.x);
        const y = Math.min(startPt.y, pt.y);
        const w = Math.abs(pt.x - startPt.x);
        const h = Math.abs(pt.y - startPt.y);
        drawCtx.save();
        drawCtx.globalAlpha = 0.25;
        drawCtx.fillStyle = activeColor;
        drawCtx.fillRect(x, y, w, h);
        drawCtx.globalAlpha = 0.9;
        drawCtx.strokeStyle = activeColor;
        drawCtx.lineWidth = Math.max(2, strokeSize * 0.75);
        drawCtx.strokeRect(x, y, w, h);
        drawCtx.restore();
        return;
      }

      drawCtx.save();
      drawCtx.lineCap = 'round';
      drawCtx.lineJoin = 'round';
      if (activeTool === 'erase') {
        drawCtx.globalCompositeOperation = 'destination-out';
        drawCtx.lineWidth = strokeSize * 4;
      } else if (activeTool === 'highlight') {
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.globalAlpha = 0.32;
        drawCtx.strokeStyle = activeColor;
        drawCtx.lineWidth = strokeSize * 4.5;
      } else {
        drawCtx.globalCompositeOperation = 'source-over';
        drawCtx.globalAlpha = 1;
        drawCtx.strokeStyle = activeColor;
        drawCtx.lineWidth = strokeSize * 1.25;
      }
      drawCtx.beginPath();
      drawCtx.moveTo(lastPt.x, lastPt.y);
      drawCtx.lineTo(pt.x, pt.y);
      drawCtx.stroke();
      drawCtx.restore();
      lastPt = pt;
    });

    const endDraw = () => {
      if (!isDrawing) return;
      isDrawing = false;
      rectSnapshot = null;
      saveCurrentPageToMemory();
    };
    drawCanvas.addEventListener('pointerup', endDraw);
    drawCanvas.addEventListener('pointercancel', endDraw);

    function commitInlineText() {
      const txt = inlineText.value.trim();
      if (!txt || !pendingTextPt) {
        textPopover.classList.add('hidden');
        return;
      }
      snapshotCurrentOverlay();
      const scaledFont = Math.round(fontSize * 1.55);
      drawCtx.save();
      drawCtx.globalCompositeOperation = 'source-over';
      drawCtx.globalAlpha = 1;
      drawCtx.fillStyle = activeColor;
      drawCtx.font = `700 ${scaledFont}px sans-serif`;
      drawCtx.textBaseline = 'top';
      drawCtx.fillText(txt, pendingTextPt.x, pendingTextPt.y);
      drawCtx.restore();
      saveCurrentPageToMemory();
      textPopover.classList.add('hidden');
      pendingTextPt = null;
    }

    container.querySelector('#peApplyTextBtn').addEventListener('click', commitInlineText);
    container.querySelector('#peCancelTextBtn').addEventListener('click', () => textPopover.classList.add('hidden'));
    inlineText.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitInlineText();
      } else if (e.key === 'Escape') {
        textPopover.classList.add('hidden');
      }
    });

    container.querySelectorAll('.pe-tool-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTool = btn.getAttribute('data-pe-tool');
        updateToolButtonsUI();
      });
    });

    container.querySelector('#peColor').addEventListener('input', (e) => { activeColor = e.target.value; });
    container.querySelector('#peFontSize').addEventListener('input', (e) => { fontSize = Math.max(10, Number(e.target.value) || 22); });
    container.querySelector('#peStrokeSize').addEventListener('input', (e) => {
      strokeSize = Number(e.target.value) || 4;
      container.querySelector('#peStrokeVal').textContent = `${strokeSize}px`;
    });
    container.querySelector('#peStampWidth').addEventListener('input', (e) => {
      stampWidth = Number(e.target.value) || 180;
    });

    container.querySelector('#peStampInput').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const url = await readFileAsDataURL(f);
      const img = new Image();
      img.onload = () => {
        stampImg = img;
        container.querySelector('#peStampStatus').textContent = `Ready: ${f.name}`;
        showToast('Signature/stamp loaded. Tap page to place.', 'success');
      };
      img.src = url;
    });

    container.querySelector('#peUndoBtn').addEventListener('click', () => {
      const state = ensurePageState(currentPage);
      if (!state.undoStack.length) {
        showToast('Nothing to undo on this page.', 'info');
        return;
      }
      const prevUrl = state.undoStack.pop();
      drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
      const img = new Image();
      img.onload = () => {
        drawCtx.drawImage(img, 0, 0, drawCanvas.width, drawCanvas.height);
        state.dataUrl = drawCanvas.toDataURL('image/png');
      };
      img.src = prevUrl;
    });

    container.querySelector('#peClearPageBtn').addEventListener('click', () => {
      snapshotCurrentOverlay();
      drawCtx.clearRect(0, 0, drawCanvas.width, drawCanvas.height);
      const state = ensurePageState(currentPage);
      state.dataUrl = null;
      state.hasEdits = false;
    });

    container.querySelector('#pePrevPage').addEventListener('click', () => {
      if (currentPage <= 1) return;
      saveCurrentPageToMemory();
      renderPage(currentPage - 1);
    });

    container.querySelector('#peNextPage').addEventListener('click', () => {
      if (currentPage >= totalPages) return;
      saveCurrentPageToMemory();
      renderPage(currentPage + 1);
    });

    container.querySelector('#peNewFileBtn').addEventListener('click', () => {
      container.querySelector('#peWorkspace').classList.add('hidden');
      container.querySelector('#peDrop').classList.remove('hidden');
    });

    function dataUrlToUint8Array(dataUrl) {
      const b64 = dataUrl.split(',')[1];
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    container.querySelector('#peExportBtn').addEventListener('click', async () => {
      if (!pdfBytes || !window.PDFLib) return;
      saveCurrentPageToMemory();
      const btn = container.querySelector('#peExportBtn');
      btn.disabled = true;
      btn.textContent = 'Exporting PDF...';

      try {
        let outBytes;
        try {
          const pdfDoc = await window.PDFLib.PDFDocument.load(pdfBytes.slice(0), { ignoreEncryption: true });
          const pages = pdfDoc.getPages();
          for (let i = 0; i < pages.length; i++) {
            const state = pageStates[i + 1];
            if (state && state.hasEdits && state.dataUrl) {
              const pngBytes = dataUrlToUint8Array(state.dataUrl);
              const embedded = await pdfDoc.embedPng(pngBytes);
              const { width, height } = pages[i].getSize();
              pages[i].drawImage(embedded, { x: 0, y: 0, width, height });
            }
          }
          outBytes = await pdfDoc.save();
        } catch {
          // Canvas-flattened fallback
          const fallbackDoc = await window.PDFLib.PDFDocument.create();
          for (let p = 1; p <= totalPages; p++) {
            const page = await pdfDocProxy.getPage(p);
            const vp = page.getViewport({ scale: 1.65 });
            const c = document.createElement('canvas');
            c.width = Math.floor(vp.width);
            c.height = Math.floor(vp.height);
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
            await page.render({ canvasContext: ctx, viewport: vp }).promise;

            const st = pageStates[p];
            if (st && st.hasEdits && st.dataUrl) {
              const ovImg = await new Promise((res) => {
                const im = new Image();
                im.onload = () => res(im);
                im.src = st.dataUrl;
              });
              ctx.drawImage(ovImg, 0, 0, c.width, c.height);
            }
            const jpgBlob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
            const embedded = await fallbackDoc.embedJpg(await jpgBlob.arrayBuffer());
            const origVp = page.getViewport({ scale: 1.0 });
            const outP = fallbackDoc.addPage([origVp.width, origVp.height]);
            outP.drawImage(embedded, { x: 0, y: 0, width: origVp.width, height: origVp.height });
          }
          outBytes = await fallbackDoc.save();
        }

        downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), `${baseName}-edited.pdf`);
      } catch (err) {
        showToast(err.message || 'Export failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Export Edited PDF';
      }
    });

    setupDropzone(container.querySelector('#peDrop'), container.querySelector('#peInput'), async (files) => {
      const f = files[0];
      if (!f) return;
      if (!window.pdfjsLib) {
        showToast('PDF engine is still loading.', 'error');
        return;
      }
      try {
        baseName = f.name.replace(/\.pdf$/i, '') || 'document';
        pdfBytes = await readFileAsArrayBuffer(f);
        pdfDocProxy = await window.pdfjsLib.getDocument({ data: pdfBytes.slice(0) }).promise;
        totalPages = pdfDocProxy.numPages;
        Object.keys(pageStates).forEach((k) => delete pageStates[k]);

        container.querySelector('#peDrop').classList.add('hidden');
        container.querySelector('#peWorkspace').classList.remove('hidden');
        updateToolButtonsUI();
        await renderPage(1);
        showToast(`Loaded ${f.name} (${formatBytes(f.size)})`, 'success');
      } catch (err) {
        showToast(err.message || 'Could not open PDF.', 'error');
      }
    });
  });
})();
