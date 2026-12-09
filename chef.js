/**
 * STAGE 3: CHEF / KITCHEN MANAGEMENT PANEL
 * Displays ONLY confirmed kitchen orders. Supports meal badges, special prep instructions,
 * Not Started / Preparing / Ready transitions, estimated prep minutes & ready time, and prep history.
 */
window.ChefPanel = (function () {
  const state = {
    tab: 'active',
    orders: []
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
              <div class="fw-700" style="color:#FFF;font-size:14px;">${Utils.esc(b.business_name || 'Kitchen Display')}</div>
              <div style="font-size:11px;color:#94A3B8;">Chef / Kitchen Panel</div>
            </div>
          </div>
          <nav class="sidebar-nav">
            <button class="nav-item ${state.tab === 'active' ? 'active' : ''}" onclick="ChefPanel.switchTab('active')">🔥 Active Kitchen Queue</button>
            <button class="nav-item ${state.tab === 'history' ? 'active' : ''}" onclick="ChefPanel.switchTab('history')">✅ Preparation History</button>
          </nav>
          <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:12px;color:#FFF;font-weight:600;">${Utils.esc(user.full_name)}</div>
            <div style="font-size:11px;color:#94A3B8;margin-bottom:10px;">Chef / Kitchen</div>
            <button class="btn btn-outline btn-sm btn-block" style="color:#FFF;border-color:rgba(255,255,255,0.2);" onclick="App.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="erp-main">
          <header class="erp-topbar">
            <div class="fw-700" style="font-size:16px;">🍳 Kitchen Display System</div>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" onclick="ChefPanel.refresh(false)">↻ Sync</button>
              <button class="btn btn-danger btn-sm" onclick="App.logout()">Logout</button>
            </div>
          </header>
          <main class="erp-content" id="chef-content">Loading kitchen orders...</main>
        </div>
      </div>

      <nav class="mobile-bottom-nav">
        <button class="mobile-nav-btn ${state.tab === 'active' ? 'active' : ''}" onclick="ChefPanel.switchTab('active')"><span>🔥</span>Active</button>
        <button class="mobile-nav-btn ${state.tab === 'history' ? 'active' : ''}" onclick="ChefPanel.switchTab('history')"><span>✅</span>History</button>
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
      const res = await API.call('chefGetOrders', {}, { silent });
      state.orders = res.orders || [];
      renderContent();
    } catch (err) {
      if (!silent) Utils.toast(err.message, 'error');
    }
  }

  function renderContent() {
    const el = document.getElementById('chef-content');
    if (!el) return;
    const activeOrders = state.orders.filter((o) => ['Confirmed', 'Preparing'].includes(o.order_status));
    const historyOrders = state.orders.filter((o) => ['Ready', 'Out for Delivery', 'Delivered'].includes(o.order_status));

    if (state.tab === 'active') {
      el.innerHTML = `
        <div class="kpi-grid mb-16">
          <div class="kpi-card"><div class="kpi-label">Pending Kitchen</div><div class="kpi-value" style="color:var(--primary);">${activeOrders.length}</div></div>
          <div class="kpi-card"><div class="kpi-label">Preparing Now</div><div class="kpi-value text-warning">${activeOrders.filter((o) => o.prep_status === 'Preparing').length}</div></div>
          <div class="kpi-card"><div class="kpi-label">Completed Today</div><div class="kpi-value text-success">${historyOrders.length}</div></div>
        </div>
        ${!activeOrders.length
          ? `<div class="card text-center text-muted" style="padding:36px;">No confirmed orders waiting in the kitchen right now.</div>`
          : `<div class="grid-2">
              ${activeOrders.map((o) => `
                <div class="card" style="border-top:4px solid ${o.priority === 'Urgent' ? 'var(--danger)' : (o.prep_status === 'Preparing' ? 'var(--warning)' : 'var(--info)')};">
                  <div class="flex-between mb-12">
                    <div>
                      <div class="fw-700" style="font-size:16px;">${Utils.esc(o.order_id)}</div>
                      <div class="text-muted" style="font-size:12px;">${Utils.esc(o.meal_type)} • Slot: ${Utils.esc(o.delivery_slot)} • ${Utils.esc(o.fulfillment_type)}</div>
                    </div>
                    <div class="flex gap-8">
                      ${o.priority !== 'Normal' ? Utils.statusBadge(o.priority) : ''}
                      ${Utils.statusBadge(o.prep_status || 'Not Started')}
                    </div>
                  </div>

                  <div style="background:var(--surface-alt);border-radius:8px;padding:12px;margin-bottom:12px;">
                    ${(o.items || []).map((it) => `
                      <div class="flex-between" style="font-size:15px;padding:4px 0;">
                        <span class="fw-600">${Utils.esc(it.food_name)}</span>
                        <span class="badge badge-confirmed" style="font-size:13px;">× ${it.quantity}</span>
                      </div>
                    `).join('')}
                  </div>

                  ${o.special_instructions ? `
                    <div style="background:var(--warning-soft);color:#92400E;padding:10px;border-radius:8px;font-size:13px;margin-bottom:12px;">
                      <strong>Special Instructions:</strong> ${Utils.esc(o.special_instructions)}
                    </div>
                  ` : ''}

                  <div class="flex gap-8 mb-12" style="align-items:center;">
                    <label style="font-size:12px;font-weight:600;white-space:nowrap;">Est. Minutes:</label>
                    <input type="number" id="prep-min-${Utils.esc(o.order_id)}" class="form-control" style="max-width:100px;" min="5" max="180" value="${Utils.esc(o.est_prep_minutes || 25)}" />
                    ${o.est_ready_time ? `<span class="text-muted" style="font-size:12px;">Ready by: <strong>${Utils.esc(o.est_ready_time)}</strong></span>` : ''}
                  </div>

                  <div class="flex gap-8 flex-wrap">
                    <button class="btn btn-warning" style="flex:1;" onclick="ChefPanel.updatePrep('${o.order_id}', 'Preparing')">🔥 Start Preparing</button>
                    <button class="btn btn-success" style="flex:1;" onclick="ChefPanel.updatePrep('${o.order_id}', 'Ready')">✅ Mark Ready & Notify</button>
                  </div>
                </div>
              `).join('')}
            </div>`
        }
      `;
    } else {
      el.innerHTML = `
        <div class="card">
          <div class="card-header"><div class="card-title">Preparation History (${historyOrders.length})</div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Order ID</th><th>Meal</th><th>Items</th><th>Ready Time</th><th>Status</th></tr></thead>
              <tbody>
                ${!historyOrders.length ? `<tr><td colspan="5" class="text-center text-muted">No completed kitchen orders yet.</td></tr>`
                  : historyOrders.map((o) => `
                    <tr>
                      <td class="fw-600">${Utils.esc(o.order_id)}</td>
                      <td>${Utils.esc(o.meal_type)}</td>
                      <td>${(o.items || []).map((i) => `${Utils.esc(i.food_name)} ×${i.quantity}`).join(', ')}</td>
                      <td>${Utils.esc(o.est_ready_time || '—')}</td>
                      <td>${Utils.statusBadge(o.order_status)}</td>
                    </tr>
                  `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }
  }

  async function updatePrep(orderId, prepStatus) {
    const minEl = document.getElementById('prep-min-' + orderId);
    const estMinutes = minEl ? parseInt(minEl.value, 10) : 25;
    try {
      const res = await API.call('chefUpdatePrep', {
        order_id: orderId,
        prep_status: prepStatus,
        est_prep_minutes: estMinutes
      });
      Utils.toast(res.message, 'success');
      await refresh(true);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  return { render, switchTab, refresh, updatePrep };
})();
