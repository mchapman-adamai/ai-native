/* ============================================
   Multi-Org Login Prototype — App Logic
   ============================================ */

// ---- Mock data ----

const USERS = {
  'martin@adam.ai': {
    password: 'password',
    orgs: [
      {
        id: 'apple',
        name: 'Apple',
        label: 'Cupertino, CA',
        color: '#1D1D1F',
        initial: 'A',
        security: ['mfa'],
      },
      {
        id: 'hsbc',
        name: 'HSBC',
        label: 'London, UK',
        color: '#DB0011',
        initial: 'H',
        security: [],
      },
      {
        id: 'acme',
        name: 'Acme Corp',
        label: 'New York, NY',
        color: '#2563EB',
        initial: 'AC',
        security: ['sso'],
      },
      {
        id: 'adcb',
        name: 'Abu Dhabi Commercial Bank',
        label: 'Abu Dhabi, UAE',
        color: '#00594F',
        initial: 'AD',
        security: [],
        deviceRegistration: 'manual',
      },
    ],
  },
  'single@adam.ai': {
    password: 'password',
    orgs: [
      {
        id: 'globex',
        name: 'Globex Corporation',
        label: 'Springfield',
        color: '#7C3AED',
        initial: 'G',
        security: [],
      },
    ],
  },
  'new@adam.ai': {
    password: 'password',
    orgs: [],
  },
};

// Custom URL environments are isolated — they have their own org
const CUSTOM_URL_ORG = {
  id: 'meta-custom',
  name: 'Meta',
  label: 'Custom environment',
  color: '#0668E1',
  initial: 'M',
  security: [],
};

const VALID_MFA = '123456';

// ---- State ----

let state = {
  currentScreen: 'platform',
  mode: null, // 'web' or 'ipad'
  email: null,
  user: null,
  selectedOrg: null,
  failedAttempts: 0,
  // iPad-specific
  ipadAccounts: [], // { org, region, email, customUrl?, signedIn, pendingApproval? }
  ipadEditing: false,
  ipadAddContext: null, // { region, email, user, type:'region'|'custom', customUrl? }
  ipadSelectedTile: null,
  ipadTileAuth: false, // true when signing into a tile (for MFA/SSO back nav)
};

// ---- Screen management ----

function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.remove('active');
  });
  const target = document.getElementById('screen-' + id);
  if (target) {
    target.classList.add('active');
    // Re-trigger animation
    target.style.animation = 'none';
    target.offsetHeight; // force reflow
    target.style.animation = '';
  }
  state.currentScreen = id;
}

// ---- S0: Login ----

const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');

loginForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loginError.hidden = true;

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  // Check locked
  if (state.failedAttempts >= 5) {
    showError(loginError, 'Account temporarily locked. Try again later.');
    return;
  }

  const user = USERS[email];

  if (!user || user.password !== password) {
    state.failedAttempts++;
    if (state.failedAttempts >= 5) {
      showError(loginError, 'Account temporarily locked. Try again later.');
    } else {
      showError(loginError, 'Email or password is incorrect.');
    }
    return;
  }

  // Success
  state.failedAttempts = 0;
  state.email = email;
  state.user = user;

  if (user.orgs.length === 0) {
    showScreen('no-org');
  } else if (user.orgs.length === 1) {
    showAutoRoute(user.orgs[0]);
  } else {
    showChooser();
  }
});

// Demo hint clicks
document.querySelectorAll('.demo-hint').forEach((hint) => {
  hint.addEventListener('click', () => {
    emailInput.value = hint.dataset.email;
    passwordInput.value = 'password';
    passwordInput.focus();
  });
});

// ---- S1: Org chooser ----

function showChooser() {
  document.getElementById('chooser-email').textContent = state.email;
  renderOrgList(state.user.orgs);

  const searchBox = document.getElementById('search-box');
  searchBox.hidden = state.user.orgs.length < 5;

  showScreen('chooser');
}

function renderOrgList(orgs) {
  const list = document.getElementById('org-list');
  list.innerHTML = '';

  orgs.forEach((org) => {
    const card = document.createElement('div');
    card.className = 'org-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');

    let badgesHTML = '';
    if (org.security.includes('mfa')) {
      badgesHTML += `
        <span class="badge badge--mfa">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clip-rule="evenodd"/></svg>
          MFA required
        </span>`;
    }
    if (org.security.includes('sso')) {
      badgesHTML += `
        <span class="badge badge--sso">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M8 7a5 5 0 113.61 4.804l-1.903 1.903A1 1 0 019 14H8v1a1 1 0 01-1 1H6v1a1 1 0 01-1 1H3a1 1 0 01-1-1v-1.586a1 1 0 01.293-.707l5.964-5.964A5.002 5.002 0 018 7zm5-3a.75.75 0 000 1.5A1.5 1.5 0 0114.5 7 .75.75 0 0016 7a3 3 0 00-3-3z" clip-rule="evenodd"/></svg>
          SSO
        </span>`;
    }

    card.innerHTML = `
      <div class="org-card__icon" style="background:${org.color}">${org.initial}</div>
      <div class="org-card__info">
        <div class="org-card__name">${org.name}</div>
        <div class="org-card__label">${org.label}</div>
      </div>
      <div class="org-card__badges">${badgesHTML}</div>
      <div class="org-card__arrow">
        <svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18"><path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clip-rule="evenodd"/></svg>
      </div>
    `;

    card.addEventListener('click', () => selectOrg(org));
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectOrg(org);
      }
    });

    list.appendChild(card);
  });
}

// Org search
const orgSearchInput = document.getElementById('org-search');
if (orgSearchInput) {
  orgSearchInput.addEventListener('input', () => {
    const query = orgSearchInput.value.toLowerCase();
    const filtered = state.user.orgs.filter(
      (o) =>
        o.name.toLowerCase().includes(query) ||
        o.label.toLowerCase().includes(query)
    );
    renderOrgList(filtered);
  });
}

function selectOrg(org) {
  state.selectedOrg = org;

  if (org.security.includes('mfa')) {
    showMFA(org);
  } else if (org.security.includes('sso')) {
    showSSO(org);
  } else {
    enterOrg(org);
  }
}

// ---- S1b: Auto-route ----

function showAutoRoute(org) {
  state.selectedOrg = org;
  document.getElementById('autoroute-org').textContent = org.name;
  showScreen('autoroute');

  setTimeout(() => {
    enterOrg(org);
  }, 1500);
}

// ---- S1c: No-org ----

document.getElementById('noorg-signout').addEventListener('click', (e) => {
  e.preventDefault();
  signOut();
});

// ---- S2a: MFA ----

const mfaForm = document.getElementById('mfa-form');
const mfaError = document.getElementById('mfa-error');
const mfaCodeInput = document.getElementById('mfa-code');

function showMFA(org) {
  document.getElementById('mfa-org-name').textContent = org.name;
  document.getElementById('mfa-back').textContent =
    state.ipadTileAuth ? 'Back to accounts' : 'Back to organizations';
  mfaCodeInput.value = '';
  mfaError.hidden = true;
  showScreen('mfa');
  setTimeout(() => mfaCodeInput.focus(), 300);
}

mfaForm.addEventListener('submit', (e) => {
  e.preventDefault();
  mfaError.hidden = true;

  const code = mfaCodeInput.value.trim();

  if (code.length !== 6) {
    showError(mfaError, 'Please enter a 6-digit code.');
    return;
  }

  if (code !== VALID_MFA) {
    showError(mfaError, 'Invalid verification code. Please try again.');
    return;
  }

  // Mark iPad tile as signed in if applicable
  if (state.ipadTileAuth) {
    markTileSignedIn();
  }

  enterOrg(state.selectedOrg);
});

document.getElementById('mfa-back').addEventListener('click', (e) => {
  e.preventDefault();
  if (state.ipadTileAuth) {
    state.ipadTileAuth = false;
    showIPadHome();
  } else {
    showChooser();
  }
});

// ---- S2b: SSO ----

const ssoLoading = document.getElementById('sso-loading');
const ssoActions = document.getElementById('sso-actions');
const ssoError = document.getElementById('sso-error');

function showSSO(org) {
  document.getElementById('sso-org-name').textContent = org.name;
  document.getElementById('sso-back').textContent =
    state.ipadTileAuth ? 'Back to accounts' : 'Back to organizations';
  ssoLoading.hidden = true;
  ssoActions.hidden = false;
  ssoError.hidden = true;
  showScreen('sso');
}

document.getElementById('sso-continue').addEventListener('click', () => {
  ssoActions.hidden = true;
  ssoLoading.hidden = false;
  ssoError.hidden = true;

  // Simulate SSO redirect
  setTimeout(() => {
    ssoLoading.hidden = true;

    // Mark iPad tile as signed in if applicable
    if (state.ipadTileAuth) {
      markTileSignedIn();
    }

    enterOrg(state.selectedOrg);
  }, 2000);
});

document.getElementById('sso-back').addEventListener('click', (e) => {
  e.preventDefault();
  if (state.ipadTileAuth) {
    state.ipadTileAuth = false;
    showIPadHome();
  } else {
    showChooser();
  }
});

// ---- S3: Org home ----

function enterOrg(org) {
  document.getElementById('home-org-name').textContent = org.name;
  document.getElementById('home-org-display').textContent = org.name;
  document.getElementById('home-email').textContent = state.email;
  document.getElementById('home-avatar').textContent =
    state.email.charAt(0).toUpperCase();

  // Security banner
  const banner = document.getElementById('security-banner');
  const bannerText = document.getElementById('security-banner-text');
  if (org.security.includes('mfa')) {
    banner.hidden = false;
    bannerText.textContent =
      'Secured with two-factor authentication for ' + org.name;
  } else if (org.security.includes('sso')) {
    banner.hidden = false;
    bannerText.textContent =
      'Authenticated via Single Sign-On for ' + org.name;
  } else {
    banner.hidden = true;
  }

  // Close dropdowns if open
  document.getElementById('org-menu').hidden = true;
  document.getElementById('sync-dropdown').hidden = true;

  // Show/hide sync indicator based on mode — sync is iPad only
  const syncIndicator = document.getElementById('sync-indicator');
  if (state.mode === 'ipad') {
    syncIndicator.style.display = '';
    // Start background sync after a brief moment
    setTimeout(() => startBackgroundSync(org), 500);
  } else {
    syncIndicator.style.display = 'none';
  }

  // Update menu labels for iPad vs web context
  const switchLink = document.getElementById('menu-switch');
  if (state.mode === 'ipad') {
    switchLink.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H4.28a.75.75 0 00-.75.75v3.955a.75.75 0 001.5 0v-2.134l.228.228a7 7 0 0011.649-3.116.75.75 0 10-1.44-.422zm-10.117-3.87a.75.75 0 00-.394-.987 7 7 0 0111.649-3.116l.228.228V1.545a.75.75 0 011.5 0V5.5a.75.75 0 01-.75.75h-3.955a.75.75 0 010-1.5h2.433l-.312-.311a5.5 5.5 0 00-9.201 2.466.75.75 0 01-1.198-.451z" clip-rule="evenodd"/></svg>
      Switch account`;
  } else {
    switchLink.innerHTML = `
      <svg viewBox="0 0 20 20" fill="currentColor" width="16" height="16"><path fill-rule="evenodd" d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H4.28a.75.75 0 00-.75.75v3.955a.75.75 0 001.5 0v-2.134l.228.228a7 7 0 0011.649-3.116.75.75 0 10-1.44-.422zm-10.117-3.87a.75.75 0 00-.394-.987 7 7 0 0111.649-3.116l.228.228V1.545a.75.75 0 011.5 0V5.5a.75.75 0 01-.75.75h-3.955a.75.75 0 010-1.5h2.433l-.312-.311a5.5 5.5 0 00-9.201 2.466.75.75 0 01-1.198-.451z" clip-rule="evenodd"/></svg>
      Switch organization`;
  }

  showScreen('home');
}

// ---- Org menu dropdown ----

const orgMenuToggle = document.getElementById('org-menu-toggle');
const orgMenu = document.getElementById('org-menu');

orgMenuToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  orgMenu.hidden = !orgMenu.hidden;
});

document.addEventListener('click', () => {
  orgMenu.hidden = true;
});

document.getElementById('menu-switch').addEventListener('click', (e) => {
  e.preventDefault();
  orgMenu.hidden = true;
  if (state.mode === 'ipad') {
    showIPadHome();
  } else {
    showChooser();
  }
});

document.getElementById('menu-signout').addEventListener('click', (e) => {
  e.preventDefault();
  orgMenu.hidden = true;
  signOut();
});

// ---- Chooser sign out ----

document.getElementById('chooser-signout').addEventListener('click', (e) => {
  e.preventDefault();
  signOut();
});

// ---- Sign out ----

function signOut() {
  state.email = null;
  state.user = null;
  state.selectedOrg = null;
  state.ipadSelectedTile = null;
  state.ipadTileAuth = false;

  if (state.mode === 'ipad') {
    showIPadHome();
    return;
  }

  emailInput.value = '';
  passwordInput.value = '';
  loginError.hidden = true;
  showScreen('login');
}

// ---- Utilities ----

function showError(el, message) {
  el.textContent = message;
  el.hidden = false;
}

// ============================================
// Confirmation Modal
// ============================================

let modalOnConfirm = null;

function showConfirmModal({ title, message, confirmText, confirmDanger, secondaryText, onConfirm, onSecondary }) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-message').textContent = message;

  const confirmBtn = document.getElementById('modal-confirm');
  confirmBtn.textContent = confirmText || 'Confirm';
  confirmBtn.className = confirmDanger !== false ? 'btn btn--danger' : 'btn btn--primary';

  const secondaryBtn = document.getElementById('modal-secondary');
  if (secondaryText) {
    secondaryBtn.textContent = secondaryText;
    secondaryBtn.hidden = false;
    secondaryBtn.onclick = () => {
      hideConfirmModal();
      if (onSecondary) onSecondary();
    };
  } else {
    secondaryBtn.hidden = true;
  }

  modalOnConfirm = onConfirm;
  document.getElementById('confirm-modal').hidden = false;
}

function hideConfirmModal() {
  document.getElementById('confirm-modal').hidden = true;
  modalOnConfirm = null;
}

document.getElementById('modal-cancel').addEventListener('click', hideConfirmModal);
document.getElementById('modal-confirm').addEventListener('click', () => {
  if (modalOnConfirm) modalOnConfirm();
  hideConfirmModal();
});

// Close modal on overlay click
document.getElementById('confirm-modal').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) hideConfirmModal();
});

// ============================================
// iPad: Mark tile as signed in
// ============================================

function markTileSignedIn() {
  if (state.ipadSelectedTile) {
    const idx = state.ipadAccounts.indexOf(state.ipadSelectedTile);
    if (idx !== -1) {
      state.ipadAccounts[idx].signedIn = true;
    }
  }
  state.ipadTileAuth = false;
}

// ============================================
// Background Sync Indicator
// ============================================

let syncTimers = [];

function startBackgroundSync(org) {
  // Clear any previous sync timers
  syncTimers.forEach((t) => clearTimeout(t));
  syncTimers = [];

  const indicator = document.getElementById('sync-indicator');
  const dropdown = document.getElementById('sync-dropdown');
  const statusText = document.getElementById('sync-status-text');
  const progressFill = document.getElementById('sync-progress-fill');
  const progressLabel = document.getElementById('sync-progress-label');

  // Reset state
  indicator.classList.add('is-syncing');
  indicator.classList.remove('is-done');
  statusText.textContent = 'Syncing content…';

  // Reset progress bar
  progressFill.style.transition = 'none';
  progressFill.style.width = '0%';
  progressFill.offsetHeight; // force reflow
  progressFill.style.transition = 'width 0.5s cubic-bezier(.4,0,.2,1)';
  progressLabel.textContent = '0%';

  // Reset checklist items
  const items = dropdown.querySelectorAll('.sync-item');
  items.forEach((item) => {
    item.classList.remove('is-active', 'is-done');
  });

  // Reset document sub-items
  document.querySelectorAll('#sync-docs-list .sync-doc').forEach((doc) => {
    doc.className = 'sync-doc';
  });
  const docBarFill = document.querySelector('.sync-doc__bar-fill');
  if (docBarFill) {
    docBarFill.style.transition = 'none';
    docBarFill.style.width = '0%';
    docBarFill.offsetHeight;
    docBarFill.style.transition = 'width 1.5s cubic-bezier(.4,0,.2,1)';
  }

  // Animate sync items in background
  const syncSteps = [
    { key: 'uploading', duration: 600, progress: 8 },
    { key: 'meetings', duration: 800, progress: 22 },
    { key: 'resolutions', duration: 600, progress: 38 },
    { key: 'minutes', duration: 500, progress: 52 },
    { key: 'reading-rooms', duration: 500, progress: 65 },
    { key: 'annotations', duration: 600, progress: 78 },
    { key: 'documents', duration: 2500, progress: 100 },
  ];

  let delay = 300;

  syncSteps.forEach((step, index) => {
    const itemEl = dropdown.querySelector(`.sync-item[data-sync="${step.key}"]`);

    // Mark active
    syncTimers.push(
      setTimeout(() => {
        itemEl.classList.add('is-active');
        if (step.key === 'documents') animateDocSubItems();
        const prevProgress = index === 0 ? 5 : syncSteps[index - 1].progress;
        progressFill.style.width = prevProgress + '%';
        progressLabel.textContent = prevProgress + '%';
        statusText.textContent = itemEl.dataset.label + '…';
      }, delay)
    );

    delay += step.duration;

    // Mark done
    syncTimers.push(
      setTimeout(() => {
        itemEl.classList.remove('is-active');
        itemEl.classList.add('is-done');
        progressFill.style.width = step.progress + '%';
        progressLabel.textContent = step.progress + '%';

        // All done
        if (index === syncSteps.length - 1) {
          setTimeout(() => {
            indicator.classList.remove('is-syncing');
            indicator.classList.add('is-done');
            statusText.textContent = 'All content synced';

            // Auto-hide the done state after a while
            syncTimers.push(
              setTimeout(() => {
                indicator.classList.remove('is-done');
              }, 8000)
            );
          }, 400);
        }
      }, delay)
    );

    delay += 200;
  });
}

function animateDocSubItems() {
  const docs = document.querySelectorAll('#sync-docs-list .sync-doc');
  let docDelay = 200;

  docs.forEach((doc) => {
    const targetState = doc.dataset.docState;

    if (targetState === 'done') {
      syncTimers.push(setTimeout(() => {
        doc.classList.add('is-done');
      }, docDelay));
      docDelay += 150;
    } else if (targetState === 'downloading') {
      syncTimers.push(setTimeout(() => {
        doc.classList.add('is-downloading');
        const barFill = doc.querySelector('.sync-doc__bar-fill');
        if (barFill) barFill.style.width = '67%';
      }, docDelay));
      docDelay += 300;
    } else if (targetState === 'error') {
      syncTimers.push(setTimeout(() => {
        doc.classList.add('is-error');
      }, docDelay));
      docDelay += 200;
    }
    // 'pending' items stay as-is
  });
}

// Toggle sync dropdown
document.getElementById('sync-indicator').addEventListener('click', (e) => {
  e.stopPropagation();
  const dropdown = document.getElementById('sync-dropdown');
  dropdown.hidden = !dropdown.hidden;
});

// Close dropdown on outside click
document.addEventListener('click', () => {
  const dropdown = document.getElementById('sync-dropdown');
  if (dropdown) dropdown.hidden = true;
});

// ============================================
// P0: Platform Chooser
// ============================================

document.getElementById('pick-web').addEventListener('click', () => {
  state.mode = 'web';
  showScreen('login');
});

document.getElementById('pick-ipad').addEventListener('click', () => {
  state.mode = 'ipad';
  // First-time use: skip tile grid and go straight to add account
  if (state.ipadAccounts.length === 0) {
    showIPadAdd();
  } else {
    showIPadHome();
  }
});

// Back to platform from web login
document.getElementById('login-back-platform').addEventListener('click', (e) => {
  e.preventDefault();
  state.mode = null;
  emailInput.value = '';
  passwordInput.value = '';
  loginError.hidden = true;
  showScreen('platform');
});

// ============================================
// P1: iPad Account Home
// ============================================

function showIPadHome() {
  state.ipadEditing = false;
  renderIPadTiles();
  updateEditButton();
  showScreen('ipad-home');
}

function renderIPadTiles() {
  const grid = document.getElementById('ipad-tile-grid');
  grid.innerHTML = '';
  grid.classList.toggle('editing', state.ipadEditing);

  if (state.ipadAccounts.length === 0) {
    // Empty state
    const empty = document.createElement('div');
    empty.className = 'tile tile--empty';
    empty.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15"/></svg>
      <span>No accounts configured</span>
    `;
    grid.appendChild(empty);
    return;
  }

  state.ipadAccounts.forEach((acct, index) => {
    const tile = document.createElement('div');
    tile.className = 'tile' + (acct.pendingApproval ? ' tile--pending' : '');

    // Status badge: pending approval OR available offline
    let statusBadge = '';
    if (acct.pendingApproval) {
      statusBadge = `<span class="tile__pending">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z" clip-rule="evenodd"/></svg>
          Pending approval
        </span>`;
    } else if (acct.signedIn) {
      statusBadge = `<span class="tile__offline">
          <svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clip-rule="evenodd"/></svg>
          Available offline
        </span>`;
    }

    // Approve button (edit mode only, pending tiles only)
    const approveBtnHtml = acct.pendingApproval
      ? `<button class="tile__approve" data-index="${index}" title="Approve device">&#x2713;</button>`
      : '';

    // Reset button (not shown on pending tiles — no data to reset)
    const resetBtnHtml = acct.pendingApproval
      ? ''
      : `<button class="tile__reset" data-index="${index}" title="Reset data">&#x21BB;</button>`;

    tile.innerHTML = `
      ${approveBtnHtml}
      ${resetBtnHtml}
      <button class="tile__delete" data-index="${index}">&times;</button>
      <div class="tile__icon" style="background:${acct.org.color}">${acct.org.initial}</div>
      <div class="tile__name">${acct.org.name}</div>
      ${statusBadge}
    `;

    // Click tile → password prompt (but not in edit mode, and not if pending)
    tile.addEventListener('click', (e) => {
      if (state.ipadEditing) return;
      if (e.target.closest('.tile__delete') || e.target.closest('.tile__reset') || e.target.closest('.tile__approve')) return;

      if (acct.pendingApproval) {
        showConfirmModal({
          title: 'Device approval required',
          message:
            'Your device requires approval from your system administrator. They have been notified \u2014 please contact them for further details.',
          confirmText: 'Got it',
          confirmDanger: false,
          onConfirm: () => {},
        });
        return;
      }

      openTilePassword(acct);
    });

    // Delete button — show confirmation warning
    const delBtn = tile.querySelector('.tile__delete');
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showConfirmModal({
        title: 'Delete ' + acct.org.name + '?',
        message: 'This will remove the account and all local data from this device. This action cannot be undone.',
        confirmText: 'Delete account',
        confirmDanger: true,
        onConfirm: () => {
          state.ipadAccounts.splice(index, 1);
          renderIPadTiles();
          updateEditButton();
          if (state.ipadAccounts.length === 0) {
            state.ipadEditing = false;
            updateEditButton();
          }
        },
      });
    });

    // Reset data button — erase local data without removing account (not on pending tiles)
    const resetBtn = tile.querySelector('.tile__reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showConfirmModal({
          title: 'Reset ' + acct.org.name + ' data?',
          message: 'This will erase all locally stored data for this account. The account will remain configured but you\u2019ll need to sign in again to download data.',
          confirmText: 'Reset data',
          confirmDanger: false,
          onConfirm: () => {
            state.ipadAccounts[index].signedIn = false;
            renderIPadTiles();
          },
        });
      });
    }

    // Approve button — simulate admin device approval (pending tiles only)
    const approveBtn = tile.querySelector('.tile__approve');
    if (approveBtn) {
      approveBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showConfirmModal({
          title: 'Approve ' + acct.org.name + '?',
          message: 'This simulates the admin approving device registration. The user will be able to sign in normally.',
          confirmText: 'Approve',
          confirmDanger: false,
          onConfirm: () => {
            state.ipadAccounts[index].pendingApproval = false;
            renderIPadTiles();
          },
        });
      });
    }

    grid.appendChild(tile);
  });

  // Show/hide pending hint
  const pendingHint = document.getElementById('ipad-pending-hint');
  if (pendingHint) {
    const hasPending = state.ipadAccounts.some((a) => a.pendingApproval);
    pendingHint.hidden = !hasPending;
  }
}

// Edit mode toggle
const ipadEditBtn = document.getElementById('ipad-edit-btn');
ipadEditBtn.addEventListener('click', () => {
  state.ipadEditing = !state.ipadEditing;
  updateEditButton();
  renderIPadTiles();
});

function updateEditButton() {
  ipadEditBtn.textContent = state.ipadEditing ? 'Done' : 'Edit';
  // Only show edit button when there are accounts
  ipadEditBtn.style.display = state.ipadAccounts.length > 0 ? '' : 'none';
}

// Navigation
document.getElementById('ipad-add-account').addEventListener('click', () => {
  showIPadAdd();
});

document.getElementById('ipad-back-platform').addEventListener('click', (e) => {
  e.preventDefault();
  state.mode = null;
  showScreen('platform');
});

// ============================================
// P2: Add Account (Region)
// ============================================

function showIPadAdd() {
  document.getElementById('ipad-region').selectedIndex = 0;
  document.getElementById('ipad-add-email').value = '';
  document.getElementById('ipad-add-password').value = '';
  document.getElementById('ipad-add-error').hidden = true;
  document.getElementById('ipad-add-step1').hidden = false;
  document.getElementById('ipad-add-step2').hidden = true;

  // Update cancel label: "Back" to prototype menu if no accounts, "Cancel" otherwise
  const backLink = document.getElementById('ipad-add-back');
  backLink.textContent = state.ipadAccounts.length === 0 ? 'Back' : 'Cancel';

  showScreen('ipad-add');
}

document.getElementById('ipad-add-signin').addEventListener('click', () => {
  const region = document.getElementById('ipad-region').value;
  const email = document.getElementById('ipad-add-email').value.trim().toLowerCase();
  const password = document.getElementById('ipad-add-password').value;
  const errorEl = document.getElementById('ipad-add-error');
  errorEl.hidden = true;

  if (!region) {
    showError(errorEl, 'Please select a region.');
    return;
  }

  const user = USERS[email];
  if (!user || user.password !== password) {
    showError(errorEl, 'Email or password is incorrect.');
    return;
  }

  if (user.orgs.length === 0) {
    showError(errorEl, 'No organizations found for this account.');
    return;
  }

  // Store context and show org picker
  state.ipadAddContext = { region, email, user, type: 'region' };
  document.getElementById('ipad-add-step1').hidden = true;
  document.getElementById('ipad-add-step2').hidden = false;
  renderIPadAddOrgList('ipad-add-orglist', user.orgs);
});

document.getElementById('ipad-add-back').addEventListener('click', (e) => {
  e.preventDefault();
  // If no accounts yet, go back to prototype menu instead of empty tile grid
  if (state.ipadAccounts.length === 0) {
    state.mode = null;
    showScreen('platform');
  } else {
    showIPadHome();
  }
});

// "Or use a custom URL" link inside P2
document.getElementById('ipad-add-custom-link').addEventListener('click', (e) => {
  e.preventDefault();
  showIPadCustom();
});

// Demo hint for add account
document.querySelectorAll('.demo-hint[data-target="ipad-add"]').forEach((hint) => {
  hint.addEventListener('click', () => {
    document.getElementById('ipad-add-email').value = hint.dataset.email;
    document.getElementById('ipad-add-password').value = 'password';
  });
});

// ============================================
// P3: Add Custom URL
// ============================================

function showIPadCustom() {
  document.getElementById('ipad-custom-url').value = '';
  document.getElementById('ipad-custom-email').value = '';
  document.getElementById('ipad-custom-password').value = '';
  document.getElementById('ipad-custom-error').hidden = true;
  document.getElementById('ipad-custom-step1').hidden = false;
  showScreen('ipad-custom');
}

document.getElementById('ipad-custom-signin').addEventListener('click', () => {
  const customUrl = document.getElementById('ipad-custom-url').value.trim();
  const email = document.getElementById('ipad-custom-email').value.trim().toLowerCase();
  const password = document.getElementById('ipad-custom-password').value;
  const errorEl = document.getElementById('ipad-custom-error');
  errorEl.hidden = true;

  if (!customUrl) {
    showError(errorEl, 'Please enter an environment URL.');
    return;
  }

  const user = USERS[email];
  if (!user || user.password !== password) {
    showError(errorEl, 'Email or password is incorrect.');
    return;
  }

  if (user.orgs.length === 0) {
    showError(errorEl, 'No organizations found for this account.');
    return;
  }

  // Custom URL is tied to ONE specific org in an isolated environment
  const org = CUSTOM_URL_ORG;

  // Check if this custom URL is already configured
  const alreadyExists = state.ipadAccounts.some(
    (a) => a.customUrl === customUrl
  );
  if (alreadyExists) {
    showError(errorEl, 'This URL is already configured.');
    return;
  }

  // Auto-configure the single org as a tile
  state.ipadAccounts.push({
    org,
    region: customUrl,
    email,
    customUrl,
    signedIn: false,
    pendingApproval: false,
  });

  showIPadHome();
});

document.getElementById('ipad-custom-back').addEventListener('click', (e) => {
  e.preventDefault();
  // Go back to Add Account (P2) since custom URL is accessed from there
  showIPadAdd();
});

// Demo hint for custom URL
document.querySelectorAll('.demo-hint[data-target="ipad-custom"]').forEach((hint) => {
  hint.addEventListener('click', () => {
    document.getElementById('ipad-custom-email').value = hint.dataset.email;
    document.getElementById('ipad-custom-password').value = 'password';
  });
});

// ============================================
// Shared: Org picker for iPad add flows
// ============================================

function renderIPadAddOrgList(containerId, orgs) {
  const list = document.getElementById(containerId);
  list.innerHTML = '';

  orgs.forEach((org) => {
    // Only check region-added accounts (custom URL environments are isolated)
    const alreadyAdded = state.ipadAccounts.some((a) => a.org.id === org.id && !a.customUrl);

    const card = document.createElement('div');
    card.className = 'org-card' + (alreadyAdded ? ' org-card--disabled' : '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', alreadyAdded ? '-1' : '0');

    // Security demo hint for prototype
    let demoHint = '';
    if (!alreadyAdded) {
      if (org.deviceRegistration === 'manual') demoHint = 'Demonstrates: Device approval';
      else if (org.security.includes('mfa')) demoHint = 'Demonstrates: MFA';
      else if (org.security.includes('sso')) demoHint = 'Demonstrates: SSO';
      else demoHint = 'Demonstrates: Standard login';
    }

    card.innerHTML = `
      <div class="org-card__icon" style="background:${org.color}">${org.initial}</div>
      <div class="org-card__info">
        <div class="org-card__name">${org.name}</div>
        <div class="org-card__label">${alreadyAdded ? 'Already configured' : org.label}</div>
        ${demoHint ? `<div class="org-card__demo-hint">${demoHint}</div>` : ''}
      </div>
      <div class="org-card__arrow">
        ${alreadyAdded
          ? '<svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z" clip-rule="evenodd"/></svg>'
          : '<svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18"><path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clip-rule="evenodd"/></svg>'
        }
      </div>
    `;

    if (!alreadyAdded) {
      card.addEventListener('click', () => {
        addIPadAccount(org);
      });
    }

    list.appendChild(card);
  });
}

function addIPadAccount(org) {
  const ctx = state.ipadAddContext;
  const isManualReg = org.deviceRegistration === 'manual';

  state.ipadAccounts.push({
    org,
    region: ctx.region,
    email: ctx.email,
    customUrl: ctx.customUrl || null,
    signedIn: false,
    pendingApproval: isManualReg,
  });
  state.ipadAddContext = null;
  showIPadHome();

  if (isManualReg) {
    showConfirmModal({
      title: 'Device approval required',
      message:
        'Your device requires approval from your system administrator. They have been notified \u2014 please contact them for further details.',
      confirmText: 'Got it',
      confirmDanger: false,
      onConfirm: () => {},
    });
  }
}

// ============================================
// P4: iPad Tile Password Prompt
// ============================================

function openTilePassword(acct) {
  state.ipadSelectedTile = acct;
  const iconEl = document.getElementById('ipad-pw-icon');
  iconEl.style.background = acct.org.color;
  iconEl.textContent = acct.org.initial;

  document.getElementById('ipad-pw-org-name').textContent = acct.org.name;
  document.getElementById('ipad-pw-subtitle').textContent =
    'Enter your password to access ' + acct.org.name;
  document.getElementById('ipad-pw-input').value = '';
  document.getElementById('ipad-pw-error').hidden = true;

  showScreen('ipad-password');
  setTimeout(() => document.getElementById('ipad-pw-input').focus(), 300);
}

document.getElementById('ipad-pw-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const pw = document.getElementById('ipad-pw-input').value;
  const errorEl = document.getElementById('ipad-pw-error');
  errorEl.hidden = true;

  const acct = state.ipadSelectedTile;
  const user = USERS[acct.email];

  if (!user || user.password !== pw) {
    showError(errorEl, 'Incorrect password.');
    return;
  }

  // Set user context
  state.email = acct.email;
  state.user = user;
  state.selectedOrg = acct.org;

  // Honor per-org security requirements (MFA, SSO)
  if (acct.org.security.includes('mfa')) {
    state.ipadTileAuth = true;
    showMFA(acct.org);
  } else if (acct.org.security.includes('sso')) {
    state.ipadTileAuth = true;
    showSSO(acct.org);
  } else {
    // No extra security — mark signed in and enter
    markTileSignedIn();
    enterOrg(acct.org);
  }
});

document.getElementById('ipad-pw-back').addEventListener('click', (e) => {
  e.preventDefault();
  showIPadHome();
});

// ============================================
// Sync replay link
// ============================================

document.getElementById('sync-replay').addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (state.selectedOrg) {
    startBackgroundSync(state.selectedOrg);
  }
});

// Force sync button
document.getElementById('sync-force').addEventListener('click', (e) => {
  e.stopPropagation();
  if (state.selectedOrg) {
    startBackgroundSync(state.selectedOrg);
  }
});

// ============================================
// Hint auto-fill links
// ============================================

document.getElementById('mfa-hint-fill').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('mfa-code').value = VALID_MFA;
  document.getElementById('mfa-code').focus();
});

document.getElementById('ipad-pw-hint-fill').addEventListener('click', (e) => {
  e.preventDefault();
  document.getElementById('ipad-pw-input').value = 'password';
  document.getElementById('ipad-pw-input').focus();
});
