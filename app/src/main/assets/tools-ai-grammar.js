(() => {
  const {
    registerTool,
    showToast,
    escapeHtml,
    isOnlineForAi,
    hasAiBackendReady,
    checkGrammarWithAi
  } = window.AppCore;

  const LANGUAGES = [
    { value: 'English', label: 'English' },
    { value: 'Hindi', label: 'Hindi (हिंदी)' },
    { value: 'Hinglish', label: 'Hinglish (Hindi + English)' },
    { value: 'Spanish', label: 'Spanish (Español)' },
    { value: 'French', label: 'French (Français)' },
    { value: 'German', label: 'German (Deutsch)' },
    { value: 'Arabic', label: 'Arabic (العربية)' },
    { value: 'Tamil', label: 'Tamil (தமிழ்)' },
    { value: 'Telugu', label: 'Telugu (తెలుగు)' },
    { value: 'Marathi', label: 'Marathi (मराठी)' },
    { value: 'Bengali', label: 'Bengali (বাংলা)' },
    { value: 'Gujarati', label: 'Gujarati (ગુજરાતી)' },
    { value: 'Punjabi', label: 'Punjabi (ਪੰਜਾਬੀ)' },
    { value: 'Portuguese', label: 'Portuguese (Português)' },
    { value: 'Japanese', label: 'Japanese (日本語)' }
  ];

  const TONE_OPTIONS = [
    { value: 'Natural', label: 'Natural' },
    { value: 'Professional', label: 'Professional' },
    { value: 'Polite', label: 'Polite' },
    { value: 'Direct', label: 'Direct' }
  ];

  async function copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      ta.remove();
      return copied;
    } catch {
      return false;
    }
  }

  registerTool('ai-grammar-checker', (container) => {
    let selectedTone = 'Professional';
    let sideBySideEnabled = true;
    let isChecking = false;

    container.innerHTML = `
      <div id="aiGrammarRoot" class="space-y-4">
        <!-- Online Requirement Status Strip -->
        <div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="flex items-center gap-2 min-w-0">
            <span id="grammarNetDot" class="w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500"></span>
            <span id="grammarNetLabel" class="text-xs font-bold">Online • Gemini AI Ready</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-accent">Online Required</span>
        </div>

        <!-- Single Input Box -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-2">
            <label for="grammarInputText" class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">
              Word, Phrase, or Email Text
            </label>
            <span id="grammarInputStats" class="text-[11px] font-medium" style="color: var(--color-muted);">0 words • 0 chars</span>
          </div>
          <textarea
            id="grammarInputText"
            rows="4"
            placeholder="Type or paste a single word, a short phrase, or a full email/paragraph to check spelling, grammar, and polish..."
            class="app-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
          ></textarea>
        </div>

        <!-- Compact Language & Tone Controls -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div class="md:col-span-5 space-y-1.5">
            <label for="grammarLanguageSelect" class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">
              Language
            </label>
            <select id="grammarLanguageSelect" class="app-input w-full px-3 py-2 text-sm font-medium min-h-[44px]">
              ${LANGUAGES.map((lang) => `<option value="${lang.value}">${lang.label}</option>`).join('')}
            </select>
          </div>

          <div class="md:col-span-7 space-y-1.5">
            <label class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">
              Tone (for Polished Version)
            </label>
            <div class="grid grid-cols-4 gap-1.5" role="group" aria-label="Polished output tone">
              ${TONE_OPTIONS.map((opt) => `
                <button
                  type="button"
                  data-grammar-tone="${opt.value}"
                  class="grammar-tone-btn px-2 py-2 rounded-xl border text-xs font-bold transition min-h-[44px] truncate"
                  style="border-color: var(--color-border);"
                >${opt.label}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Primary Action Row -->
        <div class="flex flex-wrap items-center gap-2">
          <button
            id="grammarCheckBtn"
            type="button"
            class="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold min-h-[48px]"
          >
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span id="grammarCheckBtnText">Check &amp; Polish</span>
          </button>

          <button
            id="grammarClearTopBtn"
            type="button"
            class="px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold min-h-[48px] transition hover:opacity-85"
            style="border-color: var(--color-border); background-color: var(--color-bg); color: var(--color-text);"
          >
            Clear
          </button>
        </div>

        <!-- Loading State -->
        <div id="grammarLoadingBox" class="hidden p-3.5 rounded-xl border flex items-center gap-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <svg class="w-5 h-5 animate-spin shrink-0" style="color: var(--color-primary);" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          <div class="min-w-0">
            <p class="text-sm font-bold">Checking grammar &amp; crafting polished version...</p>
            <p id="grammarLoadingSub" class="text-xs" style="color: var(--color-muted);">Analyzing text with Gemini AI.</p>
          </div>
        </div>

        <!-- Error / Offline State -->
        <div id="grammarErrorBox" class="hidden p-3.5 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 flex items-start gap-2.5" role="alert">
          <svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
          <div class="min-w-0 space-y-0.5">
            <p id="grammarErrorTitle" class="text-xs sm:text-sm font-extrabold">Unable to Check Text</p>
            <p id="grammarErrorText" class="text-xs leading-relaxed"></p>
          </div>
        </div>

        <!-- Results + Side-by-Side Comparison -->
        <div id="grammarResultSection" class="hidden space-y-3 animate-panel pt-1">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style="border-color: var(--color-border);">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Results</span>
              <span id="grammarResultMeta" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-accent"></span>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <button
                id="grammarSideBySideBtn"
                type="button"
                aria-pressed="true"
                class="px-3 py-1.5 rounded-xl border text-xs font-bold transition min-h-[38px]"
                style="border-color: var(--color-border);"
              >
                Side-by-Side: On
              </button>
              <button
                id="grammarRegenBtn"
                type="button"
                class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border text-xs font-bold transition hover:opacity-85 min-h-[38px]"
                style="border-color: var(--color-border); background-color: var(--color-bg); color: var(--color-text);"
              >
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
                <span>Regenerate</span>
              </button>
              <button
                id="grammarClearBtn"
                type="button"
                class="px-3 py-1.5 rounded-xl border text-xs font-bold text-rose-500 transition hover:bg-rose-500/10 min-h-[38px]"
                style="border-color: var(--color-border); background-color: var(--color-bg);"
              >
                Clear
              </button>
            </div>
          </div>

          <div id="grammarCompareGrid" class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
            <!-- Left Pane: Original Input -->
            <div id="grammarOriginalCard" class="p-3.5 rounded-xl border space-y-2" style="border-color: var(--color-border); background-color: var(--color-bg);">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-extrabold uppercase tracking-wider" style="color: var(--color-muted);">Original Input</span>
                <span class="text-[11px] font-medium" style="color: var(--color-muted);">Your Draft</span>
              </div>
              <div
                id="grammarOriginalPreview"
                class="text-sm leading-relaxed whitespace-pre-wrap break-words rounded-lg p-2.5 border min-h-[96px]"
                style="border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-muted);"
              ></div>
            </div>

            <!-- Right Pane: Two Clear Output Choices -->
            <div id="grammarOutputsCol" class="space-y-3">
              <!-- Choice 1: Grammar & Spelling Fixed -->
              <div class="p-3.5 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <h4 class="text-xs sm:text-sm font-extrabold">Grammar &amp; Spelling Fixed</h4>
                    <p class="text-[11px]" style="color: var(--color-muted);">Keeps your original meaning &amp; wording</p>
                  </div>
                  <button
                    id="grammarCopyFixedBtn"
                    type="button"
                    class="btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold min-h-[38px] shrink-0"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span>Copy</span>
                  </button>
                </div>

                <textarea
                  id="grammarFixedOut"
                  rows="4"
                  class="app-input w-full px-3 py-2 text-sm leading-relaxed"
                ></textarea>

                <div class="space-y-1">
                  <span class="block text-[11px] font-bold uppercase tracking-wider" style="color: var(--color-muted);">Key Corrections</span>
                  <ul id="grammarCorrectionsList" class="space-y-1 text-xs leading-relaxed"></ul>
                </div>
              </div>

              <!-- Choice 2: Improved / Polished Email -->
              <div class="p-3.5 rounded-xl border space-y-2.5" style="border-color: var(--color-border); background-color: var(--color-bg);">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <h4 class="text-xs sm:text-sm font-extrabold">Improved / Polished Email</h4>
                    <p class="text-[11px]" style="color: var(--color-muted);">Stronger, clearer &amp; ready to send</p>
                  </div>
                  <button
                    id="grammarCopyPolishedBtn"
                    type="button"
                    class="btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold min-h-[38px] shrink-0"
                  >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    <span>Copy</span>
                  </button>
                </div>

                <textarea
                  id="grammarPolishedOut"
                  rows="5"
                  class="app-input w-full px-3 py-2 text-sm leading-relaxed"
                ></textarea>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const rootEl = document.getElementById('aiGrammarRoot');
    const netDot = document.getElementById('grammarNetDot');
    const netLabel = document.getElementById('grammarNetLabel');
    const inputText = document.getElementById('grammarInputText');
    const inputStats = document.getElementById('grammarInputStats');
    const langSelect = document.getElementById('grammarLanguageSelect');
    const checkBtn = document.getElementById('grammarCheckBtn');
    const checkBtnText = document.getElementById('grammarCheckBtnText');
    const clearTopBtn = document.getElementById('grammarClearTopBtn');
    const loadingBox = document.getElementById('grammarLoadingBox');
    const loadingSub = document.getElementById('grammarLoadingSub');
    const errorBox = document.getElementById('grammarErrorBox');
    const errorTitle = document.getElementById('grammarErrorTitle');
    const errorText = document.getElementById('grammarErrorText');
    const resultSection = document.getElementById('grammarResultSection');
    const resultMeta = document.getElementById('grammarResultMeta');
    const sideBySideBtn = document.getElementById('grammarSideBySideBtn');
    const compareGrid = document.getElementById('grammarCompareGrid');
    const originalCard = document.getElementById('grammarOriginalCard');
    const originalPreview = document.getElementById('grammarOriginalPreview');
    const fixedOut = document.getElementById('grammarFixedOut');
    const correctionsList = document.getElementById('grammarCorrectionsList');
    const polishedOut = document.getElementById('grammarPolishedOut');
    const copyFixedBtn = document.getElementById('grammarCopyFixedBtn');
    const copyPolishedBtn = document.getElementById('grammarCopyPolishedBtn');
    const regenBtn = document.getElementById('grammarRegenBtn');
    const clearBtn = document.getElementById('grammarClearBtn');

    function updateStats() {
      const val = inputText.value;
      const trimmed = val.trim();
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      inputStats.textContent = `${words} ${words === 1 ? 'word' : 'words'} • ${val.length} chars`;
    }

    function syncToneButtons() {
      rootEl.querySelectorAll('.grammar-tone-btn').forEach((btn) => {
        const active = btn.getAttribute('data-grammar-tone') === selectedTone;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        if (active) {
          btn.style.backgroundColor = 'var(--color-primary)';
          btn.style.color = '#ffffff';
          btn.style.borderColor = 'var(--color-primary)';
        } else {
          btn.style.backgroundColor = 'var(--color-bg)';
          btn.style.color = 'var(--color-text)';
          btn.style.borderColor = 'var(--color-border)';
        }
      });
    }

    function syncSideBySideView() {
      sideBySideBtn.setAttribute('aria-pressed', sideBySideEnabled ? 'true' : 'false');
      sideBySideBtn.textContent = sideBySideEnabled ? 'Side-by-Side: On' : 'Side-by-Side: Off';
      if (sideBySideEnabled) {
        sideBySideBtn.style.backgroundColor = 'var(--color-primary)';
        sideBySideBtn.style.color = '#ffffff';
        sideBySideBtn.style.borderColor = 'var(--color-primary)';
        originalCard.classList.remove('hidden');
        compareGrid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3 items-start';
      } else {
        sideBySideBtn.style.backgroundColor = 'var(--color-bg)';
        sideBySideBtn.style.color = 'var(--color-text)';
        sideBySideBtn.style.borderColor = 'var(--color-border)';
        originalCard.classList.add('hidden');
        compareGrid.className = 'grid grid-cols-1 gap-3 items-start';
      }
    }

    function syncOnlineIndicator() {
      if (!document.body.contains(rootEl)) return false;
      const online = isOnlineForAi();
      if (online) {
        const ready = typeof hasAiBackendReady !== 'function' || hasAiBackendReady();
        netDot.className = ready
          ? 'w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500'
          : 'w-2.5 h-2.5 rounded-full shrink-0 bg-amber-500';
        netLabel.textContent = ready
          ? 'Online • Gemini AI Ready'
          : 'Online • Configure Web AI Endpoint / Key';
      } else {
        netDot.className = 'w-2.5 h-2.5 rounded-full shrink-0 bg-rose-500';
        netLabel.textContent = 'Offline • Internet Required for Grammar Checker';
      }
      return online;
    }

    function showError(title, message) {
      errorTitle.textContent = title || 'Unable to Check Text';
      errorText.textContent = message || 'An active internet connection is required to check grammar and spelling.';
      errorBox.classList.remove('hidden');
    }

    function hideError() {
      errorBox.classList.add('hidden');
      errorText.textContent = '';
    }

    function setLoading(loading, language) {
      isChecking = loading;
      checkBtn.disabled = loading;
      regenBtn.disabled = loading;
      checkBtnText.textContent = loading ? 'Checking...' : 'Check & Polish';
      if (loading) {
        loadingSub.textContent = `Checking ${language} grammar & preparing ${selectedTone.toLowerCase()} polished output...`;
        loadingBox.classList.remove('hidden');
      } else {
        loadingBox.classList.add('hidden');
      }
    }

    function renderCorrections(items) {
      if (!Array.isArray(items) || items.length === 0) {
        correctionsList.innerHTML = `
          <li class="px-2.5 py-1.5 rounded-lg border text-emerald-600 font-semibold" style="border-color: var(--color-border); background-color: var(--color-surface);">
            No spelling or grammar errors detected.
          </li>
        `;
        return;
      }
      correctionsList.innerHTML = items.map((item) => `
        <li class="flex items-start gap-2 px-2.5 py-1.5 rounded-lg border" style="border-color: var(--color-border); background-color: var(--color-surface);">
          <span class="font-bold shrink-0" style="color: var(--color-primary);">•</span>
          <span>${escapeHtml(item)}</span>
        </li>
      `).join('');
    }

    function clearAll() {
      if (isChecking) return;
      inputText.value = '';
      originalPreview.textContent = '';
      fixedOut.value = '';
      polishedOut.value = '';
      correctionsList.innerHTML = '';
      resultSection.classList.add('hidden');
      hideError();
      updateStats();
      inputText.focus();
      showToast('Cleared grammar checker.', 'info');
    }

    async function runCheck() {
      if (isChecking) return;
      const text = inputText.value.trim();
      const language = langSelect.value || 'English';

      hideError();

      if (!text) {
        showError('Input Required', 'Please enter a word, phrase, or email text to check.');
        inputText.focus();
        return;
      }

      if (!syncOnlineIndicator()) {
        showError(
          'Internet Connection Required',
          'An active internet connection is required to check grammar and spelling. Please connect to Wi-Fi or mobile data and try again.'
        );
        showToast('Internet connection required.', 'error');
        return;
      }

      setLoading(true, language);
      try {
        const result = await checkGrammarWithAi({
          text,
          language,
          tone: selectedTone
        });

        if (!document.body.contains(rootEl)) return;

        if (!result || !result.ok) {
          const errMsg = (result && result.error) || 'An active internet connection is required to check grammar and spelling.';
          if (result && result.configRequired) {
            showError('Web AI Configuration Needed', errMsg);
            showToast('Configure Web AI endpoint or key to use in browser.', 'info');
            return;
          }
          const isNetErr = !navigator.onLine || /internet|network|offline|connect|timeout|timed out/i.test(errMsg);
          showError(isNetErr ? 'Internet Connection Required' : 'Check Failed', errMsg);
          showToast(isNetErr ? 'Internet connection required.' : 'Could not check text.', 'error');
          return;
        }

        originalPreview.textContent = text;
        fixedOut.value = result.fixedText || text;
        polishedOut.value = result.polishedEmail || result.fixedText || text;
        renderCorrections(result.corrections);
        resultMeta.textContent = `${language} • ${selectedTone}`;
        resultSection.classList.remove('hidden');
        syncSideBySideView();
        showToast('Grammar check & polish complete.', 'success');
      } catch (err) {
        if (!document.body.contains(rootEl)) return;
        const msg = err && err.message ? err.message : 'An active internet connection is required to check grammar and spelling.';
        showError('Internet Connection Required', msg);
        showToast('Grammar check failed.', 'error');
      } finally {
        if (document.body.contains(rootEl)) {
          setLoading(false, language);
          syncOnlineIndicator();
        }
      }
    }

    inputText.addEventListener('input', updateStats);

    rootEl.querySelectorAll('.grammar-tone-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTone = btn.getAttribute('data-grammar-tone') || 'Professional';
        syncToneButtons();
      });
    });

    sideBySideBtn.addEventListener('click', () => {
      sideBySideEnabled = !sideBySideEnabled;
      syncSideBySideView();
    });

    checkBtn.addEventListener('click', runCheck);
    regenBtn.addEventListener('click', runCheck);
    clearTopBtn.addEventListener('click', clearAll);
    clearBtn.addEventListener('click', clearAll);

    copyFixedBtn.addEventListener('click', async () => {
      const val = fixedOut.value.trim();
      if (!val) {
        showToast('Nothing to copy.', 'error');
        return;
      }
      const ok = await copyTextToClipboard(val);
      showToast(ok ? 'Grammar-fixed text copied.' : 'Copy failed.', ok ? 'success' : 'error');
    });

    copyPolishedBtn.addEventListener('click', async () => {
      const val = polishedOut.value.trim();
      if (!val) {
        showToast('Nothing to copy.', 'error');
        return;
      }
      const ok = await copyTextToClipboard(val);
      showToast(ok ? 'Polished version copied.' : 'Copy failed.', ok ? 'success' : 'error');
    });

    const onNetUpdate = () => {
      if (!document.body.contains(rootEl)) {
        window.removeEventListener('online', onNetUpdate);
        window.removeEventListener('offline', onNetUpdate);
        window.removeEventListener('thronearz:network-change', onNetUpdate);
        window.removeEventListener('thronearz:web-ai-config-changed', onNetUpdate);
        return;
      }
      syncOnlineIndicator();
    };

    window.addEventListener('online', onNetUpdate);
    window.addEventListener('offline', onNetUpdate);
    window.addEventListener('thronearz:network-change', onNetUpdate);
    window.addEventListener('thronearz:web-ai-config-changed', onNetUpdate);

    updateStats();
    syncToneButtons();
    syncSideBySideView();
    syncOnlineIndicator();
  });
})();
