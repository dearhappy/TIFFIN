/**
 * MASTER ADMIN ERP PANEL (Modules A through I)
 * A: Business Dashboard + Interactive Charts
 * B: Complete Financial Management (Income, Expenses, P&L, Export)
 * C: Staff & Salary Management + Attendance
 * D: User & Access Management + Activity Logs
 * E: Global Application Controls + Maintenance Mode
 * F: Branding & Business Identity Management
 * G: Menu, Daily Menu & Discounts Management
 * H: QR Code & Direct Ordering Link Management
 * I: Reports & Business Analytics + Export
 */
window.AdminPanel = (function () {
  const state = {
    module: 'dashboard',
    dashData: null,
    financeData: null,
    staffData: null,
    usersData: null,
    logsData: [],
    controlsList: [],
    menuData: null,
    reportsData: null,
    dateFrom: '',
    dateTo: '',
    salaryMonth: Utils.todayYMD().substring(0, 7),
    charts: []
  };

  const NAV_ITEMS = [
    { id: 'dashboard', group: 'Daily Operations', icon: '📊', label: 'Business Overview' },
    { id: 'finance', group: 'Money & Reports', icon: '💰', label: 'Income, Expenses & P&L' },
    { id: 'reports', group: 'Money & Reports', icon: '📑', label: 'Reports & Downloads' },
    { id: 'staff', group: 'Team & Menu', icon: '👥', label: 'Staff, Salary & Slips' },
    { id: 'menu', group: 'Team & Menu', icon: '🍱', label: 'Menu & Offers' },
    { id: 'branding', group: 'App Settings', icon: '🎨', label: 'Business Branding' },
    { id: 'qr', group: 'App Settings', icon: '📱', label: 'QR & Ordering Link' },
    { id: 'users', group: 'App Settings', icon: '🔐', label: 'Staff Logins & Access' },
    { id: 'controls', group: 'App Settings', icon: '🎛️', label: 'Feature Toggles' }
  ];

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
              <div style="font-size:11px;color:#94A3B8;">Master Admin ERP</div>
            </div>
          </div>
          <nav class="sidebar-nav">
            <button class="nav-item" style="background:rgba(255,255,255,0.08);color:#FFF;margin-bottom:6px;" onclick="window.location.hash='#/manager'">
              <span>📋</span> Live Orders &amp; Kitchen
            </button>
            ${['Daily Operations', 'Money & Reports', 'Team & Menu', 'App Settings'].map((grp) => `
              <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#94A3B8;padding:10px 10px 4px;font-weight:700;">${grp}</div>
              ${NAV_ITEMS.filter((i) => i.group === grp).map((item) => `
                <button class="nav-item ${state.module === item.id ? 'active' : ''}" onclick="AdminPanel.switchModule('${item.id}')">
                  <span>${item.icon}</span> ${item.label}
                </button>
              `).join('')}
            `).join('')}
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
              <a href="#/order" target="_blank" class="nav-item">🌐 Open Customer Store</a>
            </div>
          </nav>
          <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:12px;color:#FFF;font-weight:600;">${Utils.esc(user.full_name)}</div>
            <div style="font-size:11px;color:#94A3B8;margin-bottom:10px;">${Utils.esc(user.role)} • Full ERP</div>
            <button class="btn btn-outline btn-sm btn-block" style="color:#FFF;border-color:rgba(255,255,255,0.2);" onclick="App.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="erp-main">
          <header class="erp-topbar">
            <div class="fw-700" style="font-size:16px;">${NAV_ITEMS.find((n) => n.id === state.module)?.label || 'Master Admin'}</div>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" onclick="AdminPanel.loadModule(false)">↻ Refresh</button>
              <button class="btn btn-danger btn-sm" onclick="App.logout()">Logout</button>
            </div>
          </header>
          <main class="erp-content" id="admin-content">Loading...</main>
        </div>
      </div>

      <nav class="mobile-bottom-nav">
        ${NAV_ITEMS.slice(0, 5).map((item) => `
          <button class="mobile-nav-btn ${state.module === item.id ? 'active' : ''}" onclick="AdminPanel.switchModule('${item.id}')">
            <span>${item.icon}</span>${item.label.split(' ')[0]}
          </button>
        `).join('')}
        <button class="mobile-nav-btn" onclick="AdminPanel.openMobileMenu()"><span>☰</span>More</button>
      </nav>
    `;
    await loadModule(false);
  }

  function openMobileMenu() {
    Utils.openModal('Admin Modules', `
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${NAV_ITEMS.map((i) => `<button class="btn ${state.module === i.id ? 'btn-primary' : 'btn-outline'} btn-block" onclick="Utils.closeModal();AdminPanel.switchModule('${i.id}')">${i.icon} ${i.label}</button>`).join('')}
      </div>
    `, `<button class="btn btn-outline" onclick="Utils.closeModal()">Close</button>`);
  }

  function switchModule(mod) {
    state.module = mod;
    render(document.getElementById('app-root'));
  }

  function destroyCharts() {
    state.charts.forEach((c) => { try { c.destroy(); } catch (e) {} });
    state.charts = [];
  }

  async function loadModule(silent = true) {
    destroyCharts();
    const el = document.getElementById('admin-content');
    if (!el) return;
    try {
      if (state.module === 'dashboard') {
        state.dashData = await API.call('adminGetDashboard', {}, { silent });
        renderDashboard(el);
      } else if (state.module === 'finance') {
        state.financeData = await API.call('adminGetFinance', { date_from: state.dateFrom, date_to: state.dateTo }, { silent });
        renderFinance(el);
      } else if (state.module === 'staff') {
        state.staffData = await API.call('adminGetStaffData', { salary_month: state.salaryMonth }, { silent });
        renderStaff(el);
      } else if (state.module === 'users') {
        const [uRes, lRes] = await Promise.all([
          API.call('adminGetUsers', {}, { silent }),
          API.call('adminGetActivityLogs', {}, { silent: true })
        ]);
        state.usersData = uRes;
        state.logsData = lRes.logs || [];
        renderUsers(el);
      } else if (state.module === 'controls') {
        const res = await API.call('adminGetControls', {}, { silent });
        state.controlsList = res.controls || [];
        renderControls(el);
      } else if (state.module === 'branding') {
        renderBranding(el);
      } else if (state.module === 'menu') {
        state.menuData = await API.call('adminGetMenuData', {}, { silent });
        renderMenu(el);
      } else if (state.module === 'qr') {
        renderQR(el);
      } else if (state.module === 'reports') {
        state.reportsData = await API.call('adminGetReports', { date_from: state.dateFrom, date_to: state.dateTo }, { silent });
        renderReports(el);
      }
    } catch (err) {
      if (!silent) Utils.toast(err.message, 'error');
      el.innerHTML = `<div class="card text-danger">${Utils.esc(err.message)}</div>`;
    }
  }

  /* ==================== A. BUSINESS DASHBOARD ==================== */

  function renderDashboard(el) {
    const c = state.dashData.counts;
    const f = state.dashData.finance;
    el.innerHTML = `
      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Today's Sales</div><div class="kpi-value" style="color:var(--primary);">${Utils.currency(c.today_sales)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Monthly Sales</div><div class="kpi-value">${Utils.currency(c.monthly_sales)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Collections</div><div class="kpi-value text-success">${Utils.currency(f.total_collections)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Outstanding Payments</div><div class="kpi-value text-warning">${Utils.currency(f.outstanding_payments)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Expenses</div><div class="kpi-value text-danger">${Utils.currency(f.total_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Staff Salaries</div><div class="kpi-value">${Utils.currency(f.staff_salary_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Food & Raw Material</div><div class="kpi-value">${Utils.currency(f.food_raw_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Delivery Expenses</div><div class="kpi-value">${Utils.currency(f.delivery_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Other Expenses</div><div class="kpi-value">${Utils.currency(f.other_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Gross Profit</div><div class="kpi-value ${f.gross_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(f.gross_profit)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Net Profit</div><div class="kpi-value ${f.net_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(f.net_profit)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Orders</div><div class="kpi-value">${c.total_orders}</div></div>
      </div>

      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">New</div><div class="kpi-value" style="color:var(--info);">${c.new_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Pending</div><div class="kpi-value text-warning">${c.pending_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Confirmed</div><div class="kpi-value">${c.confirmed_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Preparing</div><div class="kpi-value">${c.preparing_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Ready</div><div class="kpi-value">${c.ready_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Out for Delivery</div><div class="kpi-value">${c.out_for_delivery}</div></div>
        <div class="kpi-card"><div class="kpi-label">Delivered</div><div class="kpi-value text-success">${c.delivered_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Rejected / Cancelled</div><div class="kpi-value text-danger">${c.rejected_orders + c.cancelled_orders}</div></div>
        <div class="kpi-card"><div class="kpi-label">Breakfast / Lunch / Dinner</div><div class="kpi-value" style="font-size:17px;">${c.breakfast_orders} / ${c.lunch_orders} / ${c.dinner_orders}</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Daily Sales vs Expenses (Recent 14 Days)</div></div>
          <canvas id="chart-sales-trend" height="220"></canvas>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Meal-Period Order Distribution</div></div>
          <canvas id="chart-meal-mix" height="220"></canvas>
        </div>
      </div>
    `;

    if (window.Chart) {
      const trend = state.dashData.trend || [];
      const ctx1 = document.getElementById('chart-sales-trend');
      if (ctx1) {
        state.charts.push(new Chart(ctx1, {
          type: 'bar',
          data: {
            labels: trend.map((t) => t.date),
            datasets: [
              { label: 'Sales', data: trend.map((t) => t.sales), backgroundColor: '#D95D39', borderRadius: 4 },
              { label: 'Expenses', data: trend.map((t) => t.expenses), backgroundColor: '#64748B', borderRadius: 4 }
            ]
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        }));
      }
      const ctx2 = document.getElementById('chart-meal-mix');
      if (ctx2) {
        state.charts.push(new Chart(ctx2, {
          type: 'doughnut',
          data: {
            labels: ['Breakfast', 'Lunch', 'Dinner'],
            datasets: [{ data: [c.breakfast_orders, c.lunch_orders, c.dinner_orders], backgroundColor: ['#F59E0B', '#D95D39', '#1E293B'] }]
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom' } } }
        }));
      }
    }
  }

  /* ==================== B. FINANCIAL MANAGEMENT ==================== */

  function renderFinance(el) {
    const s = state.financeData.summary;
    const p = state.financeData.periods;
    const cats = state.financeData.categories || [];

    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div class="flex gap-8 flex-wrap" style="align-items:center;">
          <input type="date" id="fin-from" class="form-control" style="max-width:160px;" value="${Utils.esc(state.dateFrom)}" />
          <span>to</span>
          <input type="date" id="fin-to" class="form-control" style="max-width:160px;" value="${Utils.esc(state.dateTo)}" />
          <button class="btn btn-primary btn-sm" onclick="AdminPanel.applyDateFilter()">Apply Filter</button>
        </div>
        <div class="flex gap-8">
          <button class="btn btn-success btn-sm" onclick="AdminPanel.openExpenseModal()">+ Record Expense</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportFinanceCSV()">⬇ Export Excel/CSV</button>
          <button class="btn btn-outline btn-sm" onclick="window.print()">🖨 Print / PDF</button>
        </div>
      </div>

      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">${Utils.currency(s.total_revenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Discounts / Refunds</div><div class="kpi-value text-warning">${Utils.currency(s.total_discounts + s.total_refunds)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Net Revenue</div><div class="kpi-value" style="color:var(--primary);">${Utils.currency(s.net_revenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Collections</div><div class="kpi-value text-success">${Utils.currency(s.total_collections)}</div><div class="kpi-sub">Cash: ${Utils.currency(s.cash_collections)} | UPI: ${Utils.currency(s.upi_collections)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Outstanding Unpaid</div><div class="kpi-value text-danger">${Utils.currency(s.outstanding_payments)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Daily / Monthly / Yearly Profit</div><div class="kpi-value" style="font-size:15px;">${Utils.currency(p.daily.net_profit)} / ${Utils.currency(p.monthly.net_profit)} / ${Utils.currency(p.yearly.net_profit)}</div></div>
      </div>

      <div class="grid-2 mb-16">
        <div class="card">
          <div class="card-header"><div class="card-title">Profit & Loss Statement</div></div>
          <table class="data-table">
            <tbody>
              <tr><td>Gross Order & Delivery Revenue</td><td class="text-right fw-600">${Utils.currency(s.total_revenue)}</td></tr>
              <tr><td>Less: Discounts</td><td class="text-right text-danger">−${Utils.currency(s.total_discounts)}</td></tr>
              <tr><td>Less: Refunds</td><td class="text-right text-danger">−${Utils.currency(s.total_refunds)}</td></tr>
              <tr style="background:var(--surface-alt);"><td class="fw-700">Net Revenue</td><td class="text-right fw-700">${Utils.currency(s.net_revenue)}</td></tr>
              <tr><td>Food, Raw Material & Packaging Costs</td><td class="text-right text-danger">−${Utils.currency(s.food_raw_expenses)}</td></tr>
              <tr><td>Delivery Fuel & Maintenance</td><td class="text-right text-danger">−${Utils.currency(s.delivery_expenses)}</td></tr>
              <tr style="background:var(--surface-alt);"><td class="fw-700">Gross Profit</td><td class="text-right fw-700">${Utils.currency(s.gross_profit)}</td></tr>
              <tr><td>Staff Salary Expenses</td><td class="text-right text-danger">−${Utils.currency(s.staff_salary_expenses)}</td></tr>
              <tr><td>Other Operating Expenses (Rent, Utilities, etc.)</td><td class="text-right text-danger">−${Utils.currency(s.other_expenses)}</td></tr>
              <tr style="background:var(--primary-soft);"><td class="fw-700" style="font-size:15px;">Net Profit</td><td class="text-right fw-700 ${s.net_profit >= 0 ? 'text-success' : 'text-danger'}" style="font-size:15px;">${Utils.currency(s.net_profit)}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Expenses Ledger (${state.financeData.expenses.length})</div></div>
          <div class="table-wrap" style="max-height:360px;overflow-y:auto;">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Category</th><th>Description</th><th class="text-right">Amount</th><th></th></tr></thead>
              <tbody>
                ${!state.financeData.expenses.length ? `<tr><td colspan="5" class="text-center text-muted">No expenses recorded.</td></tr>`
                  : state.financeData.expenses.map((e) => `
                    <tr>
                      <td>${Utils.esc(e.expense_date)}</td>
                      <td><span class="badge badge-pending">${Utils.esc(e.category)}</span></td>
                      <td>${Utils.esc(e.description || e.vendor_name || '—')}</td>
                      <td class="text-right fw-600">${Utils.currency(e.amount)}</td>
                      <td><button class="btn btn-danger btn-sm" onclick="AdminPanel.deleteExpense('${e.expense_id}')">×</button></td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Payment Collections & Receivables (${state.financeData.payments.length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Order ID</th><th>Mode</th><th class="text-right">Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${!state.financeData.payments.length ? `<tr><td colspan="6" class="text-center text-muted">No payment records.</td></tr>`
                : state.financeData.payments.slice(0, 60).map((pay) => `
                  <tr>
                    <td>${Utils.esc(pay.payment_date)}</td>
                    <td class="fw-600">${Utils.esc(pay.order_id)}</td>
                    <td>${Utils.esc(pay.payment_method)}</td>
                    <td class="text-right fw-600">${Utils.currency(pay.amount)}</td>
                    <td>${Utils.statusBadge(pay.payment_status)}</td>
                    <td>
                      ${pay.payment_status === 'Pending' ? `<button class="btn btn-success btn-sm" onclick="AdminPanel.markPayment('${pay.order_id}', 'Paid')">Mark Paid</button>` : ''}
                      ${pay.payment_status === 'Paid' && pay.order_id !== 'ADDITIONAL' ? `<button class="btn btn-outline btn-sm" onclick="AdminPanel.markPayment('${pay.order_id}', 'Refunded', ${pay.amount})">Refund</button>` : ''}
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function applyDateFilter() {
    state.dateFrom = document.getElementById('fin-from')?.value || document.getElementById('rpt-from')?.value || '';
    state.dateTo = document.getElementById('fin-to')?.value || document.getElementById('rpt-to')?.value || '';
    loadModule(false);
  }

  function openExpenseModal() {
    const cats = (state.financeData && state.financeData.categories) || [];
    const options = cats.map((c) => `<option value="${Utils.esc(c.category_name)}">${Utils.esc(c.category_name)}</option>`).join('');
    Utils.openModal('Record Business Expense', `
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Date *</label><input type="date" id="exp-date" class="form-control" value="${Utils.todayYMD()}" /></div>
        <div class="form-group"><label class="form-label">Category *</label><select id="exp-cat" class="form-control">${options}</select></div>
        <div class="form-group"><label class="form-label">Amount *</label><input type="number" id="exp-amt" class="form-control" min="1" step="0.01" placeholder="0.00" /></div>
        <div class="form-group"><label class="form-label">Payment Mode</label><select id="exp-mode" class="form-control"><option>Cash</option><option>UPI</option><option>Bank Transfer</option><option>Card</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">Vendor / Supplier</label><input type="text" id="exp-vendor" class="form-control" placeholder="e.g. Local Vegetable Market" /></div>
      <div class="form-group"><label class="form-label">Description</label><input type="text" id="exp-desc" class="form-control" placeholder="Items purchased or bill details" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveExpense()">Save Expense</button>
    `);
  }

  async function saveExpense() {
    try {
      await API.call('adminAddExpense', {
        expense_date: document.getElementById('exp-date').value,
        category: document.getElementById('exp-cat').value,
        amount: document.getElementById('exp-amt').value,
        payment_mode: document.getElementById('exp-mode').value,
        vendor_name: document.getElementById('exp-vendor').value.trim(),
        description: document.getElementById('exp-desc').value.trim()
      });
      Utils.closeModal();
      Utils.toast('Expense recorded.', 'success');
      await loadModule(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function deleteExpense(id) {
    if (!confirm('Delete this expense entry?')) return;
    try {
      await API.call('adminDeleteExpense', { expense_id: id });
      Utils.toast('Expense deleted.', 'success');
      await loadModule(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function markPayment(orderId, status, refundAmount = 0) {
    try {
      await API.call('adminRecordPayment', { order_id: orderId, payment_status: status, refund_amount: refundAmount });
      Utils.toast(`Payment marked ${status}.`, 'success');
      await loadModule(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function exportFinanceCSV() {
    const rows = (state.financeData.expenses || []).map((e) => [e.expense_date, e.category, e.description, e.vendor_name, e.payment_mode, e.amount]);
    Utils.exportCSV(`expenses_${Utils.todayYMD()}.csv`, ['Date', 'Category', 'Description', 'Vendor', 'Mode', 'Amount'], rows);
  }

  /* ==================== C. STAFF & SALARY MANAGEMENT ==================== */

  function renderStaff(el) {
    const staff = state.staffData.staff || [];
    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div class="flex gap-8" style="align-items:center;">
          <label class="form-label" style="margin:0;">Salary Month:</label>
          <input type="month" id="stf-month" class="form-control" style="max-width:170px;" value="${Utils.esc(state.salaryMonth)}" onchange="AdminPanel.changeSalaryMonth(this.value)" />
        </div>
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-primary btn-sm" onclick="AdminPanel.openStaffModal()">+ Add Staff</button>
          <button class="btn btn-success btn-sm" onclick="AdminPanel.openSalaryModal()">💵 Record Salary / Advance</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.openAttendanceModal()">📅 Mark Attendance</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportSalaryCSV()">⬇ Salary Report</button>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-header"><div class="card-title">Staff Directory & Monthly Payroll (${Utils.esc(state.salaryMonth)})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Name & Role</th><th>Mobile</th><th class="text-right">Monthly Salary</th><th class="text-right">Paid</th><th class="text-right">Advance</th><th class="text-right">Pending</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${!staff.length ? `<tr><td colspan="8" class="text-center text-muted">No staff members added yet.</td></tr>`
                : staff.map((s) => `
                  <tr>
                    <td><div class="fw-700">${Utils.esc(s.full_name)}</div><div class="text-muted" style="font-size:11px;">${Utils.esc(s.role)}</div></td>
                    <td>${Utils.esc(s.mobile || '—')}</td>
                    <td class="text-right fw-600">${Utils.currency(s.monthly_salary)}</td>
                    <td class="text-right text-success">${Utils.currency(s.paid_this_month)}</td>
                    <td class="text-right text-warning">${Utils.currency(s.advance_this_month)}</td>
                    <td class="text-right fw-700 text-danger">${Utils.currency(s.pending_salary)}</td>
                    <td>${Utils.statusBadge(s.status)}</td>
                    <td>
                      <div class="flex gap-8 flex-wrap">
                        <button class="btn btn-primary btn-sm" onclick="AdminPanel.openSalarySlip('${s.staff_id}')">🧾 Salary Slip</button>
                        <button class="btn btn-outline btn-sm" onclick="AdminPanel.openStaffModal('${s.staff_id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" onclick="AdminPanel.deleteStaff('${s.staff_id}')">×</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Recent Salary & Advance Transactions</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Staff</th><th>Type</th><th>Month</th><th class="text-right">Amount</th></tr></thead>
              <tbody>
                ${!(state.staffData.salary_records || []).length ? `<tr><td colspan="5" class="text-center text-muted">No salary records.</td></tr>`
                  : state.staffData.salary_records.slice(0, 30).map((r) => `
                    <tr><td>${Utils.esc(r.payment_date)}</td><td>${Utils.esc(r.staff_name)}</td><td>${Utils.esc(r.record_type)}</td><td>${Utils.esc(r.salary_month)}</td><td class="text-right fw-600">${Utils.currency(r.amount)}</td></tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <div class="card-header"><div class="card-title">Recent Attendance & Leave</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Staff</th><th>Status</th><th>Notes</th></tr></thead>
              <tbody>
                ${!(state.staffData.attendance || []).length ? `<tr><td colspan="4" class="text-center text-muted">No attendance records.</td></tr>`
                  : state.staffData.attendance.slice(0, 30).map((a) => `
                    <tr><td>${Utils.esc(a.attendance_date)}</td><td>${Utils.esc(a.staff_name)}</td><td>${Utils.statusBadge(a.status === 'Present' ? 'Active' : (a.status === 'Absent' ? 'Rejected' : 'Pending'))} ${Utils.esc(a.status)}</td><td>${Utils.esc(a.notes || '—')}</td></tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  function changeSalaryMonth(m) { state.salaryMonth = m; loadModule(false); }

  function openStaffModal(staffId = '') {
    const s = staffId ? (state.staffData.staff || []).find((x) => x.staff_id === staffId) : {};
    Utils.openModal(staffId ? 'Edit Staff Member' : 'Add Staff Member', `
      <input type="hidden" id="stf-id" value="${Utils.esc(s.staff_id || '')}" />
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Full Name *</label><input type="text" id="stf-name" class="form-control" value="${Utils.esc(s.full_name || '')}" /></div>
        <div class="form-group"><label class="form-label">Role *</label>
          <select id="stf-role" class="form-control">
            ${['Manager', 'Chef', 'Kitchen Helper', 'Delivery', 'Admin'].map((r) => `<option ${s.role === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Mobile</label><input type="tel" id="stf-mobile" class="form-control" value="${Utils.esc(s.mobile || '')}" /></div>
        <div class="form-group"><label class="form-label">Monthly Salary *</label><input type="number" id="stf-sal" class="form-control" value="${Utils.esc(s.monthly_salary || 0)}" /></div>
        <div class="form-group"><label class="form-label">Joining Date</label><input type="date" id="stf-join" class="form-control" value="${Utils.esc(s.joining_date || Utils.todayYMD())}" /></div>
        <div class="form-group"><label class="form-label">Status</label><select id="stf-status" class="form-control"><option ${s.status !== 'Inactive' ? 'selected' : ''}>Active</option><option ${s.status === 'Inactive' ? 'selected' : ''}>Inactive</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">Address</label><input type="text" id="stf-addr" class="form-control" value="${Utils.esc(s.address || '')}" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveStaff()">Save Staff</button>
    `);
  }

  async function saveStaff() {
    try {
      await API.call('adminSaveStaff', {
        staff_id: document.getElementById('stf-id').value,
        full_name: document.getElementById('stf-name').value.trim(),
        role: document.getElementById('stf-role').value,
        mobile: document.getElementById('stf-mobile').value.trim(),
        monthly_salary: document.getElementById('stf-sal').value,
        joining_date: document.getElementById('stf-join').value,
        status: document.getElementById('stf-status').value,
        address: document.getElementById('stf-addr').value.trim()
      });
      Utils.closeModal();
      Utils.toast('Staff saved.', 'success');
      await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteStaff(id) {
    if (!confirm('Remove this staff member?')) return;
    try { await API.call('adminDeleteStaff', { staff_id: id }); Utils.toast('Removed.', 'success'); await loadModule(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openSalaryModal() {
    const opts = (state.staffData.staff || []).map((s) => `<option value="${s.staff_id}">${Utils.esc(s.full_name)} (Pending: ${Utils.currency(s.pending_salary)})</option>`).join('');
    Utils.openModal('Record Salary / Advance', `
      <div class="form-group"><label class="form-label">Staff Member *</label><select id="sal-stf" class="form-control">${opts}</select></div>
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Type</label><select id="sal-type" class="form-control"><option>Salary Payment</option><option>Advance</option></select></div>
        <div class="form-group"><label class="form-label">Amount *</label><input type="number" id="sal-amt" class="form-control" min="1" /></div>
        <div class="form-group"><label class="form-label">Salary Month</label><input type="month" id="sal-month" class="form-control" value="${Utils.esc(state.salaryMonth)}" /></div>
        <div class="form-group"><label class="form-label">Mode</label><select id="sal-mode" class="form-control"><option>Cash</option><option>UPI</option><option>Bank Transfer</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">Notes</label><input type="text" id="sal-notes" class="form-control" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-success" onclick="AdminPanel.saveSalary()">Record Payout</button>
    `);
  }

  async function saveSalary() {
    try {
      await API.call('adminRecordSalary', {
        staff_id: document.getElementById('sal-stf').value,
        record_type: document.getElementById('sal-type').value,
        amount: document.getElementById('sal-amt').value,
        salary_month: document.getElementById('sal-month').value,
        payment_mode: document.getElementById('sal-mode').value,
        notes: document.getElementById('sal-notes').value.trim()
      });
      Utils.closeModal(); Utils.toast('Salary recorded.', 'success'); await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openAttendanceModal() {
    const opts = (state.staffData.staff || []).map((s) => `<option value="${s.staff_id}">${Utils.esc(s.full_name)}</option>`).join('');
    Utils.openModal('Mark Attendance / Leave', `
      <div class="form-group"><label class="form-label">Staff Member *</label><select id="att-stf" class="form-control">${opts}</select></div>
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Date</label><input type="date" id="att-date" class="form-control" value="${Utils.todayYMD()}" /></div>
        <div class="form-group"><label class="form-label">Status</label><select id="att-status" class="form-control"><option>Present</option><option>Half Day</option><option>Absent</option><option>Leave</option></select></div>
      </div>
      <div class="form-group"><label class="form-label">Notes</label><input type="text" id="att-notes" class="form-control" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveAttendance()">Save Attendance</button>
    `);
  }

  async function saveAttendance() {
    try {
      await API.call('adminRecordAttendance', {
        staff_id: document.getElementById('att-stf').value,
        attendance_date: document.getElementById('att-date').value,
        status: document.getElementById('att-status').value,
        notes: document.getElementById('att-notes').value.trim()
      });
      Utils.closeModal(); Utils.toast('Attendance saved.', 'success'); await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function exportSalaryCSV() {
    const rows = (state.staffData.staff || []).map((s) => [s.full_name, s.role, s.monthly_salary, s.paid_this_month, s.advance_this_month, s.pending_salary]);
    Utils.exportCSV(`salary_report_${state.salaryMonth}.csv`, ['Name', 'Role', 'Monthly Salary', 'Paid', 'Advance', 'Pending'], rows);
  }

  function getStaffAttendanceSummary(staffId, month) {
    const logs = (state.staffData.attendance || []).filter((a) =>
      String(a.staff_id) === String(staffId) && String(a.attendance_date || '').startsWith(month)
    );
    const counts = { Present: 0, 'Half Day': 0, Absent: 0, Leave: 0 };
    logs.forEach((l) => { if (counts[l.status] !== undefined) counts[l.status]++; });
    return counts;
  }

  function openSalarySlip(staffId) {
    const s = (state.staffData.staff || []).find((x) => x.staff_id === staffId);
    if (!s) return;
    const b = window.AppState.branding || {};
    const att = getStaffAttendanceSummary(staffId, state.salaryMonth);
    const logoUrl = b.business_logo_url || 'default-logo.svg';
    const totalPaid = (Number(s.paid_this_month) || 0) + (Number(s.advance_this_month) || 0);

    Utils.openModal(`Salary Slip — ${s.full_name} (${state.salaryMonth})`, `
      <div id="salary-slip-area" style="background:#FFF;padding:18px;border:1px solid var(--border);border-radius:10px;">
        <div style="text-align:center;border-bottom:2px solid var(--border);padding-bottom:12px;margin-bottom:12px;">
          <img src="${Utils.esc(logoUrl)}" alt="Logo" style="width:52px;height:52px;object-fit:contain;border-radius:10px;margin-bottom:6px;" onerror="this.src='default-logo.svg'" />
          <h3 style="margin:0;color:${Utils.esc(b.primary_color || '#D95D39')};">${Utils.esc(b.business_name || 'Tiffin Business')}</h3>
          <div style="font-size:12px;color:#64748B;">Monthly Salary Slip • ${Utils.esc(state.salaryMonth)}</div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;background:#F8FAFC;padding:10px;border-radius:8px;margin-bottom:12px;">
          <div><strong>Employee:</strong> ${Utils.esc(s.full_name)}</div>
          <div><strong>Role:</strong> ${Utils.esc(s.role)}</div>
          <div><strong>Mobile:</strong> ${Utils.esc(s.mobile || '—')}</div>
          <div><strong>Joining Date:</strong> ${Utils.esc(s.joining_date || '—')}</div>
          <div style="grid-column:1/-1;"><strong>Attendance (${Utils.esc(state.salaryMonth)}):</strong> Present: ${att.Present} | Half Day: ${att['Half Day']} | Absent: ${att.Absent} | Leave: ${att.Leave}</div>
        </div>
        <table class="data-table">
          <thead><tr><th>Earnings / Deductions</th><th class="text-right">Amount</th></tr></thead>
          <tbody>
            <tr><td>Monthly Base Salary</td><td class="text-right fw-600">${Utils.currency(s.monthly_salary)}</td></tr>
            <tr><td>Less: Salary Advance Paid</td><td class="text-right text-warning">−${Utils.currency(s.advance_this_month)}</td></tr>
            <tr><td>Less: Salary Payments Made</td><td class="text-right text-success">−${Utils.currency(s.paid_this_month)}</td></tr>
            <tr style="background:#F8FAFC;"><td class="fw-700">Total Disbursed This Month</td><td class="text-right fw-700">${Utils.currency(totalPaid)}</td></tr>
            <tr style="background:var(--primary-soft);"><td class="fw-700">Balance Pending Salary</td><td class="text-right fw-700 text-danger">${Utils.currency(s.pending_salary)}</td></tr>
          </tbody>
        </table>
        <div class="flex-between mt-16" style="padding-top:20px;font-size:11px;color:#64748B;">
          <span>Employee Signature: ____________</span>
          <span>Authorized Signatory: ____________</span>
        </div>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">← Back</button>
      <button class="btn btn-primary" onclick="AdminPanel.downloadSalarySlipHD('${s.staff_id}')">⬇ Download HD Slip</button>
      <button class="btn btn-secondary" onclick="Utils.printHtml('Salary Slip - ${Utils.esc(s.full_name)}', document.getElementById('salary-slip-area').outerHTML)">🖨 Print / PDF</button>
    `);
  }

  async function downloadSalarySlipHD(staffId) {
    const s = (state.staffData.staff || []).find((x) => x.staff_id === staffId);
    if (!s) return;
    const b = window.AppState.branding || {};
    const att = getStaffAttendanceSummary(staffId, state.salaryMonth);
    const totalPaid = (Number(s.paid_this_month) || 0) + (Number(s.advance_this_month) || 0);

    Utils.setLoading(true, 'Generating HD Salary Slip...');
    try {
      const W = 1100, H = 920;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      const primary = b.primary_color || '#D95D39';
      ctx.fillStyle = primary; ctx.fillRect(0, 0, W, 16);

      const loadImg = (src) => new Promise((res) => {
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = () => res(img); img.onerror = () => res(null); img.src = src;
      });
      let logoImg = await loadImg(b.business_logo_url || 'default-logo.svg');
      if (!logoImg) logoImg = await loadImg('default-logo.svg');

      let y = 46;
      if (logoImg) { ctx.drawImage(logoImg, (W - 90) / 2, y, 90, 90); y += 115; }
      ctx.textAlign = 'center';
      ctx.font = 'bold 38px Inter, Arial, sans-serif'; ctx.fillStyle = primary;
      ctx.fillText(b.business_name || 'Tiffin Business', W / 2, y); y += 36;
      ctx.font = '600 22px Inter, Arial, sans-serif'; ctx.fillStyle = '#475569';
      ctx.fillText(`MONTHLY SALARY SLIP — ${state.salaryMonth}`, W / 2, y); y += 44;

      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(60, y, W - 120, 150);
      ctx.textAlign = 'left'; ctx.fillStyle = '#0F172A'; ctx.font = '600 22px Inter, Arial, sans-serif';
      ctx.fillText(`Employee: ${s.full_name}`, 84, y + 40);
      ctx.fillText(`Mobile: ${s.mobile || '—'}`, 84, y + 82);
      ctx.fillText(`Attendance: Present ${att.Present} | Half ${att['Half Day']} | Absent ${att.Absent} | Leave ${att.Leave}`, 84, y + 124);
      ctx.textAlign = 'right';
      ctx.fillText(`Role: ${s.role}`, W - 84, y + 40);
      ctx.fillText(`Joined: ${s.joining_date || '—'}`, W - 84, y + 82);
      y += 190;

      const rows = [
        ['Monthly Base Salary', Utils.currency(s.monthly_salary), '#0F172A', false],
        ['Less: Advance Paid', '-' + Utils.currency(s.advance_this_month), '#D97706', false],
        ['Less: Salary Paid', '-' + Utils.currency(s.paid_this_month), '#16A34A', false],
        ['Total Disbursed This Month', Utils.currency(totalPaid), '#0F172A', true],
        ['Pending Balance', Utils.currency(s.pending_salary), '#DC2626', true]
      ];
      rows.forEach(([lbl, val, col, bold]) => {
        ctx.fillStyle = bold ? '#F1F5F9' : '#FFFFFF';
        ctx.fillRect(60, y - 28, W - 120, 50);
        ctx.strokeStyle = '#E2E8F0'; ctx.strokeRect(60, y - 28, W - 120, 50);
        ctx.font = (bold ? 'bold 24px' : '400 22px') + ' Inter, Arial, sans-serif';
        ctx.fillStyle = col;
        ctx.textAlign = 'left'; ctx.fillText(lbl, 84, y + 4);
        ctx.textAlign = 'right'; ctx.fillText(val, W - 84, y + 4);
        y += 54;
      });

      y += 70;
      ctx.font = '500 20px Inter, Arial, sans-serif'; ctx.fillStyle = '#64748B';
      ctx.textAlign = 'left'; ctx.fillText('Employee Signature: ___________________', 80, y);
      ctx.textAlign = 'right'; ctx.fillText('Authorized Signatory: ___________________', W - 80, y);

      const filename = `Salary_Slip_${s.full_name.replace(/\s+/g, '_')}_${state.salaryMonth}.png`;
      const dataUrl = canvas.toDataURL('image/png');
      await new Promise((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) Utils.downloadBlob(blob, filename, 'image/png');
          resolve();
        }, 'image/png');
      });

      Utils.openModal(`HD Salary Slip Ready — ${s.full_name}`, `
        <div class="text-center">
          <p class="text-muted mb-12" style="font-size:12px;">If download didn't start automatically, press &amp; hold (or right-click) the image to save.</p>
          <img src="${dataUrl}" alt="Salary Slip" style="max-width:100%;border:1px solid var(--border);border-radius:8px;" />
        </div>
      `, `
        <button class="btn btn-outline" onclick="AdminPanel.openSalarySlip('${s.staff_id}')">← Back</button>
        <button class="btn btn-primary" onclick="Utils.closeModal()">Done</button>
      `);
    } finally {
      Utils.setLoading(false);
    }
  }

  /* ==================== D. USER & ACCESS MANAGEMENT ==================== */

  function renderUsers(el) {
    const users = (state.usersData && state.usersData.users) || [];
    el.innerHTML = `
      <div class="card mb-16">
        <div class="card-header">
          <div class="card-title">Application User Accounts (${users.length})</div>
          <button class="btn btn-primary btn-sm" onclick="AdminPanel.openUserModal()">+ Create User Account</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Username</th><th>Full Name</th><th>Role</th><th>Mobile</th><th>Last Login</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${users.map((u) => `
                <tr>
                  <td class="fw-700">@${Utils.esc(u.username)}</td>
                  <td>${Utils.esc(u.full_name)}</td>
                  <td><span class="badge badge-confirmed">${Utils.esc(u.role)}</span></td>
                  <td>${Utils.esc(u.mobile || '—')}</td>
                  <td style="font-size:12px;">${Utils.formatDateTime(u.last_login)}</td>
                  <td>${Utils.statusBadge(u.is_active ? 'Active' : 'Inactive')}</td>
                  <td>
                    <div class="flex gap-8 flex-wrap">
                      <button class="btn btn-outline btn-sm" onclick="AdminPanel.openUserModal('${u.user_id}')">Edit</button>
                      <button class="btn btn-outline btn-sm" onclick="AdminPanel.openResetPwdModal('${u.user_id}', '${Utils.esc(u.username)}')">Reset Pwd</button>
                      <button class="btn ${u.is_active ? 'btn-danger' : 'btn-success'} btn-sm" onclick="AdminPanel.toggleUser('${u.user_id}', ${!u.is_active})">${u.is_active ? 'Deactivate' : 'Activate'}</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Security & Activity Audit Logs (Latest 150)</div></div>
        <div class="table-wrap" style="max-height:360px;overflow-y:auto;">
          <table class="data-table">
            <thead><tr><th>Timestamp</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>Details</th><th>Status</th></tr></thead>
            <tbody>
              ${state.logsData.map((l) => `
                <tr>
                  <td style="font-size:11px;">${Utils.formatDateTime(l.timestamp)}</td>
                  <td>${Utils.esc(l.username)}</td>
                  <td>${Utils.esc(l.role)}</td>
                  <td class="fw-600">${Utils.esc(l.action)}</td>
                  <td>${Utils.esc(l.entity_id)}</td>
                  <td style="font-size:12px;">${Utils.esc(l.details)}</td>
                  <td>${Utils.statusBadge(l.status === 'SUCCESS' ? 'Active' : 'Rejected')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openUserModal(userId = '') {
    const u = userId ? (state.usersData.users || []).find((x) => x.user_id === userId) : {};
    Utils.openModal(userId ? 'Edit User Account' : 'Create Individual Staff Account', `
      <input type="hidden" id="usr-id" value="${Utils.esc(u.user_id || '')}" />
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Username *</label><input type="text" id="usr-username" class="form-control" value="${Utils.esc(u.username || '')}" placeholder="e.g. chef_ravi" /></div>
        <div class="form-group"><label class="form-label">Role *</label>
          <select id="usr-role" class="form-control">
            ${['ADMIN', 'MANAGER', 'CHEF', 'DELIVERY'].map((r) => `<option value="${r}" ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Full Name *</label><input type="text" id="usr-name" class="form-control" value="${Utils.esc(u.full_name || '')}" /></div>
        <div class="form-group"><label class="form-label">Mobile</label><input type="tel" id="usr-mobile" class="form-control" value="${Utils.esc(u.mobile || '')}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Email</label><input type="email" id="usr-email" class="form-control" value="${Utils.esc(u.email || '')}" /></div>
      <div class="form-group"><label class="form-label">${userId ? 'New Password (leave blank to keep current)' : 'Individual Password (min 6 chars) *'}</label><input type="password" id="usr-pwd" class="form-control" placeholder="Unique strong password" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveUser()">Save User</button>
    `);
  }

  async function saveUser() {
    try {
      await API.call('adminSaveUser', {
        user_id: document.getElementById('usr-id').value,
        username: document.getElementById('usr-username').value.trim(),
        role: document.getElementById('usr-role').value,
        full_name: document.getElementById('usr-name').value.trim(),
        mobile: document.getElementById('usr-mobile').value.trim(),
        email: document.getElementById('usr-email').value.trim(),
        password: document.getElementById('usr-pwd').value
      });
      Utils.closeModal(); Utils.toast('User account saved.', 'success'); await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openResetPwdModal(userId, username) {
    Utils.openModal(`Reset Password — @${username}`, `
      <div class="form-group"><label class="form-label">New Password (min 6 chars) *</label><input type="password" id="rst-pwd" class="form-control" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-danger" onclick="AdminPanel.resetPassword('${userId}')">Update Password</button>
    `);
  }

  async function resetPassword(userId) {
    try {
      await API.call('adminResetPassword', { user_id: userId, new_password: document.getElementById('rst-pwd').value });
      Utils.closeModal(); Utils.toast('Password updated.', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function toggleUser(userId, isActive) {
    try {
      await API.call('adminToggleUser', { user_id: userId, is_active: isActive });
      Utils.toast('User account updated.', 'success');
      await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* ==================== E. GLOBAL APPLICATION CONTROLS ==================== */

  function renderControls(el) {
    const groups = {};
    state.controlsList.forEach((c) => {
      const cat = c.category || 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(c);
    });

    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div>
          <div class="card-title">Centralized Feature & Maintenance Controls</div>
          <div class="text-muted" style="font-size:12px;">Changes take effect immediately across Customer, Manager, Chef, and Delivery panels.</div>
        </div>
        <button class="btn btn-primary" onclick="AdminPanel.saveControls()">Save All Controls</button>
      </div>
      <div class="grid-2">
        ${Object.keys(groups).map((cat) => `
          <div class="card">
            <div class="card-header"><div class="card-title">${Utils.esc(cat)} Controls</div></div>
            ${groups[cat].map((c) => `
              <div class="flex-between" style="padding:10px 0;border-bottom:1px solid var(--border);">
                <div>
                  <div class="fw-600">${Utils.esc(c.label)}</div>
                  <div class="text-muted" style="font-size:11px;"><code>${Utils.esc(c.control_key)}</code></div>
                </div>
                <label class="switch">
                  <input type="checkbox" class="ctrl-toggle" data-key="${Utils.esc(c.control_key)}" ${String(c.control_value).toLowerCase() === 'true' ? 'checked' : ''} />
                  <span class="slider"></span>
                </label>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;
  }

  async function saveControls() {
    const controls = {};
    document.querySelectorAll('.ctrl-toggle').forEach((el) => {
      controls[el.dataset.key] = el.checked;
    });
    try {
      const res = await API.call('adminUpdateControls', { controls });
      window.AppState.controls = res.controls;
      Utils.toast(res.message, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* ==================== F. BRANDING & IDENTITY ==================== */

  function renderBranding(el) {
    const b = window.AppState.branding || {};
    el.innerHTML = `
      <form class="card" onsubmit="AdminPanel.saveBranding(event)">
        <div class="card-header">
          <div class="card-title">White-Label Business Identity & Theme</div>
          <button type="submit" class="btn btn-primary">Save Branding</button>
        </div>
        <div class="grid-2">
          <div class="form-group"><label class="form-label">Business Name</label><input type="text" id="br-business_name" class="form-control" value="${Utils.esc(b.business_name)}" /></div>
          <div class="form-group"><label class="form-label">Tagline</label><input type="text" id="br-business_tagline" class="form-control" value="${Utils.esc(b.business_tagline)}" /></div>
          <div class="form-group"><label class="form-label">Contact Phone</label><input type="text" id="br-contact_number" class="form-control" value="${Utils.esc(b.contact_number)}" /></div>
          <div class="form-group"><label class="form-label">WhatsApp Number</label><input type="text" id="br-whatsapp_number" class="form-control" value="${Utils.esc(b.whatsapp_number)}" /></div>
          <div class="form-group"><label class="form-label">Email Address</label><input type="email" id="br-email_address" class="form-control" value="${Utils.esc(b.email_address)}" /></div>
          <div class="form-group"><label class="form-label">Opening Hours</label><input type="text" id="br-opening_hours" class="form-control" value="${Utils.esc(b.opening_hours)}" /></div>
          <div class="form-group"><label class="form-label">Business Address</label><input type="text" id="br-business_address" class="form-control" value="${Utils.esc(b.business_address)}" /></div>
          <div class="form-group"><label class="form-label">UPI ID (for customer display)</label><input type="text" id="br-upi_id" class="form-control" value="${Utils.esc(b.upi_id)}" placeholder="business@upi" /></div>
        </div>
        <div class="form-group"><label class="form-label">Business Description</label><textarea id="br-business_description" class="form-control">${Utils.esc(b.business_description)}</textarea></div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Primary Color</label><input type="color" id="br-primary_color" class="form-control" style="height:42px;" value="${Utils.esc(b.primary_color || '#D95D39')}" /></div>
          <div class="form-group"><label class="form-label">Secondary Color</label><input type="color" id="br-secondary_color" class="form-control" style="height:42px;" value="${Utils.esc(b.secondary_color || '#1E293B')}" /></div>
          <div class="form-group"><label class="form-label">Background Color</label><input type="color" id="br-background_color" class="form-control" style="height:42px;" value="${Utils.esc(b.background_color || '#F8FAFC')}" /></div>
        </div>
        <div class="grid-3">
          <div class="form-group"><label class="form-label">Delivery Charge</label><input type="number" id="br-delivery_charge_default" class="form-control" value="${Utils.esc(b.delivery_charge_default || 20)}" /></div>
          <div class="form-group"><label class="form-label">Minimum Order Amount</label><input type="number" id="br-min_order_amount" class="form-control" value="${Utils.esc(b.min_order_amount || 50)}" /></div>
          <div class="form-group"><label class="form-label">Free Delivery Above</label><input type="number" id="br-free_delivery_above" class="form-control" value="${Utils.esc(b.free_delivery_above || 300)}" /></div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Business Logo URL (or Upload Image)</label>
            <input type="text" id="br-business_logo_url" class="form-control mb-12" value="${Utils.esc(b.business_logo_url)}" placeholder="https://... or upload below" />
            <input type="file" accept="image/*" onchange="AdminPanel.uploadLogoFile(this, 'br-business_logo_url')" />
          </div>
          <div class="form-group">
            <label class="form-label">Favicon URL</label>
            <input type="text" id="br-favicon_url" class="form-control" value="${Utils.esc(b.favicon_url)}" placeholder="https://..." />
          </div>
          <div class="form-group"><label class="form-label">Customer Banner Headline</label><input type="text" id="br-ordering_banner_text" class="form-control" value="${Utils.esc(b.ordering_banner_text)}" /></div>
          <div class="form-group"><label class="form-label">Login Page Title</label><input type="text" id="br-login_branding_text" class="form-control" value="${Utils.esc(b.login_branding_text)}" /></div>
          <div class="form-group"><label class="form-label">Invoice Footer Text</label><input type="text" id="br-invoice_footer_text" class="form-control" value="${Utils.esc(b.invoice_footer_text)}" /></div>
          <div class="form-group"><label class="form-label">Website Footer Text</label><input type="text" id="br-footer_text" class="form-control" value="${Utils.esc(b.footer_text)}" /></div>
        </div>
      </form>
    `;
  }

  async function uploadLogoFile(input, targetId) {
    const file = input.files && input.files[0];
    if (!file) return;
    const dataUrl = await Utils.fileToBase64(file, 256);
    document.getElementById(targetId).value = dataUrl;
    Utils.toast('Logo prepared. Click Save Branding to apply.', 'info');
  }

  async function saveBranding(e) {
    e.preventDefault();
    const keys = [
      'business_name', 'business_tagline', 'business_description', 'business_logo_url', 'favicon_url',
      'contact_number', 'whatsapp_number', 'email_address', 'business_address', 'opening_hours',
      'primary_color', 'secondary_color', 'background_color', 'login_branding_text',
      'ordering_banner_text', 'invoice_footer_text', 'footer_text', 'upi_id',
      'delivery_charge_default', 'min_order_amount', 'free_delivery_above'
    ];
    const branding = {};
    keys.forEach((k) => {
      const el = document.getElementById('br-' + k);
      if (el) branding[k] = el.value;
    });
    try {
      const res = await API.call('adminUpdateBranding', { branding });
      window.AppState.branding = res.branding;
      App.applyBranding(res.branding);
      Utils.toast(res.message, 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* ==================== G. MENU & DISCOUNTS ==================== */

  function renderMenu(el) {
    const items = (state.menuData && state.menuData.food_menu) || [];
    const discounts = (state.menuData && state.menuData.discounts) || [];
    el.innerHTML = `
      <div class="card mb-16">
        <div class="card-header">
          <div class="card-title">Food Menu Items (${items.length})</div>
          <button class="btn btn-primary btn-sm" onclick="AdminPanel.openFoodModal()">+ Add Food Item</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Item</th><th>Meal</th><th>Category</th><th class="text-right">Price</th><th>Prep</th><th>Availability</th><th>Actions</th></tr></thead>
            <tbody>
              ${!items.length ? `<tr><td colspan="7" class="text-center text-muted">No food items added yet. Click "+ Add Food Item" to build your menu.</td></tr>`
                : items.map((f) => `
                  <tr>
                    <td><div class="fw-700">${Utils.esc(f.name)}</div><div class="text-muted" style="font-size:11px;">${Utils.esc(f.description || '')}</div></td>
                    <td>${Utils.esc(f.meal_type)}</td>
                    <td>${Utils.esc(f.category)}</td>
                    <td class="text-right fw-600">${Utils.currency(f.offer_price > 0 ? f.offer_price : f.price)} ${f.offer_price > 0 ? `<small class="text-muted" style="text-decoration:line-through;">${Utils.currency(f.price)}</small>` : ''}</td>
                    <td>${Utils.esc(f.prep_time_minutes || 20)}m</td>
                    <td>${Utils.statusBadge(String(f.is_available).toLowerCase() === 'true' ? 'Active' : 'Inactive')}</td>
                    <td>
                      <button class="btn btn-outline btn-sm" onclick="AdminPanel.openFoodModal('${f.food_id}')">Edit</button>
                      <button class="btn btn-danger btn-sm" onclick="AdminPanel.deleteFood('${f.food_id}')">×</button>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="card-title">Promo Codes & Discounts (${discounts.length})</div>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.openDiscountModal()">+ Add Discount Code</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Code</th><th>Type & Value</th><th>Min Order</th><th>Valid Until</th><th>Status</th><th></th></tr></thead>
            <tbody>
              ${!discounts.length ? `<tr><td colspan="6" class="text-center text-muted">No discount codes configured.</td></tr>`
                : discounts.map((d) => `
                  <tr>
                    <td class="fw-700">${Utils.esc(d.code)}</td>
                    <td>${d.discount_type === 'PERCENT' ? d.discount_value + '%' : Utils.currency(d.discount_value)}</td>
                    <td>${Utils.currency(d.min_order_amount)}</td>
                    <td>${Utils.esc(d.valid_until || 'No expiry')}</td>
                    <td>${Utils.statusBadge(String(d.is_active).toLowerCase() === 'true' ? 'Active' : 'Inactive')}</td>
                    <td><button class="btn btn-danger btn-sm" onclick="AdminPanel.deleteDiscount('${d.discount_id}')">×</button></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openFoodModal(foodId = '') {
    const f = foodId ? (state.menuData.food_menu || []).find((x) => x.food_id === foodId) : {};
    Utils.openModal(foodId ? 'Edit Food Item' : 'Add Food Item', `
      <input type="hidden" id="fd-id" value="${Utils.esc(f.food_id || '')}" />
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Item Name *</label><input type="text" id="fd-name" class="form-control" value="${Utils.esc(f.name || '')}" placeholder="e.g. Executive Veg Thali" /></div>
        <div class="form-group"><label class="form-label">Meal Type *</label>
          <select id="fd-meal" class="form-control">
            ${['Breakfast', 'Lunch', 'Dinner', 'All'].map((m) => `<option ${f.meal_type === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
        <div class="form-group"><label class="form-label">Category</label><input type="text" id="fd-cat" class="form-control" value="${Utils.esc(f.category || 'Tiffin Meal')}" /></div>
        <div class="form-group"><label class="form-label">Prep Time (mins)</label><input type="number" id="fd-prep" class="form-control" value="${Utils.esc(f.prep_time_minutes || 20)}" /></div>
        <div class="form-group"><label class="form-label">Regular Price *</label><input type="number" id="fd-price" class="form-control" value="${Utils.esc(f.price || '')}" /></div>
        <div class="form-group"><label class="form-label">Offer Price (0 = none)</label><input type="number" id="fd-offer" class="form-control" value="${Utils.esc(f.offer_price || 0)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Description</label><textarea id="fd-desc" class="form-control">${Utils.esc(f.description || '')}</textarea></div>
      <div class="form-group">
        <label class="form-label">Food Photo URL (or Upload)</label>
        <input type="text" id="fd-img" class="form-control mb-12" value="${Utils.esc(f.image_url || '')}" />
        <input type="file" accept="image/*" onchange="AdminPanel.uploadLogoFile(this, 'fd-img')" />
      </div>
      <div class="flex gap-12">
        <label><input type="checkbox" id="fd-veg" ${String(f.is_veg) !== 'false' ? 'checked' : ''} /> Pure Veg</label>
        <label><input type="checkbox" id="fd-avail" ${String(f.is_available) !== 'false' ? 'checked' : ''} /> In Stock / Available</label>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveFood()">Save Item</button>
    `);
  }

  async function saveFood() {
    try {
      await API.call('adminSaveFoodItem', {
        food_id: document.getElementById('fd-id').value,
        name: document.getElementById('fd-name').value.trim(),
        meal_type: document.getElementById('fd-meal').value,
        category: document.getElementById('fd-cat').value.trim(),
        prep_time_minutes: document.getElementById('fd-prep').value,
        price: document.getElementById('fd-price').value,
        offer_price: document.getElementById('fd-offer').value,
        description: document.getElementById('fd-desc').value.trim(),
        image_url: document.getElementById('fd-img').value.trim(),
        is_veg: document.getElementById('fd-veg').checked,
        is_available: document.getElementById('fd-avail').checked,
        is_active: true
      });
      Utils.closeModal(); Utils.toast('Menu item saved.', 'success'); await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteFood(id) {
    if (!confirm('Delete this food item?')) return;
    try { await API.call('adminDeleteFoodItem', { food_id: id }); Utils.toast('Deleted.', 'success'); await loadModule(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  function openDiscountModal() {
    Utils.openModal('Add Promo / Discount Code', `
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Code *</label><input type="text" id="dsc-code" class="form-control" placeholder="e.g. TIFFIN10" /></div>
        <div class="form-group"><label class="form-label">Type</label><select id="dsc-type" class="form-control"><option value="FLAT">Flat Amount</option><option value="PERCENT">Percentage (%)</option></select></div>
        <div class="form-group"><label class="form-label">Value *</label><input type="number" id="dsc-val" class="form-control" /></div>
        <div class="form-group"><label class="form-label">Min Order Amount</label><input type="number" id="dsc-min" class="form-control" value="0" /></div>
        <div class="form-group"><label class="form-label">Max Discount (for %)</label><input type="number" id="dsc-max" class="form-control" value="0" /></div>
        <div class="form-group"><label class="form-label">Valid Until</label><input type="date" id="dsc-until" class="form-control" /></div>
      </div>
      <div class="form-group"><label class="form-label">Description</label><input type="text" id="dsc-desc" class="form-control" /></div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="AdminPanel.saveDiscount()">Save Discount</button>
    `);
  }

  async function saveDiscount() {
    try {
      await API.call('adminSaveDiscount', {
        code: document.getElementById('dsc-code').value.trim(),
        discount_type: document.getElementById('dsc-type').value,
        discount_value: document.getElementById('dsc-val').value,
        min_order_amount: document.getElementById('dsc-min').value,
        max_discount: document.getElementById('dsc-max').value,
        valid_until: document.getElementById('dsc-until').value,
        description: document.getElementById('dsc-desc').value.trim()
      });
      Utils.closeModal(); Utils.toast('Discount saved.', 'success'); await loadModule(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function deleteDiscount(id) {
    try { await API.call('adminDeleteDiscount', { discount_id: id }); Utils.toast('Removed.', 'success'); await loadModule(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* ==================== H. QR CODE & ORDERING LINK ==================== */

  function renderQR(el) {
    const b = window.AppState.branding || {};
    const defaultUrl = window.location.origin + window.location.pathname + '#/order';
    const targetUrl = b.qr_target_url || defaultUrl;

    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <div class="card-header"><div class="card-title">Direct Customer Ordering Link</div></div>
          <p class="text-muted mb-12">Share this link on WhatsApp, Instagram, or print the QR code on tiffin boxes and pamphlets. It opens the customer menu directly without exposing staff logins.</p>
          <div class="form-group">
            <label class="form-label">Customer Ordering URL</label>
            <input type="text" id="qr-url-input" class="form-control" value="${Utils.esc(targetUrl)}" />
          </div>
          <div class="flex flex-wrap gap-8">
            <button class="btn btn-primary" onclick="AdminPanel.generateQR()">Update QR Preview</button>
            <button class="btn btn-outline" onclick="AdminPanel.copyQRUrl()">📋 Copy Link</button>
            <button class="btn btn-success" onclick="AdminPanel.downloadQR()">⬇ Download PNG</button>
            <button class="btn btn-outline" onclick="AdminPanel.printQRPoster()">🖨 Print QR Poster</button>
          </div>
        </div>
        <div class="card text-center">
          <div class="card-header"><div class="card-title">Branded Customer QR Code</div></div>
          <div style="font-weight:800;font-size:18px;color:var(--primary);">${Utils.esc(b.business_name || 'Scan to Order')}</div>
          <div class="text-muted mb-12" style="font-size:12px;">${Utils.esc(b.business_tagline || 'Scan with your phone camera to order fresh tiffins')}</div>
          <div id="qr-canvas-box" style="display:inline-block;padding:16px;background:#FFF;border:2px solid var(--border);border-radius:12px;"></div>
        </div>
      </div>
    `;
    setTimeout(generateQR, 100);
  }

  function generateQR() {
    const box = document.getElementById('qr-canvas-box');
    const url = document.getElementById('qr-url-input')?.value.trim();
    if (!box || !url) return;
    box.innerHTML = '';
    if (window.QRCode) {
      new QRCode(box, { text: url, width: 220, height: 220, colorDark: '#0F172A', colorLight: '#FFFFFF', correctLevel: QRCode.CorrectLevel.H });
    } else {
      box.innerHTML = `<p class="text-muted">QR library loading... Direct link: ${Utils.esc(url)}</p>`;
    }
  }

  function copyQRUrl() {
    const url = document.getElementById('qr-url-input')?.value.trim();
    navigator.clipboard?.writeText(url).then(() => Utils.toast('Ordering link copied!', 'success'));
  }

  function downloadQR() {
    const canvas = document.querySelector('#qr-canvas-box canvas');
    if (!canvas) { Utils.toast('Generate QR first.', 'warning'); return; }
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'tiffin-ordering-qr.png';
    a.click();
  }

  function printQRPoster() {
    const b = window.AppState.branding || {};
    const canvas = document.querySelector('#qr-canvas-box canvas');
    const imgData = canvas ? canvas.toDataURL('image/png') : '';
    Utils.printHtml('Customer Ordering QR Poster', `
      <div style="text-align:center;padding:30px;border:3px solid #0F172A;border-radius:16px;">
        <h1 style="font-size:28px;color:${Utils.esc(b.primary_color || '#D95D39')};">${Utils.esc(b.business_name || 'Fresh Tiffin Service')}</h1>
        <p style="font-size:15px;color:#475569;">${Utils.esc(b.business_tagline || '')}</p>
        <div style="margin:24px 0;"><img src="${imgData}" style="width:260px;height:260px;" /></div>
        <h2>Scan QR Code to Order Breakfast, Lunch & Dinner</h2>
        <p style="margin-top:12px;">${Utils.esc(b.opening_hours || '')}</p>
        <p><strong>${Utils.esc(b.contact_number || '')}</strong></p>
      </div>
    `);
  }

  /* ==================== I. REPORTS & ANALYTICS ==================== */

  function renderReports(el) {
    const r = state.reportsData;
    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div class="flex gap-8 flex-wrap" style="align-items:center;">
          <input type="date" id="rpt-from" class="form-control" style="max-width:160px;" value="${Utils.esc(state.dateFrom)}" />
          <span>to</span>
          <input type="date" id="rpt-to" class="form-control" style="max-width:160px;" value="${Utils.esc(state.dateTo)}" />
          <button class="btn btn-primary btn-sm" onclick="AdminPanel.applyDateFilter()">Run Report</button>
        </div>
        <div class="flex gap-8 flex-wrap">
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportOrdersReportCSV, exportReportExpensesCSV, exportReportSalariesCSV, exportReportPnLCSV, exportReportFoodCSV, exportReportFeedbackCSV()">⬇ Orders CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportReportExpensesCSV()">⬇ Expenses CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportReportSalariesCSV()">⬇ Salary Report CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportReportPnLCSV()">⬇ P&amp;L CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportReportFoodCSV()">⬇ Food Sales CSV</button>
          <button class="btn btn-outline btn-sm" onclick="AdminPanel.exportReportFeedbackCSV()">⬇ Feedback CSV</button>
          <button class="btn btn-primary btn-sm" onclick="window.print()">🖨 Print / Save PDF</button>
        </div>
      </div>

      <div class="grid-2 mb-16">
        <div class="card">
          <div class="card-header"><div class="card-title">Breakfast / Lunch / Dinner Sales</div></div>
          <table class="data-table">
            <thead><tr><th>Meal Type</th><th class="text-right">Orders</th><th class="text-right">Revenue</th></tr></thead>
            <tbody>
              ${['Breakfast', 'Lunch', 'Dinner'].map((m) => `
                <tr><td class="fw-600">${m}</td><td class="text-right">${r.meal_sales[m].orders}</td><td class="text-right fw-700">${Utils.currency(r.meal_sales[m].revenue)}</td></tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Delivery Staff Performance</div></div>
          <table class="data-table">
            <thead><tr><th>Delivery Partner</th><th class="text-right">Assigned</th><th class="text-right">Delivered</th><th class="text-right">Failed</th></tr></thead>
            <tbody>
              ${!(r.delivery_performance || []).length ? `<tr><td colspan="4" class="text-center text-muted">No delivery records in range.</td></tr>`
                : r.delivery_performance.map((d) => `
                  <tr><td class="fw-600">${Utils.esc(d.name)}</td><td class="text-right">${d.assigned}</td><td class="text-right text-success fw-600">${d.delivered}</td><td class="text-right text-danger">${d.failed}</td></tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card mb-16">
        <div class="card-header"><div class="card-title">Top Selling Food Items</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Food Item</th><th>Meal</th><th class="text-right">Quantity Sold</th><th class="text-right">Revenue</th></tr></thead>
            <tbody>
              ${!(r.food_sales || []).length ? `<tr><td colspan="4" class="text-center text-muted">No food sales in range.</td></tr>`
                : r.food_sales.map((f) => `
                  <tr><td class="fw-600">${Utils.esc(f.food_name)}</td><td>${Utils.esc(f.meal_type)}</td><td class="text-right">${f.qty}</td><td class="text-right fw-700">${Utils.currency(f.revenue)}</td></tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Cancelled & Rejected Orders (${(r.cancelled_rejected || []).length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Order ID</th><th>Customer</th><th>Status</th><th>Reason</th><th class="text-right">Amount</th></tr></thead>
            <tbody>
              ${!(r.cancelled_rejected || []).length ? `<tr><td colspan="6" class="text-center text-muted">No cancelled or rejected orders.</td></tr>`
                : r.cancelled_rejected.map((o) => `
                  <tr><td>${Utils.esc(o.order_date)}</td><td>${Utils.esc(o.order_id)}</td><td>${Utils.esc(o.customer_name)}</td><td>${Utils.statusBadge(o.order_status)}</td><td>${Utils.esc(o.status_reason || '—')}</td><td class="text-right">${Utils.currency(o.grand_total)}</td></tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function exportOrdersReportCSV() {
    const orders = (state.reportsData && state.reportsData.orders) || [];
    const rows = orders.map((o) => [o.order_date, o.order_id, o.meal_type, o.customer_name, o.customer_mobile, o.order_status, o.payment_method, o.payment_status, o.grand_total]);
    Utils.exportCSV(`orders_report_${Utils.todayYMD()}.csv`, ['Date', 'Order ID', 'Meal', 'Customer', 'Mobile', 'Status', 'Payment Mode', 'Payment Status', 'Grand Total'], rows);
  }


  function exportReportExpensesCSV() {
    const rows = ((state.reportsData && state.reportsData.expenses) || []).map((e) => [
      e.expense_date, e.category, e.description, e.vendor_name, e.payment_mode, e.amount
    ]);
    Utils.exportCSV(`expenses_report_${Utils.todayYMD()}.csv`, ['Date', 'Category', 'Item / Description', 'Vendor', 'Payment Mode', 'Amount'], rows);
  }

  function exportReportSalariesCSV() {
    const rows = ((state.reportsData && state.reportsData.salaries) || []).map((s) => [
      s.payment_date, s.staff_name, s.salary_month, s.record_type, s.payment_mode, s.amount, s.notes
    ]);
    Utils.exportCSV(`salary_payouts_${Utils.todayYMD()}.csv`, ['Date', 'Staff Name', 'Salary Month', 'Type', 'Mode', 'Amount', 'Notes'], rows);
  }

  function exportReportPnLCSV() {
    const f = (state.reportsData && state.reportsData.finance) || {};
    const rows = [
      ['Total Revenue', f.total_revenue || 0],
      ['Total Discounts', f.total_discounts || 0],
      ['Total Refunds', f.total_refunds || 0],
      ['Net Revenue', f.net_revenue || 0],
      ['Food & Raw Material Expenses', f.food_raw_expenses || 0],
      ['Delivery Expenses', f.delivery_expenses || 0],
      ['Gross Profit', f.gross_profit || 0],
      ['Staff Salary Expenses', f.staff_salary_expenses || 0],
      ['Other Operating Expenses', f.other_expenses || 0],
      ['Total Expenses', f.total_expenses || 0],
      ['Net Profit', f.net_profit || 0],
      ['Total Collections', f.total_collections || 0],
      ['Outstanding Payments', f.outstanding_payments || 0]
    ];
    Utils.exportCSV(`profit_loss_${Utils.todayYMD()}.csv`, ['Metric', 'Amount'], rows);
  }

  function exportReportFoodCSV() {
    const rows = ((state.reportsData && state.reportsData.food_sales) || []).map((f) => [f.food_name, f.meal_type, f.qty, f.revenue]);
    Utils.exportCSV(`food_sales_${Utils.todayYMD()}.csv`, ['Food Item', 'Meal Type', 'Qty Sold', 'Revenue'], rows);
  }

  function exportReportFeedbackCSV() {
    const rows = ((state.reportsData && state.reportsData.feedback) || []).map((f) => [
      f.created_at, f.order_id, f.customer_name, f.overall_rating, f.food_quality_rating, f.packaging_rating, f.delivery_rating, f.comments
    ]);
    Utils.exportCSV(`customer_feedback_${Utils.todayYMD()}.csv`, ['Date', 'Order ID', 'Customer', 'Overall', 'Food', 'Packaging', 'Delivery', 'Comments'], rows);
  }

  return {
    render, switchModule, openMobileMenu, loadModule,
    applyDateFilter, openExpenseModal, saveExpense, deleteExpense, markPayment, exportFinanceCSV,
    changeSalaryMonth, openStaffModal, saveStaff, deleteStaff, openSalaryModal, saveSalary, openAttendanceModal, saveAttendance, exportSalaryCSV, openSalarySlip, downloadSalarySlipHD,
    openUserModal, saveUser, openResetPwdModal, resetPassword, toggleUser,
    saveControls, uploadLogoFile, saveBranding,
    openFoodModal, saveFood, deleteFood, openDiscountModal, saveDiscount, deleteDiscount,
    generateQR, copyQRUrl, downloadQR, printQRPoster, exportOrdersReportCSV
  };
})();
