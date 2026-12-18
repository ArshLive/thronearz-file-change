(() => {
  const MODAL_ID = 'appUpdateModal';
  const CARD_ID = 'appUpdateCard';

  function resolvePortalMountTarget() {
    if (typeof document === 'undefined') return null;
    if (document.body) return document.body;
    if (document.documentElement) return document.documentElement;
    return null;
  }

  function applySafeAreaBackdropPadding(backdrop) {
    if (!backdrop || !backdrop.style) return;
    backdrop.style.padding = '16px';
    try {
      backdrop.style.paddingTop = 'max(16px, env(safe-area-inset-top, 16px))';
      backdrop.style.paddingRight = 'max(16px, env(safe-area-inset-right, 16px))';
      backdrop.style.paddingBottom = 'max(16px, env(safe-area-inset-bottom, 16px))';
      backdrop.style.paddingLeft = 'max(16px, env(safe-area-inset-left, 16px))';
    } catch {}
  }

  function buildUpdateNoticeModalElement() {
    const backdrop = document.createElement('div');
    backdrop.id = MODAL_ID;
    backdrop.className = 'app-update-overlay hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'appUpdateModalTitle');
    backdrop.setAttribute('aria-hidden', 'true');

    Object.assign(backdrop.style, {
      position: 'fixed',
      top: '0',
      right: '0',
      bottom: '0',
      left: '0',
      inset: '0',
      width: '100%',
      height: '100%',
      zIndex: '99999',
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px',
      backgroundColor: 'rgba(15, 23, 42, 0.72)',
      backdropFilter: 'blur(8px)',
      webkitBackdropFilter: 'blur(8px)',
      overflowY: 'auto',
      touchAction: 'none',
      boxSizing: 'border-box'
    });
    applySafeAreaBackdropPadding(backdrop);

    const card = document.createElement('div');
    card.id = CARD_ID;
    card.className = 'app-update-card';
    Object.assign(card.style, {
      position: 'relative',
      width: '100%',
      maxWidth: '420px',
      minHeight: '420px',
      maxHeight: '85vh',
      height: 'auto',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      overflow: 'hidden',
      borderRadius: '20px',
      padding: '20px',
      flexShrink: '0',
      boxSizing: 'border-box',
      gap: '14px',
      margin: 'auto',
      backgroundColor: 'var(--color-surface, #ffffff)',
      color: 'var(--color-text, #0f172a)',
      border: '1px solid var(--color-border, #e2e8f0)',
      boxShadow: '0 24px 54px -12px rgba(0, 0, 0, 0.55)'
    });
    try {
      card.style.maxHeight = '85dvh';
    } catch {}

    // Header (non-shrinking)
    const header = document.createElement('div');
    header.id = 'appUpdateModalHeader';
    header.className = 'app-update-modal-header';
    Object.assign(header.style, {
      flex: '0 0 auto',
      flexShrink: '0',
      display: 'flex',
      alignItems: 'flex-start',
      gap: '12px',
      width: '100%',
      boxSizing: 'border-box'
    });

    const iconWrap = document.createElement('div');
    iconWrap.id = 'appUpdateIconWrap';
    iconWrap.className = 'badge-accent';
    Object.assign(iconWrap.style, {
      width: '48px',
      height: '48px',
      minWidth: '48px',
      borderRadius: '14px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: '0'
    });
    iconWrap.innerHTML =
      '<svg width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />' +
      '</svg>';

    const headerTextWrap = document.createElement('div');
    Object.assign(headerTextWrap.style, {
      flex: '1 1 auto',
      minWidth: '0',
      display: 'flex',
      flexDirection: 'column',
      gap: '6px'
    });

    const badgesRow = document.createElement('div');
    Object.assign(badgesRow.style, {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: '6px'
    });

    const typeBadge = document.createElement('span');
    typeBadge.id = 'appUpdateTypeBadge';
    typeBadge.className = 'badge-accent';
    typeBadge.textContent = 'Update Available';
    Object.assign(typeBadge.style, {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '3px 10px',
      borderRadius: '9999px',
      fontSize: '10px',
      fontWeight: '800',
      letterSpacing: '0.05em',
      textTransform: 'uppercase',
      lineHeight: '1.3'
    });

    const verPairBadge = document.createElement('span');
    verPairBadge.id = 'appUpdateVersionPairBadge';
    verPairBadge.className = 'badge-secondary';
    verPairBadge.textContent = 'v1.1.0 → v1.2.0';
    Object.assign(verPairBadge.style, {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '3px 9px',
      borderRadius: '9999px',
      fontSize: '10px',
      fontWeight: '700',
      lineHeight: '1.3'
    });

    badgesRow.appendChild(typeBadge);
    badgesRow.appendChild(verPairBadge);

    const titleEl = document.createElement('h2');
    titleEl.id = 'appUpdateModalTitle';
    titleEl.textContent = 'New Update Available';
    Object.assign(titleEl.style, {
      margin: '0',
      fontSize: '18px',
      fontWeight: '800',
      lineHeight: '1.3',
      color: 'var(--color-text, #0f172a)',
      wordBreak: 'break-word'
    });

    headerTextWrap.appendChild(badgesRow);
    headerTextWrap.appendChild(titleEl);
    header.appendChild(iconWrap);
    header.appendChild(headerTextWrap);

    // Middle scrollable body container (guaranteed readable height, never collapsed)
    const body = document.createElement('div');
    body.id = 'appUpdateModalBody';
    body.className = 'app-update-modal-body';
    Object.assign(body.style, {
      flex: '1 1 auto',
      overflowY: 'auto',
      minHeight: '120px',
      display: 'flex',
      flexDirection: 'column',
      gap: '12px',
      padding: '4px 0',
      touchAction: 'pan-y',
      webkitOverflowScrolling: 'touch',
      boxSizing: 'border-box'
    });

    const notesEl = document.createElement('p');
    notesEl.id = 'appUpdateModalNotes';
    notesEl.textContent = 'A newer version of ThroneArz File Change is ready with new tools, fixes, and security improvements.';
    Object.assign(notesEl.style, {
      margin: '0',
      fontSize: '14px',
      lineHeight: '1.6',
      color: 'var(--color-muted, #64748b)',
      whiteSpace: 'pre-line',
      wordBreak: 'break-word',
      flexShrink: '0'
    });

    const countdownBox = document.createElement('div');
    countdownBox.id = 'appUpdateCountdownBox';
    Object.assign(countdownBox.style, {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      padding: '11px 14px',
      borderRadius: '12px',
      border: '1px solid var(--color-border, #e2e8f0)',
      backgroundColor: 'var(--color-bg, #f8fafc)',
      fontSize: '12.5px',
      fontWeight: '700',
      lineHeight: '1.4',
      flexShrink: '0',
      boxSizing: 'border-box'
    });
    countdownBox.innerHTML =
      '<svg width="16" height="16" style="width:16px;height:16px;flex-shrink:0;" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />' +
      '</svg>';

    const countdownText = document.createElement('span');
    countdownText.id = 'appUpdateCountdownText';
    countdownText.textContent = '5 days left to update before app lock';
    countdownBox.appendChild(countdownText);

    const progressBox = document.createElement('div');
    progressBox.id = 'appUpdateProgressBox';
    progressBox.className = 'hidden';
    Object.assign(progressBox.style, {
      display: 'none',
      flexDirection: 'column',
      gap: '8px',
      padding: '12px 14px',
      borderRadius: '12px',
      border: '1px solid var(--color-border, #e2e8f0)',
      backgroundColor: 'var(--color-bg, #f8fafc)',
      flexShrink: '0',
      boxSizing: 'border-box'
    });

    const progressTopRow = document.createElement('div');
    Object.assign(progressTopRow.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '8px'
    });

    const progressLeft = document.createElement('div');
    Object.assign(progressLeft.style, {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      minWidth: '0',
      flex: '1 1 auto'
    });

    const progressSpinner = document.createElement('span');
    progressSpinner.id = 'appUpdateProgressSpinner';
    progressSpinner.className = 'hidden update-spinner';
    progressSpinner.setAttribute('aria-hidden', 'true');
    progressSpinner.style.display = 'none';

    const progressStatus = document.createElement('span');
    progressStatus.id = 'appUpdateProgressStatus';
    progressStatus.textContent = 'Downloading update...';
    Object.assign(progressStatus.style, {
      fontSize: '12px',
      fontWeight: '700',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    });

    progressLeft.appendChild(progressSpinner);
    progressLeft.appendChild(progressStatus);

    const progressPercent = document.createElement('span');
    progressPercent.id = 'appUpdateProgressPercent';
    Object.assign(progressPercent.style, {
      fontSize: '12px',
      fontWeight: '800',
      flexShrink: '0',
      fontVariantNumeric: 'tabular-nums',
      color: 'var(--color-primary, #4f46e5)'
    });

    progressTopRow.appendChild(progressLeft);
    progressTopRow.appendChild(progressPercent);

    const progressTrack = document.createElement('div');
    progressTrack.id = 'appUpdateProgressTrack';
    progressTrack.className = 'update-progress-track';

    const progressFill = document.createElement('div');
    progressFill.id = 'appUpdateProgressFill';
    progressFill.className = 'update-progress-fill';
    progressTrack.appendChild(progressFill);

    const progressHint = document.createElement('p');
    progressHint.id = 'appUpdateProgressHint';
    progressHint.className = 'hidden';
    Object.assign(progressHint.style, {
      margin: '0',
      display: 'none',
      fontSize: '11.5px',
      lineHeight: '1.5',
      color: 'var(--color-muted, #64748b)'
    });

    const errorActions = document.createElement('div');
    errorActions.id = 'appUpdateErrorActions';
    errorActions.className = 'hidden';
    Object.assign(errorActions.style, {
      display: 'none',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '8px',
      paddingTop: '4px'
    });

    const retryBtn = document.createElement('button');
    retryBtn.id = 'appUpdateRetryBtn';
    retryBtn.type = 'button';
    retryBtn.className = 'btn-primary';
    retryBtn.textContent = 'Retry';
    Object.assign(retryBtn.style, {
      flex: '1 1 0%',
      minHeight: '44px',
      padding: '8px 12px',
      borderRadius: '12px',
      border: 'none',
      backgroundColor: 'var(--color-primary, #4f46e5)',
      color: '#ffffff',
      fontSize: '12px',
      fontWeight: '700',
      cursor: 'pointer'
    });

    const fallbackSiteLink = document.createElement('a');
    fallbackSiteLink.id = 'appUpdateFallbackSiteLink';
    fallbackSiteLink.href = 'https://convert.unaux.com/';
    fallbackSiteLink.target = '_blank';
    fallbackSiteLink.rel = 'noopener noreferrer';
    fallbackSiteLink.textContent = 'Open Official Site';
    Object.assign(fallbackSiteLink.style, {
      flex: '1 1 0%',
      minHeight: '44px',
      padding: '8px 12px',
      borderRadius: '12px',
      border: '1px solid var(--color-border, #e2e8f0)',
      color: 'var(--color-text, #0f172a)',
      fontSize: '12px',
      fontWeight: '700',
      textDecoration: 'none',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box'
    });

    errorActions.appendChild(retryBtn);
    errorActions.appendChild(fallbackSiteLink);

    progressBox.appendChild(progressTopRow);
    progressBox.appendChild(progressTrack);
    progressBox.appendChild(progressHint);
    progressBox.appendChild(errorActions);

    body.appendChild(notesEl);
    body.appendChild(countdownBox);
    body.appendChild(progressBox);

    // Footer (non-shrinking, side-by-side purple buttons + conditional close button)
    const footer = document.createElement('div');
    footer.id = 'appUpdateModalFooter';
    footer.className = 'app-update-modal-footer';
    Object.assign(footer.style, {
      flex: '0 0 auto',
      flexShrink: '0',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
      paddingTop: '4px',
      width: '100%',
      boxSizing: 'border-box'
    });

    const actionsRow = document.createElement('div');
    actionsRow.className = 'app-update-actions-row';
    Object.assign(actionsRow.style, {
      display: 'grid',
      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
      gap: '12px',
      width: '100%'
    });

    const primaryActionStyle = {
      width: '100%',
      minHeight: '48px',
      padding: '12px 14px',
      borderRadius: '12px',
      border: 'none',
      backgroundColor: 'var(--color-primary, #4f46e5)',
      color: '#ffffff',
      fontSize: '14px',
      fontWeight: '700',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px',
      textDecoration: 'none',
      cursor: 'pointer',
      boxSizing: 'border-box'
    };

    const directBtn = document.createElement('button');
    directBtn.id = 'appUpdateDirectBtn';
    directBtn.type = 'button';
    directBtn.className = 'btn-primary';
    Object.assign(directBtn.style, primaryActionStyle);

    const directSpinner = document.createElement('span');
    directSpinner.id = 'appUpdateDirectBtnSpinner';
    directSpinner.className = 'hidden update-spinner update-spinner-light';
    directSpinner.setAttribute('aria-hidden', 'true');
    directSpinner.style.display = 'none';

    const directIconWrap = document.createElement('span');
    directIconWrap.id = 'appUpdateDirectBtnIcon';
    Object.assign(directIconWrap.style, {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: '0'
    });
    directIconWrap.innerHTML =
      '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />' +
      '</svg>';

    const directLabel = document.createElement('span');
    directLabel.id = 'appUpdateDirectBtnLabel';
    directLabel.textContent = 'Update';

    directBtn.appendChild(directSpinner);
    directBtn.appendChild(directIconWrap);
    directBtn.appendChild(directLabel);

    const officialBtn = document.createElement('a');
    officialBtn.id = 'appUpdateOfficialBtn';
    officialBtn.href = 'https://convert.unaux.com/';
    officialBtn.target = '_blank';
    officialBtn.rel = 'noopener noreferrer';
    officialBtn.setAttribute('aria-label', 'Download from Official Site');
    officialBtn.className = 'btn-primary';
    Object.assign(officialBtn.style, primaryActionStyle);
    officialBtn.innerHTML =
      '<svg width="16" height="16" style="flex-shrink:0;" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-4.5-6H21m0 0v7.5m0-7.5l-9 9" />' +
      '</svg>' +
      '<span>Download</span>';

    actionsRow.appendChild(directBtn);
    actionsRow.appendChild(officialBtn);

    const closeBtn = document.createElement('button');
    closeBtn.id = 'appUpdateCloseBtn';
    closeBtn.type = 'button';
    closeBtn.textContent = 'Remind Me Later / Close';
    Object.assign(closeBtn.style, {
      width: '100%',
      minHeight: '48px',
      padding: '10px 16px',
      borderRadius: '12px',
      border: '1px solid var(--color-border, #e2e8f0)',
      backgroundColor: 'transparent',
      color: 'var(--color-muted, #64748b)',
      fontSize: '13px',
      fontWeight: '700',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      boxSizing: 'border-box'
    });

    footer.appendChild(actionsRow);
    footer.appendChild(closeBtn);

    card.appendChild(header);
    card.appendChild(body);
    card.appendChild(footer);
    backdrop.appendChild(card);

    return backdrop;
  }

  function createPortalToBody(element) {
    const target = resolvePortalMountTarget();
    if (!target || !element) return element;
    if (element.parentNode !== target) {
      target.appendChild(element);
    }
    return element;
  }

  function ensureMounted() {
    if (typeof document === 'undefined') return null;
    const target = resolvePortalMountTarget();
    if (!target) return null;

    let modal = document.getElementById(MODAL_ID);
    const hasPortalStructure = modal && document.getElementById(CARD_ID) && document.getElementById('appUpdateModalBody');
    if (!hasPortalStructure) {
      if (modal && modal.parentNode) {
        modal.parentNode.removeChild(modal);
      }
      modal = buildUpdateNoticeModalElement();
    }
    return createPortalToBody(modal);
  }

  window.UpdateNoticeModalPortal = {
    MODAL_ID,
    CARD_ID,
    ensureMounted,
    createPortalToBody
  };
})();
