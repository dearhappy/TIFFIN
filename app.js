/**
 * Simplified 2-Panel Router: Customer (#/order, #/track) & Manager (#/login, #/manager)
 */
window.AppState = { user: null, branding: {}, needsSetup: false };

window.App = (function () {
  function applyBranding(b) {
    if (!b) return;
    if (b.primary_color) document.documentElement.style.setProperty('--primary', b.primary_color);
    if (b.secondary_color) document.documentElement.style.setProperty('--secondary', b.secondary_color);
    if (b.business_name) document.getElementById('app-title').textContent = b.business_name;
  }

  async function init() {
    document.getElementById('modal-close-btn')?.addEventListener('click', Utils.closeModal);
    const root = document.getElementById('app-root');
    if (!API.isConfigured()) {
      root.innerHTML = `<div class="auth-page"><div class="auth-card"><h3>Backend URL Missing</h3><p class="text-muted mt-8">Set <code>API_BASE_URL</code> in <code>config.js</code>.</p></div></div>`;
      return;
    }
    try {
      const boot = await API.call('getBootstrap', {}, { silent: true });
      window.AppState.branding = boot.branding || {};
      window.AppState.needsSetup = Boolean(boot.needsSetup);
      applyBranding(window.AppState.branding);

      if (API.getToken()) {
        try {
          const sess = await API.call('getSession', {}, { silent: true });
          window.AppState.user = sess.user;
        } catch (e) { API.setToken(''); }
      }
    } catch (err) {
      root.innerHTML = `<div class="auth-page"><div class="auth-card text-center"><h3 class="text-danger">Connection Error</h3><p class="text-muted mt-8">${Utils.esc(err.message)}</p><button class="btn btn-primary mt-12" onclick="location.reload()">Retry</button></div></div>`;
      return;
    }
    window.addEventListener('hashchange', route);
    route();
  }

  function route() {
    const root = document.getElementById('app-root');
    if (window.AppState.needsSetup) {
      root.innerHTML = `
        <div class="auth-page"><div class="auth-card">
          <h2 class="mb-12">First-Time Manager Setup</h2>
          <form onsubmit="App.setup(event)">
            <div class="form-group"><label class="form-label">Business Name *</label><input type="text" id="s-bname" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Manager Name *</label><input type="text" id="s-name" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Username *</label><input type="text" id="s-user" class="form-control" required /></div>
            <div class="form-group"><label class="form-label">Password (min 6 chars) *</label><input type="password" id="s-pwd" class="form-control" required minlength="6" /></div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Create Manager Account</button>
          </form>
        </div></div>`;
      return;
    }

    const [path, q] = (window.location.hash || '#/order').split('?');
    if (path === '#/login' || path === '#/staff-login') {
      if (window.AppState.user) { window.location.hash = '#/manager'; return; }
      const b = window.AppState.branding || {};
      root.innerHTML = `
        <div class="auth-page"><div class="auth-card">
          <div class="text-center mb-16">
            <img src="${Utils.esc(Utils.normalizeImgUrl(b.business_logo_url) || 'default-logo.svg')}" class="boot-logo" referrerpolicy="no-referrer" onerror="this.src='default-logo.svg'" />
            <h2 class="mt-8">${Utils.esc(b.business_name || 'Tiffin Business')}</h2>
            <p class="text-muted">Manager Login</p>
          </div>
          <form onsubmit="App.login(event)">
            <div class="form-group"><input type="text" id="l-user" class="form-control" required placeholder="Username" /></div>
            <div class="form-group"><input type="password" id="l-pwd" class="form-control" required placeholder="Password" /></div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Sign In</button>
          </form>
          <div class="text-center mt-12"><a href="#/order">← Back to Customer Menu</a></div>
        </div></div>`;
      return;
    }

    if (path === '#/manager' || path === '#/admin') {
      if (!window.AppState.user) { window.location.hash = '#/login'; return; }
      ManagerPanel.render(root);
      return;
    }
    if (path === '#/track') {
      CustomerPanel.renderTrackPage(root, new URLSearchParams(q || ''));
      return;
    }
    CustomerPanel.renderOrderPage(root);
  }

  async function setup(e) {
    e.preventDefault();
    try {
      const res = await API.call('setupManager', {
        business_name: document.getElementById('s-bname').value.trim(),
        full_name: document.getElementById('s-name').value.trim(),
        username: document.getElementById('s-user').value.trim(),
        password: document.getElementById('s-pwd').value
      });
      window.AppState.needsSetup = false;
      Utils.toast(res.message, 'success');
      window.location.hash = '#/login';
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function login(e) {
    e.preventDefault();
    try {
      const res = await API.call('login', {
        username: document.getElementById('l-user').value.trim(),
        password: document.getElementById('l-pwd').value
      });
      API.setToken(res.token);
      window.AppState.user = res.user;
      window.AppState.branding = res.branding || window.AppState.branding;
      applyBranding(window.AppState.branding);
      window.location.hash = '#/manager';
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function logout() {
    try { await API.call('logout', {}, { silent: true }); } catch (e) {}
    API.setToken('');
    window.AppState.user = null;
    window.location.hash = '#/login';
  }

  document.addEventListener('DOMContentLoaded', init);
  return { applyBranding, setup, login, logout };
})();
