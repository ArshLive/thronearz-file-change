(() => {
  const {
    registerTool,
    showToast,
    isOnlineForAi,
    hasAiBackendReady,
    generateAiEmail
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

  const LENGTH_OPTIONS = [
    { value: 'Short', label: 'Short', hint: '~60–110 words' },
    { value: 'Medium', label: 'Medium', hint: '~130–220 words' },
    { value: 'Long', label: 'Long', hint: '~260–400 words' }
  ];

  const TONE_OPTIONS = [
    { value: 'Professional', label: 'Professional' },
    { value: 'Formal', label: 'Formal' },
    { value: 'Polite', label: 'Polite' },
    { value: 'Direct', label: 'Direct' }
  ];

  const QUICK_PROMPTS = [
    {
      label: 'Leave Request',
      text: 'Request 2 days of casual leave next Thursday and Friday due to a family function. Mention all pending tasks will be handed over before leaving.'
    },
    {
      label: 'Job Follow-Up',
      text: 'Follow up politely with the hiring manager 5 days after completing the final interview for the Software Engineer role and reiterate strong interest.'
    },
    {
      label: 'Client Update',
      text: 'Share weekly project progress with the client: UI design and testing are complete, deployment is scheduled for Friday, ask for sign-off.'
    },
    {
      label: 'Meeting Invite',
      text: 'Invite the team for a 30-minute project kickoff call tomorrow at 11 AM to review milestones, deliverables, and roles.'
    }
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

  registerTool('ai-email-writer', (container) => {
    let selectedLength = 'Medium';
    let selectedTone = 'Professional';
    let isGenerating = false;

    container.innerHTML = `
      <div id="aiEmailWriterRoot" class="space-y-5">
        <!-- Online Requirement Status Banner -->
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="flex items-center gap-2 min-w-0">
            <span id="aiEmailNetDot" class="w-2.5 h-2.5 rounded-full shrink-0 bg-emerald-500"></span>
            <span id="aiEmailNetLabel" class="text-xs font-bold">Online • Gemini AI Ready</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-accent">Online Required</span>
        </div>

        <!-- Topic / Context Input -->
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <label for="aiEmailTopic" class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">
              Email Topic &amp; Details
            </label>
            <span class="text-[11px]" style="color: var(--color-muted);">Include recipient, goal &amp; key points</span>
          </div>
          <textarea
            id="aiEmailTopic"
            rows="4"
            placeholder="Describe what the email is about (e.g., asking manager for 2 days leave, following up with a client on invoice #104, requesting internship feedback)..."
            class="app-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
          ></textarea>
          <div class="flex flex-wrap gap-1.5 pt-0.5">
            ${QUICK_PROMPTS.map((q, idx) => `
              <button
                type="button"
                data-quick-prompt="${idx}"
                class="px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition hover:opacity-85"
                style="border-color: var(--color-border); background-color: var(--color-bg); color: var(--color-muted);"
              >+ ${q.label}</button>
            `).join('')}
          </div>
        </div>

        <!-- Length & Tone Selectors -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="space-y-2">
            <label class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Length</label>
            <div class="grid grid-cols-3 gap-2" role="group" aria-label="Email length">
              ${LENGTH_OPTIONS.map((opt) => `
                <button
                  type="button"
                  data-email-length="${opt.value}"
                  class="ai-email-length-btn px-2.5 py-2.5 rounded-xl border text-center transition min-h-[48px]"
                  style="border-color: var(--color-border);"
                >
                  <div class="text-xs font-bold">${opt.label}</div>
                  <div class="text-[10px] opacity-80">${opt.hint}</div>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="space-y-2">
            <label class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Tone</label>
            <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-2" role="group" aria-label="Email tone">
              ${TONE_OPTIONS.map((opt) => `
                <button
                  type="button"
                  data-email-tone="${opt.value}"
                  class="ai-email-tone-btn px-3 py-2.5 rounded-xl border text-xs font-bold transition min-h-[44px]"
                  style="border-color: var(--color-border);"
                >${opt.label}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <!-- Language Selector -->
        <div class="space-y-2">
          <label for="aiEmailLanguage" class="block text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">
            Language
          </label>
          <select id="aiEmailLanguage" class="app-input w-full px-3.5 py-2.5 text-sm font-medium min-h-[48px]">
            ${LANGUAGES.map((lang) => `<option value="${lang.value}">${lang.label}</option>`).join('')}
          </select>
        </div>

        <!-- Primary Action Row -->
        <div class="flex flex-wrap items-center gap-2.5">
          <button
            id="aiEmailGenerateBtn"
            type="button"
            class="btn-primary flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold min-h-[48px]"
          >
            <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
            </svg>
            <span id="aiEmailGenerateBtnText">Generate Email</span>
          </button>

          <button
            id="aiEmailClearTopBtn"
            type="button"
            class="px-4 py-3 rounded-xl border text-xs sm:text-sm font-bold min-h-[48px] transition hover:opacity-85"
            style="border-color: var(--color-border); background-color: var(--color-bg); color: var(--color-text);"
          >
            Clear
          </button>
        </div>

        <!-- Loading State -->
        <div id="aiEmailLoadingBox" class="hidden p-4 rounded-xl border flex items-center gap-3" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <svg class="w-5 h-5 animate-spin shrink-0" style="color: var(--color-primary);" fill="none" viewBox="0 0 24 24" aria-hidden="true">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          <div class="min-w-0">
            <p class="text-sm font-bold">Writing your email with Gemini AI...</p>
            <p id="aiEmailLoadingSub" class="text-xs" style="color: var(--color-muted);">Crafting Subject &amp; Body in your selected tone and language.</p>
          </div>
        </div>

        <!-- Error / Offline State -->
        <div id="aiEmailErrorBox" class="hidden p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-500 flex items-start gap-2.5" role="alert">
          <svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
          </svg>
          <div class="min-w-0 space-y-1">
            <p id="aiEmailErrorTitle" class="text-xs sm:text-sm font-extrabold">Unable to Generate Email</p>
            <p id="aiEmailErrorText" class="text-xs leading-relaxed"></p>
          </div>
        </div>

        <!-- Generated Email Output -->
        <div id="aiEmailOutputCard" class="hidden p-4 sm:p-5 rounded-xl border space-y-4 animate-panel" style="border-color: var(--color-border); background-color: var(--color-bg);">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b" style="border-color: var(--color-border);">
            <span class="text-xs font-bold uppercase tracking-wider" style="color: var(--color-muted);">Generated Email</span>
            <span id="aiEmailOutputMeta" class="px-2.5 py-0.5 rounded-full text-[11px] font-bold badge-accent"></span>
          </div>

          <div class="space-y-1.5">
            <label for="aiEmailSubjectOut" class="block text-xs font-bold">Subject</label>
            <input
              id="aiEmailSubjectOut"
              type="text"
              class="app-input w-full px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div class="space-y-1.5">
            <label for="aiEmailBodyOut" class="block text-xs font-bold">Email Body</label>
            <textarea
              id="aiEmailBodyOut"
              rows="9"
              class="app-input w-full px-3.5 py-2.5 text-sm leading-relaxed"
            ></textarea>
          </div>

          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button
              id="aiEmailCopyBtn"
              type="button"
              class="btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm font-bold min-h-[44px]"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>Copy</span>
            </button>

            <button
              id="aiEmailRegenerateBtn"
              type="button"
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold min-h-[44px] transition hover:opacity-85"
              style="border-color: var(--color-border); background-color: var(--color-surface); color: var(--color-text);"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              <span>Regenerate</span>
            </button>

            <button
              id="aiEmailClearBtn"
              type="button"
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold text-rose-500 min-h-[44px] transition hover:bg-rose-500/10"
              style="border-color: var(--color-border); background-color: var(--color-surface);"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    `;

    const rootEl = document.getElementById('aiEmailWriterRoot');
    const netDot = document.getElementById('aiEmailNetDot');
    const netLabel = document.getElementById('aiEmailNetLabel');
    const topicInput = document.getElementById('aiEmailTopic');
    const langSelect = document.getElementById('aiEmailLanguage');
    const generateBtn = document.getElementById('aiEmailGenerateBtn');
    const generateBtnText = document.getElementById('aiEmailGenerateBtnText');
    const clearTopBtn = document.getElementById('aiEmailClearTopBtn');
    const loadingBox = document.getElementById('aiEmailLoadingBox');
    const loadingSub = document.getElementById('aiEmailLoadingSub');
    const errorBox = document.getElementById('aiEmailErrorBox');
    const errorTitle = document.getElementById('aiEmailErrorTitle');
    const errorText = document.getElementById('aiEmailErrorText');
    const outputCard = document.getElementById('aiEmailOutputCard');
    const outputMeta = document.getElementById('aiEmailOutputMeta');
    const subjectOut = document.getElementById('aiEmailSubjectOut');
    const bodyOut = document.getElementById('aiEmailBodyOut');
    const copyBtn = document.getElementById('aiEmailCopyBtn');
    const regenBtn = document.getElementById('aiEmailRegenerateBtn');
    const clearOutBtn = document.getElementById('aiEmailClearBtn');

    function syncSegmentedButtons() {
      rootEl.querySelectorAll('.ai-email-length-btn').forEach((btn) => {
        const active = btn.getAttribute('data-email-length') === selectedLength;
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

      rootEl.querySelectorAll('.ai-email-tone-btn').forEach((btn) => {
        const active = btn.getAttribute('data-email-tone') === selectedTone;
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
        netLabel.textContent = 'Offline • Internet Required for AI Email Writer';
      }
      return online;
    }

    function showAiError(title, message) {
      errorTitle.textContent = title || 'Unable to Generate Email';
      errorText.textContent = message || 'An active internet connection is required to generate emails.';
      errorBox.classList.remove('hidden');
    }

    function hideAiError() {
      errorBox.classList.add('hidden');
      errorText.textContent = '';
    }

    function setLoadingState(loading, language) {
      isGenerating = loading;
      generateBtn.disabled = loading;
      regenBtn.disabled = loading;
      generateBtnText.textContent = loading ? 'Generating...' : 'Generate Email';
      if (loading) {
        loadingSub.textContent = `Drafting a ${selectedLength.toLowerCase()} ${selectedTone.toLowerCase()} email in ${language}...`;
        loadingBox.classList.remove('hidden');
      } else {
        loadingBox.classList.add('hidden');
      }
    }

    function clearAll() {
      if (isGenerating) return;
      topicInput.value = '';
      subjectOut.value = '';
      bodyOut.value = '';
      outputCard.classList.add('hidden');
      hideAiError();
      topicInput.focus();
      showToast('Email fields cleared.', 'info');
    }

    async function runEmailGeneration() {
      if (isGenerating) return;
      const topic = topicInput.value.trim();
      const language = langSelect.value || 'English';

      hideAiError();

      if (!topic) {
        showAiError('Topic Required', 'Please enter what the email is about before generating.');
        topicInput.focus();
        return;
      }

      if (!syncOnlineIndicator()) {
        showAiError(
          'Internet Connection Required',
          'An active internet connection is required to generate emails. Please connect to Wi-Fi or mobile data and try again.'
        );
        showToast('Internet connection required for AI Email Writer.', 'error');
        return;
      }

      setLoadingState(true, language);
      try {
        const result = await generateAiEmail({
          topic,
          length: selectedLength,
          tone: selectedTone,
          language
        });

        if (!document.body.contains(rootEl)) return;

        if (!result || !result.ok) {
          const errMsg = (result && result.error) || 'An active internet connection is required to generate emails.';
          if (result && result.configRequired) {
            showAiError('Web AI Configuration Needed', errMsg);
            showToast('Configure Web AI endpoint or key to use in browser.', 'info');
            return;
          }
          const isNetErr = !navigator.onLine || /internet|network|offline|connect|timeout|timed out/i.test(errMsg);
          showAiError(
            isNetErr ? 'Internet Connection Required' : 'Generation Failed',
            errMsg
          );
          showToast(isNetErr ? 'Internet connection required.' : 'Could not generate email.', 'error');
          return;
        }

        subjectOut.value = result.subject || '';
        bodyOut.value = result.body || '';
        outputMeta.textContent = `${language} • ${selectedTone} • ${selectedLength}`;
        outputCard.classList.remove('hidden');
        showToast('Email generated successfully.', 'success');
      } catch (err) {
        if (!document.body.contains(rootEl)) return;
        const msg = err && err.message ? err.message : 'An active internet connection is required to generate emails.';
        showAiError('Internet Connection Required', msg);
        showToast('Failed to generate email.', 'error');
      } finally {
        if (document.body.contains(rootEl)) {
          setLoadingState(false, language);
          syncOnlineIndicator();
        }
      }
    }

    rootEl.querySelectorAll('.ai-email-length-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedLength = btn.getAttribute('data-email-length') || 'Medium';
        syncSegmentedButtons();
      });
    });

    rootEl.querySelectorAll('.ai-email-tone-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTone = btn.getAttribute('data-email-tone') || 'Professional';
        syncSegmentedButtons();
      });
    });

    rootEl.querySelectorAll('[data-quick-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-quick-prompt'));
        const item = QUICK_PROMPTS[idx];
        if (item) {
          topicInput.value = item.text;
          hideAiError();
          topicInput.focus();
        }
      });
    });

    generateBtn.addEventListener('click', runEmailGeneration);
    regenBtn.addEventListener('click', runEmailGeneration);
    clearTopBtn.addEventListener('click', clearAll);
    clearOutBtn.addEventListener('click', clearAll);

    copyBtn.addEventListener('click', async () => {
      const subject = subjectOut.value.trim();
      const body = bodyOut.value.trim();
      if (!subject && !body) {
        showToast('Nothing to copy yet.', 'error');
        return;
      }
      const fullEmail = subject ? `Subject: ${subject}\n\n${body}` : body;
      const copied = await copyTextToClipboard(fullEmail);
      showToast(copied ? 'Email copied to clipboard.' : 'Could not copy to clipboard.', copied ? 'success' : 'error');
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

    syncSegmentedButtons();
    syncOnlineIndicator();
  });
})();
