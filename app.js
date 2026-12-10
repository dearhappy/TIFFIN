/**
 * Core Application Router, Dynamic Branding Engine, Maintenance Gate,
 * First-Time Admin Setup, Role-Based Access Guards & Near-Real-Time Polling.
 */
window.AppState = {
  user: null,
  branding: {},
  controls: {},
  needsSetup: false,
  pollTimer: null
};

window.App = (function () {
  function roleHomeHash(role) {
    if (role === 'ADMIN') return '#/admin';
    if (role === 'MANAGER') return '#/manager';
    if (role === 'CHEF') return '#/chef';
    if (role === 'DELIVERY') return '#/delivery';
    return '#/order';
  }

  function applyBranding(b) {
    if (!b) return;
    const root = document.documentElement;
    if (b.primary_color) root.style.setProperty('--primary', b.primary_color);
    if (b.secondary_color) root.style.setProperty('--secondary', b.secondary_color);
    if (b.background_color) root.style.setProperty('--bg', b.background_color);
    const titleEl = document.getElementById('app-title');
    if (titleEl && b.business_name) titleEl.textContent = b.business_name;
    const themeMeta = document.getElementById('meta-theme-color');
    if (themeMeta && b.primary_color) themeMeta.setAttribute('content', b.primary_color);
    const fav = document.getElementById('app-favicon');
    if (fav && b.favicon_url) fav.href = b.favicon_url;
  }

  async function init() {
    const closeBtn = document.getElementById('modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', Utils.closeModal);

    const root = document.getElementById('app-root');
    if (!API.isConfigured()) {
      renderConfigRequired(root);
      return;
    }

    try {
      const boot = await API.call('getPublicBootstrap', {}, { silent: true });
      window.AppState.branding = boot.branding || {};
      window.AppState.controls = boot.controls || {};
      window.AppState.needsSetup = Boolean(boot.needsSetup);
      applyBranding(window.AppState.branding);

      // Restore authenticated session if valid token exists in sessionStorage
      if (API.getToken()) {
        try {
          const sess = await API.call('getSession', {}, { silent: true });
          window.AppState.user = sess.user;
          window.AppState.branding = sess.branding || window.AppState.branding;
          window.AppState.controls = sess.controls || window.AppState.controls;
          applyBranding(window.AppState.branding);
        } catch (e) {
          API.setToken('');
          window.AppState.user = null;
        }
      }
    } catch (err) {
      root.innerHTML = `
        <div class="auth-page">
          <div class="auth-card text-center">
            <h2 class="text-danger mb-12">Unable to Reach Business Server</h2>
            <p class="text-muted mb-16">${Utils.esc(err.message)}</p>
            <button class="btn btn-primary" onclick="location.reload()">Retry Connection</button>
          </div>
        </div>
      `;
      return;
    }

    window.addEventListener('hashchange', route);
    startPolling();
    route();
  }

  function renderConfigRequired(root) {
    root.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <h2 class="mb-12">Backend Configuration Required</h2>
          <p class="text-muted mb-16">
            Open <code>frontend/config.js</code> and set <code>API_BASE_URL</code> to your deployed Google Apps Script Web App URL.
          </p>
          <p class="text-muted" style="font-size:12px;">
            See <code>configuration/setup-guide.md</code> for step-by-step instructions.
          </p>
        </div>
      </div>
    `;
  }

  function renderInitialSetup(root) {
    root.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="text-center mb-16">
            <img src="default-logo.svg" alt="Logo" class="boot-logo" />
            <h2 class="mt-8">First-Time Master Admin Setup</h2>
            <p class="text-muted" style="font-size:12px;">Create your secure Master Admin account to initialize your Tiffin Business ERP.</p>
          </div>
          <form onsubmit="App.submitInitialSetup(event)">
            <div class="form-group"><label class="form-label">Business Name *</label><input type="text" id="setup-bname" class="form-control" required placeholder="e.g. Maa Annapurna Tiffin Service" /></div>
            <div class="form-group"><label class="form-label">Owner Full Name *</label><input type="text" id="setup-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Mobile Number *</label><input type="tel" id="setup-mobile" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Admin Username *</label><input type="text" id="setup-user" class="form-control" required minlength="3" placeholder="e.g. owner" /></div>
            <div class="form-group"><label class="form-label">Strong Password (min 8 chars) *</label><input type="password" id="setup-pwd" class="form-control" required minlength="8" /></div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Create Master Admin Account</button>
          </form>
        </div>
      </div>
    `;
  }

  async function submitInitialSetup(e) {
    e.preventDefault();
    try {
      const res = await API.call('setupInitialAdmin', {
        business_name: document.getElementById('setup-bname').value.trim(),
        full_name: document.getElementById('setup-name').value.trim(),
        mobile: document.getElementById('setup-mobile').value.trim(),
        username: document.getElementById('setup-user').value.trim(),
        password: document.getElementById('setup-pwd').value
      });
      window.AppState.needsSetup = false;
      Utils.toast(res.message, 'success');
      window.location.hash = '#/staff-login';
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function renderStaffLogin(root) {
    const b = window.AppState.branding || {};
    root.innerHTML = `
      <div class="auth-page">
        <div class="auth-card">
          <div class="text-center mb-16">
            <img src="${Utils.esc(b.business_logo_url || 'default-logo.svg')}" alt="Logo" class="boot-logo" onerror="this.src='default-logo.svg'" />
            <h2 class="mt-8">${Utils.esc(b.business_name || 'Tiffin Business ERP')}</h2>
            <p class="text-muted" style="font-size:13px;">${Utils.esc(b.login_branding_text || 'Staff & Admin Portal')}</p>
          </div>
          <form onsubmit="App.submitLogin(event)">
            <div class="form-group">
              <label class="form-label">Username</label>
              <input type="text" id="login-username" class="form-control" required autocomplete="username" placeholder="Enter your username" />
            </div>
            <div class="form-group">
              <label class="form-label">Password</label>
              <input type="password" id="login-password" class="form-control" required autocomplete="current-password" placeholder="Enter your password" />
            </div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Sign In</button>
          </form>
          <div class="text-center mt-16" style="font-size:12px;">
            <a href="#/order">← Back to Customer Ordering Menu</a>
          </div>
        </div>
      </div>
    `;
  }

  async function submitLogin(e) {
    e.preventDefault();
    try {
      const res = await API.call('login', {
        username: document.getElementById('login-username').value.trim(),
        password: document.getElementById('login-password').value
      }, { loaderText: 'Signing in...' });
      API.setToken(res.token);
      window.AppState.user = res.user;
      window.AppState.branding = res.branding || window.AppState.branding;
      window.AppState.controls = res.controls || window.AppState.controls;
      applyBranding(window.AppState.branding);
      Utils.toast(`Welcome, ${res.user.full_name}!`, 'success');
      window.location.hash = roleHomeHash(res.user.role);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function logout() {
    try { await API.call('logout', {}, { silent: true }); } catch (e) {}
    API.setToken('');
    window.AppState.user = null;
    Utils.toast('Signed out successfully.', 'info');
    window.location.hash = '#/staff-login';
  }

  function renderMaintenance(root) {
    const b = window.AppState.branding || {};
    root.innerHTML = `
      <div class="auth-page">
        <div class="auth-card text-center">
          <h2 class="mb-12">Scheduled Maintenance</h2>
          <p class="text-muted mb-16">${Utils.esc(b.business_name || 'Our service')} is temporarily undergoing maintenance. Please check back shortly.</p>
          <a href="#/staff-login" class="btn btn-outline btn-sm">Master Admin Login</a>
        </div>
      </div>
    `;
  }

  function route() {
    const root = document.getElementById('app-root');
    if (window.AppState.needsSetup) {
      renderInitialSetup(root);
      return;
    }

    const rawHash = window.location.hash || '#/order';
    const [path, queryStr] = rawHash.split('?');
    const queryParams = new URLSearchParams(queryStr || '');
    const user = window.AppState.user;
    const isMaint = window.AppState.controls && window.AppState.controls.maintenance_mode === true;

    if (path === '#/staff-login') {
      if (user) { window.location.hash = roleHomeHash(user.role); return; }
      renderStaffLogin(root);
      return;
    }

    if (isMaint && (!user || user.role !== 'ADMIN')) {
      renderMaintenance(root);
      return;
    }

    if (path === '#/order' || path === '' || path === '#/') {
      CustomerPanel.renderOrderPage(root);
      return;
    }
    if (path === '#/track') {
      CustomerPanel.renderTrackPage(root, queryParams);
      return;
    }

    // Protected Staff Routes — strict role guard (backend also enforces RBAC on every request)
    if (!user) {
      Utils.toast('Please sign in to access this panel.', 'warning');
      window.location.hash = '#/staff-login';
      return;
    }

    if (path === '#/admin') {
      if (!['ADMIN', 'MANAGER'].includes(user.role)) { window.location.hash = roleHomeHash(user.role); return; }
      AdminPanel.render(root);
    } else if (path === '#/manager') {
      if (!['MANAGER', 'ADMIN'].includes(user.role)) { window.location.hash = roleHomeHash(user.role); return; }
      ManagerPanel.render(root);
    } else if (path === '#/chef') {
      if (!['CHEF', 'ADMIN'].includes(user.role)) { window.location.hash = roleHomeHash(user.role); return; }
      ChefPanel.render(root);
    } else if (path === '#/delivery') {
      if (!['DELIVERY', 'ADMIN'].includes(user.role)) { window.location.hash = roleHomeHash(user.role); return; }
      DeliveryPanel.render(root);
    } else {
      window.location.hash = '#/order';
    }
  }

  function startPolling() {
    if (window.AppState.pollTimer) clearInterval(window.AppState.pollTimer);
    window.AppState.pollTimer = setInterval(() => {
      if (document.hidden) return;
      const path = (window.location.hash || '').split('?')[0];
      if (path === '#/manager' && window.AppState.user) ManagerPanel.refresh(true);
      else if (path === '#/chef' && window.AppState.user) ChefPanel.refresh(true);
      else if (path === '#/delivery' && window.AppState.user) DeliveryPanel.refresh(true);
      else if (path === '#/track') CustomerPanel.refreshActiveTrack();
    }, window.APP_CONFIG.POLL_INTERVAL_MS || 15000);
  }

  document.addEventListener('DOMContentLoaded', init);

  return { applyBranding, submitInitialSetup, submitLogin, logout, route };
})();
