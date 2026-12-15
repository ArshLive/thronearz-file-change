(() => {
  const {
    registerTool,
    showToast,
    formatBytes,
    setupDropzone,
    downloadBlob,
    readFileAsDataURL
  } = window.AppCore;

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image.'));
      img.src = src;
    });
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
  }

  function renderHighQualityCanvas(img, targetW, targetH, mime) {
    const w = Math.max(1, Math.round(targetW));
    const h = Math.max(1, Math.round(targetH));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  }

  // 1. TARGET KB COMPRESSOR (Pi7 Feature)
  registerTool('target-kb', (container) => {
    let sourceImg = null;
    let sourceFile = null;
    let sourceUrl = '';
    let outputBlob = null;

    container.innerHTML = `
      <div class="space-y-5">
        <div id="tkDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="tkInput" type="file" accept="image/*" class="hidden" />
          <p class="text-sm font-bold">Tap or drop an image (JPG, PNG, WEBP)</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Binary-search canvas engine hits your exact KB target for exam forms &amp; portals.</p>
        </div>

        <div id="tkWorkspace" class="hidden space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="tkTargetInput" class="block text-xs font-bold mb-1">Exact Target Size (KB)</label>
              <input id="tkTargetInput" type="number" min="5" max="10000" value="50" class="app-input w-full px-3.5 py-2.5 text-sm font-bold" />
              <div class="flex flex-wrap gap-1.5 mt-2">
                <button type="button" data-kb="20" class="tk-chip px-2.5 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">20 KB</button>
                <button type="button" data-kb="50" class="tk-chip px-2.5 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">50 KB</button>
                <button type="button" data-kb="100" class="tk-chip px-2.5 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">100 KB</button>
                <button type="button" data-kb="200" class="tk-chip px-2.5 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">200 KB</button>
              </div>
            </div>
            <div>
              <label for="tkFormat" class="block text-xs font-bold mb-1">Output Format</label>
              <select id="tkFormat" class="app-input w-full px-3 py-2.5 text-sm">
                <option value="image/jpeg" selected>JPG (Best for Exam Forms)</option>
                <option value="image/webp">WEBP (Ultra Compact)</option>
              </select>
            </div>
          </div>

          <button id="tkCompressBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">Compress to Exact KB</button>

          <div id="tkResult" class="hidden space-y-4 pt-2">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="app-surface p-3 space-y-2">
                <div class="flex justify-between text-xs font-bold">
                  <span>Original</span>
                  <span id="tkBeforeMeta" style="color: var(--color-muted);"></span>
                </div>
                <img id="tkBeforeImg" alt="Original preview" class="w-full max-h-56 object-contain rounded-lg bg-slate-900/5" />
              </div>
              <div class="app-surface p-3 space-y-2">
                <div class="flex justify-between text-xs font-bold">
                  <span>Compressed</span>
                  <span id="tkAfterMeta" class="text-emerald-500"></span>
                </div>
                <img id="tkAfterImg" alt="Compressed preview" class="w-full max-h-56 object-contain rounded-lg bg-slate-900/5" />
              </div>
            </div>
            <button id="tkDownloadBtn" type="button" class="btn-secondary w-full py-3 text-sm font-bold">Download Compressed Image</button>
          </div>
        </div>
      </div>
    `;

    setupDropzone(container.querySelector('#tkDrop'), container.querySelector('#tkInput'), async (files) => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) {
        showToast('Please select a valid image.', 'error');
        return;
      }
      sourceFile = f;
      sourceUrl = await readFileAsDataURL(f);
      sourceImg = await loadImage(sourceUrl);
      container.querySelector('#tkBeforeImg').src = sourceUrl;
      container.querySelector('#tkBeforeMeta').textContent = `${formatBytes(f.size)} • ${sourceImg.width}×${sourceImg.height}`;
      container.querySelector('#tkResult').classList.add('hidden');
      container.querySelector('#tkWorkspace').classList.remove('hidden');
    });

    container.querySelectorAll('.tk-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        container.querySelector('#tkTargetInput').value = chip.getAttribute('data-kb');
      });
    });

    container.querySelector('#tkCompressBtn').addEventListener('click', async () => {
      if (!sourceImg) return;
      const targetKb = Math.max(5, Number(container.querySelector('#tkTargetInput').value) || 50);
      const targetBytes = targetKb * 1024;
      const mime = container.querySelector('#tkFormat').value;
      const btn = container.querySelector('#tkCompressBtn');

      btn.disabled = true;
      btn.textContent = 'Running Binary Search...';

      try {
        let scale = 1.0;
        let bestBlob = null;
        let finalW = sourceImg.width;
        let finalH = sourceImg.height;

        // If original is already smaller than target, allow high-quality export at original scale
        for (let scaleStep = 0; scaleStep < 8; scaleStep++) {
          finalW = Math.max(32, Math.round(sourceImg.width * scale));
          finalH = Math.max(32, Math.round(sourceImg.height * scale));
          const canvas = renderHighQualityCanvas(sourceImg, finalW, finalH, mime);

          const minBlob = await canvasToBlob(canvas, mime, 0.04);
          if (minBlob.size > targetBytes && scaleStep < 7) {
            // Even lowest quality at this dimension is larger than target -> scale down cleanly
            scale *= Math.max(0.45, Math.min(0.84, Math.sqrt(targetBytes / minBlob.size)));
            continue;
          }

          // Binary search quality between 0.04 and 0.98
          let low = 0.04;
          let high = 0.98;
          let candidate = minBlob;

          for (let iter = 0; iter < 12; iter++) {
            const mid = (low + high) / 2;
            const probe = await canvasToBlob(canvas, mime, mid);
            if (probe.size <= targetBytes) {
              candidate = probe;
              low = mid;
            } else {
              high = mid;
            }
            if (Math.abs(targetBytes - probe.size) <= Math.max(256, targetBytes * 0.015) && probe.size <= targetBytes) {
              candidate = probe;
              break;
            }
          }
          bestBlob = candidate;
          break;
        }

        outputBlob = bestBlob;
        const afterUrl = URL.createObjectURL(outputBlob);
        container.querySelector('#tkAfterImg').src = afterUrl;
        container.querySelector('#tkAfterMeta').textContent = `${(outputBlob.size / 1024).toFixed(1)} KB • ${finalW}×${finalH}`;
        container.querySelector('#tkResult').classList.remove('hidden');
        showToast(`Compressed to ${(outputBlob.size / 1024).toFixed(1)} KB`, 'success');
      } catch (err) {
        showToast(err.message || 'Compression failed.', 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Compress to Exact KB';
      }
    });

    container.querySelector('#tkDownloadBtn').addEventListener('click', () => {
      if (!outputBlob || !sourceFile) return;
      const mime = container.querySelector('#tkFormat').value;
      const ext = mime === 'image/webp' ? 'webp' : 'jpg';
      const base = sourceFile.name.replace(/\.[^.]+$/, '');
      downloadBlob(outputBlob, `${base}-${Math.round(outputBlob.size / 1024)}kb.${ext}`);
    });
  });

  // 2. SMART IMAGE RESIZER (ReduceImages Feature)
  registerTool('smart-resize', (container) => {
    let img = null;
    let file = null;
    let aspectRatio = 1;
    let previewBlob = null;
    let debounceTimer = null;

    container.innerHTML = `
      <div class="space-y-5">
        <div id="srDrop" class="dropzone p-6 text-center cursor-pointer">
          <input id="srInput" type="file" accept="image/*" class="hidden" />
          <p class="text-sm font-bold">Tap or drop an image to resize</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Resize by exact pixels or percentage with bicubic smoothing &amp; live size preview.</p>
        </div>

        <div id="srWorkspace" class="hidden space-y-4">
          <div class="flex flex-wrap gap-2 items-center">
            <span class="text-xs font-bold mr-1">Quick Scale:</span>
            <button type="button" data-pct="25" class="sr-pct px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">25%</button>
            <button type="button" data-pct="50" class="sr-pct px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">50%</button>
            <button type="button" data-pct="75" class="sr-pct px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">75%</button>
            <button type="button" data-pct="100" class="sr-pct px-3 py-1 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">100%</button>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
            <div>
              <label for="srWidth" class="block text-xs font-bold mb-1">Width (px)</label>
              <input id="srWidth" type="number" min="1" max="10000" class="app-input w-full px-3 py-2 text-sm font-semibold" />
            </div>
            <div>
              <label for="srHeight" class="block text-xs font-bold mb-1">Height (px)</label>
              <input id="srHeight" type="number" min="1" max="10000" class="app-input w-full px-3 py-2 text-sm font-semibold" />
            </div>
            <div>
              <label for="srFormat" class="block text-xs font-bold mb-1">Format</label>
              <select id="srFormat" class="app-input w-full px-3 py-2 text-sm">
                <option value="image/jpeg">JPG</option>
                <option value="image/png">PNG</option>
                <option value="image/webp">WEBP</option>
              </select>
            </div>
            <label class="flex items-center gap-2 px-3 py-2.5 rounded-xl border cursor-pointer text-xs font-bold" style="border-color: var(--color-border);">
              <input id="srLock" type="checkbox" checked class="w-4 h-4 accent-indigo-600" />
              Lock Aspect Ratio
            </label>
          </div>

          <div id="srQualityRow">
            <div class="flex justify-between text-xs font-bold mb-1">
              <span>Export Quality</span>
              <span id="srQualityLabel">90%</span>
            </div>
            <input id="srQuality" type="range" min="10" max="100" value="90" class="w-full accent-indigo-600" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="app-surface p-3 space-y-2">
              <div class="flex justify-between text-xs font-bold">
                <span>Before</span>
                <span id="srBeforeInfo" style="color: var(--color-muted);"></span>
              </div>
              <img id="srBeforeImg" alt="Before resize" class="w-full max-h-56 object-contain rounded-lg bg-slate-900/5" />
            </div>
            <div class="app-surface p-3 space-y-2">
              <div class="flex justify-between text-xs font-bold">
                <span>After (Live Preview)</span>
                <span id="srAfterInfo" class="text-emerald-500">Calculating...</span>
              </div>
              <img id="srAfterImg" alt="After resize" class="w-full max-h-56 object-contain rounded-lg bg-slate-900/5" />
            </div>
          </div>

          <button id="srDownloadBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold">Download Resized Image</button>
        </div>
      </div>
    `;

    const wInput = container.querySelector('#srWidth');
    const hInput = container.querySelector('#srHeight');
    const lockCb = container.querySelector('#srLock');
    const fmtSelect = container.querySelector('#srFormat');
    const qSlider = container.querySelector('#srQuality');

    function schedulePreview() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(updateLivePreview, 120);
    }

    async function updateLivePreview() {
      if (!img) return;
      const w = Math.max(1, parseInt(wInput.value, 10) || img.width);
      const h = Math.max(1, parseInt(hInput.value, 10) || img.height);
      const mime = fmtSelect.value;
      const q = Number(qSlider.value) / 100;

      container.querySelector('#srQualityRow').classList.toggle('hidden', mime === 'image/png');
      const canvas = renderHighQualityCanvas(img, w, h, mime);
      previewBlob = await canvasToBlob(canvas, mime, q);
      if (previewBlob) {
        container.querySelector('#srAfterImg').src = URL.createObjectURL(previewBlob);
        container.querySelector('#srAfterInfo').textContent = `${w}×${h} • ${formatBytes(previewBlob.size)}`;
      }
    }

    setupDropzone(container.querySelector('#srDrop'), container.querySelector('#srInput'), async (files) => {
      const f = files[0];
      if (!f || !f.type.startsWith('image/')) {
        showToast('Please select an image file.', 'error');
        return;
      }
      file = f;
      const url = await readFileAsDataURL(f);
      img = await loadImage(url);
      aspectRatio = img.width / img.height;

      wInput.value = img.width;
      hInput.value = img.height;
      container.querySelector('#srBeforeImg').src = url;
      container.querySelector('#srBeforeInfo').textContent = `${img.width}×${img.height} • ${formatBytes(f.size)}`;
      container.querySelector('#srWorkspace').classList.remove('hidden');
      updateLivePreview();
    });

    wInput.addEventListener('input', () => {
      if (lockCb.checked && img) {
        const w = Math.max(1, parseInt(wInput.value, 10) || 1);
        hInput.value = Math.max(1, Math.round(w / aspectRatio));
      }
      schedulePreview();
    });

    hInput.addEventListener('input', () => {
      if (lockCb.checked && img) {
        const h = Math.max(1, parseInt(hInput.value, 10) || 1);
        wInput.value = Math.max(1, Math.round(h * aspectRatio));
      }
      schedulePreview();
    });

    container.querySelectorAll('.sr-pct').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!img) return;
        const pct = Number(btn.getAttribute('data-pct')) / 100;
        wInput.value = Math.max(1, Math.round(img.width * pct));
        hInput.value = Math.max(1, Math.round(img.height * pct));
        schedulePreview();
      });
    });

    fmtSelect.addEventListener('change', schedulePreview);
    qSlider.addEventListener('input', () => {
      container.querySelector('#srQualityLabel').textContent = `${qSlider.value}%`;
      schedulePreview();
    });

    container.querySelector('#srDownloadBtn').addEventListener('click', async () => {
      if (!previewBlob || !file) return;
      const mime = fmtSelect.value;
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const base = file.name.replace(/\.[^.]+$/, '');
      downloadBlob(previewBlob, `${base}-${wInput.value}x${hInput.value}.${ext}`);
    });
  });
})();
