/**
 * Utility helpers: XSS-safe escaping, formatting, Toast, Modal, CSV/Excel & Print export
 */
window.Utils = (function () {
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function currency(val) {
    const sym = (window.AppState && window.AppState.branding && window.AppState.branding.currency_symbol) || window.APP_CONFIG.DEFAULT_CURRENCY || '₹';
    const num = Number(val) || 0;
    return sym + num.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  }

  function todayYMD() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function statusBadge(status) {
    const s = String(status || '').trim();
    const map = {
      'New': 'badge-new',
      'Pending': 'badge-pending',
      'Confirmed': 'badge-confirmed',
      'Preparing': 'badge-preparing',
      'Ready': 'badge-ready',
      'Out for Delivery': 'badge-delivery',
      'Delivered': 'badge-delivered',
      'Paid': 'badge-paid',
      'Active': 'badge-active',
      'Rejected': 'badge-rejected',
      'Cancelled': 'badge-cancelled',
      'Delivery Failed': 'badge-failed',
      'Inactive': 'badge-inactive',
      'Urgent': 'badge-urgent',
      'High': 'badge-high'
    };
    return `<span class="badge ${map[s] || 'badge-pending'}">${esc(s || 'Unknown')}</span>`;
  }

  function toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => { el.remove(); }, 4000);
  }

  function setLoading(show, text = 'Syncing with server...') {
    const el = document.getElementById('global-loader');
    const txt = document.getElementById('loader-text');
    if (!el) return;
    if (txt) txt.textContent = text;
    el.classList.toggle('hidden', !show);
  }

  function openModal(title, bodyHtml, footerHtml = '') {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    document.getElementById('modal-backdrop').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
  }

  function downloadBlob(blob, filename, mimeType) {
    // Native Android WebView bridge support
    if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = String(reader.result || '').split(',')[1] || '';
        window.AndroidBridge.saveBase64File(base64, filename, mimeType || blob.type || 'application/octet-stream');
      };
      reader.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 5000);
  }

  function exportCSV(filename, headers, rows) {
    const escapeCell = (v) => {
      const s = String(v === null || v === undefined ? '' : v);
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const lines = [headers.map(escapeCell).join(',')];
    rows.forEach((r) => lines.push(r.map(escapeCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const outName = filename.endsWith('.csv') ? filename : filename + '.csv';
    downloadBlob(blob, outName, 'text/csv');
    toast('Downloaded ' + outName, 'success');
  }

  function fileToBase64(file, maxWidth = 480) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function printHtml(title, bodyHtml) {
    const win = window.open('', '_blank', 'width=820,height=700');
    if (!win) {
      toast('Popup blocked. Please allow popups to print.', 'warning');
      return;
    }
    win.document.write(`<!DOCTYPE html><html><head><title>${esc(title)}</title>
      <style>
        body { font-family: Inter, Arial, sans-serif; padding: 24px; color: #0F172A; font-size: 13px; }
        h1, h2, h3 { margin: 0 0 8px; }
        table { width: 100%; border-collapse: collapse; margin: 12px 0; }
        th, td { border: 1px solid #CBD5E1; padding: 7px 10px; text-align: left; }
        th { background: #F1F5F9; }
        .text-right { text-align: right; }
        .footer { margin-top: 20px; font-size: 11px; color: #64748B; text-align: center; }
      </style>
    </head><body>${bodyHtml}</body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  }

  function normalizeImgUrl(url) {
    const raw = String(url || '').trim();
    if (!raw) return '';
    // Google Drive share links -> direct thumbnail endpoint
    let m = raw.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (!m) m = raw.match(/drive\.google\.com\/(?:open|uc)\?[^#]*id=([a-zA-Z0-9_-]+)/);
    if (m && m[1]) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w800`;
    // Dropbox share links -> raw image
    if (raw.includes('dropbox.com/')) {
      return raw.replace(/[?&]dl=0\b/, '?raw=1');
    }
    return raw;
  }

  return {
    esc, normalizeImgUrl, currency, formatDateTime, todayYMD, statusBadge,
    toast, setLoading, openModal, closeModal, downloadBlob, exportCSV, fileToBase64, printHtml
  };
})();
