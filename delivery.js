/**
 * STAGE 4: DELIVERY PERSON PANEL
 * Shows ONLY deliveries assigned to the logged-in delivery partner.
 * NEVER displays the 4-digit delivery verification PIN.
 * Requires customer PIN entry + backend verification to mark any order Delivered.
 */
window.DeliveryPanel = (function () {
  const state = {
    tab: 'active',
    deliveries: []
  };

  async function render(root) {
    const user = window.AppState.user;
    const b = window.AppState.branding || {};
    root.innerHTML = `
      <div class="erp-shell">
        <aside class="erp-sidebar">
          <div class="sidebar-brand">
            <img src="${Utils.esc(b.business_logo_url || 'default-logo.svg')}" alt="Logo" onerror="this.src='default-logo.svg'" />
            <div>
              <div class="fw-700" style="color:#FFF;font-size:14px;">${Utils.esc(b.business_name || 'Delivery App')}</div>
              <div style="font-size:11px;color:#94A3B8;">Delivery Partner Panel</div>
            </div>
          </div>
          <nav class="sidebar-nav">
            <button class="nav-item ${state.tab === 'active' ? 'active' : ''}" onclick="DeliveryPanel.switchTab('active')">🛵 Active Deliveries</button>
            <button class="nav-item ${state.tab === 'completed' ? 'active' : ''}" onclick="DeliveryPanel.switchTab('completed')">✅ Completed</button>
          </nav>
          <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:12px;color:#FFF;font-weight:600;">${Utils.esc(user.full_name)}</div>
            <div style="font-size:11px;color:#94A3B8;margin-bottom:10px;">Delivery Staff</div>
            <button class="btn btn-outline btn-sm btn-block" style="color:#FFF;border-color:rgba(255,255,255,0.2);" onclick="App.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="erp-main">
          <header class="erp-topbar">
            <div class="fw-700" style="font-size:16px;">🛵 Assigned Deliveries</div>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" onclick="DeliveryPanel.refresh(false)">↻ Sync</button>
              <button class="btn btn-danger btn-sm" onclick="App.logout()">Logout</button>
            </div>
          </header>
          <main class="erp-content" id="delivery-content">Loading assigned deliveries...</main>
        </div>
      </div>

      <nav class="mobile-bottom-nav">
        <button class="mobile-nav-btn ${state.tab === 'active' ? 'active' : ''}" onclick="DeliveryPanel.switchTab('active')"><span>🛵</span>Active</button>
        <button class="mobile-nav-btn ${state.tab === 'completed' ? 'active' : ''}" onclick="DeliveryPanel.switchTab('completed')"><span>✅</span>Completed</button>
      </nav>
    `;
    await refresh(false);
  }

  function switchTab(tab) {
    state.tab = tab;
    render(document.getElementById('app-root'));
  }

  async function refresh(silent = true) {
    try {
      const res = await API.call('deliveryGetAssigned', {}, { silent });
      state.deliveries = res.deliveries || [];
      renderContent();
    } catch (err) {
      if (!silent) Utils.toast(err.message, 'error');
    }
  }

  function renderContent() {
    const el = document.getElementById('delivery-content');
    if (!el) return;
    const active = state.deliveries.filter((d) => d.delivery_status !== 'Delivered' && d.order_status !== 'Delivered');
    const completed = state.deliveries.filter((d) => d.delivery_status === 'Delivered' || d.order_status === 'Delivered');

    if (state.tab === 'active') {
      el.innerHTML = `
        <div class="kpi-grid mb-16">
          <div class="kpi-card"><div class="kpi-label">Active Assigned</div><div class="kpi-value" style="color:var(--primary);">${active.length}</div></div>
          <div class="kpi-card"><div class="kpi-label">Delivered</div><div class="kpi-value text-success">${completed.length}</div></div>
        </div>
        ${!active.length
          ? `<div class="card text-center text-muted" style="padding:36px;">No active deliveries assigned to you right now.</div>`
          : `<div class="grid-2">
              ${active.map((d) => `
                <div class="card">
                  <div class="flex-between mb-12">
                    <div>
                      <div class="fw-700" style="font-size:16px;">${Utils.esc(d.order_id)}</div>
                      <div class="text-muted" style="font-size:12px;">${Utils.esc(d.meal_type)} • ${Utils.esc(d.delivery_slot)}</div>
                    </div>
                    ${Utils.statusBadge(d.delivery_status)}
                  </div>

                  <div style="background:var(--surface-alt);padding:12px;border-radius:8px;margin-bottom:12px;">
                    <div class="fw-700">${Utils.esc(d.customer_name)}</div>
                    <div class="mt-8"><a href="tel:${Utils.esc(d.customer_mobile)}" class="btn btn-outline btn-sm">📞 Call ${Utils.esc(d.customer_mobile)}</a></div>
                    <div class="mt-8" style="font-size:13px;">📍 ${Utils.esc(d.delivery_address)}</div>
                    <div class="mt-8 text-muted" style="font-size:12px;">Items: ${Utils.esc(d.items_summary)}</div>
                    ${d.special_instructions ? `<div class="mt-8 text-warning" style="font-size:12px;">Note: ${Utils.esc(d.special_instructions)}</div>` : ''}
                  </div>

                  <div class="flex-between mb-12" style="font-size:13px;">
                    <span>Kitchen: <strong>${Utils.esc(d.prep_status || 'Not Started')}</strong></span>
                    <span>${Utils.esc(d.payment_method)}: <strong>${Utils.currency(d.grand_total)}</strong> (${Utils.esc(d.payment_status)})</span>
                  </div>

                  <div class="flex flex-wrap gap-8">
                    ${d.delivery_status === 'Assigned' ? `<button class="btn btn-outline btn-sm" onclick="DeliveryPanel.updateStatus('${d.order_id}', 'Picked Up')">📦 Picked Up</button>` : ''}
                    ${['Assigned', 'Picked Up'].includes(d.delivery_status) ? `<button class="btn btn-primary btn-sm" onclick="DeliveryPanel.updateStatus('${d.order_id}', 'Out for Delivery')">🛵 Out for Delivery</button>` : ''}
                    <button class="btn btn-success btn-sm" onclick="DeliveryPanel.openPinModal('${d.order_id}', '${Utils.esc(d.payment_method)}', ${d.grand_total})">🔐 Verify PIN & Deliver</button>
                    <button class="btn btn-danger btn-sm" onclick="DeliveryPanel.openFailModal('${d.order_id}')">✕ Failed</button>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      `;
    } else {
      el.innerHTML = `
        <div class="card">
          <div class="card-header"><div class="card-title">Completed Deliveries (${completed.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Order ID</th><th>Customer</th><th>Address</th><th>Amount</th><th>Delivered At</th></tr></thead>
              <tbody>
                ${!completed.length ? `<tr><td colspan="5" class="text-center text-muted">No completed deliveries yet.</td></tr>`
                  : completed.map((d) => `
                    <tr>
                      <td class="fw-600">${Utils.esc(d.order_id)}</td>
                      <td>${Utils.esc(d.customer_name)}</td>
                      <td>${Utils.esc(d.delivery_address)}</td>
                      <td>${Utils.currency(d.grand_total)} (${Utils.esc(d.payment_status)})</td>
                      <td>${Utils.formatDateTime(d.delivered_at)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }
  }

  async function updateStatus(orderId, status) {
    try {
      const res = await API.call('deliveryUpdateStatus', { order_id: orderId, delivery_status: status });
      Utils.toast(res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openPinModal(orderId, paymentMethod, grandTotal) {
    const isCod = paymentMethod === 'Cash on Delivery';
    Utils.openModal(`Complete Delivery — ${orderId}`, `
      <p class="text-muted mb-12">Ask the customer for their <strong>4-digit Delivery Verification PIN</strong> to confirm handover.</p>
      <div class="form-group">
        <label class="form-label">4-Digit Customer PIN *</label>
        <input type="text" id="deliv-pin-input" class="form-control" maxlength="4" inputmode="numeric" pattern="[0-9]{4}" placeholder="Enter 4-digit PIN" style="font-size:24px;text-align:center;letter-spacing:0.4em;font-weight:800;" />
      </div>
      ${isCod ? `
        <label class="flex gap-8 mt-12" style="align-items:center;cursor:pointer;">
          <input type="checkbox" id="deliv-cod-check" checked />
          <span>Collected Cash on Delivery: <strong>${Utils.currency(grandTotal)}</strong></span>
        </label>
      ` : ''}
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-success" onclick="DeliveryPanel.verifyPin('${orderId}')">Verify PIN & Complete</button>
    `);
  }

  async function verifyPin(orderId) {
    const pin = (document.getElementById('deliv-pin-input')?.value || '').trim();
    const codCollected = Boolean(document.getElementById('deliv-cod-check')?.checked);
    if (!/^\d{4}$/.test(pin)) {
      Utils.toast('Please enter a valid 4-digit numeric PIN.', 'warning');
      return;
    }
    try {
      const res = await API.call('deliveryVerifyPin', {
        order_id: orderId,
        pin_code: pin,
        cod_collected: codCollected
      });
      Utils.closeModal();
      Utils.toast(res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openFailModal(orderId) {
    Utils.openModal(`Report Delivery Failed — ${orderId}`, `
      <div class="form-group">
        <label class="form-label">Reason *</label>
        <textarea id="deliv-fail-reason" class="form-control" placeholder="Customer unreachable, wrong address, refused order, etc."></textarea>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="DeliveryPanel.submitFail('${orderId}')">Submit Failed Delivery</button>
    `);
  }

  async function submitFail(orderId) {
    const reason = (document.getElementById('deliv-fail-reason')?.value || '').trim();
    if (!reason) { Utils.toast('Reason is required.', 'warning'); return; }
    try {
      await API.call('deliveryUpdateStatus', { order_id: orderId, delivery_status: 'Delivery Failed', reason });
      Utils.closeModal();
      Utils.toast('Delivery failure reported to manager.', 'warning');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  return { render, switchTab, refresh, updateStatus, openPinModal, verifyPin, openFailModal, submitFail };
})();
