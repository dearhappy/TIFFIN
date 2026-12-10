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
            <button class="nav-item ${state.tab === 'feedback' ? 'active' : ''}" onclick="ManagerPanel.switchTab('feedback')">⭐ Customer Feedback</button>
            <button class="nav-item ${state.tab === 'notifications' ? 'active' : ''}" onclick="ManagerPanel.switchTab('notifications')">🔔 Notifications</button>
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
      const [dashRes, notifRes] = await Promise.all([
        API.call('managerGetDashboard', {}, { silent }),
        API.call('getNotifications', {}, { silent: true })
      ]);
      state.orders = dashRes.orders || [];
      state.deliveryStaff = dashRes.delivery_staff || [];
      state.notifications = notifRes.notifications || [];

      if (state.tab === 'feedback') {
        const fbRes = await API.call('managerGetFeedback', {}, { silent });
        state.feedback = fbRes.feedback || [];
      } else if (state.tab === 'expenses') {
        const expRes = await API.call('managerGetExpenses', {}, { silent });
        state.expenses = expRes.expenses || [];
        state.expenseCategories = expRes.categories || [];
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
                        ${o.order_status === 'Ready' && o.fulfillment_type === 'Pickup' ? `
                          <button class="btn btn-success btn-sm" onclick="ManagerPanel.quickStatus('${o.order_id}', 'Delivered')">Mark Picked Up</button>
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
    const rows = (o.items || []).map((it) => `
      <tr>
        <td>${Utils.esc(it.food_name)}</td>
        <td class="text-right">${it.quantity}</td>
        <td class="text-right">${Utils.currency(it.unit_price)}</td>
        <td class="text-right">${Utils.currency(it.line_total)}</td>
      </tr>
    `).join('');
    Utils.printHtml(`Receipt - ${o.order_id}`, `
      <div style="text-align:center;margin-bottom:14px;">
        <h2>${Utils.esc(b.business_name || 'Tiffin Business')}</h2>
        <div>${Utils.esc(b.business_address || '')} ${b.contact_number ? '| ' + Utils.esc(b.contact_number) : ''}</div>
      </div>
      <div><strong>Order ID:</strong> ${Utils.esc(o.order_id)} &nbsp;|&nbsp; <strong>Date:</strong> ${Utils.formatDateTime(o.created_at)}</div>
      <div><strong>Customer:</strong> ${Utils.esc(o.customer_name)} (${Utils.esc(o.customer_mobile)})</div>
      <div><strong>Address:</strong> ${Utils.esc(o.delivery_address)} (${Utils.esc(o.meal_type)} • ${Utils.esc(o.delivery_slot)})</div>
      <table>
        <thead><tr><th>Item</th><th class="text-right">Qty</th><th class="text-right">Rate</th><th class="text-right">Total</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="text-right">Subtotal: ${Utils.currency(o.subtotal)}</div>
      <div class="text-right">Delivery: ${Utils.currency(o.delivery_charge)}</div>
      ${o.discount_amount > 0 ? `<div class="text-right">Discount: -${Utils.currency(o.discount_amount)}</div>` : ''}
      <div class="text-right" style="font-size:16px;font-weight:700;margin-top:6px;">Grand Total: ${Utils.currency(o.grand_total)}</div>
      <div class="text-right">Payment: ${Utils.esc(o.payment_method)} (${Utils.esc(o.payment_status)})</div>
      <div class="footer">${Utils.esc(b.invoice_footer_text || 'Thank you for your order!')}</div>
    `);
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
    openExpenseModal, saveExpense
  };
})();
