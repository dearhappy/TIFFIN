/**
 * STAGE 2: HOTEL MANAGER / ORDER MANAGEMENT PANEL
 * Receive & manage incoming orders, Confirm/Pending/Reject/Cancel with reasons,
 * set priority, manage meal periods, assign delivery staff, update payments,
 * print receipts, view customer feedback & notifications.
 */
window.ManagerPanel = (function () {
  const state = {
    tab: 'orders',
    mealFilter: 'All',
    statusFilter: 'All',
    search: '',
    dateFilter: '',
    orders: [],
    deliveryStaff: [],
    feedback: [],
    expenses: [],
    expenseCategories: [],
    pnlData: null,
    pnlFrom: '',
    pnlTo: '',
    notifications: []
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
              <div class="fw-700" style="color:#FFF;font-size:14px;">${Utils.esc(b.business_name || 'Tiffin ERP')}</div>
              <div style="font-size:11px;color:#94A3B8;">Hotel Manager Panel</div>
            </div>
          </div>
          <nav class="sidebar-nav">
            <button class="nav-item ${state.tab === 'orders' ? 'active' : ''}" onclick="ManagerPanel.switchTab('orders')">📋 Order Management</button>
            <button class="nav-item ${state.tab === 'expenses' ? 'active' : ''}" onclick="ManagerPanel.switchTab('expenses')">🧾 Kitchen Expenses</button>
            <button class="nav-item ${state.tab === 'pnl' ? 'active' : ''}" onclick="ManagerPanel.switchTab('pnl')">📊 Profit & Loss</button>
            <button class="nav-item ${state.tab === 'feedback' ? 'active' : ''}" onclick="ManagerPanel.switchTab('feedback')">⭐ Customer Feedback</button>
            <button class="nav-item ${state.tab === 'notifications' ? 'active' : ''}" onclick="ManagerPanel.switchTab('notifications')">🔔 Notifications</button>
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
              <button class="nav-item" onclick="window.location.hash='#/admin'">⚙️ Full Business ERP</button>
            </div>
          </nav>
          <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:12px;color:#FFF;font-weight:600;">${Utils.esc(user.full_name)}</div>
            <div style="font-size:11px;color:#94A3B8;margin-bottom:10px;">@${Utils.esc(user.username)} • Manager</div>
            <button class="btn btn-outline btn-sm btn-block" style="color:#FFF;border-color:rgba(255,255,255,0.2);background:transparent;" onclick="App.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="erp-main">
          <header class="erp-topbar">
            <div class="fw-700" style="font-size:16px;">Hotel Manager Operations</div>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" onclick="window.location.hash='#/admin'">⚙️ Full ERP</button>
              <button class="btn btn-outline btn-sm" onclick="ManagerPanel.refresh(false)">↻ Refresh</button>
              <button class="btn btn-danger btn-sm" onclick="App.logout()">Logout</button>
            </div>
          </header>
          <main class="erp-content" id="manager-content">Loading orders...</main>
        </div>
      </div>

      <nav class="mobile-bottom-nav">
        <button class="mobile-nav-btn ${state.tab === 'orders' ? 'active' : ''}" onclick="ManagerPanel.switchTab('orders')"><span>📋</span>Orders</button>
        <button class="mobile-nav-btn ${state.tab === 'expenses' ? 'active' : ''}" onclick="ManagerPanel.switchTab('expenses')"><span>🧾</span>Expenses</button>
        <button class="mobile-nav-btn ${state.tab === 'pnl' ? 'active' : ''}" onclick="ManagerPanel.switchTab('pnl')"><span>📊</span>P&amp;L</button>
        <button class="mobile-nav-btn ${state.tab === 'feedback' ? 'active' : ''}" onclick="ManagerPanel.switchTab('feedback')"><span>⭐</span>Feedback</button>
        <button class="mobile-nav-btn ${state.tab === 'notifications' ? 'active' : ''}" onclick="ManagerPanel.switchTab('notifications')"><span>🔔</span>Alerts</button>
      </nav>
    `;

    await refresh(false);
  }

  async function switchTab(tab) {
    state.tab = tab;
    render(document.getElementById('app-root'));
  }

  async function refresh(silent = true) {
    try {
      const dashRes = await API.call('managerGetDashboard', {}, { silent });
      state.orders = dashRes.orders || [];
      state.deliveryStaff = dashRes.delivery_staff || [];
      state.notifications = dashRes.notifications || [];

      if (state.tab === 'feedback') {
        const fbRes = await API.call('managerGetFeedback', {}, { silent });
        state.feedback = fbRes.feedback || [];
      } else if (state.tab === 'expenses') {
        const expRes = await API.call('managerGetExpenses', {}, { silent });
        state.expenses = expRes.expenses || [];
        state.expenseCategories = expRes.categories || [];
      } else if (state.tab === 'pnl') {
        state.pnlData = await API.call('managerGetProfitLoss', {
          date_from: state.pnlFrom,
          date_to: state.pnlTo
        }, { silent });
      }
      renderTabContent();
    } catch (err) {
      if (!silent) Utils.toast(err.message, 'error');
    }
  }

  function renderTabContent() {
    const el = document.getElementById('manager-content');
    if (!el) return;
    if (state.tab === 'orders') renderOrdersView(el);
    else if (state.tab === 'expenses') renderExpensesView(el);
    else if (state.tab === 'pnl') renderPnLView(el);
    else if (state.tab === 'feedback') renderFeedbackView(el);
    else renderNotificationsView(el);
  }

  function getFilteredOrders() {
    return state.orders.filter((o) => {
      if (state.mealFilter !== 'All' && o.meal_type !== state.mealFilter) return false;
      if (state.statusFilter !== 'All' && o.order_status !== state.statusFilter) return false;
      if (state.dateFilter && String(o.order_date).substring(0, 10) !== state.dateFilter) return false;
      if (state.search) {
        const q = state.search.toLowerCase();
        const hay = `${o.order_id} ${o.customer_name} ${o.customer_mobile}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderOrdersView(el) {
    const newCount = state.orders.filter((o) => o.order_status === 'New').length;
    const prepCount = state.orders.filter((o) => ['Confirmed', 'Preparing'].includes(o.order_status)).length;
    const readyCount = state.orders.filter((o) => o.order_status === 'Ready').length;
    const outCount = state.orders.filter((o) => o.order_status === 'Out for Delivery').length;
    const deliveredCount = state.orders.filter((o) => o.order_status === 'Delivered').length;
    const filtered = getFilteredOrders();

    el.innerHTML = `
      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">New Incoming</div><div class="kpi-value" style="color:var(--info);">${newCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">In Kitchen</div><div class="kpi-value" style="color:var(--warning);">${prepCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Ready</div><div class="kpi-value" style="color:#0F766E;">${readyCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Out for Delivery</div><div class="kpi-value" style="color:#6D28D9;">${outCount}</div></div>
        <div class="kpi-card"><div class="kpi-label">Delivered</div><div class="kpi-value text-success">${deliveredCount}</div></div>
      </div>

      <div class="card mb-16">
        <div class="flex flex-wrap gap-8" style="align-items:center;">
          <input type="text" class="form-control" style="max-width:240px;" placeholder="Search Order ID, name, mobile..." value="${Utils.esc(state.search)}" oninput="ManagerPanel.setFilter('search', this.value)" />
          <input type="date" class="form-control" style="max-width:160px;" value="${Utils.esc(state.dateFilter)}" onchange="ManagerPanel.setFilter('dateFilter', this.value)" />
          <select class="form-control" style="max-width:150px;" onchange="ManagerPanel.setFilter('mealFilter', this.value)">
            ${['All', 'Breakfast', 'Lunch', 'Dinner'].map((m) => `<option value="${m}" ${state.mealFilter === m ? 'selected' : ''}>Meal: ${m}</option>`).join('')}
          </select>
          <select class="form-control" style="max-width:170px;" onchange="ManagerPanel.setFilter('statusFilter', this.value)">
            ${['All', 'New', 'Pending', 'Confirmed', 'Preparing', 'Ready', 'Out for Delivery', 'Delivered', 'Rejected', 'Cancelled'].map((s) => `<option value="${s}" ${state.statusFilter === s ? 'selected' : ''}>Status: ${s}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Orders Queue (${filtered.length})</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Order / Meal</th>
                <th>Customer & Address</th>
                <th>Items</th>
                <th>Total & Payment</th>
                <th>Status & Kitchen</th>
                <th>Delivery & PIN</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${!filtered.length
                ? `<tr><td colspan="7" class="text-center text-muted">No orders match your filters.</td></tr>`
                : filtered.map((o) => `
                  <tr>
                    <td>
                      <div class="fw-700">${Utils.esc(o.order_id)}</div>
                      <div class="text-muted" style="font-size:11px;">${Utils.esc(o.meal_type)} • ${Utils.esc(o.delivery_slot)}</div>
                      <div class="mt-8">${o.priority !== 'Normal' ? Utils.statusBadge(o.priority) : ''}</div>
                    </td>
                    <td>
                      <div class="fw-600">${Utils.esc(o.customer_name)}</div>
                      <div style="font-size:12px;"><a href="tel:${Utils.esc(o.customer_mobile)}">${Utils.esc(o.customer_mobile)}</a></div>
                      <div class="text-muted" style="font-size:11px;max-width:200px;">${Utils.esc(o.fulfillment_type)}: ${Utils.esc(o.delivery_address)}</div>
                    </td>
                    <td style="font-size:12px;">
                      ${(o.items || []).map((it) => `<div>${Utils.esc(it.food_name)} <strong>×${it.quantity}</strong></div>`).join('')}
                      ${o.special_instructions ? `<div class="text-warning mt-8">Note: ${Utils.esc(o.special_instructions)}</div>` : ''}
                    </td>
                    <td>
                      <div class="fw-700">${Utils.currency(o.grand_total)}</div>
                      <div style="font-size:11px;">${Utils.esc(o.payment_method)}</div>
                      <div class="mt-8">${Utils.statusBadge(o.payment_status)}</div>
                    </td>
                    <td>
                      <div>${Utils.statusBadge(o.order_status)}</div>
                      <div class="text-muted mt-8" style="font-size:11px;">Kitchen: ${Utils.esc(o.prep_status || 'Not Started')}</div>
                      ${o.est_ready_time ? `<div style="font-size:11px;color:var(--primary);">Ready: ${Utils.esc(o.est_ready_time)}</div>` : ''}
                    </td>
                    <td style="font-size:12px;">
                      <div>${Utils.esc(o.delivery_person_name || o.delivery_status || 'Unassigned')}</div>
                      ${o.delivery_pin ? `<div class="mt-8"><span class="badge badge-confirmed">PIN: ${Utils.esc(o.delivery_pin)}</span></div>` : ''}
                    </td>
                    <td>
                      <div class="flex flex-wrap gap-8">
                        ${['New', 'Pending'].includes(o.order_status) ? `
                          <button class="btn btn-success btn-sm" onclick="ManagerPanel.quickStatus('${o.order_id}', 'Confirmed')">Confirm</button>
                          <button class="btn btn-warning btn-sm" onclick="ManagerPanel.quickStatus('${o.order_id}', 'Pending')">Pending</button>
                          <button class="btn btn-danger btn-sm" onclick="ManagerPanel.openReasonModal('${o.order_id}', 'Rejected')">Reject</button>
                        ` : ''}
                        ${['Confirmed', 'Preparing', 'Ready'].includes(o.order_status) && o.fulfillment_type === 'Delivery' ? `
                          <button class="btn btn-primary btn-sm" onclick="ManagerPanel.openAssignModal('${o.order_id}')">Assign Delivery</button>
                        ` : ''}
                        ${['Confirmed', 'Preparing', 'Ready', 'Out for Delivery'].includes(o.order_status) ? `
                          <button class="btn btn-success btn-sm" onclick="ManagerPanel.quickStatus('${o.order_id}', 'Delivered')">✓ Mark Delivered</button>
                        ` : ''}
                        ${!['Delivered', 'Rejected', 'Cancelled'].includes(o.order_status) ? `
                          <button class="btn btn-outline btn-sm" onclick="ManagerPanel.openManageModal('${o.order_id}')">Manage</button>
                        ` : ''}
                        <button class="btn btn-outline btn-sm" onclick="ManagerPanel.printReceipt('${o.order_id}')">🖨 Receipt</button>
                      </div>
                    </td>
                  </tr>
                `).join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function setFilter(key, value) {
    state[key] = value;
    renderTabContent();
  }

  async function quickStatus(orderId, status) {
    try {
      const res = await API.call('managerUpdateOrder', { order_id: orderId, order_status: status });
      Utils.toast(res.delivery_pin ? `Order confirmed! Delivery PIN: ${res.delivery_pin}` : res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openReasonModal(orderId, status) {
    Utils.openModal(`${status} Order ${orderId}`, `
      <div class="form-group">
        <label class="form-label">Reason for ${status} *</label>
        <textarea id="mgr-reason" class="form-control" placeholder="Enter clear reason..."></textarea>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Close</button>
      <button class="btn btn-danger" onclick="ManagerPanel.submitReason('${orderId}', '${status}')">Confirm ${status}</button>
    `);
  }

  async function submitReason(orderId, status) {
    const reason = (document.getElementById('mgr-reason')?.value || '').trim();
    if (!reason) { Utils.toast('Reason is required.', 'warning'); return; }
    try {
      await API.call('managerUpdateOrder', { order_id: orderId, order_status: status, status_reason: reason });
      Utils.closeModal();
      Utils.toast(`Order marked as ${status}.`, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openAssignModal(orderId) {
    const options = state.deliveryStaff.map((d) => `<option value="${Utils.esc(d.user_id)}">${Utils.esc(d.full_name)} (${Utils.esc(d.mobile || '')})</option>`).join('');
    Utils.openModal(`Assign Delivery — ${orderId}`, `
      ${!state.deliveryStaff.length
        ? `<p class="text-danger">No active Delivery Personnel accounts found. Ask Master Admin to create Delivery staff accounts.</p>`
        : `<div class="form-group">
             <label class="form-label">Select Delivery Person</label>
             <select id="mgr-dp-select" class="form-control">${options}</select>
           </div>`
      }
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      ${state.deliveryStaff.length ? `<button class="btn btn-primary" onclick="ManagerPanel.submitAssign('${orderId}')">Assign</button>` : ''}
    `);
  }

  async function submitAssign(orderId) {
    const dpId = document.getElementById('mgr-dp-select')?.value;
    try {
      const res = await API.call('managerAssignDelivery', { order_id: orderId, delivery_person_id: dpId });
      Utils.closeModal();
      Utils.toast(res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openManageModal(orderId) {
    const o = state.orders.find((x) => x.order_id === orderId);
    if (!o) return;
    Utils.openModal(`Manage Order ${orderId}`, `
      <div class="form-group">
        <label class="form-label">Order Priority</label>
        <select id="mgr-priority" class="form-control">
          ${['Normal', 'High', 'Urgent'].map((p) => `<option value="${p}" ${o.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Payment Status</label>
        <select id="mgr-pay-status" class="form-control">
          ${['Pending', 'Paid', 'Refunded', 'Cancelled'].map((p) => `<option value="${p}" ${o.payment_status === p ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Cancel Order (optional reason)</label>
        <input type="text" id="mgr-cancel-reason" class="form-control" placeholder="Leave blank unless cancelling..." />
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Close</button>
      <button class="btn btn-danger" onclick="ManagerPanel.cancelFromModal('${orderId}')">Cancel Order</button>
      <button class="btn btn-primary" onclick="ManagerPanel.saveManageModal('${orderId}')">Save Changes</button>
    `);
  }

  async function saveManageModal(orderId) {
    const priority = document.getElementById('mgr-priority').value;
    const paymentStatus = document.getElementById('mgr-pay-status').value;
    try {
      await API.call('managerUpdateOrder', { order_id: orderId, priority });
      await API.call('managerUpdatePayment', { order_id: orderId, payment_status: paymentStatus });
      Utils.closeModal();
      Utils.toast('Order updated.', 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function cancelFromModal(orderId) {
    const reason = (document.getElementById('mgr-cancel-reason')?.value || '').trim();
    if (!reason) { Utils.toast('Enter a cancellation reason first.', 'warning'); return; }
    await submitReason(orderId, 'Cancelled');
  }

  function printReceipt(orderId) {
    const o = state.orders.find((x) => x.order_id === orderId);
    const b = window.AppState.branding || {};
    if (!o) return;
    const logoUrl = b.business_logo_url || 'default-logo.svg';
    const rows = (o.items || []).map((it) => `
      <tr>
        <td>${Utils.esc(it.food_name)}</td>
        <td class="text-right">${it.quantity}</td>
        <td class="text-right">${Utils.currency(it.unit_price)}</td>
        <td class="text-right fw-600">${Utils.currency(it.line_total)}</td>
      </tr>
    `).join('');

    const receiptHtml = `
      <div id="receipt-print-area" style="background:#FFF;padding:18px;border:1px solid var(--border);border-radius:10px;color:#0F172A;">
        <div style="text-align:center;border-bottom:2px dashed #CBD5E1;padding-bottom:14px;margin-bottom:14px;">
          <img src="${Utils.esc(logoUrl)}" alt="Logo" style="width:64px;height:64px;object-fit:contain;border-radius:12px;margin-bottom:8px;" onerror="this.src='default-logo.svg'" />
          <h2 style="margin:0;font-size:20px;color:${Utils.esc(b.primary_color || '#D95D39')};">${Utils.esc(b.business_name || 'Tiffin Business')}</h2>
          ${b.business_tagline ? `<div style="font-size:12px;color:#475569;margin-top:2px;">${Utils.esc(b.business_tagline)}</div>` : ''}
          <div style="font-size:12px;color:#64748B;margin-top:4px;">
            ${Utils.esc(b.business_address || '')}${b.contact_number ? ` • 📞 ${Utils.esc(b.contact_number)}` : ''}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin-bottom:12px;background:#F8FAFC;padding:10px;border-radius:8px;">
          <div><strong>Order ID:</strong> ${Utils.esc(o.order_id)}</div>
          <div><strong>Date:</strong> ${Utils.formatDateTime(o.created_at)}</div>
          <div><strong>Meal / Slot:</strong> ${Utils.esc(o.meal_type)} (${Utils.esc(o.delivery_slot || 'ASAP')})</div>
          <div><strong>Status:</strong> ${Utils.esc(o.order_status)}</div>
          <div style="grid-column:1/-1;"><strong>Customer:</strong> ${Utils.esc(o.customer_name)} (${Utils.esc(o.customer_mobile)})</div>
          <div style="grid-column:1/-1;"><strong>${Utils.esc(o.fulfillment_type)}:</strong> ${Utils.esc(o.delivery_address)}</div>
          ${o.special_instructions ? `<div style="grid-column:1/-1;color:#B45309;"><strong>Instructions:</strong> ${Utils.esc(o.special_instructions)}</div>` : ''}
        </div>

        <table class="data-table" style="margin-bottom:12px;">
          <thead><tr><th>Item</th><th class="text-right">Qty</th><th class="text-right">Rate</th><th class="text-right">Total</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>

        <div style="border-top:2px dashed #CBD5E1;padding-top:10px;font-size:13px;">
          <div class="flex-between"><span>Item Subtotal</span><span>${Utils.currency(o.subtotal)}</span></div>
          <div class="flex-between mt-8"><span>Delivery Charge</span><span>${Number(o.delivery_charge) === 0 ? 'FREE' : Utils.currency(o.delivery_charge)}</span></div>
          ${Number(o.discount_amount) > 0 ? `<div class="flex-between mt-8 text-success"><span>Discount (${Utils.esc(o.discount_code || 'PROMO')})</span><span>−${Utils.currency(o.discount_amount)}</span></div>` : ''}
          <div class="flex-between mt-8 fw-700" style="font-size:16px;border-top:1px solid #E2E8F0;padding-top:8px;">
            <span>Grand Total</span>
            <span style="color:${Utils.esc(b.primary_color || '#D95D39')};">${Utils.currency(o.grand_total)}</span>
          </div>
          <div class="flex-between mt-8" style="font-size:12px;color:#475569;">
            <span>Payment: ${Utils.esc(o.payment_method)}</span>
            <span>Status: <strong>${Utils.esc(o.payment_status)}</strong></span>
          </div>
        </div>

        <div style="text-align:center;margin-top:14px;padding-top:10px;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
          ${Utils.esc(b.invoice_footer_text || 'Thank you for ordering with us!')}
        </div>
      </div>
    `;

    Utils.openModal(`Order Receipt — ${o.order_id}`, receiptHtml, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">← Back</button>
      <button class="btn btn-primary" onclick="ManagerPanel.downloadReceiptHD('${o.order_id}')">⬇ Download HD Image</button>
      <button class="btn btn-secondary" onclick="ManagerPanel.printReceiptArea()">🖨 Print</button>
    `);
  }

  function printReceiptArea() {
    const area = document.getElementById('receipt-print-area');
    if (!area) return;
    let printRoot = document.getElementById('__receipt-print-clone');
    if (!printRoot) {
      printRoot = document.createElement('div');
      printRoot.id = '__receipt-print-clone';
      document.body.appendChild(printRoot);
    }
    printRoot.innerHTML = area.outerHTML;
    const styleId = '__receipt-print-style';
    if (!document.getElementById(styleId)) {
      const st = document.createElement('style');
      st.id = styleId;
      st.textContent = `@media print { body > *:not(#__receipt-print-clone) { display: none !important; } #__receipt-print-clone { display: block !important; padding: 16px; } } @media screen { #__receipt-print-clone { display: none; } }`;
      document.head.appendChild(st);
    }
    window.print();
  }

  async function downloadReceiptHD(orderId) {
    const o = state.orders.find((x) => x.order_id === orderId);
    const b = window.AppState.branding || {};
    if (!o) return;

    Utils.setLoading(true, 'Generating HD Receipt...');
    try {
      const items = o.items || [];
      const W = 1200; // Crisp HD width
      const lineH = 44;
      const H = 960 + items.length * lineH + (o.special_instructions ? 48 : 0);

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // White background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      // Top brand accent bar
      const primary = b.primary_color || '#D95D39';
      ctx.fillStyle = primary;
      ctx.fillRect(0, 0, W, 18);

      // Load logo safely
      const logoSrc = b.business_logo_url || 'default-logo.svg';
      const loadImg = (src) => new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
      let logoImg = await loadImg(logoSrc);
      if (!logoImg && logoSrc !== 'default-logo.svg') {
        logoImg = await loadImg('default-logo.svg');
      }

      let y = 52;
      if (logoImg) {
        const size = 110;
        ctx.drawImage(logoImg, (W - size) / 2, y, size, size);
        y += size + 24;
      }

      const drawCentered = (text, font, color, dy) => {
        ctx.font = font;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.fillText(String(text || ''), W / 2, y);
        y += dy;
      };

      drawCentered(b.business_name || 'Tiffin Business', 'bold 42px Inter, Arial, sans-serif', primary, 36);
      if (b.business_tagline) drawCentered(b.business_tagline, '500 22px Inter, Arial, sans-serif', '#475569', 30);
      const contactLine = [b.business_address, b.contact_number ? 'Ph: ' + b.contact_number : ''].filter(Boolean).join('  •  ');
      if (contactLine) drawCentered(contactLine, '400 20px Inter, Arial, sans-serif', '#64748B', 32);

      // Dashed divider
      y += 10;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke();
      ctx.setLineDash([]);
      y += 38;

      // Order & Customer Metadata Box
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(60, y - 24, W - 120, o.special_instructions ? 210 : 168);
      ctx.textAlign = 'left';
      ctx.font = '600 22px Inter, Arial, sans-serif';
      ctx.fillStyle = '#0F172A';
      ctx.fillText(`Order ID: ${o.order_id}`, 84, y + 10);
      ctx.textAlign = 'right';
      ctx.fillText(`Date: ${Utils.formatDateTime(o.created_at)}`, W - 84, y + 10);

      y += 42;
      ctx.textAlign = 'left';
      ctx.font = '400 22px Inter, Arial, sans-serif';
      ctx.fillText(`Meal: ${o.meal_type} (${o.delivery_slot || 'ASAP'})`, 84, y + 10);
      ctx.textAlign = 'right';
      ctx.fillText(`Status: ${o.order_status}`, W - 84, y + 10);

      y += 42;
      ctx.textAlign = 'left';
      ctx.fillText(`Customer: ${o.customer_name} (${o.customer_mobile})`, 84, y + 10);
      y += 40;
      const addrText = `${o.fulfillment_type}: ${String(o.delivery_address || '').substring(0, 68)}`;
      ctx.fillText(addrText, 84, y + 10);
      if (o.special_instructions) {
        y += 40;
        ctx.fillStyle = '#B45309';
        ctx.fillText(`Note: ${String(o.special_instructions).substring(0, 72)}`, 84, y + 10);
      }

      y += 64;

      // Items Table Header
      ctx.fillStyle = '#F1F5F9';
      ctx.fillRect(60, y - 26, W - 120, 44);
      ctx.fillStyle = '#1E293B';
      ctx.font = 'bold 22px Inter, Arial, sans-serif';
      ctx.textAlign = 'left'; ctx.fillText('Item', 80, y + 4);
      ctx.textAlign = 'right'; ctx.fillText('Qty', 760, y + 4);
      ctx.fillText('Rate', 930, y + 4);
      ctx.fillText('Total', W - 80, y + 4);
      y += 44;

      // Items Rows
      ctx.font = '400 22px Inter, Arial, sans-serif';
      items.forEach((it) => {
        ctx.fillStyle = '#0F172A';
        ctx.textAlign = 'left'; ctx.fillText(String(it.food_name).substring(0, 38), 80, y);
        ctx.textAlign = 'right'; ctx.fillText(String(it.quantity), 760, y);
        ctx.fillText(Utils.currency(it.unit_price), 930, y);
        ctx.font = 'bold 22px Inter, Arial, sans-serif';
        ctx.fillText(Utils.currency(it.line_total), W - 80, y);
        ctx.font = '400 22px Inter, Arial, sans-serif';
        y += lineH;
      });

      // Divider
      y += 8;
      ctx.strokeStyle = '#CBD5E1';
      ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(W - 60, y); ctx.stroke();
      ctx.setLineDash([]);
      y += 40;

      const drawTotalRow = (label, val, bold = false, color = '#0F172A') => {
        ctx.font = (bold ? 'bold 30px' : '400 23px') + ' Inter, Arial, sans-serif';
        ctx.fillStyle = color;
        ctx.textAlign = 'left'; ctx.fillText(label, 80, y);
        ctx.textAlign = 'right'; ctx.fillText(val, W - 80, y);
        y += (bold ? 44 : 36);
      };

      drawTotalRow('Item Subtotal', Utils.currency(o.subtotal));
      drawTotalRow('Delivery Charge', Number(o.delivery_charge) === 0 ? 'FREE' : Utils.currency(o.delivery_charge));
      if (Number(o.discount_amount) > 0) {
        drawTotalRow(`Discount (${o.discount_code || 'PROMO'})`, '-' + Utils.currency(o.discount_amount), false, '#16A34A');
      }
      y += 6;
      drawTotalRow('GRAND TOTAL', Utils.currency(o.grand_total), true, primary);
      drawTotalRow(`Payment: ${o.payment_method}`, `Status: ${o.payment_status}`, false, '#475569');

      // Footer
      y += 28;
      drawCentered(b.invoice_footer_text || 'Thank you for ordering with us!', '500 20px Inter, Arial, sans-serif', '#64748B', 30);

      const filename = `Receipt_${o.order_id}.png`;
      const dataUrl = canvas.toDataURL('image/png');
      await new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) Utils.downloadBlob(blob, filename, 'image/png');
          resolve();
        }, 'image/png');
      });

      // Also display preview image so user can long-press/save on any mobile browser
      Utils.openModal(`HD Receipt Ready — ${o.order_id}`, `
        <div class="text-center">
          <p class="text-muted mb-12" style="font-size:12px;">If the download didn't start automatically, press &amp; hold (or right-click) the image below to save it.</p>
          <img src="${dataUrl}" alt="HD Receipt" style="max-width:100%;border:1px solid var(--border);border-radius:8px;box-shadow:var(--shadow-sm);" />
        </div>
      `, `
        <button class="btn btn-outline" onclick="ManagerPanel.printReceipt('${o.order_id}')">← Back to Receipt</button>
        <button class="btn btn-primary" onclick="Utils.closeModal()">Done</button>
      `);
      Utils.toast('HD Receipt ready!', 'success');
    } catch (err) {
      Utils.toast('Could not generate HD image: ' + err.message, 'error');
    } finally {
      Utils.setLoading(false);
    }
  }

  function renderFeedbackView(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Customer Feedback (${state.feedback.length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Order ID</th><th>Customer</th><th>Overall</th><th>Food / Pack / Delivery</th><th>Comments</th></tr></thead>
            <tbody>
              ${!state.feedback.length ? `<tr><td colspan="6" class="text-center text-muted">No customer feedback yet.</td></tr>`
                : state.feedback.map((f) => `
                  <tr>
                    <td>${Utils.formatDateTime(f.created_at)}</td>
                    <td class="fw-600">${Utils.esc(f.order_id)}</td>
                    <td>${Utils.esc(f.customer_name)}<br/><span class="text-muted" style="font-size:11px;">${Utils.esc(f.customer_mobile)}</span></td>
                    <td class="fw-700" style="color:var(--warning);">${Utils.esc(f.overall_rating)} ★</td>
                    <td>${Utils.esc(f.food_quality_rating)}★ / ${Utils.esc(f.packaging_rating)}★ / ${Utils.esc(f.delivery_rating)}★</td>
                    <td>${Utils.esc(f.comments || '—')}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }


  function renderExpensesView(el) {
    const today = Utils.todayYMD();
    const todayTotal = state.expenses
      .filter((e) => String(e.expense_date).substring(0, 10) === today)
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
    const totalShown = state.expenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    el.innerHTML = `
      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Today's Kitchen Purchases</div><div class="kpi-value" style="color:var(--primary);">${Utils.currency(todayTotal)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Logged Purchases</div><div class="kpi-value">${Utils.currency(totalShown)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Entries Recorded</div><div class="kpi-value">${state.expenses.length}</div></div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Kitchen Purchases & Daily Expenses (${state.expenses.length})</div>
          <button class="btn btn-primary btn-sm" onclick="ManagerPanel.openExpenseModal()">+ Add Kitchen Purchase</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Item Purchased / Details</th>
                <th>Vendor</th>
                <th>Mode</th>
                <th class="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${!state.expenses.length
                ? `<tr><td colspan="6" class="text-center text-muted">No kitchen expenses recorded yet. Click "+ Add Kitchen Purchase" to log items.</td></tr>`
                : state.expenses.map((e) => `
                  <tr>
                    <td>${Utils.esc(e.expense_date)}</td>
                    <td><span class="badge badge-pending">${Utils.esc(e.category)}</span></td>
                    <td class="fw-600">${Utils.esc(e.description || '—')}</td>
                    <td>${Utils.esc(e.vendor_name || '—')}</td>
                    <td>${Utils.esc(e.payment_mode || 'Cash')}</td>
                    <td class="text-right fw-700">${Utils.currency(e.amount)}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openExpenseModal() {
    const defaultCats = [
      'Vegetables & Groceries', 'Raw Materials', 'Milk & Dairy Products',
      'Cooking Gas', 'Packaging Materials', 'Miscellaneous Expenses'
    ];
    const cats = state.expenseCategories.length
      ? state.expenseCategories.map((c) => c.category_name)
      : defaultCats;
    const options = cats.map((name) => `<option value="${Utils.esc(name)}">${Utils.esc(name)}</option>`).join('');

    Utils.openModal('Add Kitchen Purchase Expense', `
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Purchase Date *</label>
          <input type="date" id="mgr-exp-date" class="form-control" value="${Utils.todayYMD()}" />
        </div>
        <div class="form-group">
          <label class="form-label">Category *</label>
          <select id="mgr-exp-cat" class="form-control">${options}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Amount *</label>
          <input type="number" id="mgr-exp-amt" class="form-control" min="1" step="0.01" placeholder="0.00" />
        </div>
        <div class="form-group">
          <label class="form-label">Payment Mode</label>
          <select id="mgr-exp-mode" class="form-control">
            <option>Cash</option>
            <option>UPI</option>
            <option>Bank Transfer</option>
            <option>Card</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Item Purchased & Quantity *</label>
        <input type="text" id="mgr-exp-desc" class="form-control" placeholder="e.g. 10kg Tomatoes, 5kg Onions, 2L Oil" />
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Vendor / Shop Name</label>
          <input type="text" id="mgr-exp-vendor" class="form-control" placeholder="e.g. Sabzi Mandi" />
        </div>
        <div class="form-group">
          <label class="form-label">Bill / Ref No.</label>
          <input type="text" id="mgr-exp-ref" class="form-control" placeholder="Optional" />
        </div>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="ManagerPanel.saveExpense()">Save Purchase</button>
    `);
  }

  async function saveExpense() {
    const desc = (document.getElementById('mgr-exp-desc')?.value || '').trim();
    const amt = document.getElementById('mgr-exp-amt')?.value;
    if (!desc || !amt || Number(amt) <= 0) {
      Utils.toast('Please enter item details and a valid amount.', 'warning');
      return;
    }
    try {
      const res = await API.call('managerAddExpense', {
        expense_date: document.getElementById('mgr-exp-date').value,
        category: document.getElementById('mgr-exp-cat').value,
        amount: amt,
        payment_mode: document.getElementById('mgr-exp-mode').value,
        description: desc,
        vendor_name: (document.getElementById('mgr-exp-vendor')?.value || '').trim(),
        reference_no: (document.getElementById('mgr-exp-ref')?.value || '').trim()
      });
      Utils.closeModal();
      Utils.toast(res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }


  function renderPnLView(el) {
    if (!state.pnlData) {
      el.innerHTML = '<div class="card text-muted">Loading Profit &amp; Loss summary...</div>';
      return;
    }
    const s = state.pnlData.summary;
    const p = state.pnlData.periods;
    const cats = Object.entries(s.expense_by_category || {}).sort((a, b) => b[1] - a[1]);

    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div class="flex gap-8 flex-wrap" style="align-items:center;">
          <input type="date" id="mgr-pnl-from" class="form-control" style="max-width:160px;" value="${Utils.esc(state.pnlFrom)}" />
          <span>to</span>
          <input type="date" id="mgr-pnl-to" class="form-control" style="max-width:160px;" value="${Utils.esc(state.pnlTo)}" />
          <button class="btn btn-primary btn-sm" onclick="ManagerPanel.applyPnLFilter()">Apply</button>
          <button class="btn btn-outline btn-sm" onclick="ManagerPanel.clearPnLFilter()">All Time</button>
        </div>
        <div class="text-muted" style="font-size:12px;">Live sync with Orders, Payments &amp; Kitchen Expenses</div>
      </div>

      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Net Revenue</div><div class="kpi-value" style="color:var(--primary);">${Utils.currency(s.net_revenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Expenses</div><div class="kpi-value text-danger">${Utils.currency(s.total_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Gross Profit</div><div class="kpi-value ${s.gross_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(s.gross_profit)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Net Profit</div><div class="kpi-value ${s.net_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(s.net_profit)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Today's Profit</div><div class="kpi-value ${p.daily.net_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(p.daily.net_profit)}</div></div>
        <div class="kpi-card"><div class="kpi-label">This Month's Profit</div><div class="kpi-value ${p.monthly.net_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(p.monthly.net_profit)}</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Profit &amp; Loss Statement</div></div>
          <table class="data-table">
            <tbody>
              <tr><td>Gross Order &amp; Delivery Revenue</td><td class="text-right fw-600">${Utils.currency(s.total_revenue)}</td></tr>
              <tr><td>Less: Discounts</td><td class="text-right text-danger">−${Utils.currency(s.total_discounts)}</td></tr>
              <tr><td>Less: Refunds</td><td class="text-right text-danger">−${Utils.currency(s.total_refunds)}</td></tr>
              <tr style="background:var(--surface-alt);"><td class="fw-700">Net Revenue</td><td class="text-right fw-700">${Utils.currency(s.net_revenue)}</td></tr>
              <tr><td>Food, Raw Material &amp; Packaging Costs</td><td class="text-right text-danger">−${Utils.currency(s.food_raw_expenses)}</td></tr>
              <tr><td>Delivery Fuel &amp; Maintenance</td><td class="text-right text-danger">−${Utils.currency(s.delivery_expenses)}</td></tr>
              <tr style="background:var(--surface-alt);"><td class="fw-700">Gross Profit</td><td class="text-right fw-700">${Utils.currency(s.gross_profit)}</td></tr>
              <tr><td>Staff Salary Expenses</td><td class="text-right text-danger">−${Utils.currency(s.staff_salary_expenses)}</td></tr>
              <tr><td>Other Operating Expenses</td><td class="text-right text-danger">−${Utils.currency(s.other_expenses)}</td></tr>
              <tr style="background:var(--primary-soft);"><td class="fw-700" style="font-size:15px;">Net Profit</td><td class="text-right fw-700 ${s.net_profit >= 0 ? 'text-success' : 'text-danger'}" style="font-size:15px;">${Utils.currency(s.net_profit)}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Expenses Breakdown by Category</div></div>
          <table class="data-table">
            <thead><tr><th>Expense Category</th><th class="text-right">Total Spent</th></tr></thead>
            <tbody>
              ${!cats.length
                ? `<tr><td colspan="2" class="text-center text-muted">No expenses recorded in this period.</td></tr>`
                : cats.map(([cat, amt]) => `
                  <tr>
                    <td class="fw-600">${Utils.esc(cat)}</td>
                    <td class="text-right fw-700 text-danger">${Utils.currency(amt)}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function applyPnLFilter() {
    state.pnlFrom = document.getElementById('mgr-pnl-from')?.value || '';
    state.pnlTo = document.getElementById('mgr-pnl-to')?.value || '';
    refresh(false);
  }

  function clearPnLFilter() {
    state.pnlFrom = '';
    state.pnlTo = '';
    refresh(false);
  }

  function renderNotificationsView(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Recent Notifications</div></div>
        ${!state.notifications.length ? `<p class="text-muted">No notifications yet.</p>`
          : state.notifications.map((n) => `
            <div style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div class="flex-between">
                <strong>${Utils.esc(n.title)}</strong>
                <span class="text-muted" style="font-size:11px;">${Utils.formatDateTime(n.created_at)}</span>
              </div>
              <div class="text-muted mt-8" style="font-size:13px;">${Utils.esc(n.message)}</div>
            </div>
          `).join('')}
      </div>
    `;
  }

  return {
    render, switchTab, refresh, setFilter, quickStatus,
    openReasonModal, submitReason, openAssignModal, submitAssign,
    openManageModal, saveManageModal, cancelFromModal, printReceipt,
    openExpenseModal, saveExpense, printReceiptArea, downloadReceiptHD, applyPnLFilter, clearPnLFilter
  };
})();
