(() => {
  const HISTORY_META_KEY = 'thronearz_history_meta_v1';
  const HISTORY_CACHE_CLEARED_KEY = 'thronearz_history_cache_cleared_v1';
  const DB_NAME = 'thronearz_history_db';
  const DB_VERSION = 1;
  const STORE_NAME = 'files';

  let dbPromise = null;
  let activePreviewObjectUrl = null;
  let activePreviewItemId = null;
  let previewRequestSeq = 0;
  let restoreDrawerAfterPreview = false;

  function isAndroidWebViewRuntime() {
    return Boolean(
      (window.AndroidBridge && (
        typeof window.AndroidBridge.openFile === 'function' ||
        typeof window.AndroidBridge.saveFile === 'function'
      )) ||
      (typeof window !== 'undefined' && window.location && window.location.hostname === 'appassets.androidplatform.net')
    );
  }

  function getCore() {
    return window.AppCore || {};
  }

  function showToast(msg, type) {
    if (getCore().showToast) getCore().showToast(msg, type);
  }

  function escapeHtml(str) {
    return getCore().escapeHtml
      ? getCore().escapeHtml(str)
      : String(str ?? '').replace(/[&<>"']/g, (m) => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#039;'
        })[m]);
  }

  function formatStorageBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n <= 0) return '0 KB';
    if (n < 1024 * 1024) {
      return `${Math.max(1, Math.round(n / 1024))} KB`;
    }
    if (n < 1024 * 1024 * 1024) {
      return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    }
    return `${(n / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }

  function formatTimestamp(ts) {
    try {
      const d = new Date(ts);
      return d.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  }

  function getFormatLabel(fileName, mimeType) {
    const ext = (fileName || '').split('.').pop()?.trim().toUpperCase();
    if (ext && ext.length <= 5 && ext !== (fileName || '').toUpperCase()) {
      return ext;
    }
    if (mimeType) {
      if (mimeType.includes('pdf')) return 'PDF';
      if (mimeType.includes('image/')) return mimeType.split('/')[1].toUpperCase();
      if (mimeType.includes('audio/')) return 'AUDIO';
      if (mimeType.includes('wordprocessingml')) return 'DOCX';
      if (mimeType.includes('spreadsheetml')) return 'XLSX';
      if (mimeType.includes('presentationml')) return 'PPTX';
    }
    return 'FILE';
  }

  function resolveMimeType(fileName, storedMime, blobType) {
    const ext = (fileName || '').split('.').pop()?.trim().toLowerCase() || '';
    const extMap = {
      pdf: 'application/pdf',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      gif: 'image/gif',
      svg: 'image/svg+xml',
      txt: 'text/plain',
      md: 'text/plain',
      log: 'text/plain',
      csv: 'text/csv',
      json: 'application/json',
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      m4a: 'audio/mp4',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      zip: 'application/zip'
    };
    const candidate = (blobType || storedMime || '').trim();
    if (candidate && candidate !== 'application/octet-stream') {
      return candidate;
    }
    return extMap[ext] || candidate || 'application/octet-stream';
  }

  function dataUrlToBlob(dataUrl, fallbackMime) {
    try {
      const parts = String(dataUrl).split(',');
      if (parts.length < 2) return null;
      const mimeMatch = parts[0].match(/data:([^;]+);/i);
      const mime = (mimeMatch && mimeMatch[1]) || fallbackMime || 'application/octet-stream';
      const binStr = atob(parts[1]);
      const bytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    } catch {
      return null;
    }
  }

  function normalizeStoredBlob(raw, fileName, storedMime) {
    if (!raw) return null;
    const mime = resolveMimeType(fileName, storedMime, raw instanceof Blob ? raw.type : (raw && raw.type) || '');
    let normalized = null;
    if (raw instanceof Blob) {
      normalized = raw.type === mime ? raw : new Blob([raw], { type: mime });
    } else if (raw instanceof ArrayBuffer || ArrayBuffer.isView(raw)) {
      normalized = new Blob([raw], { type: mime });
    } else if (typeof raw === 'string' && raw.startsWith('data:')) {
      normalized = dataUrlToBlob(raw, mime);
    } else if (raw && typeof raw === 'object' && raw.data) {
      try {
        normalized = new Blob([raw.data], { type: mime });
      } catch {
        normalized = null;
      }
    }
    if (!normalized || !Number.isFinite(normalized.size) || normalized.size <= 0) {
      return null;
    }
    return normalized;
  }

  function readHistoryMeta() {
    try {
      const raw = localStorage.getItem(HISTORY_META_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeHistoryMeta(list) {
    try {
      localStorage.setItem(HISTORY_META_KEY, JSON.stringify(list));
      return true;
    } catch {
      return false;
    }
  }

  function openHistoryDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Failed to open History DB'));
    });
    return dbPromise;
  }

  async function readBlobAsArrayBuffer(blob) {
    if (blob && typeof blob.arrayBuffer === 'function') {
      try {
        return await blob.arrayBuffer();
      } catch {}
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read file bytes.'));
      reader.readAsArrayBuffer(blob);
    });
  }

  async function readBlobAsText(blob) {
    if (blob && typeof blob.text === 'function') {
      try {
        return await blob.text();
      } catch {}
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Failed to read text content.'));
      reader.readAsText(blob);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(new Error('Could not encode file.'));
      reader.readAsDataURL(blob);
    });
  }

  async function putBlobInDb(id, blob) {
    const db = await openHistoryDb();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({ id, blob });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('Failed to store file blob'));
      });
    } catch {
      const buf = await readBlobAsArrayBuffer(blob);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id,
          blob: { data: buf, type: blob.type || 'application/octet-stream' }
        });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error('Failed to store file bytes'));
      });
    }
  }

  async function getBlobFromDb(id) {
    const db = await openHistoryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result ? req.result.blob : null);
      req.onerror = () => reject(req.error || new Error('Failed to read file blob'));
    });
  }

  async function deleteBlobFromDb(id) {
    const db = await openHistoryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to delete file blob'));
    });
  }

  async function clearAllBlobsInDb() {
    const db = await openHistoryDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error('Failed to clear file blobs'));
    });
  }

  async function blobToBase64(blob) {
    const res = await blobToDataUrl(blob);
    return res.includes(',') ? res.split(',')[1] : res;
  }

  async function estimateStorageUsage() {
    const items = readHistoryMeta();
    const historyBytes = items.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
    let estimatedAppBytes = null;
    let quotaBytes = null;

    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      try {
        const est = await navigator.storage.estimate();
        if (typeof est.usage === 'number') {
          estimatedAppBytes = est.usage;
        }
        if (typeof est.quota === 'number' && est.quota > 0) {
          quotaBytes = est.quota;
        }
      } catch {}
    }

    let isClearedZero = false;
    try {
      isClearedZero = items.length === 0 && localStorage.getItem(HISTORY_CACHE_CLEARED_KEY) === '1';
    } catch {}

    const totalBytes = isClearedZero
      ? 0
      : Math.max(historyBytes, estimatedAppBytes !== null ? estimatedAppBytes : historyBytes);
    const cacheBytes = isClearedZero ? 0 : Math.max(0, totalBytes - historyBytes);

    return {
      count: items.length,
      historyBytes,
      cacheBytes,
      totalBytes,
      quotaBytes
    };
  }

  function updateHistoryBadge() {
    const badge = document.getElementById('historyCountBadge');
    if (!badge) return;
    const count = readHistoryMeta().length;
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.classList.remove('hidden');
    } else {
      badge.textContent = '0';
      badge.classList.add('hidden');
    }
  }

  async function refreshStorageUI() {
    const totalEl = document.getElementById('historyStorageTotal');
    const detailEl = document.getElementById('historyStorageBreakdown');
    const barEl = document.getElementById('historyStorageBar');
    const warnEl = document.getElementById('historyStorageWarnBadge');
    if (!totalEl || !detailEl) return;

    const stats = await estimateStorageUsage();
    totalEl.textContent = formatStorageBytes(stats.totalBytes);
    detailEl.textContent = `Saved files (${stats.count}): ${formatStorageBytes(stats.historyBytes)} • Cache & storage: ${formatStorageBytes(stats.cacheBytes)}`;

    const highThreshold = 100 * 1024 * 1024;
    const pctQuota = stats.quotaBytes ? (stats.totalBytes / stats.quotaBytes) * 100 : 0;
    const pctVisual = stats.totalBytes === 0
      ? 0
      : Math.min(100, Math.max(4, pctQuota > 0 ? pctQuota : (stats.totalBytes / highThreshold) * 100));
    const isHigh = stats.totalBytes >= highThreshold || pctQuota >= 75;

    if (barEl) {
      barEl.style.width = `${pctVisual}%`;
      barEl.style.backgroundColor = isHigh ? '#f43f5e' : 'var(--color-primary)';
    }
    if (warnEl) {
      if (isHigh) {
        warnEl.classList.remove('hidden');
      } else {
        warnEl.classList.add('hidden');
      }
    }
  }

  function renderHistoryList() {
    const listEl = document.getElementById('historyItemsList');
    const emptyEl = document.getElementById('historyEmptyState');
    const clearBtn = document.getElementById('historyClearAllBtn');
    if (!listEl || !emptyEl) return;

    const items = readHistoryMeta();
    updateHistoryBadge();

    if (items.length === 0) {
      listEl.innerHTML = '';
      emptyEl.classList.remove('hidden');
      if (clearBtn) clearBtn.disabled = false;
      refreshStorageUI();
      return;
    }

    emptyEl.classList.add('hidden');
    if (clearBtn) clearBtn.disabled = false;

    listEl.innerHTML = items.map((item) => `
      <article class="p-3.5 rounded-xl border space-y-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
        <div class="flex items-start justify-between gap-2.5">
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider badge-accent">${escapeHtml(item.formatLabel || 'FILE')}</span>
              <span class="text-[11px] font-semibold truncate" style="color: var(--color-muted);">${escapeHtml(item.toolTitle || 'File Tool')}</span>
            </div>
            <h4 class="text-xs sm:text-sm font-bold break-all leading-snug">${escapeHtml(item.fileName)}</h4>
            <p class="text-[11px]" style="color: var(--color-muted);">
              ${escapeHtml(formatStorageBytes(item.size))} • ${escapeHtml(formatTimestamp(item.createdAt))}
            </p>
          </div>
        </div>

        <div class="grid grid-cols-3 gap-1.5 pt-1">
          <button
            type="button"
            data-history-open="${escapeHtml(item.id)}"
            class="btn-primary inline-flex items-center justify-center gap-1 px-2.5 py-2 text-xs font-bold min-h-[38px]"
          >
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Open</span>
          </button>

          <button
            type="button"
            data-history-share="${escapeHtml(item.id)}"
            class="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold min-h-[38px] transition hover:opacity-85"
            style="border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-text);"
          >
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
            </svg>
            <span>Share</span>
          </button>

          <button
            type="button"
            data-history-delete="${escapeHtml(item.id)}"
            class="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-xs font-bold text-rose-500 min-h-[38px] transition hover:bg-rose-500/10"
            style="border-color: var(--color-border); background-color: var(--color-surface);"
          >
            <svg class="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
            </svg>
            <span>Delete</span>
          </button>
        </div>
      </article>
    `).join('');

    refreshStorageUI();
  }

  async function recordFile(blob, fileName, toolId, toolTitle) {
    if (!blob || !(blob instanceof Blob)) return;
    const safeName = fileName || 'converted-file';
    const id = `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const entry = {
      id,
      fileName: safeName,
      toolId: toolId || 'tool',
      toolTitle: toolTitle || 'File Converter',
      formatLabel: getFormatLabel(safeName, blob.type),
      mimeType: blob.type || 'application/octet-stream',
      size: blob.size || 0,
      createdAt: Date.now()
    };

    try {
      await putBlobInDb(id, blob);
      const list = readHistoryMeta();
      list.unshift(entry);
      writeHistoryMeta(list);
      try {
        localStorage.setItem(HISTORY_CACHE_CLEARED_KEY, '0');
      } catch {}
      renderHistoryList();
    } catch (err) {
      showToast('History storage is full or unavailable for this file.', 'info');
    }
  }

  function revokePreviewUrl() {
    if (activePreviewObjectUrl) {
      try {
        URL.revokeObjectURL(activePreviewObjectUrl);
      } catch {}
      activePreviewObjectUrl = null;
    }
  }

  function showPreviewModalTopLayer(modal) {
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
    const drawerBackdrop = document.getElementById('historyDrawerBackdrop');
    if (drawerBackdrop && !drawerBackdrop.classList.contains('hidden')) {
      restoreDrawerAfterPreview = true;
      drawerBackdrop.classList.add('hidden');
    }
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    modal.style.zIndex = '9500';
    modal.setAttribute('aria-hidden', 'false');
  }

  function closeHistoryPreview(options = {}) {
    previewRequestSeq++;
    const modal = document.getElementById('historyPreviewModal');
    const bodyEl = document.getElementById('historyPreviewBody');
    const titleEl = document.getElementById('historyPreviewTitle');
    const metaEl = document.getElementById('historyPreviewMeta');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = '';
      modal.setAttribute('aria-hidden', 'true');
    }
    if (bodyEl) bodyEl.innerHTML = '';
    if (titleEl) titleEl.textContent = 'File Preview';
    if (metaEl) metaEl.textContent = '';
    activePreviewItemId = null;
    revokePreviewUrl();

    if (!options.keepDrawerHidden && restoreDrawerAfterPreview) {
      restoreDrawerAfterPreview = false;
      const drawerBackdrop = document.getElementById('historyDrawerBackdrop');
      if (drawerBackdrop) {
        drawerBackdrop.classList.remove('hidden');
      }
    } else if (options.keepDrawerHidden) {
      restoreDrawerAfterPreview = false;
    }
  }

  function triggerObjectUrlDownload(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName || 'file';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      try {
        URL.revokeObjectURL(url);
      } catch {}
    }, 1500);
  }

  async function openFileWithBestTarget(blob, item, preferInlineTab = true) {
    const resolvedMime = resolveMimeType(item.fileName, item.mimeType, blob.type);

    if (window.AndroidBridge && typeof window.AndroidBridge.openFile === 'function') {
      try {
        const b64 = await blobToBase64(blob);
        window.AndroidBridge.openFile(b64, item.fileName, resolvedMime);
        showToast(`Opening ${item.fileName}...`, 'info');
        return true;
      } catch {}
    }

    const tempUrl = URL.createObjectURL(blob);
    let openedTab = false;
    if (preferInlineTab) {
      try {
        const win = window.open(tempUrl, '_blank', 'noopener');
        if (win) openedTab = true;
      } catch {}
    }

    if (openedTab) {
      showToast(`Opened ${item.fileName} in a new tab.`, 'success');
      setTimeout(() => {
        try {
          URL.revokeObjectURL(tempUrl);
        } catch {}
      }, 60000);
      return true;
    }

    const a = document.createElement('a');
    a.href = tempUrl;
    a.download = item.fileName || 'file';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      try {
        URL.revokeObjectURL(tempUrl);
      } catch {}
    }, 1500);
    showToast(`Downloading ${item.fileName} to open on your device.`, 'info');
    return true;
  }

  function renderFallbackActionCard(container, item, blob, objectUrl, headline, detail) {
    container.innerHTML = '';
    const card = document.createElement('div');
    card.className = 'p-5 rounded-xl border text-center space-y-3 flex-1 flex flex-col items-center justify-center';
    card.style.borderColor = 'var(--color-border)';
    card.style.backgroundColor = 'var(--color-surface)';

    const h = document.createElement('p');
    h.className = 'text-sm font-bold';
    h.textContent = headline;

    const p = document.createElement('p');
    p.className = 'text-xs leading-relaxed max-w-md';
    p.style.color = 'var(--color-muted)';
    p.textContent = detail;

    const actions = document.createElement('div');
    actions.className = 'flex flex-wrap items-center justify-center gap-2 pt-1';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'btn-primary px-4 py-2 text-xs font-bold min-h-[40px]';
    openBtn.textContent = 'Open File';
    openBtn.addEventListener('click', () => {
      openFileWithBestTarget(blob, item, true);
    });

    const dlBtn = document.createElement('button');
    dlBtn.type = 'button';
    dlBtn.className = 'px-4 py-2 rounded-xl border text-xs font-bold min-h-[40px]';
    dlBtn.style.borderColor = 'var(--color-border)';
    dlBtn.style.backgroundColor = 'var(--color-bg)';
    dlBtn.style.color = 'var(--color-text)';
    dlBtn.textContent = 'Download Copy';
    dlBtn.addEventListener('click', () => {
      if (getCore().downloadBlob) {
        getCore().downloadBlob(blob, item.fileName, { recordHistory: false });
      } else {
        triggerObjectUrlDownload(blob, item.fileName);
      }
    });

    actions.appendChild(openBtn);
    actions.appendChild(dlBtn);
    card.appendChild(h);
    card.appendChild(p);
    card.appendChild(actions);

    if (objectUrl && item.formatLabel === 'PDF' && !window.AndroidBridge) {
      const frame = document.createElement('iframe');
      frame.src = objectUrl;
      frame.title = item.fileName || 'PDF Preview';
      frame.className = 'w-full rounded-xl border mt-3 bg-white flex-1';
      frame.style.minHeight = '60vh';
      frame.style.height = '100%';
      frame.style.borderColor = 'var(--color-border)';
      card.appendChild(frame);
    }

    container.appendChild(card);
  }

  function createPreviewZoomBar(infoText, onZoomChange) {
    const zoomSteps = [100, 125, 150, 200, 250];
    let zoomIdx = 0;

    const bar = document.createElement('div');
    bar.className = 'flex items-center justify-between gap-2 px-3 py-2 rounded-xl border mb-2.5 shrink-0';
    bar.style.borderColor = 'var(--color-border)';
    bar.style.backgroundColor = 'var(--color-surface)';

    const info = document.createElement('span');
    info.className = 'text-xs font-semibold truncate';
    info.style.color = 'var(--color-muted)';
    info.textContent = infoText;

    const controls = document.createElement('div');
    controls.className = 'flex items-center gap-1 shrink-0';

    const makeBtn = (label, title) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = title;
      b.setAttribute('aria-label', title);
      b.className = 'px-2.5 py-1 rounded-lg border text-xs font-bold min-h-[34px] min-w-[34px] flex items-center justify-center';
      b.style.borderColor = 'var(--color-border)';
      b.style.backgroundColor = 'var(--color-bg)';
      b.style.color = 'var(--color-text)';
      b.textContent = label;
      return b;
    };

    const outBtn = makeBtn('−', 'Zoom out');
    const resetBtn = makeBtn('Fit', 'Reset zoom to fit');
    const inBtn = makeBtn('+', 'Zoom in');

    function syncZoomUI() {
      const pct = zoomSteps[zoomIdx];
      resetBtn.textContent = pct === 100 ? 'Fit' : `${pct}%`;
      outBtn.disabled = zoomIdx === 0;
      outBtn.style.opacity = zoomIdx === 0 ? '0.45' : '1';
      inBtn.disabled = zoomIdx === zoomSteps.length - 1;
      inBtn.style.opacity = zoomIdx === zoomSteps.length - 1 ? '0.45' : '1';
      onZoomChange(pct);
    }

    outBtn.addEventListener('click', () => {
      if (zoomIdx > 0) {
        zoomIdx--;
        syncZoomUI();
      }
    });
    resetBtn.addEventListener('click', () => {
      zoomIdx = 0;
      syncZoomUI();
    });
    inBtn.addEventListener('click', () => {
      if (zoomIdx < zoomSteps.length - 1) {
        zoomIdx++;
        syncZoomUI();
      }
    });

    controls.appendChild(outBtn);
    controls.appendChild(resetBtn);
    controls.appendChild(inBtn);
    bar.appendChild(info);
    bar.appendChild(controls);

    syncZoomUI();
    return { bar, infoEl: info };
  }

  async function loadPdfDocumentRobust(buf) {
    if (!window.pdfjsLib || typeof window.pdfjsLib.getDocument !== 'function') {
      throw new Error('PDF viewer library unavailable.');
    }
    if (isAndroidWebViewRuntime()) {
      return await window.pdfjsLib.getDocument({ data: buf.slice(0), disableWorker: true }).promise;
    }
    try {
      const task = window.pdfjsLib.getDocument({ data: buf.slice(0) });
      return await Promise.race([
        task.promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('PDF worker timeout')), 3500))
      ]);
    } catch {
      return await window.pdfjsLib.getDocument({ data: buf.slice(0), disableWorker: true }).promise;
    }
  }

  async function renderPdfPreview(blob, bodyEl, seq) {
    const buf = await readBlobAsArrayBuffer(blob);
    if (seq !== previewRequestSeq) return;
    if (!buf || buf.byteLength === 0) {
      throw new Error('Empty PDF data.');
    }

    const pdf = await loadPdfDocumentRobust(buf);
    if (seq !== previewRequestSeq) return;
    if (!pdf || !pdf.numPages) {
      throw new Error('No pages found in PDF.');
    }

    const pdfWrap = document.createElement('div');
    pdfWrap.className = 'flex-1 min-h-0 flex flex-col';

    const canvases = [];
    const { bar } = createPreviewZoomBar(
      `PDF • ${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'}`,
      (pct) => {
        canvases.forEach((c) => {
          c.style.width = `${pct}%`;
          c.style.maxWidth = pct === 100 ? '100%' : 'none';
        });
      }
    );
    pdfWrap.appendChild(bar);

    const stage = document.createElement('div');
    stage.className = 'history-preview-stage space-y-3';
    pdfWrap.appendChild(stage);

    const statusBanner = document.createElement('p');
    statusBanner.className = 'text-xs text-center py-2 font-semibold';
    statusBanner.style.color = 'var(--color-muted)';
    statusBanner.textContent = 'Rendering pages...';
    stage.appendChild(statusBanner);

    bodyEl.innerHTML = '';
    bodyEl.appendChild(pdfWrap);

    const renderScale = Math.min(2.0, Math.max(1.35, window.devicePixelRatio || 1.5));
    const maxPages = Math.min(pdf.numPages, 25);
    for (let i = 1; i <= maxPages; i++) {
      if (seq !== previewRequestSeq) return;
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: renderScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      canvas.className = 'h-auto rounded-lg border shadow-sm bg-white block mx-auto';
      canvas.style.width = '100%';
      canvas.style.maxWidth = '100%';
      canvas.style.borderColor = 'var(--color-border)';
      canvas.style.touchAction = 'pan-x pan-y pinch-zoom';
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D context unavailable.');
      await page.render({ canvasContext: ctx, viewport }).promise;
      if (seq !== previewRequestSeq) return;
      canvases.push(canvas);
      stage.insertBefore(canvas, statusBanner);
      if (i < maxPages) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    statusBanner.remove();

    if (pdf.numPages > maxPages) {
      const note = document.createElement('p');
      note.className = 'text-xs text-center py-2';
      note.style.color = 'var(--color-muted)';
      note.textContent = `Showing first ${maxPages} of ${pdf.numPages} pages. Use Open or Download to view all pages.`;
      stage.appendChild(note);
    }
  }

  async function openHistoryItem(id) {
    const item = readHistoryMeta().find((x) => x.id === id);
    if (!item) {
      showToast('History item no longer exists.', 'error');
      return;
    }

    let rawBlob;
    try {
      rawBlob = await getBlobFromDb(id);
    } catch {
      rawBlob = null;
    }

    const blob = normalizeStoredBlob(rawBlob, item.fileName, item.mimeType);
    if (!blob) {
      closeHistoryPreview();
      showToast('File data is missing or corrupted in local storage.', 'error');
      return;
    }

    const mime = resolveMimeType(item.fileName, item.mimeType, blob.type).toLowerCase();
    const ext = (item.fileName || '').split('.').pop()?.toLowerCase() || '';

    const isPdf = mime.includes('pdf') || ext === 'pdf';
    const isImage = mime.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext);
    const isAudio = mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'm4a'].includes(ext);
    const isText = mime.startsWith('text/') || mime.includes('json') || ['txt', 'csv', 'json', 'md', 'log'].includes(ext);

    if (isPdf || isImage || isAudio || isText) {
      closeHistoryPreview({ keepDrawerHidden: true });
      const seq = previewRequestSeq;
      activePreviewItemId = id;
      try {
        activePreviewObjectUrl = URL.createObjectURL(blob);
      } catch {
        activePreviewObjectUrl = null;
      }

      const modal = document.getElementById('historyPreviewModal');
      const titleEl = document.getElementById('historyPreviewTitle');
      const metaEl = document.getElementById('historyPreviewMeta');
      const bodyEl = document.getElementById('historyPreviewBody');
      if (!modal || !bodyEl) {
        await openFileWithBestTarget(blob, item, true);
        return;
      }

      titleEl.textContent = item.fileName;
      metaEl.textContent = `${item.formatLabel || getFormatLabel(item.fileName, mime)} • ${formatStorageBytes(blob.size || item.size)} • ${item.toolTitle || 'Saved File'}`;
      bodyEl.innerHTML = '';
      showPreviewModalTopLayer(modal);

      if (isPdf) {
        bodyEl.innerHTML = '<div class="flex-1 flex items-center justify-center text-center p-6"><p class="text-xs font-semibold" style="color: var(--color-muted);">Rendering PDF preview...</p></div>';
        try {
          await renderPdfPreview(blob, bodyEl, seq);
          if (seq !== previewRequestSeq) return;
          if (!bodyEl.querySelector('canvas')) {
            throw new Error('No PDF pages rendered.');
          }
        } catch {
          if (seq !== previewRequestSeq) return;
          renderFallbackActionCard(
            bodyEl,
            item,
            blob,
            activePreviewObjectUrl,
            'Inline PDF Preview Unavailable',
            'Use Open File to view in your device PDF viewer, or download/share a copy directly.'
          );
          if (isAndroidWebViewRuntime() && window.AndroidBridge && typeof window.AndroidBridge.openFile === 'function') {
            showToast('Opening PDF with your device viewer...', 'info');
            await openFileWithBestTarget(blob, item, true);
          } else {
            showToast('Inline preview unavailable — use Open File or Download.', 'info');
          }
        }
      } else if (isImage) {
        const wrapper = document.createElement('div');
        wrapper.className = 'flex-1 min-h-0 flex flex-col';

        const stage = document.createElement('div');
        stage.className = 'history-preview-stage flex items-center justify-center rounded-xl border p-2';
        stage.style.borderColor = 'var(--color-border)';
        stage.style.backgroundColor = 'var(--color-surface)';

        const img = document.createElement('img');
        img.alt = item.fileName;
        img.className = 'rounded-lg block object-contain';
        img.style.touchAction = 'pan-x pan-y pinch-zoom';

        const { bar, infoEl } = createPreviewZoomBar('Image Preview', (pct) => {
          if (pct === 100) {
            stage.className = 'history-preview-stage flex items-center justify-center rounded-xl border p-2';
            img.style.width = 'auto';
            img.style.height = 'auto';
            img.style.maxWidth = '100%';
            img.style.maxHeight = '100%';
          } else {
            stage.className = 'history-preview-stage block rounded-xl border p-2';
            img.style.maxWidth = 'none';
            img.style.maxHeight = 'none';
            img.style.width = `${pct}%`;
            img.style.height = 'auto';
          }
        });

        let triedDataUrl = false;
        img.onload = () => {
          if (img.naturalWidth && img.naturalHeight) {
            infoEl.textContent = `Image • ${img.naturalWidth} × ${img.naturalHeight}px`;
          }
        };
        img.onerror = async () => {
          if (seq !== previewRequestSeq) return;
          if (!triedDataUrl) {
            triedDataUrl = true;
            try {
              const dataUrl = await blobToDataUrl(blob);
              if (seq !== previewRequestSeq) return;
              if (dataUrl) {
                img.src = dataUrl;
                return;
              }
            } catch {}
          }
          renderFallbackActionCard(
            bodyEl,
            item,
            blob,
            null,
            'Could Not Display Image Preview',
            'The image format may not be supported inline. Open with your device viewer or download a copy.'
          );
          if (isAndroidWebViewRuntime() && window.AndroidBridge && typeof window.AndroidBridge.openFile === 'function') {
            await openFileWithBestTarget(blob, item, true);
          }
        };

        if (activePreviewObjectUrl) {
          img.src = activePreviewObjectUrl;
        } else {
          triedDataUrl = true;
          try {
            img.src = await blobToDataUrl(blob);
          } catch {}
        }

        stage.appendChild(img);
        wrapper.appendChild(bar);
        wrapper.appendChild(stage);
        bodyEl.appendChild(wrapper);
      } else if (isAudio) {
        const wrap = document.createElement('div');
        wrap.className = 'flex-1 flex flex-col items-center justify-center p-6 space-y-4 text-center rounded-xl border';
        wrap.style.borderColor = 'var(--color-border)';
        wrap.style.backgroundColor = 'var(--color-surface)';
        const label = document.createElement('p');
        label.className = 'text-xs sm:text-sm font-semibold';
        label.style.color = 'var(--color-muted)';
        label.textContent = 'Play audio below or tap Open / Download in the header.';
        const audio = document.createElement('audio');
        audio.controls = true;
        audio.className = 'w-full max-w-lg';
        let triedAudioDataUrl = false;
        audio.onerror = async () => {
          if (seq !== previewRequestSeq) return;
          if (!triedAudioDataUrl) {
            triedAudioDataUrl = true;
            try {
              const dataUrl = await blobToDataUrl(blob);
              if (seq !== previewRequestSeq) return;
              if (dataUrl) {
                audio.src = dataUrl;
                return;
              }
            } catch {}
          }
          renderFallbackActionCard(
            bodyEl,
            item,
            blob,
            null,
            'Inline Audio Playback Unavailable',
            'Open the audio file with your device player or download a copy.'
          );
        };
        if (activePreviewObjectUrl) {
          audio.src = activePreviewObjectUrl;
        } else {
          triedAudioDataUrl = true;
          try {
            audio.src = await blobToDataUrl(blob);
          } catch {}
        }
        wrap.appendChild(label);
        wrap.appendChild(audio);
        bodyEl.appendChild(wrap);
      } else if (isText) {
        try {
          const text = await readBlobAsText(blob);
          if (seq !== previewRequestSeq) return;
          const pre = document.createElement('pre');
          pre.className = 'flex-1 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words p-3.5 sm:p-4 rounded-xl border overflow-auto';
          pre.style.borderColor = 'var(--color-border)';
          pre.style.backgroundColor = 'var(--color-surface)';
          pre.textContent = text || '(Empty text file)';
          bodyEl.appendChild(pre);
        } catch {
          if (seq !== previewRequestSeq) return;
          renderFallbackActionCard(
            bodyEl,
            item,
            blob,
            null,
            'Could Not Read Text Preview',
            'Open or download the file to view its contents.'
          );
        }
      }
      return;
    }

    // Other formats (DOCX, XLSX, PPTX, ZIP, etc.): keep drawer state clean and open with device viewer/download
    closeHistoryPreview({ keepDrawerHidden: true });
    await openFileWithBestTarget(blob, item, false);
  }

  async function shareHistoryItem(id) {
    const item = readHistoryMeta().find((x) => x.id === id);
    if (!item) return;

    let rawBlob;
    try {
      rawBlob = await getBlobFromDb(id);
    } catch {
      rawBlob = null;
    }
    const blob = normalizeStoredBlob(rawBlob, item.fileName, item.mimeType);
    if (!blob) {
      showToast('File data is missing or corrupted in local storage.', 'error');
      return;
    }
    const resolvedMime = resolveMimeType(item.fileName, item.mimeType, blob.type);

    if (typeof navigator.share === 'function' && typeof File === 'function') {
      try {
        const fileObj = new File([blob], item.fileName, { type: resolvedMime });
        if (!navigator.canShare || navigator.canShare({ files: [fileObj] })) {
          await navigator.share({
            files: [fileObj],
            title: item.fileName
          });
          return;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    if (window.AndroidBridge && typeof window.AndroidBridge.shareFile === 'function') {
      try {
        const b64 = await blobToBase64(blob);
        window.AndroidBridge.shareFile(b64, item.fileName, resolvedMime);
        return;
      } catch {}
    }

    if (getCore().downloadBlob) {
      showToast('Direct file share unavailable here — downloading file instead.', 'info');
      getCore().downloadBlob(blob, item.fileName, { recordHistory: false });
    } else {
      triggerObjectUrlDownload(blob, item.fileName);
    }
  }

  async function downloadHistoryItem(id) {
    const item = readHistoryMeta().find((x) => x.id === id);
    if (!item) return;
    let rawBlob;
    try {
      rawBlob = await getBlobFromDb(id);
    } catch {
      rawBlob = null;
    }
    const blob = normalizeStoredBlob(rawBlob, item.fileName, item.mimeType);
    if (!blob) {
      showToast('File data is missing or corrupted in local storage.', 'error');
      return;
    }
    if (getCore().downloadBlob) {
      getCore().downloadBlob(blob, item.fileName, { recordHistory: false });
    } else {
      triggerObjectUrlDownload(blob, item.fileName);
      showToast(`Downloading ${item.fileName}`, 'success');
    }
  }

  async function deleteHistoryItem(id) {
    const items = readHistoryMeta().filter((x) => x.id !== id);
    writeHistoryMeta(items);
    try {
      await deleteBlobFromDb(id);
    } catch {}
    if (activePreviewItemId === id) {
      closeHistoryPreview();
    }
    renderHistoryList();
    showToast('Removed item from History.', 'info');
  }

  async function clearHistoryAndCache() {
    try {
      localStorage.removeItem(HISTORY_META_KEY);
      localStorage.setItem(HISTORY_CACHE_CLEARED_KEY, '1');
    } catch {}

    try {
      await clearAllBlobsInDb();
    } catch {}

    if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      } catch {}
    }

    if (window.AndroidBridge && typeof window.AndroidBridge.clearAppCache === 'function') {
      try {
        window.AndroidBridge.clearAppCache();
      } catch {}
    }

    closeHistoryPreview();
    const confirmBox = document.getElementById('historyClearConfirmBox');
    if (confirmBox) confirmBox.classList.add('hidden');
    renderHistoryList();
    await refreshStorageUI();
    showToast('History & app cache cleared (0 KB).', 'success');
  }

  function openHistoryDrawer() {
    const backdrop = document.getElementById('historyDrawerBackdrop');
    if (!backdrop) return;
    const confirmBox = document.getElementById('historyClearConfirmBox');
    if (confirmBox) confirmBox.classList.add('hidden');
    renderHistoryList();
    backdrop.classList.remove('hidden');
  }

  function closeHistoryDrawer() {
    closeHistoryPreview({ keepDrawerHidden: true });
    const backdrop = document.getElementById('historyDrawerBackdrop');
    if (backdrop) backdrop.classList.add('hidden');
  }

  async function openExternalPreviewItem(id) {
    const item = readHistoryMeta().find((x) => x.id === id);
    if (!item) return;
    let rawBlob;
    try {
      rawBlob = await getBlobFromDb(id);
    } catch {
      rawBlob = null;
    }
    const blob = normalizeStoredBlob(rawBlob, item.fileName, item.mimeType);
    if (!blob) {
      showToast('File data is missing or corrupted in local storage.', 'error');
      return;
    }
    await openFileWithBestTarget(blob, item, true);
  }

  function bindHistoryEvents() {
    document.getElementById('historyOpenBtn')?.addEventListener('click', openHistoryDrawer);
    document.getElementById('closeHistoryDrawerBtn')?.addEventListener('click', closeHistoryDrawer);
    document.getElementById('historyDrawerBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'historyDrawerBackdrop') closeHistoryDrawer();
    });

    document.getElementById('historyItemsList')?.addEventListener('click', (e) => {
      const openBtn = e.target.closest('[data-history-open]');
      if (openBtn) {
        openHistoryItem(openBtn.getAttribute('data-history-open'));
        return;
      }
      const shareBtn = e.target.closest('[data-history-share]');
      if (shareBtn) {
        shareHistoryItem(shareBtn.getAttribute('data-history-share'));
        return;
      }
      const delBtn = e.target.closest('[data-history-delete]');
      if (delBtn) {
        deleteHistoryItem(delBtn.getAttribute('data-history-delete'));
      }
    });

    document.getElementById('historyClearAllBtn')?.addEventListener('click', () => {
      document.getElementById('historyClearConfirmBox')?.classList.remove('hidden');
    });
    document.getElementById('historyClearCancelBtn')?.addEventListener('click', () => {
      document.getElementById('historyClearConfirmBox')?.classList.add('hidden');
    });
    document.getElementById('historyClearConfirmBtn')?.addEventListener('click', clearHistoryAndCache);

    document.getElementById('closeHistoryPreviewBtn')?.addEventListener('click', closeHistoryPreview);
    document.getElementById('historyPreviewModal')?.addEventListener('click', (e) => {
      if (e.target.id === 'historyPreviewModal') closeHistoryPreview();
    });
    document.getElementById('historyPreviewExternalBtn')?.addEventListener('click', () => {
      if (activePreviewItemId) openExternalPreviewItem(activePreviewItemId);
    });
    document.getElementById('historyPreviewShareBtn')?.addEventListener('click', () => {
      if (activePreviewItemId) shareHistoryItem(activePreviewItemId);
    });
    document.getElementById('historyPreviewDownloadBtn')?.addEventListener('click', () => {
      if (activePreviewItemId) downloadHistoryItem(activePreviewItemId);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const previewModal = document.getElementById('historyPreviewModal');
      if (previewModal && !previewModal.classList.contains('hidden')) {
        closeHistoryPreview();
        return;
      }
      const drawer = document.getElementById('historyDrawerBackdrop');
      if (drawer && !drawer.classList.contains('hidden')) {
        closeHistoryDrawer();
      }
    });

    updateHistoryBadge();
  }

  window.HistoryManager = {
    recordFile,
    openHistoryDrawer,
    closeHistoryDrawer,
    closeHistoryPreview,
    refreshStorageUI,
    updateHistoryBadge
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindHistoryEvents);
  } else {
    bindHistoryEvents();
  }
})();
