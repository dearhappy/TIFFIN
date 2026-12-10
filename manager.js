/**
 * ALL-IN-ONE STANDALONE MANAGER PANEL
 * 5 Simple Tabs:
 * 1. Orders & Sold (Online orders + Manual Sold Entry + Download HD Receipt)
 * 2. Expenses (Item, Expense Type, Amount)
 * 3. Profit & Loss (Day-wise / Month-wise / All Time + Download P&L Report)
 * 4. Menu (Add/Edit/Delete food items)
 * 5. Branding & QR (Logo, Business Name, Colors, UPI, QR Code)
 */
window.ManagerPanel = (function () {
  const state = {
    tab: 'orders',
    orders: [],
    manualSales: [],
    expenses: [],
    menu: [],
    pnlMode: 'day',
    pnlDate: Utils.todayYMD(),
    pnlMonth: Utils.todayYMD().substring(0, 7),
    pnlData: null
  };

  const TABS = [
    { id: 'orders', icon: '📋', label: 'Orders & Sold' },
    { id: 'expenses', icon: '🧾', label: 'Expenses' },
    { id: 'pnl', icon: '📊', label: 'Profit & Loss' },
    { id: 'menu', icon: '🍱', label: 'Menu' },
    { id: 'branding', icon: '🎨', label: 'Branding & QR' }
  ];

  async function render(root) {
    const b = window.AppState.branding || {};
    const u = window.AppState.user || {};
    root.innerHTML = `
      <div class="erp-shell">
        <aside class="erp-sidebar">
          <div class="sidebar-brand">
            <img src="${Utils.esc(b.business_logo_url || 'default-logo.svg')}" onerror="this.src='default-logo.svg'" />
            <div>
              <div class="fw-700" style="color:#FFF;font-size:14px;">${Utils.esc(b.business_name || 'Tiffin App')}</div>
              <div style="font-size:11px;color:#94A3B8;">Manager Panel</div>
            </div>
          </div>
          <nav class="sidebar-nav">
            ${TABS.map((t) => `
              <button class="nav-item ${state.tab === t.id ? 'active' : ''}" onclick="ManagerPanel.switchTab('${t.id}')">${t.icon} ${t.label}</button>
            `).join('')}
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);">
              <a href="#/order" target="_blank" class="nav-item">🌐 Customer Menu</a>
            </div>
          </nav>
          <div style="padding:14px;border-top:1px solid rgba(255,255,255,0.08);">
            <div style="font-size:12px;color:#FFF;font-weight:600;">${Utils.esc(u.full_name || 'Manager')}</div>
            <button class="btn btn-outline btn-sm btn-block mt-8" style="color:#FFF;border-color:rgba(255,255,255,0.2);" onclick="App.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="erp-main">
          <header class="erp-topbar">
            <div class="fw-700" style="font-size:16px;">${TABS.find((t) => t.id === state.tab)?.label || 'Manager'}</div>
            <div class="flex gap-8">
              <button class="btn btn-outline btn-sm" onclick="ManagerPanel.refresh(false)">↻ Refresh</button>
              <button class="btn btn-danger btn-sm" onclick="App.logout()">Logout</button>
            </div>
          </header>
          <main class="erp-content" id="mgr-content">Loading...</main>
        </div>
      </div>

      <nav class="mobile-bottom-nav">
        ${TABS.map((t) => `
          <button class="mobile-nav-btn ${state.tab === t.id ? 'active' : ''}" onclick="ManagerPanel.switchTab('${t.id}')">
            <span>${t.icon}</span>${t.label.split(' ')[0]}
          </button>
        `).join('')}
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
      const res = await API.call('mgrGetData', {}, { silent });
      state.orders = res.orders || [];
      state.manualSales = res.manual_sales || [];
      state.expenses = res.expenses || [];
      state.menu = res.menu || [];
      window.AppState.branding = res.branding || window.AppState.branding;

      if (state.tab === 'pnl') {
        const val = state.pnlMode === 'month' ? state.pnlMonth : state.pnlDate;
        state.pnlData = await API.call('mgrGetPnL', { mode: state.pnlMode, filter_value: val }, { silent });
      }
      renderTab();
    } catch (err) {
      if (!silent) Utils.toast(err.message, 'error');
    }
  }

  function renderTab() {
    const el = document.getElementById('mgr-content');
    if (!el) return;
    if (state.tab === 'orders') renderOrdersTab(el);
    else if (state.tab === 'expenses') renderExpensesTab(el);
    else if (state.tab === 'pnl') renderPnLTab(el);
    else if (state.tab === 'menu') renderMenuTab(el);
    else renderBrandingTab(el);
  }

  /* -------------------- 1. ORDERS & MANUAL SOLD ENTRY -------------------- */

  function renderOrdersTab(el) {
    const today = Utils.todayYMD();
    const todayOrders = state.orders.filter((o) => String(o.order_date).substring(0, 10) === today && o.order_status !== 'Cancelled');
    const todayManual = state.manualSales.filter((s) => String(s.sale_date).substring(0, 10) === today);
    const manualQtyToday = todayManual.reduce((sum, s) => sum + (Number(s.qty_sold) || 0), 0);

    el.innerHTML = `
      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Orders Received Today</div><div class="kpi-value" style="color:var(--primary);">${todayOrders.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Manual Tiffins Sold Today</div><div class="kpi-value text-success">${manualQtyToday}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Online Orders</div><div class="kpi-value">${state.orders.length}</div></div>
      </div>

      <div class="card mb-16">
        <div class="card-header"><div class="card-title">Enter Manual Sold Tiffins (Counter / Phone / Walk-in)</div></div>
        <form onsubmit="ManagerPanel.addManualSale(event)" class="grid-3">
          <div class="form-group"><label class="form-label">Date</label><input type="date" id="ms-date" class="form-control" value="${today}" /></div>
          <div class="form-group"><label class="form-label">Meal</label><select id="ms-meal" class="form-control"><option>Breakfast</option><option selected>Lunch</option><option>Dinner</option></select></div>
          <div class="form-group"><label class="form-label">Item / Tiffin Name *</label><input type="text" id="ms-item" class="form-control" required placeholder="e.g. Veg Thali" /></div>
          <div class="form-group"><label class="form-label">Quantity Sold *</label><input type="number" id="ms-qty" class="form-control" required min="1" value="1" /></div>
          <div class="form-group"><label class="form-label">Total Amount *</label><input type="number" id="ms-amt" class="form-control" required min="1" step="0.01" placeholder="0.00" /></div>
          <div class="form-group"><label class="form-label">Payment</label><select id="ms-mode" class="form-control"><option>Cash</option><option>UPI</option></select></div>
          <div style="grid-column:1/-1;"><button type="submit" class="btn btn-success">+ Add Sold Entry</button></div>
        </form>
      </div>

      <div class="card mb-16">
        <div class="card-header"><div class="card-title">Online Customer Orders (${state.orders.length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total &amp; Pay</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${!state.orders.length ? `<tr><td colspan="6" class="text-center text-muted">No online orders yet.</td></tr>`
                : state.orders.map((o) => `
                  <tr>
                    <td><div class="fw-700">${Utils.esc(o.order_id)}</div><div class="text-muted" style="font-size:11px;">${Utils.esc(o.meal_type)} • ${Utils.esc(o.order_date)}</div></td>
                    <td><div class="fw-600">${Utils.esc(o.customer_name)}</div><div style="font-size:12px;">${Utils.esc(o.customer_mobile)}</div><div class="text-muted" style="font-size:11px;">${Utils.esc(o.delivery_address)}</div></td>
                    <td style="font-size:12px;">${(o.items || []).map((i) => `${Utils.esc(i.food_name)} ×${i.quantity}`).join('<br/>')}</td>
                    <td><div class="fw-700">${Utils.currency(o.grand_total)}</div><div style="font-size:11px;">${Utils.esc(o.payment_method)} (${Utils.esc(o.payment_status)})</div></td>
                    <td>${Utils.statusBadge(o.order_status)}</td>
                    <td>
                      <div class="flex gap-8 flex-wrap">
                        ${o.order_status === 'New' ? `<button class="btn btn-primary btn-sm" onclick="ManagerPanel.updOrder('${o.order_id}', 'Confirmed')">Confirm</button>` : ''}
                        ${['New', 'Confirmed'].includes(o.order_status) ? `<button class="btn btn-success btn-sm" onclick="ManagerPanel.updOrder('${o.order_id}', 'Delivered', 'Paid')">✓ Mark Delivered</button>` : ''}
                        ${o.order_status !== 'Delivered' && o.order_status !== 'Cancelled' ? `<button class="btn btn-danger btn-sm" onclick="ManagerPanel.updOrder('${o.order_id}', 'Cancelled')">Cancel</button>` : ''}
                        <button class="btn btn-outline btn-sm" onclick="ManagerPanel.downloadReceipt('${o.order_id}')">⬇ Receipt</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Manual Sold History (${state.manualSales.length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Meal</th><th>Item</th><th class="text-right">Qty Sold</th><th class="text-right">Amount</th><th>Mode</th><th></th></tr></thead>
            <tbody>
              ${!state.manualSales.length ? `<tr><td colspan="7" class="text-center text-muted">No manual sold entries yet.</td></tr>`
                : state.manualSales.map((s) => `
                  <tr>
                    <td>${Utils.esc(s.sale_date)}</td><td>${Utils.esc(s.meal_type)}</td><td class="fw-600">${Utils.esc(s.item_name)}</td>
                    <td class="text-right">${s.qty_sold}</td><td class="text-right fw-700">${Utils.currency(s.amount)}</td><td>${Utils.esc(s.payment_mode)}</td>
                    <td><button class="btn btn-danger btn-sm" onclick="ManagerPanel.delManualSale('${s.sale_id}')">×</button></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function addManualSale(e) {
    e.preventDefault();
    try {
      await API.call('mgrAddManualSale', {
        sale_date: document.getElementById('ms-date').value,
        meal_type: document.getElementById('ms-meal').value,
        item_name: document.getElementById('ms-item').value.trim(),
        qty_sold: document.getElementById('ms-qty').value,
        amount: document.getElementById('ms-amt').value,
        payment_mode: document.getElementById('ms-mode').value
      });
      Utils.toast('Manual sold entry saved!', 'success');
      await refresh(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function delManualSale(id) {
    if (!confirm('Delete this sold entry?')) return;
    try { await API.call('mgrDeleteManualSale', { sale_id: id }); await refresh(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function updOrder(id, orderStatus, paymentStatus) {
    try {
      await API.call('mgrUpdateOrder', { order_id: id, order_status: orderStatus, payment_status: paymentStatus });
      Utils.toast('Order updated!', 'success');
      await refresh(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* -------------------- HD RECEIPT DOWNLOAD ONLY (WITH PREVIEW FALLBACK) -------------------- */

  async function downloadReceipt(orderId) {
    const o = state.orders.find((x) => x.order_id === orderId);
    const b = window.AppState.branding || {};
    if (!o) return;
    Utils.setLoading(true, 'Generating Thermal Receipt...');
    try {
      const items = o.items || [];
      const W = 580;
      const PAD = 32;
      const CONTENT_W = W - PAD * 2;

      const tmpCanvas = document.createElement('canvas');
      tmpCanvas.width = W;
      tmpCanvas.height = 100;
      const mctx = tmpCanvas.getContext('2d');

      const wrapText = (ctx, text, maxW) => {
        const words = String(text || '').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return [];
        const lines = [];
        let line = words[0];
        for (let i = 1; i < words.length; i++) {
          const test = line + ' ' + words[i];
          if (ctx.measureText(test).width <= maxW) {
            line = test;
          } else {
            lines.push(line);
            line = words[i];
          }
        }
        lines.push(line);
        return lines;
      };

      const loadImg = (src) => new Promise((res) => {
        if (!src) { res(null); return; }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
      });

      const customLogo = Utils.normalizeImgUrl(b.business_logo_url);
      let logoImg = customLogo ? await loadImg(customLogo) : null;
      if (!logoImg) logoImg = await loadImg('default-logo.svg');

      // Prepare wrapped text blocks to compute exact dynamic height (zero overlap)
      mctx.font = 'bold 26px "Courier New", Courier, monospace';
      const titleLines = wrapText(mctx, (b.business_name || 'TIFFIN SERVICE').toUpperCase(), CONTENT_W);

      mctx.font = '15px "Courier New", Courier, monospace';
      const taglineLines = b.business_tagline ? wrapText(mctx, b.business_tagline, CONTENT_W) : [];
      const addrLines = b.business_address ? wrapText(mctx, b.business_address, CONTENT_W) : [];
      const phoneLine = b.contact_number ? 'Ph: ' + b.contact_number : '';

      const metaRows = [
        ['Receipt No', String(o.order_id || '')],
        ['Date', String(o.order_date || '')],
        ['Meal', String(o.meal_type || '') + (o.delivery_slot ? ' (' + o.delivery_slot + ')' : '')],
        ['Customer', String(o.customer_name || '')],
        ['Mobile', String(o.customer_mobile || '')]
      ];
      if (o.delivery_address) metaRows.push(['Address', String(o.delivery_address)]);
      if (o.special_instructions) metaRows.push(['Note', String(o.special_instructions)]);

      mctx.font = '15px "Courier New", Courier, monospace';
      const wrappedMeta = metaRows.map(([k, v]) => {
        const label = k + ': ';
        const lw = mctx.measureText(label).width;
        const lines = wrapText(mctx, v, CONTENT_W - lw);
        return { label, lw, lines: lines.length ? lines : ['—'] };
      });

      const ITEM_MAX_W = 245;
      mctx.font = 'bold 15px "Courier New", Courier, monospace';
      const wrappedItems = items.map((it) => ({
        lines: wrapText(mctx, it.food_name || 'Item', ITEM_MAX_W),
        qty: String(it.quantity || 1),
        rate: Utils.currency(it.unit_price),
        total: Utils.currency(it.line_total)
      }));

      mctx.font = '14px "Courier New", Courier, monospace';
      const footerLines = wrapText(mctx, b.invoice_footer || 'Thank you for ordering with us!', CONTENT_W);

      // Compute exact total height
      let H = 36;
      if (logoImg) H += 94;
      H += titleLines.length * 30 + 6;
      H += taglineLines.length * 20;
      H += addrLines.length * 20;
      if (phoneLine) H += 20;
      H += 26; // divider + RECEIPT heading
      H += 28; // dashed divider
      wrappedMeta.forEach((m) => { H += m.lines.length * 22; });
      H += 26; // dashed divider
      H += 26; // item header
      H += 14; // thin line
      wrappedItems.forEach((it) => { H += Math.max(1, it.lines.length) * 22 + 6; });
      H += 22; // dashed divider
      H += 26; // subtotal
      H += 26; // delivery
      H += 18; // double line
      H += 34; // grand total
      H += 26; // payment status
      H += 24; // dashed divider
      H += footerLines.length * 20 + 44; // footer + bottom margin

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Thermal paper background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);

      const drawDash = (yPos) => {
        ctx.save();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(PAD, yPos);
        ctx.lineTo(W - PAD, yPos);
        ctx.stroke();
        ctx.restore();
      };

      let y = 32;
      if (logoImg) {
        ctx.drawImage(logoImg, (W - 76) / 2, y, 76, 76);
        y += 94;
      }

      ctx.fillStyle = '#000000';
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px "Courier New", Courier, monospace';
      titleLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 30; });
      y += 4;

      ctx.font = '15px "Courier New", Courier, monospace';
      ctx.fillStyle = '#1E293B';
      taglineLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      addrLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      if (phoneLine) { ctx.fillText(phoneLine, W / 2, y); y += 20; }

      y += 10;
      drawDash(y); y += 24;
      ctx.font = 'bold 17px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.fillText('*** ORDER RECEIPT ***', W / 2, y);
      y += 14;
      drawDash(y); y += 24;

      // Stacked metadata (never collides)
      ctx.textAlign = 'left';
      ctx.font = '15px "Courier New", Courier, monospace';
      wrappedMeta.forEach((m) => {
        ctx.fillStyle = '#334155';
        ctx.fillText(m.label, PAD, y);
        ctx.fillStyle = '#000000';
        m.lines.forEach((ln, idx) => {
          ctx.fillText(ln, PAD + m.lw, y + idx * 22);
        });
        y += m.lines.length * 22;
      });

      y += 6;
      drawDash(y); y += 22;

      // Item table header
      const X_QTY = 335;
      const X_RATE = 435;
      const X_AMT = W - PAD;
      ctx.font = 'bold 15px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left'; ctx.fillText('ITEM', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText('QTY', X_QTY, y);
      ctx.fillText('RATE', X_RATE, y);
      ctx.fillText('AMT', X_AMT, y);
      y += 10;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
      y += 20;

      // Item rows with wrapped names
      wrappedItems.forEach((it) => {
        ctx.font = '15px "Courier New", Courier, monospace';
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'left';
        it.lines.forEach((ln, idx) => {
          ctx.fillText(ln, PAD, y + idx * 22);
        });
        ctx.textAlign = 'right';
        ctx.fillText(it.qty, X_QTY, y);
        ctx.fillText(it.rate, X_RATE, y);
        ctx.font = 'bold 15px "Courier New", Courier, monospace';
        ctx.fillText(it.total, X_AMT, y);
        y += Math.max(1, it.lines.length) * 22 + 6;
      });

      drawDash(y); y += 24;

      // Totals
      ctx.font = '16px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      ctx.textAlign = 'left'; ctx.fillText('Subtotal', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(Utils.currency(o.subtotal), X_AMT, y);
      y += 26;

      ctx.textAlign = 'left'; ctx.fillText('Delivery Charge', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(Utils.currency(o.delivery_charge), X_AMT, y);
      y += 14;

      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(PAD, y); ctx.lineTo(W - PAD, y); ctx.stroke();
      y += 28;

      ctx.font = 'bold 21px "Courier New", Courier, monospace';
      ctx.textAlign = 'left'; ctx.fillText('GRAND TOTAL', PAD, y);
      ctx.textAlign = 'right'; ctx.fillText(Utils.currency(o.grand_total), X_AMT, y);
      y += 26;

      ctx.font = '14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#334155';
      ctx.textAlign = 'left';
      ctx.fillText(`Payment: ${o.payment_method || 'COD'} (${o.payment_status || 'Pending'})`, PAD, y);
      y += 16;

      drawDash(y); y += 24;

      ctx.textAlign = 'center';
      ctx.font = 'bold 14px "Courier New", Courier, monospace';
      ctx.fillStyle = '#000000';
      footerLines.forEach((ln) => { ctx.fillText(ln, W / 2, y); y += 20; });
      y += 6;
      ctx.font = '13px "Courier New", Courier, monospace';
      ctx.fillStyle = '#475569';
      ctx.fillText('*** THANK YOU • VISIT AGAIN ***', W / 2, y);

      const filename = `Receipt_${o.order_id}.png`;
      const dataUrl = canvas.toDataURL('image/png');

      // Direct AndroidBridge base64 save (reliable inside WebView APK)
      if (window.AndroidBridge && typeof window.AndroidBridge.saveBase64File === 'function') {
        window.AndroidBridge.saveBase64File(dataUrl.split(',')[1], filename, 'image/png');
      } else {
        await new Promise((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) Utils.downloadBlob(blob, filename, 'image/png');
            resolve();
          }, 'image/png');
        });
      }

      Utils.openModal(`Receipt — ${o.order_id}`, `
        <div class="text-center">
          <p class="text-muted mb-12" style="font-size:12px;">Saved to Downloads! You can also press &amp; hold the receipt image below.</p>
          <img src="${dataUrl}" style="max-width:340px;width:100%;border:1px solid var(--border);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,0.08);" />
        </div>
      `, `
        <button class="btn btn-outline" onclick="Utils.closeModal()">← Back</button>
        <a class="btn btn-primary" href="${dataUrl}" download="${Utils.esc(filename)}">⬇ Save Again</a>
      `);
    } catch (err) {
      Utils.toast('Receipt error: ' + err.message, 'error');
    } finally {
      Utils.setLoading(false);
    }
  }

  /* -------------------- 2. SIMPLE EXPENSES (ITEM, TYPE, AMOUNT) -------------------- */

  function renderExpensesTab(el) {
    const today = Utils.todayYMD();
    const types = ['Vegetables & Groceries', 'Raw Materials', 'Milk & Dairy', 'Cooking Gas', 'Packaging', 'Delivery Fuel', 'Staff Salary', 'Rent & Electricity', 'Other'];
    el.innerHTML = `
      <div class="card mb-16">
        <div class="card-header"><div class="card-title">Add Expense</div></div>
        <form onsubmit="ManagerPanel.addExpense(event)" class="grid-2">
          <div class="form-group"><label class="form-label">Item Purchased *</label><input type="text" id="ex-item" class="form-control" required placeholder="e.g. 10kg Tomatoes, Gas Cylinder" /></div>
          <div class="form-group"><label class="form-label">Expense Type *</label><select id="ex-type" class="form-control">${types.map((t) => `<option>${t}</option>`).join('')}</select></div>
          <div class="form-group"><label class="form-label">Amount *</label><input type="number" id="ex-amt" class="form-control" required min="1" step="0.01" placeholder="0.00" /></div>
          <div class="form-group"><label class="form-label">Date</label><input type="date" id="ex-date" class="form-control" value="${today}" /></div>
          <div style="grid-column:1/-1;"><button type="submit" class="btn btn-primary">+ Save Expense</button></div>
        </form>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Expenses List (${state.expenses.length})</div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Item</th><th>Expense Type</th><th class="text-right">Amount</th><th></th></tr></thead>
            <tbody>
              ${!state.expenses.length ? `<tr><td colspan="5" class="text-center text-muted">No expenses added yet.</td></tr>`
                : state.expenses.map((e) => `
                  <tr>
                    <td>${Utils.esc(e.expense_date)}</td>
                    <td class="fw-600">${Utils.esc(e.item)}</td>
                    <td><span class="badge badge-pending">${Utils.esc(e.expense_type)}</span></td>
                    <td class="text-right fw-700">${Utils.currency(e.amount)}</td>
                    <td><button class="btn btn-danger btn-sm" onclick="ManagerPanel.delExpense('${e.expense_id}')">×</button></td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  async function addExpense(e) {
    e.preventDefault();
    try {
      await API.call('mgrAddExpense', {
        item: document.getElementById('ex-item').value.trim(),
        expense_type: document.getElementById('ex-type').value,
        amount: document.getElementById('ex-amt').value,
        expense_date: document.getElementById('ex-date').value
      });
      Utils.toast('Expense saved!', 'success');
      await refresh(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function delExpense(id) {
    if (!confirm('Delete this expense?')) return;
    try { await API.call('mgrDeleteExpense', { expense_id: id }); await refresh(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* -------------------- 3. PROFIT & LOSS (DAY / MONTH FILTER + DOWNLOAD) -------------------- */

  function renderPnLTab(el) {
    const d = state.pnlData;
    const s = d ? d.summary : { total_sales: 0, online_revenue: 0, manual_revenue: 0, total_expenses: 0, net_profit: 0, expenses_by_type: {} };
    const cats = Object.entries(s.expenses_by_type || {});

    el.innerHTML = `
      <div class="card mb-16 flex-between flex-wrap">
        <div class="flex gap-8 flex-wrap" style="align-items:center;">
          <select id="pnl-mode" class="form-control" style="max-width:150px;" onchange="ManagerPanel.setPnLMode(this.value)">
            <option value="day" ${state.pnlMode === 'day' ? 'selected' : ''}>Day-wise</option>
            <option value="month" ${state.pnlMode === 'month' ? 'selected' : ''}>Month-wise</option>
            <option value="all" ${state.pnlMode === 'all' ? 'selected' : ''}>All Time</option>
          </select>
          ${state.pnlMode === 'day' ? `<input type="date" id="pnl-val" class="form-control" style="max-width:170px;" value="${Utils.esc(state.pnlDate)}" />` : ''}
          ${state.pnlMode === 'month' ? `<input type="month" id="pnl-val" class="form-control" style="max-width:170px;" value="${Utils.esc(state.pnlMonth)}" />` : ''}
          <button class="btn btn-primary btn-sm" onclick="ManagerPanel.applyPnL()">Apply</button>
        </div>
        <button class="btn btn-success btn-sm" onclick="ManagerPanel.downloadPnLReport()">⬇ Download P&amp;L Report</button>
      </div>

      <div class="kpi-grid mb-16">
        <div class="kpi-card"><div class="kpi-label">Total Sales</div><div class="kpi-value" style="color:var(--primary);">${Utils.currency(s.total_sales)}</div><div class="kpi-sub">Online: ${Utils.currency(s.online_revenue)} | Manual: ${Utils.currency(s.manual_revenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Total Expenses</div><div class="kpi-value text-danger">${Utils.currency(s.total_expenses)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Net Profit / Loss</div><div class="kpi-value ${s.net_profit >= 0 ? 'text-success' : 'text-danger'}">${Utils.currency(s.net_profit)}</div></div>
      </div>

      <div class="card">
        <div class="card-header"><div class="card-title">Expenses Breakdown (${Utils.esc(d ? d.filter_value : '')})</div></div>
        <table class="data-table">
          <thead><tr><th>Expense Type</th><th class="text-right">Amount</th></tr></thead>
          <tbody>
            ${!cats.length ? `<tr><td colspan="2" class="text-center text-muted">No expenses in this period.</td></tr>`
              : cats.map(([t, a]) => `<tr><td class="fw-600">${Utils.esc(t)}</td><td class="text-right fw-700">${Utils.currency(a)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function setPnLMode(m) { state.pnlMode = m; applyPnL(); }
  function applyPnL() {
    const valEl = document.getElementById('pnl-val');
    if (valEl) {
      if (state.pnlMode === 'day') state.pnlDate = valEl.value;
      if (state.pnlMode === 'month') state.pnlMonth = valEl.value;
    }
    refresh(false);
  }

  function downloadPnLReport() {
    if (!state.pnlData) return;
    const s = state.pnlData.summary;
    const rows = [
      ['Period Mode', state.pnlData.mode],
      ['Period', state.pnlData.filter_value],
      ['Online Orders Count', s.online_orders_count],
      ['Online Revenue', s.online_revenue],
      ['Manual Tiffins Sold Qty', s.manual_qty_sold],
      ['Manual Sales Revenue', s.manual_revenue],
      ['Total Sales', s.total_sales],
      ['Total Expenses', s.total_expenses],
      ['Net Profit / Loss', s.net_profit],
      ['', ''],
      ['Expense Type Breakdown', 'Amount']
    ];
    Object.entries(s.expenses_by_type || {}).forEach(([t, a]) => rows.push([t, a]));
    Utils.exportCSV(`PnL_Report_${state.pnlData.mode}_${state.pnlData.filter_value}.csv`, ['Metric', 'Value'], rows);
  }

  /* -------------------- 4. SIMPLE MENU -------------------- */

  function renderMenuTab(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">Food Menu (${state.menu.length})</div>
          <button class="btn btn-primary btn-sm" onclick="ManagerPanel.openMenuModal()">+ Add Food Item</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Meal</th><th class="text-right">Price</th><th>Available</th><th></th></tr></thead>
            <tbody>
              ${!state.menu.length ? `<tr><td colspan="5" class="text-center text-muted">No menu items yet.</td></tr>`
                : state.menu.map((m) => `
                  <tr>
                    <td class="fw-600">${Utils.esc(m.name)}</td><td>${Utils.esc(m.meal_type)}</td>
                    <td class="text-right">${Utils.currency(m.price)}</td>
                    <td>${Utils.statusBadge(String(m.is_available).toLowerCase() === 'true' ? 'Active' : 'Inactive')}</td>
                    <td>
                      <button class="btn btn-outline btn-sm" onclick="ManagerPanel.openMenuModal('${m.food_id}')">Edit</button>
                      <button class="btn btn-danger btn-sm" onclick="ManagerPanel.delMenu('${m.food_id}')">×</button>
                    </td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openMenuModal(id = '') {
    const m = id ? state.menu.find((x) => x.food_id === id) : {};
    Utils.openModal(id ? 'Edit Food Item' : 'Add Food Item', `
      <input type="hidden" id="mn-id" value="${Utils.esc(m.food_id || '')}" />
      <div class="grid-2">
        <div class="form-group"><label class="form-label">Name *</label><input type="text" id="mn-name" class="form-control" value="${Utils.esc(m.name || '')}" /></div>
        <div class="form-group"><label class="form-label">Meal *</label><select id="mn-meal" class="form-control">${['Breakfast', 'Lunch', 'Dinner', 'All'].map((x) => `<option ${m.meal_type === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="form-group"><label class="form-label">Price *</label><input type="number" id="mn-price" class="form-control" value="${Utils.esc(m.price || '')}" /></div>
        <div class="form-group"><label class="form-label">Photo URL</label><input type="text" id="mn-img" class="form-control" placeholder="Direct image URL or Google Drive link" value="${Utils.esc(m.image_url || '')}" /><small class="text-muted">Supports direct .jpg/.png links or Google Drive share links ("Anyone with the link").</small></div>
      </div>
      <div class="form-group"><label class="form-label">Description</label><input type="text" id="mn-desc" class="form-control" value="${Utils.esc(m.description || '')}" /></div>
      <div class="flex gap-12">
        <label><input type="checkbox" id="mn-veg" ${String(m.is_veg) !== 'false' ? 'checked' : ''} /> Pure Veg</label>
        <label><input type="checkbox" id="mn-avail" ${String(m.is_available) !== 'false' ? 'checked' : ''} /> Available</label>
      </div>
    `, `
      <button class="btn btn-outline" onclick="Utils.closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="ManagerPanel.saveMenu()">Save</button>
    `);
  }

  async function saveMenu() {
    try {
      await API.call('mgrSaveMenuItem', {
        food_id: document.getElementById('mn-id').value,
        name: document.getElementById('mn-name').value.trim(),
        meal_type: document.getElementById('mn-meal').value,
        price: document.getElementById('mn-price').value,
        image_url: Utils.normalizeImgUrl(document.getElementById('mn-img').value),
        description: document.getElementById('mn-desc').value.trim(),
        is_veg: document.getElementById('mn-veg').checked,
        is_available: document.getElementById('mn-avail').checked
      });
      Utils.closeModal(); Utils.toast('Menu updated!', 'success'); await refresh(true);
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function delMenu(id) {
    if (!confirm('Delete item?')) return;
    try { await API.call('mgrDeleteMenuItem', { food_id: id }); await refresh(true); }
    catch (err) { Utils.toast(err.message, 'error'); }
  }

  /* -------------------- 5. BRANDING & QR -------------------- */

  function renderBrandingTab(el) {
    const b = window.AppState.branding || {};
    const orderUrl = window.location.origin + window.location.pathname + '#/order';
    el.innerHTML = `
      <div class="grid-2">
        <form class="card" onsubmit="ManagerPanel.saveBranding(event)">
          <div class="card-header"><div class="card-title">Business Branding</div><button type="submit" class="btn btn-primary btn-sm">Save Branding</button></div>
          <div class="form-group"><label class="form-label">Business Name</label><input type="text" id="b-business_name" class="form-control" value="${Utils.esc(b.business_name)}" /></div>
          <div class="form-group"><label class="form-label">Tagline</label><input type="text" id="b-business_tagline" class="form-control" value="${Utils.esc(b.business_tagline)}" /></div>
          <div class="form-group"><label class="form-label">Phone Number</label><input type="text" id="b-contact_number" class="form-control" value="${Utils.esc(b.contact_number)}" /></div>
          <div class="form-group"><label class="form-label">Address</label><input type="text" id="b-business_address" class="form-control" value="${Utils.esc(b.business_address)}" /></div>
          <div class="form-group"><label class="form-label">Opening Hours</label><input type="text" id="b-opening_hours" class="form-control" value="${Utils.esc(b.opening_hours)}" /></div>
          <div class="grid-2">
            <div class="form-group"><label class="form-label">Delivery Charge</label><input type="number" id="b-delivery_charge" class="form-control" value="${Utils.esc(b.delivery_charge || 20)}" /></div>
            <div class="form-group"><label class="form-label">UPI ID</label><input type="text" id="b-upi_id" class="form-control" value="${Utils.esc(b.upi_id)}" /></div>
            <div class="form-group"><label class="form-label">Primary Color</label><input type="color" id="b-primary_color" class="form-control" style="height:40px;" value="${Utils.esc(b.primary_color || '#D95D39')}" /></div>
            <div class="form-group"><label class="form-label">Secondary Color</label><input type="color" id="b-secondary_color" class="form-control" style="height:40px;" value="${Utils.esc(b.secondary_color || '#1E293B')}" /></div>
          </div>
          <div class="form-group">
            <label class="form-label">Logo URL (or Upload)</label>
            <input type="text" id="b-business_logo_url" class="form-control mb-12" value="${Utils.esc(b.business_logo_url)}" />
            <input type="file" accept="image/*" onchange="ManagerPanel.uploadLogo(this)" />
          </div>
          <div class="form-group"><label class="form-label">Receipt Footer</label><input type="text" id="b-invoice_footer" class="form-control" value="${Utils.esc(b.invoice_footer)}" /></div>
        </form>

        <div class="card text-center">
          <div class="card-header"><div class="card-title">Customer QR Ordering Code</div></div>
          <p class="text-muted mb-12" style="font-size:12px;">${Utils.esc(orderUrl)}</p>
          <div id="simple-qr-box" style="display:inline-block;padding:14px;background:#FFF;border:1px solid var(--border);border-radius:12px;"></div>
          <div class="mt-16 flex-center gap-8">
            <button class="btn btn-outline btn-sm" onclick="navigator.clipboard?.writeText('${Utils.esc(orderUrl)}').then(()=>Utils.toast('Link copied!','success'))">📋 Copy Link</button>
            <button class="btn btn-primary btn-sm" onclick="ManagerPanel.downloadQR()">⬇ Download QR</button>
          </div>
        </div>
      </div>
    `;
    setTimeout(() => {
      const box = document.getElementById('simple-qr-box');
      if (box && window.QRCode) {
        box.innerHTML = '';
        new QRCode(box, { text: orderUrl, width: 200, height: 200 });
      }
    }, 100);
  }

  async function uploadLogo(inp) {
    const f = inp.files && inp.files[0];
    if (!f) return;
    document.getElementById('b-business_logo_url').value = await Utils.fileToBase64(f, 256);
    Utils.toast('Logo ready. Click Save Branding.', 'info');
  }

  async function saveBranding(e) {
    e.preventDefault();
    const keys = ['business_name', 'business_tagline', 'contact_number', 'business_address', 'opening_hours', 'delivery_charge', 'upi_id', 'primary_color', 'secondary_color', 'business_logo_url', 'invoice_footer'];
    const branding = {};
    keys.forEach((k) => { const el = document.getElementById('b-' + k); if (el) branding[k] = el.value; });
    try {
      const res = await API.call('mgrSaveBranding', { branding });
      window.AppState.branding = res.branding;
      App.applyBranding(res.branding);
      Utils.toast('Branding saved!', 'success');
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  function downloadQR() {
    const c = document.querySelector('#simple-qr-box canvas');
    if (!c) return;
    c.toBlob((blob) => { if (blob) Utils.downloadBlob(blob, 'Customer_QR_Code.png', 'image/png'); }, 'image/png');
  }

  return {
    render, switchTab, refresh,
    addManualSale, delManualSale, updOrder, downloadReceipt,
    addExpense, delExpense,
    setPnLMode, applyPnL, downloadPnLReport,
    openMenuModal, saveMenu, delMenu,
    uploadLogo, saveBranding, downloadQR
  };
})();
