/**
 * API Client for Google Apps Script Backend
 * Uses text/plain POST to avoid CORS preflight failures on Google Apps Script Web Apps.
 * Stores ONLY the active session token in sessionStorage (never uses localStorage as a database).
 */
window.API = (function () {
  const SESSION_KEY = 'tiffin_erp_session_token';

  function getBaseUrl() {
    return (window.APP_CONFIG && window.APP_CONFIG.API_BASE_URL) || '';
  }

  function isConfigured() {
    const url = getBaseUrl();
    return Boolean(url && url.startsWith('https://script.google.com/'));
  }

  function getToken() {
    try { return sessionStorage.getItem(SESSION_KEY) || ''; } catch (e) { return ''; }
  }

  function setToken(token) {
    try {
      if (token) sessionStorage.setItem(SESSION_KEY, token);
      else sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  async function call(action, payload = {}, options = {}) {
    if (!isConfigured()) {
      throw new Error('Backend API URL is not configured in frontend/assets/js/config.js.');
    }
    const showLoader = options.silent !== true;
    if (showLoader) Utils.setLoading(true, options.loaderText || 'Syncing...');
    try {
      const response = await fetch(getBaseUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: action,
          token: getToken(),
          payload: payload || {}
        })
      });
      if (!response.ok) {
        throw new Error('Server communication error (HTTP ' + response.status + ').');
      }
      const data = await response.json();
      if (!data.ok) {
        if (String(data.error || '').toLowerCase().includes('unauthorized')) {
          setToken('');
        }
        throw new Error(data.error || 'Operation failed.');
      }
      return data;
    } finally {
      if (showLoader) Utils.setLoading(false);
    }
  }

  return { call, getToken, setToken, isConfigured, getBaseUrl };
})();
