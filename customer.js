/**
 * STAGE 1: CUSTOMER ORDERING & ORDER TRACKING PANEL
 * Account-free ordering via QR code or direct link, meal selector, live menu,
 * cart, promo codes, checkout, real-time order tracking with Delivery PIN, and post-delivery feedback.
 */
window.CustomerPanel = (function () {
  const state = {
    mealType: 'Lunch',
    menuItems: [],
    discounts: [],
    cart: {}, // food_id -> { item, quantity }
    appliedDiscount: null,
    fulfillmentType: 'Delivery',
    lastPlacedOrder: null,
    trackedOrder: null,
    trackedItems: [],
    feedbackEnabled: true,
    trackCredentials: { order_id: '', tracking_token: '', customer_mobile: '' }
  };

  function getEnabledMeals() {
    const c = window.AppState.controls || {};
    return {
      Breakfast: c.breakfast_enabled !== false,
      Lunch: c.lunch_enabled !== false,
      Dinner: c.dinner_enabled !== false
    };
  }

  function pickDefaultMeal() {
    const enabled = getEnabledMeals();
    const hr = new Date().getHours();
    let pref = hr < 11 ? 'Breakfast' : (hr < 16 ? 'Lunch' : 'Dinner');
    if (enabled[pref]) return pref;
    for (const m of ['Breakfast', 'Lunch', 'Dinner']) {
      if (enabled[m]) return m;
    }
    return 'Lunch';
  }

  async function renderOrderPage(root) {
    state.mealType = pickDefaultMeal();
    const b = window.AppState.branding || {};
    const c = window.AppState.controls || {};

    root.innerHTML = `
      ${renderCustomerHeader('order')}
      <section class="customer-hero">
        <div class="customer-hero-inner">
          <h1>${Utils.esc(b.ordering_banner_text || b.business_name || 'Fresh Homestyle Tiffins')}</h1>
          <p>${Utils.esc(b.business_description || b.business_tagline || '')}</p>
          ${b.opening_hours ? `<p class="mt-8" style="font-size:12px;opacity:.9;">🕒 ${Utils.esc(b.opening_hours)}</p>` : ''}
        </div>
      </section>
      <main class="customer-main" id="customer-main">
        <div>
          ${c.customer_ordering_enabled === false || c.new_order_acceptance_enabled === false
            ? `<div class="card mb-16" style="border-left:4px solid var(--danger);">
                 <h3 class="text-danger">Ordering Currently Paused</h3>
                 <p class="text-muted mt-8">We are not accepting new orders right now. Please check back shortly or contact ${Utils.esc(b.contact_number || 'us')}.</p>
               </div>`
            : ''}
          <div class="meal-tabs" id="meal-tabs"></div>
          <div id="meal-unavailable-banner"></div>
          <div id="menu-grid" class="menu-grid">
            <div class="card text-center text-muted" style="grid-column:1/-1;">Loading today's menu...</div>
          </div>
        </div>
        <aside class="cart-panel" id="cart-panel"></aside>
      </main>
      ${renderCustomerFooter()}
    `;

    renderMealTabs();
    renderCart();
    await loadMenu();
  }

  function renderCustomerHeader(activeTab) {
    const b = window.AppState.branding || {};
    const logo = b.business_logo_url || 'default-logo.svg';
    return `
      <header class="customer-header">
        <div class="customer-header-inner">
          <div class="brand-lockup">
            <img src="${Utils.esc(logo)}" alt="Logo" class="brand-logo" onerror="this.src='default-logo.svg'" />
            <div>
              <div class="brand-name">${Utils.esc(b.business_name || 'Tiffin Service')}</div>
              <div class="brand-tagline">${Utils.esc(b.business_tagline || '')}</div>
            </div>
          </div>
          <div class="flex gap-8">
            <a href="#/order" class="btn ${activeTab === 'order' ? 'btn-primary' : 'btn-outline'} btn-sm">Menu</a>
            <a href="#/track" class="btn ${activeTab === 'track' ? 'btn-primary' : 'btn-outline'} btn-sm">Track Order</a>
          </div>
        </div>
      </header>
    `;
  }

  function renderCustomerFooter() {
    const b = window.AppState.branding || {};
    return `
      <footer style="max-width:1180px;margin:24px auto;padding:18px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--text-muted);">
        <div>
          <strong>${Utils.esc(b.business_name || '')}</strong>
          ${b.business_address ? ` • ${Utils.esc(b.business_address)}` : ''}
          ${b.contact_number ? ` • 📞 ${Utils.esc(b.contact_number)}` : ''}
        </div>
        <div class="flex gap-12">
          <span>${Utils.esc(b.footer_text || '')}</span>
          <a href="#/staff-login" style="color:var(--text-muted);">Staff Portal</a>
        </div>
      </footer>
    `;
  }

  function renderMealTabs() {
    const container = document.getElementById('meal-tabs');
    if (!container) return;
    const enabled = getEnabledMeals();
    const meals = ['Breakfast', 'Lunch', 'Dinner'];
    container.innerHTML = meals.map((m) => `
      <button class="meal-tab ${state.mealType === m ? 'active' : ''} ${!enabled[m] ? 'disabled' : ''}"
        onclick="CustomerPanel.selectMeal('${m}')">
        ${m === 'Breakfast' ? '🌅' : m === 'Lunch' ? '☀️' : '🌙'} ${m}
        ${!enabled[m] ? ' (Unavailable)' : ''}
      </button>
    `).join('');

    const banner = document.getElementById('meal-unavailable-banner');
    if (banner) {
      if (!enabled[state.mealType]) {
        banner.innerHTML = `<div class="card mb-12" style="background:var(--warning-soft);border-color:var(--warning);">
          <strong>${state.mealType} ordering is currently unavailable.</strong> Please select another meal period.
        </div>`;
      } else {
        banner.innerHTML = '';
      }
    }
  }

  async function selectMeal(meal) {
    state.mealType = meal;
    state.cart = {};
    state.appliedDiscount = null;
    renderMealTabs();
    renderCart();
    await loadMenu();
  }

  async function loadMenu() {
    const grid = document.getElementById('menu-grid');
    if (!grid) return;
    const enabled = getEnabledMeals();
    if (!enabled[state.mealType]) {
      grid.innerHTML = `<div class="card text-center text-muted" style="grid-column:1/-1;">${Utils.esc(state.mealType)} ordering is currently disabled by the restaurant.</div>`;
      return;
    }
    try {
      const res = await API.call('getCustomerMenu', { meal_type: state.mealType }, { silent: true });
      state.menuItems = res.items || [];
      state.discounts = res.discounts || [];
      window.AppState.controls = res.controls || window.AppState.controls;
      renderMenuGrid();
    } catch (err) {
      grid.innerHTML = `<div class="card text-danger" style="grid-column:1/-1;">${Utils.esc(err.message)}</div>`;
    }
  }

  function renderMenuGrid() {
    const grid = document.getElementById('menu-grid');
    if (!grid) return;
    if (!state.menuItems.length) {
      grid.innerHTML = `<div class="card text-center text-muted" style="grid-column:1/-1;">No items available for ${Utils.esc(state.mealType)} today.</div>`;
      return;
    }
    const orderingOpen = window.AppState.controls.customer_ordering_enabled !== false &&
      window.AppState.controls.new_order_acceptance_enabled !== false;

    grid.innerHTML = state.menuItems.map((item) => {
      const inCart = state.cart[item.food_id]?.quantity || 0;
      const effectivePrice = item.offer_price > 0 ? item.offer_price : item.price;
      const imgHtml = item.image_url
        ? `<img src="${Utils.esc(item.image_url)}" alt="${Utils.esc(item.name)}" class="food-img" />`
        : `<div class="food-img">🍱</div>`;

      return `
        <article class="food-card">
          ${imgHtml}
          <div class="food-body">
            <div class="flex-between">
              <span class="badge ${item.is_veg ? 'badge-veg' : 'badge-nonveg'}">${item.is_veg ? 'VEG' : 'NON-VEG'}</span>
              <span class="text-muted" style="font-size:11px;">⏱ ${item.prep_time_minutes || 20} min</span>
            </div>
            <h3 class="food-title mt-8">${Utils.esc(item.name)}</h3>
            <p class="food-desc">${Utils.esc(item.description || item.category)}</p>
            <div class="food-price-row">
              <div>
                <span class="price-now">${Utils.currency(effectivePrice)}</span>
                ${item.offer_price > 0 ? `<span class="price-old">${Utils.currency(item.price)}</span>` : ''}
              </div>
              ${!item.is_available
                ? `<span class="badge badge-rejected">Out of Stock</span>`
                : (!orderingOpen
                  ? `<span class="badge badge-pending">Paused</span>`
                  : (inCart > 0
                    ? `<div class="qty-stepper">
                         <button onclick="CustomerPanel.updateQty('${item.food_id}', -1)">−</button>
                         <span>${inCart}</span>
                         <button onclick="CustomerPanel.updateQty('${item.food_id}', 1)">+</button>
                       </div>`
                    : `<button class="btn btn-primary btn-sm" onclick="CustomerPanel.updateQty('${item.food_id}', 1)">+ Add</button>`
                  )
                )
              }
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function updateQty(foodId, delta) {
    const item = state.menuItems.find((f) => String(f.food_id) === String(foodId));
    if (!item) return;
    const current = state.cart[foodId]?.quantity || 0;
    const next = current + delta;
    if (next <= 0) delete state.cart[foodId];
    else state.cart[foodId] = { item, quantity: next };
    renderMenuGrid();
    renderCart();
  }

  function computeTotals() {
    const b = window.AppState.branding || {};
    let subtotal = 0;
    Object.values(state.cart).forEach(({ item, quantity }) => {
      const p = item.offer_price > 0 ? item.offer_price : item.price;
      subtotal += p * quantity;
    });
    let deliveryCharge = 0;
    if (state.fulfillmentType === 'Delivery' && subtotal > 0) {
      const freeAbove = Number(b.free_delivery_above) || 0;
      deliveryCharge = (freeAbove > 0 && subtotal >= freeAbove) ? 0 : (Number(b.delivery_charge_default) || 0);
    }
    const discountAmount = state.appliedDiscount ? Math.min(subtotal, state.appliedDiscount.discount_amount) : 0;
    const grandTotal = Math.max(0, subtotal + deliveryCharge - discountAmount);
    return { subtotal, deliveryCharge, discountAmount, grandTotal };
  }

  function renderCart() {
    const panel = document.getElementById('cart-panel');
    if (!panel) return;
    const entries = Object.values(state.cart);
    const totals = computeTotals();
    const c = window.AppState.controls || {};
    const b = window.AppState.branding || {};
    const slots = (window.APP_CONFIG.TIME_SLOTS && window.APP_CONFIG.TIME_SLOTS[state.mealType]) || ['ASAP'];

    const paymentOptions = [];
    if (c.cod_enabled !== false) paymentOptions.push('Cash on Delivery');
    if (c.upi_payment_enabled !== false) paymentOptions.push('UPI');
    if (c.online_payment_enabled === true) paymentOptions.push('Online Payment');

    panel.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">Your ${Utils.esc(state.mealType)} Order (${entries.reduce((s, e) => s + e.quantity, 0)})</div>
          ${entries.length ? `<button class="btn btn-outline btn-sm" onclick="CustomerPanel.clearCart()">Clear</button>` : ''}
        </div>
        ${!entries.length
          ? `<p class="text-muted text-center" style="padding:20px 0;">Select items from today's menu to start your order.</p>`
          : `
            <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;">
              ${entries.map(({ item, quantity }) => {
                const p = item.offer_price > 0 ? item.offer_price : item.price;
                return `<div class="flex-between">
                  <div>
                    <div class="fw-600">${Utils.esc(item.name)}</div>
                    <div class="text-muted" style="font-size:12px;">${Utils.currency(p)} × ${quantity}</div>
                  </div>
                  <div class="flex gap-8" style="align-items:center;">
                    <span class="fw-700">${Utils.currency(p * quantity)}</span>
                    <div class="qty-stepper">
                      <button onclick="CustomerPanel.updateQty('${item.food_id}', -1)">−</button>
                      <span>${quantity}</span>
                      <button onclick="CustomerPanel.updateQty('${item.food_id}', 1)">+</button>
                    </div>
                  </div>
                </div>`;
              }).join('')}
            </div>

            <div class="form-group flex gap-8">
              <input type="text" id="cust-promo" class="form-control" placeholder="Promo code (optional)" value="${Utils.esc(state.appliedDiscount?.code || '')}" />
              <button class="btn btn-outline btn-sm" onclick="CustomerPanel.applyPromo()">Apply</button>
            </div>

            <div style="background:var(--surface-alt);padding:12px;border-radius:8px;font-size:13px;margin-bottom:14px;">
              <div class="flex-between"><span>Item Subtotal</span><span>${Utils.currency(totals.subtotal)}</span></div>
              <div class="flex-between mt-8"><span>Delivery Charge</span><span>${totals.deliveryCharge === 0 ? 'FREE' : Utils.currency(totals.deliveryCharge)}</span></div>
              ${totals.discountAmount > 0 ? `<div class="flex-between mt-8 text-success"><span>Discount (${Utils.esc(state.appliedDiscount.code)})</span><span>−${Utils.currency(totals.discountAmount)}</span></div>` : ''}
              <div class="flex-between mt-8 fw-700" style="border-top:1px solid var(--border);padding-top:8px;font-size:15px;">
                <span>Grand Total</span><span style="color:var(--primary);">${Utils.currency(totals.grandTotal)}</span>
              </div>
            </div>

            <form id="customer-checkout-form" onsubmit="CustomerPanel.submitOrder(event)">
              <div class="form-group">
                <label class="form-label">Fulfillment Type</label>
                <div class="flex gap-8">
                  <button type="button" class="btn btn-sm ${state.fulfillmentType === 'Delivery' ? 'btn-primary' : 'btn-outline'}" style="flex:1;" onclick="CustomerPanel.setFulfillment('Delivery')">🛵 Delivery</button>
                  <button type="button" class="btn btn-sm ${state.fulfillmentType === 'Pickup' ? 'btn-primary' : 'btn-outline'}" style="flex:1;" onclick="CustomerPanel.setFulfillment('Pickup')">🏪 Self Pickup</button>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">Your Name *</label>
                <input type="text" id="cust-name" class="form-control" required placeholder="Enter full name" />
              </div>
              <div class="form-group">
                <label class="form-label">Mobile Number *</label>
                <input type="tel" id="cust-mobile" class="form-control" required minlength="10" maxlength="15" placeholder="10-digit mobile number" />
              </div>
              ${state.fulfillmentType === 'Delivery' ? `
                <div class="form-group">
                  <label class="form-label">Delivery Address *</label>
                  <textarea id="cust-address" class="form-control" required placeholder="House/Flat no., Street, Landmark"></textarea>
                </div>` : ''}
              <div class="form-group">
                <label class="form-label">Preferred Time Slot</label>
                <select id="cust-slot" class="form-control">
                  ${slots.map((s) => `<option value="${Utils.esc(s)}">${Utils.esc(s)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Special Cooking / Delivery Instructions</label>
                <input type="text" id="cust-instructions" class="form-control" placeholder="Less spicy, no onion, ring bell, etc." />
              </div>
              <div class="form-group">
                <label class="form-label">Payment Method *</label>
                <select id="cust-payment" class="form-control" required>
                  ${paymentOptions.map((p) => `<option value="${Utils.esc(p)}">${Utils.esc(p)}</option>`).join('')}
                </select>
                ${b.upi_id ? `<div class="text-muted mt-8" style="font-size:11px;">UPI ID: <strong>${Utils.esc(b.upi_id)}</strong></div>` : ''}
              </div>
              <button type="submit" class="btn btn-primary btn-lg btn-block" ${!paymentOptions.length ? 'disabled' : ''}>
                Place Order • ${Utils.currency(totals.grandTotal)}
              </button>
            </form>
          `
        }
      </div>
    `;
  }

  function setFulfillment(type) {
    state.fulfillmentType = type;
    renderCart();
  }

  function clearCart() {
    state.cart = {};
    state.appliedDiscount = null;
    renderMenuGrid();
    renderCart();
  }

  async function applyPromo() {
    const code = (document.getElementById('cust-promo')?.value || '').trim();
    if (!code) { state.appliedDiscount = null; renderCart(); return; }
    const { subtotal } = computeTotals();
    try {
      const res = await API.call('validateDiscount', { code, subtotal });
      state.appliedDiscount = { code: res.code, discount_amount: res.discount_amount };
      Utils.toast(`Promo ${res.code} applied! Saved ${Utils.currency(res.discount_amount)}`, 'success');
      renderCart();
    } catch (err) {
      state.appliedDiscount = null;
      Utils.toast(err.message, 'error');
      renderCart();
    }
  }

  async function submitOrder(e) {
    e.preventDefault();
    const items = Object.values(state.cart).map(({ item, quantity }) => ({
      food_id: item.food_id,
      quantity
    }));
    const payload = {
      meal_type: state.mealType,
      customer_name: document.getElementById('cust-name').value.trim(),
      customer_mobile: document.getElementById('cust-mobile').value.trim(),
      fulfillment_type: state.fulfillmentType,
      delivery_address: state.fulfillmentType === 'Delivery' ? document.getElementById('cust-address').value.trim() : 'Self Pickup',
      delivery_slot: document.getElementById('cust-slot').value,
      special_instructions: document.getElementById('cust-instructions').value.trim(),
      payment_method: document.getElementById('cust-payment').value,
      discount_code: state.appliedDiscount ? state.appliedDiscount.code : '',
      items
    };
    try {
      const res = await API.call('createOrder', payload, { loaderText: 'Placing your order...' });
      state.lastPlacedOrder = res;
      state.cart = {};
      state.appliedDiscount = null;
      Utils.toast('Order placed successfully!', 'success');
      window.location.hash = `#/track?order=${encodeURIComponent(res.order_id)}&token=${encodeURIComponent(res.tracking_token)}`;
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  /* ==================== ORDER TRACKING & POST-DELIVERY FEEDBACK ==================== */

  async function renderTrackPage(root, queryParams) {
    const orderId = queryParams.get('order') || state.trackCredentials.order_id || '';
    const token = queryParams.get('token') || state.trackCredentials.tracking_token || '';

    root.innerHTML = `
      ${renderCustomerHeader('track')}
      <main style="max-width:760px;margin:24px auto;padding:0 16px;">
        <div class="card mb-16">
          <div class="card-header">
            <div class="card-title">Track Your Tiffin Order</div>
          </div>
          <form onsubmit="CustomerPanel.lookupOrder(event)" class="grid-2">
            <div class="form-group">
              <label class="form-label">Order ID *</label>
              <input type="text" id="track-order-id" class="form-control" required placeholder="e.g. ORD-20261209..." value="${Utils.esc(orderId)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Mobile Number ${token ? '(Verified via Link)' : '*'}</label>
              <input type="tel" id="track-mobile" class="form-control" ${token ? '' : 'required'} placeholder="10-digit mobile number" value="${Utils.esc(state.trackCredentials.customer_mobile || '')}" />
            </div>
            <input type="hidden" id="track-token" value="${Utils.esc(token)}" />
            <div style="grid-column:1/-1;">
              <button type="submit" class="btn btn-primary">Track Live Status</button>
            </div>
          </form>
        </div>
        <div id="track-result-box"></div>
      </main>
      ${renderCustomerFooter()}
    `;

    if (orderId && (token || state.trackCredentials.customer_mobile)) {
      await fetchAndRenderTracking(orderId, token, state.trackCredentials.customer_mobile);
    }
  }

  async function lookupOrder(e) {
    e.preventDefault();
    const orderId = document.getElementById('track-order-id').value.trim();
    const mobile = document.getElementById('track-mobile').value.trim();
    const token = document.getElementById('track-token').value.trim();
    state.trackCredentials = { order_id: orderId, tracking_token: token, customer_mobile: mobile };
    await fetchAndRenderTracking(orderId, token, mobile);
  }

  async function fetchAndRenderTracking(orderId, token, mobile, silent = false) {
    const box = document.getElementById('track-result-box');
    if (!box) return;
    try {
      const res = await API.call('trackOrder', {
        order_id: orderId,
        tracking_token: token,
        customer_mobile: mobile
      }, { silent });
      state.trackedOrder = res.order;
      state.trackedItems = res.items || [];
      state.feedbackEnabled = res.feedback_enabled !== false;
      state.trackCredentials = { order_id: orderId, tracking_token: token, customer_mobile: mobile };
      renderTrackingDetails(box);
    } catch (err) {
      if (!silent) box.innerHTML = `<div class="card text-danger">${Utils.esc(err.message)}</div>`;
    }
  }

  function renderTrackingDetails(box) {
    const o = state.trackedOrder;
    if (!o) return;
    const stages = [
      { key: 'New', label: 'Order Received', desc: 'Your order has been received by the restaurant.' },
      { key: 'Confirmed', label: 'Order Confirmed', desc: 'Manager accepted and queued your order.' },
      { key: 'Preparing', label: 'Food Preparation', desc: o.est_ready_time ? `Estimated Ready Time: ${o.est_ready_time}` : 'Chef is preparing your fresh tiffin.' },
      { key: 'Ready', label: 'Ready for Delivery', desc: 'Packed hot and ready for dispatch.' },
      { key: 'Out for Delivery', label: 'Out for Delivery', desc: 'On the way to your address.' },
      { key: 'Delivered', label: 'Delivered', desc: o.delivered_at ? `Delivered at ${Utils.formatDateTime(o.delivered_at)}` : 'Enjoy your meal!' }
    ];
    const orderRank = { New: 0, Pending: 0, Confirmed: 1, Preparing: 2, Ready: 3, 'Out for Delivery': 4, Delivered: 5 };
    const isRejectedOrCancelled = o.order_status === 'Rejected' || o.order_status === 'Cancelled';
    const currentIdx = orderRank[o.order_status] !== undefined ? orderRank[o.order_status] : 0;

    box.innerHTML = `
      <div class="card mb-16">
        <div class="card-header">
          <div>
            <div class="card-title">Order ${Utils.esc(o.order_id)}</div>
            <div class="text-muted" style="font-size:12px;">${Utils.esc(o.meal_type)} • ${Utils.formatDateTime(o.created_at)}</div>
          </div>
          ${Utils.statusBadge(o.order_status)}
        </div>

        ${isRejectedOrCancelled
          ? `<div class="card mb-12" style="background:var(--danger-soft);border-color:var(--danger);">
               <strong class="text-danger">Order ${Utils.esc(o.order_status)}</strong>
               <p class="mt-8">${Utils.esc(o.status_reason || 'Please contact the restaurant for details.')}</p>
             </div>`
          : `
            ${o.delivery_pin ? `
              <div class="pin-callout">
                <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--secondary);">Your 4-Digit Delivery Verification PIN</div>
                <div class="pin-digits">${Utils.esc(o.delivery_pin)}</div>
                <div style="font-size:12px;color:var(--text-muted);">Share this PIN with the delivery partner ONLY when you receive your food.</div>
              </div>
            ` : ''}

            <div class="timeline">
              ${stages.map((st, idx) => {
                const cls = idx < currentIdx ? 'done' : (idx === currentIdx ? 'current' : '');
                return `<div class="timeline-step ${cls}">
                  <div class="timeline-dot">${idx < currentIdx ? '✓' : idx + 1}</div>
                  <div>
                    <div class="fw-700">${st.label}</div>
                    <div class="text-muted" style="font-size:12px;">${Utils.esc(st.desc)}</div>
                  </div>
                </div>`;
              }).join('')}
            </div>
          `
        }

        <div style="border-top:1px solid var(--border);padding-top:12px;margin-top:12px;">
          <div class="fw-700 mb-12">Order Summary</div>
          ${state.trackedItems.map((it) => `
            <div class="flex-between" style="font-size:13px;margin-bottom:6px;">
              <span>${Utils.esc(it.food_name)} × ${it.quantity}</span>
              <span>${Utils.currency(it.line_total)}</span>
            </div>
          `).join('')}
          <div class="flex-between fw-700 mt-8" style="border-top:1px dashed var(--border);padding-top:8px;">
            <span>Grand Total (${Utils.esc(o.payment_method)} • ${Utils.esc(o.payment_status)})</span>
            <span style="color:var(--primary);">${Utils.currency(o.grand_total)}</span>
          </div>
        </div>
      </div>

      ${o.order_status === 'Delivered' && state.feedbackEnabled ? renderFeedbackBox(o) : ''}
    `;
  }

  function renderFeedbackBox(o) {
    if (o.feedback_submitted) {
      return `<div class="card text-center" style="background:var(--success-soft);border-color:var(--success);">
        <strong class="text-success">✓ Thank you! Your feedback has been submitted for this order.</strong>
      </div>`;
    }
    return `
      <div class="card">
        <div class="card-header"><div class="card-title">Rate Your Tiffin Experience</div></div>
        <form onsubmit="CustomerPanel.submitFeedback(event)">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">Overall Experience (1-5)</label>
              <select id="fb-overall" class="form-control"><option value="5">5 ★ Excellent</option><option value="4">4 ★ Good</option><option value="3">3 ★ Average</option><option value="2">2 ★ Poor</option><option value="1">1 ★ Very Poor</option></select>
            </div>
            <div class="form-group">
              <label class="form-label">Food Quality (1-5)</label>
              <select id="fb-food" class="form-control"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
            </div>
            <div class="form-group">
              <label class="form-label">Packaging (1-5)</label>
              <select id="fb-pack" class="form-control"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
            </div>
            <div class="form-group">
              <label class="form-label">Delivery Service (1-5)</label>
              <select id="fb-delivery" class="form-control"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option><option value="2">2 ★</option><option value="1">1 ★</option></select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Comments (optional)</label>
            <textarea id="fb-comments" class="form-control" placeholder="Tell us what you loved or how we can improve..."></textarea>
          </div>
          <button type="submit" class="btn btn-primary">Submit Feedback</button>
        </form>
      </div>
    `;
  }

  async function submitFeedback(e) {
    e.preventDefault();
    try {
      await API.call('submitFeedback', {
        order_id: state.trackCredentials.order_id,
        tracking_token: state.trackCredentials.tracking_token,
        customer_mobile: state.trackCredentials.customer_mobile,
        overall_rating: document.getElementById('fb-overall').value,
        food_quality_rating: document.getElementById('fb-food').value,
        packaging_rating: document.getElementById('fb-pack').value,
        delivery_rating: document.getElementById('fb-delivery').value,
        comments: document.getElementById('fb-comments').value.trim()
      });
      Utils.toast('Thank you for your feedback!', 'success');
      await fetchAndRenderTracking(state.trackCredentials.order_id, state.trackCredentials.tracking_token, state.trackCredentials.customer_mobile);
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  async function refreshActiveTrack() {
    if (state.trackCredentials.order_id) {
      await fetchAndRenderTracking(state.trackCredentials.order_id, state.trackCredentials.tracking_token, state.trackCredentials.customer_mobile, true);
    }
  }

  return {
    renderOrderPage, renderTrackPage, selectMeal, updateQty,
    setFulfillment, clearCart, applyPromo, submitOrder,
    lookupOrder, submitFeedback, refreshActiveTrack
  };
})();
