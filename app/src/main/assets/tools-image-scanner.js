(() => {
  const { showToast, formatBytes, escapeHtml, setupDropzone, downloadBlob, readFileAsArrayBuffer, readFileAsDataURL } = window.AppCore;

  function loadHtmlImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image.'));
      img.src = src;
    });
  }

  function applyDocumentEnhancement(ctx, width, height, mode, brightnessOffset, contrastOffset) {
    if (mode === 'original' && brightnessOffset === 0 && contrastOffset === 0) return;
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;

    const cFactor = (259 * (contrastOffset + 255)) / (255 * (259 - contrastOffset));
    const bOff = brightnessOffset * 1.4;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i];
      let g = d[i + 1];
      let b = d[i + 2];

      if (mode === 'bw-scan') {
        let gray = 0.299 * r + 0.587 * g + 0.114 * b + bOff;
        gray = cFactor * (gray - 128) + 128;
        // Paper whitening & ink boost
        if (gray > 188) gray = 255;
        else if (gray < 75) gray = Math.max(0, gray * 0.6);
        else gray = ((gray - 75) / (188 - 75)) * 235;
        gray = Math.max(0, Math.min(255, gray));
        r = g = b = gray;
      } else if (mode === 'signature-clean') {
        let gray = 0.299 * r + 0.587 * g + 0.114 * b + bOff;
        gray = cFactor * (gray - 128) + 128;
        // High-contrast ink extraction on pure white paper
        if (gray > 165) {
          r = g = b = 255;
        } else {
          const ink = Math.max(0, Math.min(180, gray * 0.72));
          r = g = b = ink;
        }
      } else if (mode === 'crisp-color') {
        r = Math.max(0, Math.min(255, cFactor * (r + bOff - 128) + 128));
        g = Math.max(0, Math.min(255, cFactor * (g + bOff - 128) + 128));
        b = Math.max(0, Math.min(255, cFactor * (b + bOff - 128) + 128));
        // Subtle paper highlight lift for light areas
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if (lum > 205) {
          const lift = (lum - 205) * 0.85;
          r = Math.min(255, r + lift);
          g = Math.min(255, g + lift);
          b = Math.min(255, b + lift);
        }
      } else {
        r = Math.max(0, Math.min(255, cFactor * (r + bOff - 128) + 128));
        g = Math.max(0, Math.min(255, cFactor * (g + bOff - 128) + 128));
        b = Math.max(0, Math.min(255, cFactor * (b + bOff - 128) + 128));
      }

      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }

    ctx.putImageData(imgData, 0, 0);
  }

  // =========================================================
  // 1. DOCUMENT / SIGNATURE CROPPER & SCANNER
  // =========================================================
  AppCore.registerTool('doc-scanner', (root) => {
    let sourceFile = null;
    let baseImg = null;
    let rotationDeg = 0;
    let rotatedCanvas = document.createElement('canvas');
    let crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 }; // normalized 0..1
    let aspectLock = 0; // 0 = free
    let activeDrag = null;

    root.innerHTML = `
      <div class="space-y-4">
        <div id="dsDropzone" class="dropzone p-6 sm:p-8 text-center cursor-pointer">
          <input id="dsInput" type="file" accept="image/*" class="hidden" />
          <p class="text-sm font-bold">Tap to select Document, ID, or Signature Photo</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Crop, rotate, apply scanner whitening, and automatically strip EXIF metadata</p>
        </div>

        <div id="dsWorkspace" class="hidden grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div class="lg:col-span-3 space-y-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span class="font-bold" style="color: var(--color-muted);">Drag box or corners to crop</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">EXIF Auto-Stripped</span>
            </div>

            <div class="p-2 rounded-xl border flex items-center justify-center bg-slate-900/10 select-none" style="border-color: var(--color-border);">
              <canvas id="dsCropCanvas" class="max-w-full max-h-[420px] touch-none cursor-crosshair rounded-lg"></canvas>
            </div>

            <div class="flex flex-wrap items-center gap-1.5 text-xs">
              <button type="button" data-ds-aspect="0" class="px-2.5 py-1.5 rounded-lg border font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">Free</button>
              <button type="button" data-ds-aspect="0.707" class="px-2.5 py-1.5 rounded-lg border font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">A4 Doc</button>
              <button type="button" data-ds-aspect="1.586" class="px-2.5 py-1.5 rounded-lg border font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">ID Card</button>
              <button type="button" data-ds-aspect="3" class="px-2.5 py-1.5 rounded-lg border font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">Signature</button>
              <button type="button" data-ds-aspect="1" class="px-2.5 py-1.5 rounded-lg border font-semibold" style="border-color: var(--color-border); background-color: var(--color-bg);">1:1</button>
              <button id="dsRotateBtn" type="button" class="px-2.5 py-1.5 rounded-lg border font-bold ml-auto" style="border-color: var(--color-border); background-color: var(--color-surface);">&orarr; Rotate 90°</button>
              <button id="dsResetCropBtn" type="button" class="px-2.5 py-1.5 rounded-lg border font-bold" style="border-color: var(--color-border); background-color: var(--color-surface);">Reset</button>
            </div>
          </div>

          <div class="lg:col-span-2 space-y-3">
            <div class="p-3.5 rounded-xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <div>
                <label class="block text-xs font-bold mb-1.5">Scanner Filter Preset</label>
                <div class="grid grid-cols-2 gap-1.5">
                  <button type="button" data-ds-filter="original" class="ds-filter-btn px-2.5 py-2 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">Original</button>
                  <button type="button" data-ds-filter="crisp-color" class="ds-filter-btn px-2.5 py-2 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">Crisp Color</button>
                  <button type="button" data-ds-filter="bw-scan" class="ds-filter-btn px-2.5 py-2 rounded-lg border text-xs font-semibold btn-primary">B&amp;W Scan</button>
                  <button type="button" data-ds-filter="signature-clean" class="ds-filter-btn px-2.5 py-2 rounded-lg border text-xs font-semibold" style="border-color: var(--color-border);">Signature Clean</button>
                </div>
              </div>

              <div>
                <div class="flex justify-between text-xs font-medium mb-1">
                  <span>Brightness</span><span id="dsBrightVal">5</span>
                </div>
                <input id="dsBrightRange" type="range" min="-50" max="50" value="5" class="w-full accent-indigo-600" />
              </div>

              <div>
                <div class="flex justify-between text-xs font-medium mb-1">
                  <span>Contrast Boost</span><span id="dsContrastVal">24</span>
                </div>
                <input id="dsContrastRange" type="range" min="-30" max="85" value="24" class="w-full accent-indigo-600" />
              </div>

              <div>
                <span class="block text-xs font-medium mb-1">Scanned Preview</span>
                <div class="p-2 rounded-lg border flex items-center justify-center bg-white" style="border-color: var(--color-border);">
                  <canvas id="dsResultPreview" class="max-w-full max-h-40 object-contain"></canvas>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <div>
                  <label class="block text-xs font-medium mb-1">Export Format</label>
                  <select id="dsFormatSelect" class="app-input w-full px-2.5 py-2 text-xs font-semibold">
                    <option value="image/jpeg">JPG (Clean Scan)</option>
                    <option value="image/png">PNG (Lossless)</option>
                    <option value="application/pdf">PDF Document</option>
                  </select>
                </div>
                <div>
                  <label class="block text-xs font-medium mb-1">Quality</label>
                  <input id="dsQualityRange" type="range" min="50" max="100" value="92" class="w-full accent-indigo-600 mt-2" />
                </div>
              </div>

              <button id="dsExportBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold min-h-[46px]">
                Save Clean Scan
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    let selectedFilter = 'bw-scan';
    const dropzone = root.querySelector('#dsDropzone');
    const inputEl = root.querySelector('#dsInput');
    const workspace = root.querySelector('#dsWorkspace');
    const cropCanvas = root.querySelector('#dsCropCanvas');
    const resultPreview = root.querySelector('#dsResultPreview');
    const brightRange = root.querySelector('#dsBrightRange');
    const contrastRange = root.querySelector('#dsContrastRange');

    function rebuildRotatedSource() {
      if (!baseImg) return;
      const rad = (rotationDeg * Math.PI) / 180;
      const swap = rotationDeg % 180 !== 0;
      rotatedCanvas.width = swap ? baseImg.naturalHeight : baseImg.naturalWidth;
      rotatedCanvas.height = swap ? baseImg.naturalWidth : baseImg.naturalHeight;
      const ctx = rotatedCanvas.getContext('2d');
      ctx.save();
      ctx.translate(rotatedCanvas.width / 2, rotatedCanvas.height / 2);
      ctx.rotate(rad);
      ctx.drawImage(baseImg, -baseImg.naturalWidth / 2, -baseImg.naturalHeight / 2);
      ctx.restore();
    }

    function clampCrop() {
      const minSize = 0.08;
      crop.w = Math.max(minSize, Math.min(1, crop.w));
      crop.h = Math.max(minSize, Math.min(1, crop.h));
      crop.x = Math.max(0, Math.min(1 - crop.w, crop.x));
      crop.y = Math.max(0, Math.min(1 - crop.h, crop.y));
    }

    function drawCropEditor() {
      if (!rotatedCanvas.width) return;
      const maxDim = 560;
      const scale = Math.min(1, maxDim / Math.max(rotatedCanvas.width, rotatedCanvas.height));
      cropCanvas.width = Math.max(1, Math.round(rotatedCanvas.width * scale));
      cropCanvas.height = Math.max(1, Math.round(rotatedCanvas.height * scale));
      const ctx = cropCanvas.getContext('2d');
      ctx.drawImage(rotatedCanvas, 0, 0, cropCanvas.width, cropCanvas.height);

      const rx = crop.x * cropCanvas.width;
      const ry = crop.y * cropCanvas.height;
      const rw = crop.w * cropCanvas.width;
      const rh = crop.h * cropCanvas.height;

      // Darken outer region
      ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
      ctx.fillRect(0, 0, cropCanvas.width, ry);
      ctx.fillRect(0, ry + rh, cropCanvas.width, cropCanvas.height - (ry + rh));
      ctx.fillRect(0, ry, rx, rh);
      ctx.fillRect(rx + rw, ry, cropCanvas.width - (rx + rw), rh);

      // Crop border & rule-of-thirds guides
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(rx, ry, rw, rh);

      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      for (let k = 1; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(rx + (rw * k) / 3, ry);
        ctx.lineTo(rx + (rw * k) / 3, ry + rh);
        ctx.moveTo(rx, ry + (rh * k) / 3);
        ctx.lineTo(rx + rw, ry + (rh * k) / 3);
        ctx.stroke();
      }

      // Corner handles
      const handlePts = [
        [rx, ry],
        [rx + rw, ry],
        [rx, ry + rh],
        [rx + rw, ry + rh]
      ];
      handlePts.forEach(([hx, hy]) => {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    function renderResultPreview() {
      if (!rotatedCanvas.width) return;
      root.querySelector('#dsBrightVal').textContent = brightRange.value;
      root.querySelector('#dsContrastVal').textContent = contrastRange.value;

      const sx = Math.round(crop.x * rotatedCanvas.width);
      const sy = Math.round(crop.y * rotatedCanvas.height);
      const sw = Math.max(4, Math.round(crop.w * rotatedCanvas.width));
      const sh = Math.max(4, Math.round(crop.h * rotatedCanvas.height));

      const pScale = Math.min(1, 360 / Math.max(sw, sh));
      resultPreview.width = Math.max(1, Math.round(sw * pScale));
      resultPreview.height = Math.max(1, Math.round(sh * pScale));
      const ctx = resultPreview.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, resultPreview.width, resultPreview.height);
      ctx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, resultPreview.width, resultPreview.height);
      applyDocumentEnhancement(
        ctx,
        resultPreview.width,
        resultPreview.height,
        selectedFilter,
        Number(brightRange.value),
        Number(contrastRange.value)
      );
    }

    function getCanvasNormPt(e) {
      const rect = cropCanvas.getBoundingClientRect();
      return {
        nx: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
        ny: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
      };
    }

    cropCanvas.addEventListener('pointerdown', (e) => {
      if (!rotatedCanvas.width) return;
      cropCanvas.setPointerCapture(e.pointerId);
      const { nx, ny } = getCanvasNormPt(e);
      const tol = 0.065;
      const near = (ax, ay) => Math.hypot(nx - ax, ny - ay) < tol;

      let mode = null;
      if (near(crop.x, crop.y)) mode = 'nw';
      else if (near(crop.x + crop.w, crop.y)) mode = 'ne';
      else if (near(crop.x, crop.y + crop.h)) mode = 'sw';
      else if (near(crop.x + crop.w, crop.y + crop.h)) mode = 'se';
      else if (nx >= crop.x && nx <= crop.x + crop.w && ny >= crop.y && ny <= crop.y + crop.h) mode = 'move';

      if (mode) {
        activeDrag = { mode, startNx: nx, startNy: ny, startCrop: { ...crop } };
      }
    });

    cropCanvas.addEventListener('pointermove', (e) => {
      if (!activeDrag) return;
      const { nx, ny } = getCanvasNormPt(e);
      const dx = nx - activeDrag.startNx;
      const dy = ny - activeDrag.startNy;
      const sc = activeDrag.startCrop;
      const minS = 0.08;

      if (activeDrag.mode === 'move') {
        crop.x = Math.max(0, Math.min(1 - sc.w, sc.x + dx));
        crop.y = Math.max(0, Math.min(1 - sc.h, sc.y + dy));
      } else {
        let x1 = sc.x;
        let y1 = sc.y;
        let x2 = sc.x + sc.w;
        let y2 = sc.y + sc.h;
        if (activeDrag.mode.includes('n')) y1 = Math.min(y2 - minS, Math.max(0, sc.y + dy));
        if (activeDrag.mode.includes('s')) y2 = Math.max(y1 + minS, Math.min(1, sc.y + sc.h + dy));
        if (activeDrag.mode.includes('w')) x1 = Math.min(x2 - minS, Math.max(0, sc.x + dx));
        if (activeDrag.mode.includes('e')) x2 = Math.max(x1 + minS, Math.min(1, sc.x + sc.w + dx));

        crop = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
        if (aspectLock > 0 && rotatedCanvas.width && rotatedCanvas.height) {
          const imgRatio = rotatedCanvas.width / rotatedCanvas.height;
          const desiredNormRatio = aspectLock / imgRatio;
          crop.h = Math.min(1 - crop.y, Math.max(minS, crop.w / desiredNormRatio));
          crop.w = Math.min(1 - crop.x, crop.h * desiredNormRatio);
        }
        clampCrop();
      }
      drawCropEditor();
      renderResultPreview();
    });

    const endDrag = () => { activeDrag = null; };
    cropCanvas.addEventListener('pointerup', endDrag);
    cropCanvas.addEventListener('pointercancel', endDrag);

    root.querySelectorAll('[data-ds-aspect]').forEach((btn) => {
      btn.addEventListener('click', () => {
        aspectLock = Number(btn.getAttribute('data-ds-aspect')) || 0;
        if (aspectLock > 0 && rotatedCanvas.width && rotatedCanvas.height) {
          const imgRatio = rotatedCanvas.width / rotatedCanvas.height;
          const desiredNormRatio = aspectLock / imgRatio;
          crop.w = Math.min(0.9, crop.w);
          crop.h = crop.w / desiredNormRatio;
          if (crop.h > 0.9) {
            crop.h = 0.9;
            crop.w = crop.h * desiredNormRatio;
          }
          crop.x = (1 - crop.w) / 2;
          crop.y = (1 - crop.h) / 2;
          clampCrop();
        }
        drawCropEditor();
        renderResultPreview();
      });
    });

    root.querySelectorAll('[data-ds-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedFilter = btn.getAttribute('data-ds-filter');
        root.querySelectorAll('.ds-filter-btn').forEach((b) => {
          b.classList.toggle('btn-primary', b === btn);
        });
        renderResultPreview();
      });
    });

    brightRange.addEventListener('input', renderResultPreview);
    contrastRange.addEventListener('input', renderResultPreview);

    root.querySelector('#dsRotateBtn').addEventListener('click', () => {
      rotationDeg = (rotationDeg + 90) % 360;
      crop = { x: 0.05, y: 0.05, w: 0.9, h: 0.9 };
      rebuildRotatedSource();
      drawCropEditor();
      renderResultPreview();
    });

    root.querySelector('#dsResetCropBtn').addEventListener('click', () => {
      aspectLock = 0;
      crop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };
      drawCropEditor();
      renderResultPreview();
    });

    setupDropzone(dropzone, inputEl, async (files) => {
      const f = files.find((x) => x.type.startsWith('image/'));
      if (!f) { showToast('Please select an image file.', 'error'); return; }
      try {
        sourceFile = f;
        const dataUrl = await readFileAsDataURL(f);
        baseImg = await loadHtmlImage(dataUrl);
        rotationDeg = 0;
        crop = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };
        rebuildRotatedSource();
        workspace.classList.remove('hidden');
        drawCropEditor();
        renderResultPreview();
        showToast('Image loaded for scanning.', 'success');
      } catch {
        showToast('Failed to load image.', 'error');
      }
    });

    root.querySelector('#dsExportBtn').addEventListener('click', async () => {
      if (!rotatedCanvas.width) return;
      const sx = Math.round(crop.x * rotatedCanvas.width);
      const sy = Math.round(crop.y * rotatedCanvas.height);
      const sw = Math.max(8, Math.round(crop.w * rotatedCanvas.width));
      const sh = Math.max(8, Math.round(crop.h * rotatedCanvas.height));

      const outCanvas = document.createElement('canvas');
      outCanvas.width = sw;
      outCanvas.height = sh;
      const ctx = outCanvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);
      ctx.drawImage(rotatedCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
      applyDocumentEnhancement(
        ctx,
        sw,
        sh,
        selectedFilter,
        Number(brightRange.value),
        Number(contrastRange.value)
      );

      const fmt = root.querySelector('#dsFormatSelect').value;
      const quality = Number(root.querySelector('#dsQualityRange').value) / 100;
      const baseName = sourceFile.name.replace(/\.[^.]+$/, '');

      if (fmt === 'application/pdf') {
        const jpgUrl = outCanvas.toDataURL('image/jpeg', quality);
        const jpgBytes = Uint8Array.from(atob(jpgUrl.split(',')[1]), (c) => c.charCodeAt(0));
        const pdfDoc = await window.PDFLib.PDFDocument.create();
        const embedded = await pdfDoc.embedJpg(jpgBytes);
        const page = pdfDoc.addPage([sw, sh]);
        page.drawImage(embedded, { x: 0, y: 0, width: sw, height: sh });
        const pdfBytes = await pdfDoc.save();
        await downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), `${baseName}-scan.pdf`);
      } else {
        const blob = await new Promise((res) => outCanvas.toBlob(res, fmt, quality));
        const ext = fmt === 'image/png' ? 'png' : 'jpg';
        await downloadBlob(blob, `${baseName}-scan.${ext}`);
      }
    });
  });

  // =========================================================
  // 2. IMAGE FORMAT CONVERTER & EXIF STRIPPER
  // =========================================================
  function inspectMetadataTags(buffer, file) {
    const bytes = new Uint8Array(buffer);
    const findings = [];
    const name = file.name.toLowerCase();

    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      let pos = 2;
      while (pos + 4 < bytes.length) {
        if (bytes[pos] !== 0xff) break;
        const marker = bytes[pos + 1];
        if (marker === 0xda || marker === 0xd9) break;
        const segLen = (bytes[pos + 2] << 8) | bytes[pos + 3];
        if (segLen < 2 || pos + 2 + segLen > bytes.length) break;

        if (marker === 0xe1) {
          const header = String.fromCharCode(...bytes.slice(pos + 4, Math.min(pos + 10, bytes.length)));
          if (header.startsWith('Exif')) {
            findings.push('EXIF Camera/Device Header');
            // Quick scan for GPS IFD pointer tag (0x8825) inside APP1
            const seg = bytes.slice(pos + 4, pos + 2 + segLen);
            for (let i = 6; i + 1 < seg.length; i++) {
              if ((seg[i] === 0x88 && seg[i + 1] === 0x25) || (seg[i] === 0x25 && seg[i + 1] === 0x88)) {
                findings.push('Possible GPS Location Tag');
                break;
              }
            }
          } else if (header.includes('http:')) {
            findings.push('XMP / Adobe Metadata');
          }
        } else if (marker === 0xed) {
          findings.push('IPTC / Photoshop Metadata');
        } else if (marker === 0xfe) {
          findings.push('JPEG Comment Segment');
        }
        pos += 2 + segLen;
      }
    } else if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      // PNG chunks
      let pos = 8;
      while (pos + 8 <= bytes.length) {
        const len = (bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
        const type = String.fromCharCode(bytes[pos + 4], bytes[pos + 5], bytes[pos + 6], bytes[pos + 7]);
        if (type === 'eXIf') findings.push('PNG EXIF Metadata');
        if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') findings.push(`PNG Text Chunk (${type})`);
        if (type === 'IEND' || len < 0) break;
        pos += 12 + len;
      }
    } else if (name.endsWith('.webp') && bytes.length > 12) {
      const ascii = new TextDecoder('latin1').decode(bytes.slice(0, Math.min(bytes.length, 4096)));
      if (ascii.includes('EXIF')) findings.push('WebP EXIF Metadata');
      if (ascii.includes('XMP ')) findings.push('WebP XMP Metadata');
    }

    return Array.from(new Set(findings));
  }

  AppCore.registerTool('image-exif-converter', (root) => {
    let selectedFiles = [];
    let inspectedList = [];

    root.innerHTML = `
      <div class="space-y-4">
        <div id="exDropzone" class="dropzone p-6 sm:p-8 text-center cursor-pointer">
          <input id="exInput" type="file" accept="image/*" multiple class="hidden" />
          <p class="text-sm font-bold">Tap to select Image(s) — JPG, PNG, WEBP</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Convert formats locally &amp; permanently strip camera/GPS EXIF metadata</p>
        </div>

        <div id="exWorkspace" class="hidden space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div>
              <label class="block text-xs font-semibold mb-1">Convert To Format</label>
              <select id="exFormatSelect" class="app-input w-full px-3 py-2 text-xs font-bold">
                <option value="image/jpeg">JPG (.jpg)</option>
                <option value="image/png">PNG (.png)</option>
                <option value="image/webp">WEBP (.webp)</option>
              </select>
            </div>
            <div>
              <div class="flex justify-between text-xs font-semibold mb-1">
                <span>Quality (JPG/WEBP)</span><span id="exQualityVal">90%</span>
              </div>
              <input id="exQualityRange" type="range" min="45" max="100" value="90" class="w-full accent-indigo-600 mt-1.5" />
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1">Transparent Fill (for JPG)</label>
              <input id="exBgColor" type="color" value="#ffffff" class="w-full h-9 rounded-lg cursor-pointer bg-transparent border" style="border-color: var(--color-border);" />
            </div>
          </div>

          <div class="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <span class="font-bold">Privacy Guard: Re-encoding strips all EXIF, Camera Model, Timestamps &amp; GPS Location.</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-500 shrink-0">Clean Output</span>
          </div>

          <div id="exFilesList" class="space-y-2"></div>

          <button id="exConvertBtn" type="button" class="btn-primary w-full py-3 text-sm font-bold min-h-[48px]">
            Convert &amp; Strip EXIF Metadata
          </button>
        </div>
      </div>
    `;

    const dropzone = root.querySelector('#exDropzone');
    const inputEl = root.querySelector('#exInput');
    const workspace = root.querySelector('#exWorkspace');
    const filesListEl = root.querySelector('#exFilesList');
    const qualityRange = root.querySelector('#exQualityRange');
    const convertBtn = root.querySelector('#exConvertBtn');

    qualityRange.addEventListener('input', () => {
      root.querySelector('#exQualityVal').textContent = `${qualityRange.value}%`;
    });

    function renderFileAudit() {
      filesListEl.innerHTML = inspectedList.map((item, idx) => `
        <div class="p-3 rounded-xl border flex items-center justify-between gap-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="min-w-0">
            <p class="text-xs font-bold truncate">${escapeHtml(item.file.name)} (${formatBytes(item.file.size)})</p>
            <p class="text-[11px] mt-0.5" style="color: var(--color-muted);">
              ${item.tags.length
                ? `Detected to strip: <span class="text-amber-500 font-semibold">${escapeHtml(item.tags.join(', '))}</span>`
                : 'No EXIF/GPS tags found — will still re-encode cleanly.'}
            </p>
          </div>
          <button type="button" data-ex-rm="${idx}" class="text-xs font-bold text-rose-500 px-2 py-1 rounded-lg hover:bg-rose-500/10 shrink-0">Remove</button>
        </div>
      `).join('');

      filesListEl.querySelectorAll('[data-ex-rm]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.getAttribute('data-ex-rm'));
          inspectedList.splice(idx, 1);
          selectedFiles.splice(idx, 1);
          if (inspectedList.length === 0) workspace.classList.add('hidden');
          else renderFileAudit();
        });
      });
    }

    setupDropzone(dropzone, inputEl, async (files) => {
      const imgs = files.filter((x) => x.type.startsWith('image/'));
      if (!imgs.length) { showToast('Please pick image files.', 'error'); return; }
      selectedFiles = imgs;
      inspectedList = await Promise.all(imgs.map(async (file) => {
        const buf = await readFileAsArrayBuffer(file);
        return { file, tags: inspectMetadataTags(buf, file) };
      }));
      workspace.classList.remove('hidden');
      renderFileAudit();
      showToast(`Loaded ${imgs.length} image(s) for privacy conversion.`, 'success');
    });

    convertBtn.addEventListener('click', async () => {
      if (!selectedFiles.length) return;
      const mime = root.querySelector('#exFormatSelect').value;
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const quality = Number(qualityRange.value) / 100;
      const fillBg = root.querySelector('#exBgColor').value || '#ffffff';

      convertBtn.disabled = true;
      convertBtn.textContent = 'Converting & Stripping EXIF...';
      try {
        const outputs = [];
        for (const file of selectedFiles) {
          const dataUrl = await readFileAsDataURL(file);
          const img = await loadHtmlImage(dataUrl);
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          const ctx = c.getContext('2d');
          if (mime === 'image/jpeg') {
            ctx.fillStyle = fillBg;
            ctx.fillRect(0, 0, c.width, c.height);
          }
          ctx.drawImage(img, 0, 0);
          const blob = await new Promise((res) => c.toBlob(res, mime, quality));
          const base = file.name.replace(/\.[^.]+$/, '');
          outputs.push({ blob, name: `${base}-clean.${ext}` });
        }

        if (outputs.length === 1) {
          await downloadBlob(outputs[0].blob, outputs[0].name);
        } else {
          const zip = new window.JSZip();
          for (const o of outputs) {
            zip.file(o.name, o.blob);
          }
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          await downloadBlob(zipBlob, `clean-images-${ext}.zip`);
        }
      } catch (err) {
        showToast(`Conversion failed: ${err?.message || 'Error'}`, 'error');
      } finally {
        convertBtn.disabled = false;
        convertBtn.textContent = 'Convert & Strip EXIF Metadata';
      }
    });
  });
})();
