(() => {
  const { showToast, formatBytes, escapeHtml, setupDropzone, downloadBlob, readFileAsArrayBuffer } = window.AppCore;

  function formatSecLabel(sec) {
    const s = Math.max(0, Number(sec) || 0);
    const mins = Math.floor(s / 60);
    const rem = (s % 60).toFixed(1).padStart(4, '0');
    return `${String(mins).padStart(2, '0')}:${rem}`;
  }

  function floatTo16BitPCM(float32Arr) {
    const output = new Int16Array(float32Arr.length);
    for (let i = 0; i < float32Arr.length; i++) {
      const s = Math.max(-1, Math.min(1, float32Arr[i]));
      output[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return output;
  }

  function encodeWavFromAudioBuffer(buffer, startSample, endSample) {
    const numCh = Math.min(2, buffer.numberOfChannels);
    const sampleRate = buffer.sampleRate;
    const frameCount = Math.max(1, endSample - startSample);
    const bytesPerSample = 2;
    const blockAlign = numCh * bytesPerSample;
    const dataSize = frameCount * blockAlign;
    const wavBuf = new ArrayBuffer(44 + dataSize);
    const view = new DataView(wavBuf);

    const writeStr = (off, str) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numCh, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const chData = [];
    for (let c = 0; c < numCh; c++) chData.push(buffer.getChannelData(c));
    let offset = 44;
    for (let i = 0; i < frameCount; i++) {
      for (let c = 0; c < numCh; c++) {
        const s = Math.max(-1, Math.min(1, chData[c][startSample + i] || 0));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([wavBuf], { type: 'audio/wav' });
  }

  function encodeMp3FromAudioBuffer(buffer, startSample, endSample) {
    const sampleRate = buffer.sampleRate;
    const channels = Math.min(2, buffer.numberOfChannels);
    const leftFull = buffer.getChannelData(0).subarray(startSample, endSample);
    const rightFull = channels > 1 ? buffer.getChannelData(1).subarray(startSample, endSample) : leftFull;

    const leftPcm = floatTo16BitPCM(leftFull);
    const rightPcm = floatTo16BitPCM(rightFull);
    const encoder = new window.lamejs.Mp3Encoder(channels, sampleRate, 192);
    const chunks = [];
    const blockSize = 1152;

    for (let i = 0; i < leftPcm.length; i += blockSize) {
      const l = leftPcm.subarray(i, i + blockSize);
      const r = rightPcm.subarray(i, i + blockSize);
      const buf = channels === 1 ? encoder.encodeBuffer(l) : encoder.encodeBuffer(l, r);
      if (buf.length > 0) chunks.push(buf);
    }
    const endBuf = encoder.flush();
    if (endBuf.length > 0) chunks.push(endBuf);
    return new Blob(chunks, { type: 'audio/mp3' });
  }

  // =========================================================
  // 1. AUDIO CUTTER & TRIMMER
  // =========================================================
  AppCore.registerTool('audio-trimmer', (root) => {
    let sourceFile = null;
    let audioCtx = null;
    let decodedBuffer = null;
    let activeSource = null;
    let playAnimFrame = null;
    let playStartedAt = 0;
    let playStartSec = 0;
    let playEndSec = 0;
    let startSec = 0;
    let endSec = 0;
    let peaks = [];

    root.innerHTML = `
      <div class="space-y-4">
        <div id="atDropzone" class="dropzone p-6 sm:p-8 text-center cursor-pointer">
          <input id="atInput" type="file" accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.ogg,.mp4,.webm" class="hidden" />
          <p class="text-sm font-bold">Tap to select MP3, Audio, or Video file</p>
          <p class="text-xs mt-1" style="color: var(--color-muted);">Visual waveform trimmer with live preview and local MP3 / WAV export</p>
        </div>

        <div id="atWorkspace" class="hidden space-y-4">
          <div class="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="min-w-0">
              <p id="atFileMeta" class="text-xs sm:text-sm font-bold truncate"></p>
              <p id="atDurMeta" class="text-[11px]" style="color: var(--color-muted);"></p>
            </div>
            <span id="atSelectionBadge" class="px-2.5 py-1 rounded-full text-xs font-extrabold badge-accent">00:00.0</span>
          </div>

          <div class="p-3 rounded-xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <canvas id="atWaveCanvas" class="w-full h-32 rounded-lg border bg-slate-950/90" style="border-color: var(--color-border);"></canvas>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div class="flex justify-between text-xs font-semibold mb-1">
                  <span>Start Time</span><span id="atStartLabel">00:00.0</span>
                </div>
                <input id="atStartRange" type="range" min="0" max="100" step="0.1" value="0" class="w-full accent-indigo-600" />
                <input id="atStartNum" type="number" min="0" step="0.1" value="0" class="app-input w-full px-3 py-1.5 text-xs mt-1.5" />
              </div>
              <div>
                <div class="flex justify-between text-xs font-semibold mb-1">
                  <span>End Time</span><span id="atEndLabel">00:00.0</span>
                </div>
                <input id="atEndRange" type="range" min="0" max="100" step="0.1" value="100" class="w-full accent-indigo-600" />
                <input id="atEndNum" type="number" min="0.1" step="0.1" value="1" class="app-input w-full px-3 py-1.5 text-xs mt-1.5" />
              </div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button id="atPlayBtn" type="button" class="px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold min-h-[46px]" style="border-color: var(--color-border); background-color: var(--color-bg);">
              &#9654; Preview Selection
            </button>
            <select id="atFormatSelect" class="app-input px-3 py-3 text-xs sm:text-sm font-bold">
              <option value="mp3">MP3 (192kbps Stereo)</option>
              <option value="wav">WAV (Lossless PCM)</option>
            </select>
            <button id="atExportBtn" type="button" class="btn-primary px-4 py-3 text-xs sm:text-sm font-bold min-h-[46px]">
              Trim &amp; Save Audio
            </button>
          </div>
        </div>
      </div>
    `;

    const dropzone = root.querySelector('#atDropzone');
    const inputEl = root.querySelector('#atInput');
    const workspace = root.querySelector('#atWorkspace');
    const waveCanvas = root.querySelector('#atWaveCanvas');
    const startRange = root.querySelector('#atStartRange');
    const endRange = root.querySelector('#atEndRange');
    const startNum = root.querySelector('#atStartNum');
    const endNum = root.querySelector('#atEndNum');
    const playBtn = root.querySelector('#atPlayBtn');
    const exportBtn = root.querySelector('#atExportBtn');

    function stopPreview() {
      if (playAnimFrame) {
        cancelAnimationFrame(playAnimFrame);
        playAnimFrame = null;
      }
      if (activeSource) {
        try { activeSource.stop(); } catch {}
        try { activeSource.disconnect(); } catch {}
        activeSource = null;
      }
      playBtn.textContent = '▶ Preview Selection';
      drawWaveform(null);
    }

    // Stop playback automatically if user navigates away from tool
    const observer = new MutationObserver(() => {
      if (!document.body.contains(waveCanvas)) {
        stopPreview();
        if (audioCtx && audioCtx.state !== 'closed') {
          try { audioCtx.close(); } catch {}
        }
        observer.disconnect();
      }
    });
    observer.observe(document.getElementById('toolWorkspaceBody') || document.body, { childList: true });

    function computePeaks(buffer, bars = 160) {
      const ch = buffer.getChannelData(0);
      const step = Math.max(1, Math.floor(ch.length / bars));
      const out = [];
      for (let i = 0; i < bars; i++) {
        let maxVal = 0;
        const from = i * step;
        const to = Math.min(ch.length, from + step);
        for (let j = from; j < to; j += Math.max(1, Math.floor(step / 32))) {
          const v = Math.abs(ch[j]);
          if (v > maxVal) maxVal = v;
        }
        out.push(maxVal);
      }
      return out;
    }

    function drawWaveform(playheadSec = null) {
      if (!decodedBuffer || !waveCanvas) return;
      const w = Math.max(300, waveCanvas.clientWidth || 600);
      const h = 128;
      waveCanvas.width = w;
      waveCanvas.height = h;
      const ctx = waveCanvas.getContext('2d');
      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, w, h);

      const dur = decodedBuffer.duration || 1;
      const startX = (startSec / dur) * w;
      const endX = (endSec / dur) * w;

      // Active highlight box
      ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
      ctx.fillRect(startX, 0, Math.max(1, endX - startX), h);

      const barW = w / peaks.length;
      peaks.forEach((p, idx) => {
        const bx = idx * barW;
        const inside = bx >= startX && bx <= endX;
        const barH = Math.max(4, p * (h - 20));
        ctx.fillStyle = inside ? '#38bdf8' : 'rgba(148, 163, 184, 0.35)';
        ctx.fillRect(bx, (h - barH) / 2, Math.max(1.5, barW - 1), barH);
      });

      // Start & End lines
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, 0);
      ctx.lineTo(startX, h);
      ctx.stroke();

      ctx.strokeStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(endX, 0);
      ctx.lineTo(endX, h);
      ctx.stroke();

      if (playheadSec !== null) {
        const px = (playheadSec / dur) * w;
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
        ctx.stroke();
      }
    }

    function syncTrimInputs(fromSource) {
      if (!decodedBuffer) return;
      const dur = decodedBuffer.duration;
      if (fromSource === 'startRange') startSec = Number(startRange.value);
      else if (fromSource === 'endRange') endSec = Number(endRange.value);
      else if (fromSource === 'startNum') startSec = Number(startNum.value) || 0;
      else if (fromSource === 'endNum') endSec = Number(endNum.value) || dur;

      startSec = Math.max(0, Math.min(dur - 0.1, startSec));
      endSec = Math.max(startSec + 0.1, Math.min(dur, endSec));

      startRange.value = startSec.toFixed(1);
      endRange.value = endSec.toFixed(1);
      startNum.value = startSec.toFixed(1);
      endNum.value = endSec.toFixed(1);

      root.querySelector('#atStartLabel').textContent = formatSecLabel(startSec);
      root.querySelector('#atEndLabel').textContent = formatSecLabel(endSec);
      root.querySelector('#atSelectionBadge').textContent = `Trimmed: ${formatSecLabel(endSec - startSec)}`;
      drawWaveform(null);
    }

    startRange.addEventListener('input', () => syncTrimInputs('startRange'));
    endRange.addEventListener('input', () => syncTrimInputs('endRange'));
    startNum.addEventListener('change', () => syncTrimInputs('startNum'));
    endNum.addEventListener('change', () => syncTrimInputs('endNum'));

    setupDropzone(dropzone, inputEl, async (files) => {
      const f = files[0];
      if (!f) return;
      stopPreview();
      showToast('Decoding audio track...', 'info');
      try {
        sourceFile = f;
        const buf = await readFileAsArrayBuffer(f);
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!audioCtx || audioCtx.state === 'closed') audioCtx = new Ctx();
        decodedBuffer = await audioCtx.decodeAudioData(buf.slice(0));
        const dur = decodedBuffer.duration;
        startSec = 0;
        endSec = dur;
        startRange.max = dur.toFixed(1);
        endRange.max = dur.toFixed(1);
        startNum.max = dur.toFixed(1);
        endNum.max = dur.toFixed(1);
        peaks = computePeaks(decodedBuffer);

        root.querySelector('#atFileMeta').textContent = `${f.name} (${formatBytes(f.size)})`;
        root.querySelector('#atDurMeta').textContent = `Duration: ${formatSecLabel(dur)} • ${decodedBuffer.sampleRate} Hz • ${decodedBuffer.numberOfChannels} ch`;
        workspace.classList.remove('hidden');
        syncTrimInputs('init');
        showToast('Audio loaded and ready to trim.', 'success');
      } catch (err) {
        showToast('Could not decode audio from this file.', 'error');
      }
    });

    playBtn.addEventListener('click', async () => {
      if (!decodedBuffer || !audioCtx) return;
      if (activeSource) {
        stopPreview();
        return;
      }
      if (audioCtx.state === 'suspended') await audioCtx.resume();
      const src = audioCtx.createBufferSource();
      src.buffer = decodedBuffer;
      src.connect(audioCtx.destination);
      playStartSec = startSec;
      playEndSec = endSec;
      playStartedAt = audioCtx.currentTime;
      const playLen = Math.max(0.1, endSec - startSec);
      src.onended = () => {
        if (activeSource === src) stopPreview();
      };
      activeSource = src;
      playBtn.textContent = '■ Stop Preview';
      src.start(0, startSec, playLen);

      const tick = () => {
        if (!activeSource) return;
        const elapsed = audioCtx.currentTime - playStartedAt;
        const pos = Math.min(playEndSec, playStartSec + elapsed);
        drawWaveform(pos);
        if (pos < playEndSec) {
          playAnimFrame = requestAnimationFrame(tick);
        }
      };
      playAnimFrame = requestAnimationFrame(tick);
    });

    exportBtn.addEventListener('click', async () => {
      if (!decodedBuffer || !sourceFile) return;
      stopPreview();
      const fmt = root.querySelector('#atFormatSelect').value;
      exportBtn.disabled = true;
      exportBtn.textContent = 'Encoding Audio...';
      try {
        const sr = decodedBuffer.sampleRate;
        const startSample = Math.max(0, Math.floor(startSec * sr));
        const endSample = Math.min(decodedBuffer.length, Math.floor(endSec * sr));
        let blob;
        if (fmt === 'wav') {
          blob = encodeWavFromAudioBuffer(decodedBuffer, startSample, endSample);
        } else {
          if (typeof window.lamejs === 'undefined') {
            throw new Error('MP3 encoder not loaded.');
          }
          blob = encodeMp3FromAudioBuffer(decodedBuffer, startSample, endSample);
        }
        const baseName = sourceFile.name.replace(/\.[^.]+$/, '');
        await downloadBlob(blob, `${baseName}-trimmed.${fmt}`);
      } catch (err) {
        showToast(`Export failed: ${err?.message || 'Error'}`, 'error');
      } finally {
        exportBtn.disabled = false;
        exportBtn.textContent = 'Trim & Save Audio';
      }
    });
  });

  // =========================================================
  // 2. QR CODE & BARCODE GENERATOR / SCANNER
  // =========================================================
  AppCore.registerTool('qr-barcode-suite', (root) => {
    let activeStream = null;
    let scanTimer = null;
    let zxingReader = null;
    let lastDecodedText = '';

    root.innerHTML = `
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-2 p-1 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <button id="qrTabGen" type="button" class="py-2 rounded-lg text-xs font-bold btn-primary">Generate QR / Barcode</button>
          <button id="qrTabScan" type="button" class="py-2 rounded-lg text-xs font-bold" style="color: var(--color-text);">Scan Image / Camera</button>
        </div>

        <!-- Generator Pane -->
        <div id="qrGenPane" class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="space-y-3 p-3.5 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-xs font-semibold mb-1">Code Format</label>
                <select id="qrTypeSelect" class="app-input w-full px-3 py-2 text-xs font-bold">
                  <option value="QR">QR Code (Text / URL / Wi-Fi)</option>
                  <option value="CODE128">Barcode: CODE128</option>
                  <option value="EAN13">Barcode: EAN-13 (12-13 digits)</option>
                  <option value="UPC">Barcode: UPC-A (11-12 digits)</option>
                  <option value="CODE39">Barcode: CODE39</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-semibold mb-1">Size (px)</label>
                <select id="qrSizeSelect" class="app-input w-full px-3 py-2 text-xs font-bold">
                  <option value="256">256 px</option>
                  <option value="384" selected>384 px</option>
                  <option value="512">512 px</option>
                  <option value="768">768 px</option>
                </select>
              </div>
            </div>

            <div>
              <div class="flex items-center justify-between gap-2 mb-1">
                <label class="block text-xs font-semibold">Content / Data</label>
                <div id="qrQuickTemplates" class="flex items-center gap-1.5 text-[11px]">
                  <button type="button" data-qr-tpl="https://example.com" class="px-2 py-0.5 rounded border font-semibold" style="border-color: var(--color-border);">URL</button>
                  <button type="button" data-qr-tpl="WIFI:T:WPA;S:MyWiFi;P:MyPassword;;" class="px-2 py-0.5 rounded border font-semibold" style="border-color: var(--color-border);">Wi-Fi</button>
                </div>
              </div>
              <textarea id="qrContentInput" rows="3" placeholder="Enter URL, text, note, or barcode value..." class="app-input w-full px-3 py-2 text-sm">https://thronearz.app</textarea>
              <p id="qrValidationHint" class="hidden text-[11px] font-semibold text-rose-500 mt-1"></p>
            </div>

            <div class="grid grid-cols-2 gap-2">
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl border text-xs font-medium" style="border-color: var(--color-border); background-color: var(--color-surface);">
                <span>Code Color</span>
                <input id="qrFgColor" type="color" value="#0f172a" class="w-8 h-6 bg-transparent border-0 cursor-pointer" />
              </label>
              <label class="flex items-center justify-between gap-2 p-2 rounded-xl border text-xs font-medium" style="border-color: var(--color-border); background-color: var(--color-surface);">
                <span>Background</span>
                <input id="qrBgColor" type="color" value="#ffffff" class="w-8 h-6 bg-transparent border-0 cursor-pointer" />
              </label>
            </div>

            <div class="grid grid-cols-2 gap-2 pt-1">
              <button id="qrDlPngBtn" type="button" class="btn-primary py-2.5 text-xs font-bold min-h-[44px]">Download PNG</button>
              <button id="qrDlSvgBtn" type="button" class="py-2.5 rounded-xl border text-xs font-bold min-h-[44px]" style="border-color: var(--color-border); background-color: var(--color-surface);">Download SVG</button>
            </div>
          </div>

          <div class="p-4 rounded-xl border flex flex-col items-center justify-center gap-3 bg-white text-slate-900" style="border-color: var(--color-border);">
            <canvas id="qrPreviewCanvas" class="max-w-full max-h-72 object-contain"></canvas>
            <svg id="barcodePreviewSvg" class="hidden max-w-full max-h-60"></svg>
          </div>
        </div>

        <!-- Scanner Pane -->
        <div id="qrScanPane" class="hidden space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div id="qrScanDropzone" class="dropzone p-5 text-center cursor-pointer flex flex-col items-center justify-center">
              <input id="qrScanInput" type="file" accept="image/*" class="hidden" />
              <p class="text-sm font-bold">Scan from Image</p>
              <p class="text-xs mt-1" style="color: var(--color-muted);">Tap to upload a photo or screenshot containing a QR code or barcode</p>
            </div>

            <div class="p-4 rounded-xl border flex flex-col items-center justify-center gap-2.5 text-center" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <p class="text-sm font-bold">Live Camera Scanner</p>
              <p class="text-xs" style="color: var(--color-muted);">Point your camera at any QR code or barcode</p>
              <button id="qrCamToggleBtn" type="button" class="btn-primary px-4 py-2.5 text-xs font-bold min-h-[42px]">
                Start Camera Scanner
              </button>
            </div>
          </div>

          <div id="qrCamWrap" class="hidden rounded-xl overflow-hidden border bg-black relative" style="border-color: var(--color-border);">
            <video id="qrCamVideo" autoplay playsinline muted class="w-full max-h-72 object-cover"></video>
            <div class="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div class="w-48 h-48 border-2 border-emerald-400/90 rounded-2xl shadow-lg"></div>
            </div>
          </div>

          <div id="qrScanResultCard" class="hidden p-4 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-extrabold uppercase tracking-wider badge-accent px-2.5 py-0.5 rounded-full">Decoded Result</span>
              <span id="qrScanFormatLabel" class="text-[11px] font-bold" style="color: var(--color-muted);"></span>
            </div>
            <pre id="qrScanOutputText" class="text-xs sm:text-sm font-mono p-3 rounded-lg border whitespace-pre-wrap break-all" style="border-color: var(--color-border); background-color: var(--color-surface);"></pre>
            <div class="flex flex-wrap items-center gap-2">
              <button id="qrCopyResultBtn" type="button" class="btn-primary px-4 py-2 text-xs font-bold min-h-[40px]">Copy Result</button>
              <a id="qrOpenUrlBtn" href="#" target="_blank" rel="noopener noreferrer" class="hidden px-4 py-2 rounded-xl border text-xs font-bold min-h-[40px] inline-flex items-center no-underline" style="border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-text);">Open Link</a>
            </div>
          </div>
        </div>
      </div>
    `;

    const tabGen = root.querySelector('#qrTabGen');
    const tabScan = root.querySelector('#qrTabScan');
    const genPane = root.querySelector('#qrGenPane');
    const scanPane = root.querySelector('#qrScanPane');
    const typeSelect = root.querySelector('#qrTypeSelect');
    const sizeSelect = root.querySelector('#qrSizeSelect');
    const contentInput = root.querySelector('#qrContentInput');
    const fgInput = root.querySelector('#qrFgColor');
    const bgInput = root.querySelector('#qrBgColor');
    const hintEl = root.querySelector('#qrValidationHint');
    const previewCanvas = root.querySelector('#qrPreviewCanvas');
    const barcodeSvg = root.querySelector('#barcodePreviewSvg');
    const camWrap = root.querySelector('#qrCamWrap');
    const camVideo = root.querySelector('#qrCamVideo');
    const camToggleBtn = root.querySelector('#qrCamToggleBtn');

    function stopCamera() {
      if (scanTimer) {
        clearInterval(scanTimer);
        scanTimer = null;
      }
      if (activeStream) {
        activeStream.getTracks().forEach((tr) => { try { tr.stop(); } catch {} });
        activeStream = null;
      }
      if (camVideo) camVideo.srcObject = null;
      if (camWrap) camWrap.classList.add('hidden');
      if (camToggleBtn) camToggleBtn.textContent = 'Start Camera Scanner';
    }

    const observer = new MutationObserver(() => {
      if (!document.body.contains(root.querySelector('#qrTabGen'))) {
        stopCamera();
        observer.disconnect();
      }
    });
    observer.observe(document.getElementById('toolWorkspaceBody') || document.body, { childList: true });

    function setTab(mode) {
      const isGen = mode === 'gen';
      if (isGen) stopCamera();
      genPane.classList.toggle('hidden', !isGen);
      scanPane.classList.toggle('hidden', isGen);
      tabGen.className = isGen ? 'py-2 rounded-lg text-xs font-bold btn-primary' : 'py-2 rounded-lg text-xs font-bold';
      tabScan.className = !isGen ? 'py-2 rounded-lg text-xs font-bold btn-primary' : 'py-2 rounded-lg text-xs font-bold';
    }
    tabGen.addEventListener('click', () => setTab('gen'));
    tabScan.addEventListener('click', () => setTab('scan'));

    async function renderGeneratedCode() {
      const fmt = typeSelect.value;
      const text = contentInput.value.trim();
      const size = Number(sizeSelect.value) || 384;
      const fg = fgInput.value || '#0f172a';
      const bg = bgInput.value || '#ffffff';
      hintEl.classList.add('hidden');
      root.querySelector('#qrQuickTemplates').classList.toggle('hidden', fmt !== 'QR');

      if (!text) {
        hintEl.textContent = 'Enter text or digits to generate a code.';
        hintEl.classList.remove('hidden');
        return;
      }

      if (fmt === 'QR') {
        barcodeSvg.classList.add('hidden');
        previewCanvas.classList.remove('hidden');
        try {
          if (!window.QRCode) throw new Error('QR library still loading...');
          await window.QRCode.toCanvas(previewCanvas, text, {
            width: size,
            margin: 2,
            color: { dark: fg, light: bg }
          });
        } catch (err) {
          hintEl.textContent = err?.message || 'Failed to render QR code.';
          hintEl.classList.remove('hidden');
        }
      } else {
        previewCanvas.classList.add('hidden');
        barcodeSvg.classList.remove('hidden');
        try {
          if (!window.JsBarcode) throw new Error('Barcode library still loading...');
          window.JsBarcode(barcodeSvg, text, {
            format: fmt,
            lineColor: fg,
            background: bg,
            width: size >= 512 ? 3 : 2,
            height: Math.round(size * 0.34),
            displayValue: true,
            margin: 12
          });
        } catch (err) {
          hintEl.textContent = fmt === 'EAN13'
            ? 'EAN-13 requires 12 or 13 numeric digits.'
            : fmt === 'UPC'
              ? 'UPC-A requires 11 or 12 numeric digits.'
              : 'Invalid characters for this barcode format.';
          hintEl.classList.remove('hidden');
        }
      }
    }

    root.querySelectorAll('[data-qr-tpl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        contentInput.value = btn.getAttribute('data-qr-tpl');
        renderGeneratedCode();
      });
    });

    [typeSelect, sizeSelect, contentInput, fgInput, bgInput].forEach((el) => {
      el.addEventListener('input', renderGeneratedCode);
      el.addEventListener('change', renderGeneratedCode);
    });
    renderGeneratedCode();

    root.querySelector('#qrDlPngBtn').addEventListener('click', async () => {
      const fmt = typeSelect.value;
      const text = contentInput.value.trim();
      if (!text) return;

      if (fmt === 'QR') {
        const blob = await new Promise((res) => previewCanvas.toBlob(res, 'image/png'));
        await downloadBlob(blob, 'thronearz-qr-code.png');
      } else {
        const svgData = new XMLSerializer().serializeToString(barcodeSvg);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);
        const img = new Image();
        img.onload = async () => {
          const c = document.createElement('canvas');
          c.width = Math.max(300, img.width || 600);
          c.height = Math.max(120, img.height || 220);
          const ctx = c.getContext('2d');
          ctx.fillStyle = bgInput.value || '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          ctx.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          const pngBlob = await new Promise((res) => c.toBlob(res, 'image/png'));
          await downloadBlob(pngBlob, `thronearz-${fmt.toLowerCase()}-barcode.png`);
        };
        img.src = url;
      }
    });

    root.querySelector('#qrDlSvgBtn').addEventListener('click', async () => {
      const fmt = typeSelect.value;
      const text = contentInput.value.trim();
      if (!text) return;

      if (fmt === 'QR') {
        const svgStr = await window.QRCode.toString(text, {
          type: 'svg',
          width: Number(sizeSelect.value) || 384,
          margin: 2,
          color: { dark: fgInput.value || '#0f172a', light: bgInput.value || '#ffffff' }
        });
        await downloadBlob(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), 'thronearz-qr-code.svg');
      } else {
        const svgStr = new XMLSerializer().serializeToString(barcodeSvg);
        await downloadBlob(new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' }), `thronearz-${fmt.toLowerCase()}-barcode.svg`);
      }
    });

    function showDecodedResult(text, formatName) {
      lastDecodedText = text;
      const card = root.querySelector('#qrScanResultCard');
      const outEl = root.querySelector('#qrScanOutputText');
      const fmtEl = root.querySelector('#qrScanFormatLabel');
      const linkBtn = root.querySelector('#qrOpenUrlBtn');

      outEl.textContent = text;
      fmtEl.textContent = formatName ? `Format: ${formatName}` : '';
      const isSafeHttpUrl = /^https?:\/\/[^\s]+$/i.test(text.trim());
      if (isSafeHttpUrl) {
        linkBtn.setAttribute('href', text.trim());
        linkBtn.classList.remove('hidden');
      } else {
        linkBtn.classList.add('hidden');
      }
      card.classList.remove('hidden');
      showToast('Code decoded successfully!', 'success');
    }

    async function decodeCanvasOrImage(imgOrCanvas) {
      if ('BarcodeDetector' in window) {
        try {
          const detector = new window.BarcodeDetector();
          const codes = await detector.detect(imgOrCanvas);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            return { text: codes[0].rawValue, format: codes[0].format || 'Detected' };
          }
        } catch {}
      }

      if (window.ZXing && window.ZXing.BrowserMultiFormatReader) {
        if (!zxingReader) zxingReader = new window.ZXing.BrowserMultiFormatReader();
        const url = imgOrCanvas.tagName === 'CANVAS'
          ? imgOrCanvas.toDataURL('image/png')
          : imgOrCanvas.src;
        const result = await zxingReader.decodeFromImageUrl(url);
        if (result && result.getText) {
          return { text: result.getText(), format: String(result.getBarcodeFormat?.() || 'QR/Barcode') };
        }
      }
      return null;
    }

    setupDropzone(root.querySelector('#qrScanDropzone'), root.querySelector('#qrScanInput'), async (files) => {
      const f = files.find((x) => x.type.startsWith('image/'));
      if (!f) { showToast('Please select an image file.', 'error'); return; }
      try {
        const url = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result);
          r.onerror = reject;
          r.readAsDataURL(f);
        });
        const img = new Image();
        img.onload = async () => {
          try {
            const decoded = await decodeCanvasOrImage(img);
            if (decoded) showDecodedResult(decoded.text, decoded.format);
            else showToast('No QR code or barcode detected in this image.', 'info');
          } catch {
            showToast('No readable QR code or barcode found.', 'info');
          }
        };
        img.src = url;
      } catch {
        showToast('Could not read image.', 'error');
      }
    });

    camToggleBtn.addEventListener('click', async () => {
      if (activeStream) {
        stopCamera();
        return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Camera scanning is unavailable in this browser. Upload an image instead.', 'error');
        return;
      }
      try {
        activeStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        camVideo.srcObject = activeStream;
        await camVideo.play();
        camWrap.classList.remove('hidden');
        camToggleBtn.textContent = 'Stop Camera';

        const snapCanvas = document.createElement('canvas');
        scanTimer = setInterval(async () => {
          if (!activeStream || camVideo.readyState < 2) return;
          snapCanvas.width = camVideo.videoWidth || 640;
          snapCanvas.height = camVideo.videoHeight || 480;
          snapCanvas.getContext('2d').drawImage(camVideo, 0, 0, snapCanvas.width, snapCanvas.height);
          try {
            const decoded = await decodeCanvasOrImage(snapCanvas);
            if (decoded && decoded.text) {
              stopCamera();
              showDecodedResult(decoded.text, decoded.format);
            }
          } catch {}
        }, 280);
      } catch (err) {
        stopCamera();
        showToast('Camera permission denied or unavailable.', 'error');
      }
    });

    root.querySelector('#qrCopyResultBtn').addEventListener('click', async () => {
      if (!lastDecodedText) return;
      try {
        await navigator.clipboard.writeText(lastDecodedText);
        showToast('Copied decoded text!', 'success');
      } catch {
        showToast('Select and copy text manually.', 'info');
      }
    });
  });
})();
