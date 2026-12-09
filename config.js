/**
 * Application Configuration
 * Replace API_BASE_URL with your deployed Google Apps Script Web App URL.
 * Example: 'https://script.google.com/macros/s/AKfycbx.../exec'
 */
window.APP_CONFIG = {
  API_BASE_URL: 'https://script.google.com/macros/s/AKfycbxBLC3oKruxgTco9421eX6rG__zpE3cwd_Aqpx2FWaTudsG3uXdcAjurlgfI6b51I4ZRA/exec',
  POLL_INTERVAL_MS: 15000,
  APP_VERSION: '1.0.0',
  DEFAULT_CURRENCY: '₹',
  TIME_SLOTS: {
    Breakfast: ['07:30 AM - 08:30 AM', '08:30 AM - 09:30 AM', '09:30 AM - 10:30 AM', 'ASAP'],
    Lunch: ['12:00 PM - 01:00 PM', '01:00 PM - 02:00 PM', '02:00 PM - 03:00 PM', 'ASAP'],
    Dinner: ['07:30 PM - 08:30 PM', '08:30 PM - 09:30 PM', '09:30 PM - 10:30 PM', 'ASAP']
  }
};
