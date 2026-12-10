/**
 * Customer Ordering & Order Tracking Panel (Account-Free)
 */
window.CustomerPanel = (function () {
  const state = { mealType: 'Lunch', items: [], cart: {}, fulfillment: 'Delivery' };

  async function renderOrderPage(root) {
    const b = window.AppState.branding || {};
    const logo = Utils.normalizeImgUrl(b.business_logo_url) || 'default-logo.svg';
    root.innerHTML = `
      <header class="customer-header">
        <div class="customer-header-inner">
          <div class="brand-lockup">
            <img src="${Utils.esc(logo)}" class="brand-logo" referrerpolicy="no-referrer" onerror="this.src='default-logo.svg'" />
            <div>
              <div class="brand-name">${Utils.esc(b.business_name || 'Tiffin Service')}</div>
              <div class="brand-tagline">${Utils.esc(b.business_tagline || '')}</div>
            </div>
          </div>
          <div class="flex gap-8">
            <a href="#/order" class="btn btn-primary btn-sm">Menu</a>
            <a href="#/track" class="btn btn-outline btn-sm">Track Order</a>
          </div>
        </div>
      </header>
      <section class="customer-hero">
        <div class="customer-hero-inner">
          <h1>${Utils.esc(b.business_name || 'Fresh Homestyle Tiffins')}</h1>
          <p>${Utils.esc(b.opening_hours || '')} ${b.contact_number ? ' • 📞 ' + Utils.esc(b.contact_number) : ''}</p>
        </div>
      </section>
      <main class="customer-main">
        <div>
          <div class="meal-tabs" id="meal-tabs"></div>
          <div class="menu-grid" id="menu-grid"><div class="card text-muted">Loading menu...</div></div>
        </div>
        <aside class="cart-panel" id="cart-panel"></aside>
      </main>
      <footer style="max-width:1180px;margin:20px auto;padding:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);">
        <span>${Utils.esc(b.business_address || '')}</span>
        <a href="#/login">Manager Login</a>
      </footer>
    `;
    renderMealTabs();
    renderCart();
    try {
      const res = await API.call('getMenu', {}, { silent: true });
      state.items = res.items || [];
      renderMenuGrid();
    } catch (err) {
      document.getElementById('menu-grid').innerHTML = `<div class="card text-danger">${Utils.esc(err.message)}</div>`;
    }
  }

  function renderMealTabs() {
    const el = document.getElementById('meal-tabs');
    if (!el) return;
    el.innerHTML = ['Breakfast', 'Lunch', 'Dinner'].map((m) => `
      <button class="meal-tab ${state.mealType === m ? 'active' : ''}" onclick="CustomerPanel.setMeal('${m}')">${m}</button>
    `).join('');
  }

  function setMeal(m) {
    state.mealType = m;
    state.cart = {};
    renderMealTabs();
    renderMenuGrid();
    renderCart();
  }

  function renderMenuGrid() {
    const el = document.getElementById('menu-grid');
    if (!el) return;
    const list = state.items.filter((i) => i.meal_type === state.mealType || i.meal_type === 'All');
    if (!list.length) {
      el.innerHTML = `<div class="card text-center text-muted" style="grid-column:1/-1;">No ${state.mealType} items available right now.</div>`;
      return;
    }
    el.innerHTML = list.map((it) => {
      const qty = state.cart[it.food_id]?.qty || 0;
      return `
        <article class="food-card">
          ${Utils.normalizeImgUrl(it.image_url) ? `<img src="${Utils.esc(Utils.normalizeImgUrl(it.image_url))}" class="food-img" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=\\'food-img\\'>🍱</div>'" />` : `<div class="food-img">🍱</div>`}
          <div class="food-body">
            <span class="badge ${it.is_veg ? 'badge-veg' : 'badge-nonveg'}" style="align-self:flex-start;">${it.is_veg ? 'VEG' : 'NON-VEG'}</span>
            <h3 class="food-title mt-8">${Utils.esc(it.name)}</h3>
            <p class="food-desc">${Utils.esc(it.description || '')}</p>
            <div class="food-price-row">
              <span class="price-now">${Utils.currency(it.price)}</span>
              ${qty > 0
                ? `<div class="qty-stepper"><button onclick="CustomerPanel.updQty('${it.food_id}',-1)">−</button><span>${qty}</span><button onclick="CustomerPanel.updQty('${it.food_id}',1)">+</button></div>`
                : `<button class="btn btn-primary btn-sm" onclick="CustomerPanel.updQty('${it.food_id}',1)">+ Add</button>`}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function updQty(id, delta) {
    const it = state.items.find((x) => x.food_id === id);
    if (!it) return;
    const next = (state.cart[id]?.qty || 0) + delta;
    if (next <= 0) delete state.cart[id];
    else state.cart[id] = { item: it, qty: next };
    renderMenuGrid();
    renderCart();
  }

  function renderCart() {
    const el = document.getElementById('cart-panel');
    if (!el) return;
    const entries = Object.values(state.cart);
    const b = window.AppState.branding || {};
    const subtotal = entries.reduce((s, e) => s + e.item.price * e.qty, 0);
    const deliv = (state.fulfillment === 'Delivery' && subtotal > 0) ? (Number(b.delivery_charge) || 0) : 0;
    const total = subtotal + deliv;
    const slots = (window.APP_CONFIG.TIME_SLOTS && window.APP_CONFIG.TIME_SLOTS[state.mealType]) || ['ASAP'];

    el.innerHTML = `
      <div class="card">
        <div class="card-header"><div class="card-title">Your ${state.mealType} Cart</div></div>
        ${!entries.length ? `<p class="text-muted text-center">Add food items to order.</p>` : `
          ${entries.map(({ item, qty }) => `
            <div class="flex-between mb-12">
              <div><strong>${Utils.esc(item.name)}</strong><div class="text-muted" style="font-size:12px;">${Utils.currency(item.price)} × ${qty}</div></div>
              <span class="fw-700">${Utils.currency(item.price * qty)}</span>
            </div>
          `).join('')}
          <div style="background:var(--surface-alt);padding:10px;border-radius:8px;margin-bottom:12px;font-size:13px;">
            <div class="flex-between"><span>Subtotal</span><span>${Utils.currency(subtotal)}</span></div>
            <div class="flex-between mt-8"><span>Delivery</span><span>${deliv === 0 ? 'FREE' : Utils.currency(deliv)}</span></div>
            <div class="flex-between mt-8 fw-700" style="font-size:15px;"><span>Total</span><span style="color:var(--primary);">${Utils.currency(total)}</span></div>
          </div>
          <form onsubmit="CustomerPanel.placeOrder(event)">
            <div class="form-group flex gap-8">
              <button type="button" class="btn btn-sm ${state.fulfillment === 'Delivery' ? 'btn-primary' : 'btn-outline'}" style="flex:1;" onclick="CustomerPanel.setFulfill('Delivery')">🛵 Delivery</button>
              <button type="button" class="btn btn-sm ${state.fulfillment === 'Pickup' ? 'btn-primary' : 'btn-outline'}" style="flex:1;" onclick="CustomerPanel.setFulfill('Pickup')">🏪 Pickup</button>
            </div>
            <div class="form-group"><input type="text" id="c-name" class="form-control" required placeholder="Your Name *" /></div>
            <div class="form-group"><input type="tel" id="c-mobile" class="form-control" required minlength="10" placeholder="Mobile Number *" /></div>
            ${state.fulfillment === 'Delivery' ? `<div class="form-group"><textarea id="c-addr" class="form-control" required placeholder="Delivery Address *"></textarea></div>` : ''}
            <div class="form-group"><select id="c-slot" class="form-control">${slots.map((s) => `<option>${Utils.esc(s)}</option>`).join('')}</select></div>
            <div class="form-group"><input type="text" id="c-notes" class="form-control" placeholder="Special instructions (optional)" /></div>
            <div class="form-group">
              <select id="c-pay" class="form-control"><option>Cash on Delivery</option><option>UPI</option></select>
              ${b.upi_id ? `<div class="text-muted mt-8" style="font-size:11px;">UPI ID: <strong>${Utils.esc(b.upi_id)}</strong></div>` : ''}
            </div>
            <button type="submit" class="btn btn-primary btn-lg btn-block">Place Order • ${Utils.currency(total)}</button>
          </form>
        `}
      </div>
    `;
  }

  function setFulfill(f) { state.fulfillment = f; renderCart(); }

  async function placeOrder(e) {
    e.preventDefault();
    try {
      const res = await API.call('placeOrder', {
        meal_type: state.mealType,
        customer_name: document.getElementById('c-name').value.trim(),
        customer_mobile: document.getElementById('c-mobile').value.trim(),
        delivery_address: state.fulfillment === 'Delivery' ? document.getElementById('c-addr').value.trim() : 'Self Pickup',
        delivery_slot: document.getElementById('c-slot').value,
        special_instructions: document.getElementById('c-notes').value.trim(),
        payment_method: document.getElementById('c-pay').value,
        items: Object.values(state.cart).map(({ item, qty }) => ({ food_id: item.food_id, quantity: qty }))
      }, { loaderText: 'Placing order...' });
      state.cart = {};
      Utils.toast('Order placed! ID: ' + res.order_id, 'success');
      window.location.hash = `#/track?order=${encodeURIComponent(res.order_id)}`;
    } catch (err) { Utils.toast(err.message, 'error'); }
  }

  async function renderTrackPage(root, params) {
    const oid = params.get('order') || '';
    const b = window.AppState.branding || {};
    root.innerHTML = `
      <header class="customer-header">
        <div class="customer-header-inner">
          <div class="brand-lockup"><div class="brand-name">${Utils.esc(b.business_name || 'Tiffin Service')}</div></div>
          <a href="#/order" class="btn btn-outline btn-sm">← Back to Menu</a>
        </div>
      </header>
      <main style="max-width:680px;margin:24px auto;padding:0 16px;">
        <div class="card mb-16">
          <div class="card-header"><div class="card-title">Track Order</div></div>
          <form onsubmit="CustomerPanel.lookupOrder(event)" class="grid-2">
            <input type="text" id="t-id" class="form-control" required placeholder="Order ID" value="${Utils.esc(oid)}" />
            <input type="tel" id="t-mob" class="form-control" placeholder="Mobile Number" />
            <button type="submit" class="btn btn-primary" style="grid-column:1/-1;">Check Status</button>
          </form>
        </div>
        <div id="t-result"></div>
      </main>
    `;
    if (oid) lookupBy(oid, '');
  }

  async function lookupOrder(e) {
    e.preventDefault();
    lookupBy(document.getElementById('t-id').value.trim(), document.getElementById('t-mob').value.trim());
  }

  async function lookupBy(orderId, mobile) {
    const box = document.getElementById('t-result');
    try {
      const res = await API.call('trackOrder', { order_id: orderId, customer_mobile: mobile });
      const o = res.order;
      box.innerHTML = `
        <div class="card">
          <div class="flex-between mb-12"><strong>${Utils.esc(o.order_id)}</strong>${Utils.statusBadge(o.order_status)}</div>
          <div class="text-muted mb-12">${Utils.esc(o.meal_type)} • ${Utils.esc(o.delivery_slot)} • ${Utils.formatDateTime(o.created_at)}</div>
          ${(o.items || []).map((it) => `<div class="flex-between" style="font-size:13px;"><span>${Utils.esc(it.food_name)} ×${it.quantity}</span><span>${Utils.currency(it.line_total)}</span></div>`).join('')}
          <div class="flex-between fw-700 mt-12" style="border-top:1px solid var(--border);padding-top:8px;">
            <span>Total (${Utils.esc(o.payment_method)})</span><span style="color:var(--primary);">${Utils.currency(o.grand_total)}</span>
          </div>
        </div>
      `;
    } catch (err) { box.innerHTML = `<div class="card text-danger">${Utils.esc(err.message)}</div>`; }
  }

  return { renderOrderPage, renderTrackPage, setMeal, updQty, setFulfill, placeOrder, lookupOrder };
})();
