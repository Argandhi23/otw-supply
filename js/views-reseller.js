/* ==========================================================================
   OTW Supply — Portal Mitra Reseller UMKM Tahu Go! (5 Focused Operational Views)
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var _cart = {}; // { productId: qty }
  var _catFilter = 'Semua';
  var _catalogSearch = '';
  var _orderStatusFilter = 'semua';
  var _outletStockTab = 'aktif';
  var _alarmTypeFilter = 'semua';
  var _checkout = {
    fulfillmentType: 'pickup',
    scheduleDate: '',
    slotId: 'pagi',
    note: ''
  };

  function ensureCheckoutDate() {
    if (!_checkout.scheduleDate || OTW.utils.daysUntil(_checkout.scheduleDate) < 0) {
      var hr = new Date().getHours();
      if (hr >= 15) {
        _checkout.scheduleDate = OTW.utils.todayStr(1);
        _checkout.slotId = 'pagi';
      } else {
        _checkout.scheduleDate = OTW.utils.todayStr(0);
        _checkout.slotId = hr < 7 ? 'pagi' : (hr < 12 ? 'siang' : 'sore');
      }
    }
  }

  function clearCart() {
    _cart = {};
    _checkout.note = '';
  }

  function renderDashboard(state, outlet, visibleAlarms) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var myOrders = state.orders.filter(function (o) { return o.outletId === outlet.id; });
    var activeOrders = myOrders.filter(function (o) { return o.status === 'menunggu' || o.status === 'diproses' || o.status === 'siap'; });
    var nextPickup = activeOrders.find(function (o) { return o.status === 'siap'; }) || activeOrders[0] || null;

    var outletCfg = OTW.store.getAlarmSettings(outlet.id, state);
    var warnDays = outletCfg.expiryWarnDays;

    var myBatches = state.outletBatches.filter(function (b) { return b.outletId === outlet.id && b.status === 'aktif' && b.qty > 0; });
    myBatches.sort(function (a, b) { return a.expiryDate.localeCompare(b.expiryDate); });
    var urgentBatches = myBatches.filter(function (b) { return OTW.utils.daysUntil(b.expiryDate) <= warnDays; });

    var totalSpent = myOrders
      .filter(function (o) { return o.status !== 'dibatalkan'; })
      .reduce(function (sum, o) { return sum + o.totalAmount; }, 0);

    var nextSlot = nextPickup ? OTW.store.getSlotById(nextPickup.slotId) : null;

    return (
      '<div class="stack-lg">' +
        '<section class="card" style="border-left:4px solid var(--brand-gold);">' +
          '<div class="row-between" style="flex-wrap:wrap;gap:14px;">' +
            '<div>' +
              '<div class="row-wrap" style="margin-bottom:6px;">' +
                '<span class="badge badge--accent">' + esc(outlet.code) + '</span>' +
                '<span class="badge badge--neutral">' + esc(outlet.zone) + '</span>' +
              '</div>' +
              '<h2 style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">' + esc(outlet.name) + '</h2>' +
              '<p class="text-sm text-muted" style="margin-top:4px;">' + ic('mapPin', 13) + ' ' + esc(outlet.address) + '</p>' +
              '<p class="text-xs text-muted" style="margin-top:4px;">PIC Outlet: <strong style="color:var(--ink-900);">' + esc(outlet.pic) + '</strong> · ' + esc(outlet.phone) + '</p>' +
            '</div>' +
            '<div class="row-wrap">' +
              '<button type="button" class="btn btn--primary" data-action="nav-go" data-page="catalog">' + ic('catalog', 15) + ' Pesan Bahan Baku</button>' +
              '<button type="button" class="btn" data-action="nav-go" data-page="outlet-stock">' + ic('inventory', 15) + ' Cek Expired Outlet</button>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="kpi-grid">' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Pesanan Aktif</span><span class="kpi-card__icon">' + ic('orders', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + activeOrders.length + '</div>' +
            '<div class="kpi-card__meta">Menunggu / Diproses / Siap Ambil</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Jadwal Berikutnya</span><span class="kpi-card__icon">' + ic('calendar', 16) + '</span></div>' +
            '<div class="kpi-card__value" style="font-size:17px;">' + esc(nextPickup ? OTW.utils.formatDate(nextPickup.scheduleDate) : 'Belum Ada') + '</div>' +
            '<div class="kpi-card__meta">' + esc(nextPickup && nextSlot ? (nextSlot.label + ' (' + nextSlot.start + '–' + nextSlot.end + ') · ' + nextPickup.pickupCode) : 'Pesan bahan untuk atur jadwal ambil/antar') + '</div>' +
          '</div>' +
          '<div class="kpi-card' + (urgentBatches.length ? ' kpi-card--danger' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Stok Outlet Segera Expired</span><span class="kpi-card__icon">' + ic('alert', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + urgentBatches.length + '</div>' +
            '<div class="kpi-card__meta">' + (urgentBatches.length ? 'Batch ≤ ' + warnDays + ' hari / sudah expired di outlet' : 'Seluruh stok outlet dalam kondisi aman') + '</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Total Nilai Belanja</span><span class="kpi-card__icon">' + ic('chart', 16) + '</span></div>' +
            '<div class="kpi-card__value" style="font-size:19px;">' + esc(OTW.utils.formatRupiah(totalSpent)) + '</div>' +
            '<div class="kpi-card__meta">' + myOrders.length + ' total transaksi tercatat · ' + visibleAlarms.active.length + ' alarm</div>' +
          '</div>' +
        '</section>' +

        '<section class="grid-main-aside">' +
          '<div class="card">' +
            '<div class="card__head">' +
              '<div><h3 class="card__title">Pesanan &amp; Tiket Pengambilan Aktif</h3><p class="card__desc">Pantau status pesanan dan jadwal ambil barang di Depo Surabaya.</p></div>' +
              '<button type="button" class="btn btn--sm" data-action="nav-go" data-page="orders">Semua Pesanan</button>' +
            '</div>' +
            (activeOrders.length === 0 ? (
              '<div class="empty-state">' +
                ic('orders', 24) +
                '<div class="empty-state__title">Belum Ada Pesanan Aktif</div>' +
                '<div class="empty-state__desc">Buka katalog bahan baku untuk memesan tahu mentah, tepung krispi, atau kemasan.</div>' +
              '</div>'
            ) : '<div class="stack-sm">' + activeOrders.slice(0, 3).map(function (o) {
              var sl = OTW.store.getSlotById(o.slotId);
              return (
                '<div class="card card--tight card--muted">' +
                  '<div class="row-between" style="flex-wrap:wrap;">' +
                    '<div class="row-wrap">' +
                      '<span class="mono fw-700">' + esc(o.id) + '</span>' +
                      '<span class="badge badge--neutral mono">' + esc(o.pickupCode) + '</span>' +
                      OTW.app.statusBadge(o.status, o.fulfillmentType) +
                    '</div>' +
                    '<span class="mono fw-700">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</span>' +
                  '</div>' +
                  OTW.app.orderStepper(o.status, o.fulfillmentType) +
                  '<div class="row-between text-xs text-muted" style="flex-wrap:wrap;gap:8px;">' +
                    '<span>' + ic(o.fulfillmentType === 'pickup' ? 'calendar' : 'truck', 13) + ' ' +
                      (o.fulfillmentType === 'pickup' ? 'Ambil di Depo Surabaya' : 'Diantar Armada OTW') + ' · <strong>' + esc(OTW.utils.formatDate(o.scheduleDate)) + '</strong> (' + esc(sl.label + ' ' + sl.start + '–' + sl.end) + ')</span>' +
                    '<div class="row-wrap">' +
                      (o.status === 'siap' ? '<button type="button" class="btn btn--xs btn--primary" data-action="reseller-complete-order" data-order-id="' + esc(o.id) + '">' + ic('check', 13) + ' Konfirmasi Diterima</button>' : '') +
                      '<button type="button" class="btn btn--xs" data-action="print-order" data-order-id="' + esc(o.id) + '">' + ic('print', 13) + ' Cetak Tiket</button>' +
                    '</div>' +
                  '</div>' +
                '</div>'
              );
            }).join('') + '</div>') +
          '</div>' +

          '<div class="card">' +
            '<div class="card__head">' +
              '<div><h3 class="card__title">Stok di Outlet (Urut Expired)</h3><p class="card__desc">Pakai bahan yang paling dekat tanggal expired lebih dulu.</p></div>' +
              '<button type="button" class="btn btn--sm" data-action="nav-go" data-page="outlet-stock">Kelola</button>' +
            '</div>' +
            (myBatches.length === 0 ? (
              '<div class="empty-state">' +
                ic('inventory', 24) +
                '<div class="empty-state__title">Belum Ada Batch Tercatat</div>' +
                '<div class="empty-state__desc">Batch otomatis masuk ke sini saat pesanan Anda berstatus Selesai.</div>' +
              '</div>'
            ) : '<div class="stack-sm">' + myBatches.slice(0, 5).map(function (b) {
              var prd = OTW.store.getProductById(b.productId);
              var dLeft = OTW.utils.daysUntil(b.expiryDate);
              return (
                '<div class="card card--tight" style="' + (dLeft < 0 ? 'border-color:var(--danger-border);background:#FFF9F9;' : (dLeft <= warnDays ? 'border-color:var(--warn-border);background:#FFFDF4;' : '')) + '">' +
                  '<div class="row-between">' +
                    '<span class="fw-700 text-sm">' + esc(prd ? prd.name : b.productId) + '</span>' +
                    OTW.app.expiryBadge(b.expiryDate) +
                  '</div>' +
                  '<div class="row-between text-xs text-muted" style="margin-top:6px;">' +
                    '<span class="mono">' + esc(b.batchCode) + ' · Sisa <strong>' + b.qty + '</strong> ' + esc(prd ? prd.unit : '') + '</span>' +
                    '<span>Exp ' + esc(OTW.utils.formatDate(b.expiryDate)) + '</span>' +
                  '</div>' +
                  '<div class="row-wrap" style="margin-top:8px;">' +
                    (dLeft < 0
                      ? '<button type="button" class="btn btn--xs btn--danger-soft" data-action="reseller-dispose-batch" data-batch-id="' + esc(b.id) + '">' + ic('trash', 12) + ' Buang (Expired)</button>'
                      : '<button type="button" class="btn btn--xs btn--safe-soft" data-action="reseller-consume-batch" data-batch-id="' + esc(b.id) + '" data-qty="1">Pakai 1</button>') +
                    '<button type="button" class="btn btn--xs" data-action="reseller-quick-reorder" data-product-id="' + esc(b.productId) + '">Pesan Ulang</button>' +
                  '</div>' +
                '</div>'
              );
            }).join('') + '</div>') +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function renderCatalog(state, outlet) {
    ensureCheckoutDate();
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var categories = ['Semua'];
    state.products.forEach(function (p) {
      if (categories.indexOf(p.category) < 0) categories.push(p.category);
    });

    var filtered = state.products.filter(function (p) {
      if (_catFilter !== 'Semua' && p.category !== _catFilter) return false;
      if (_catalogSearch) {
        var q = _catalogSearch.toLowerCase();
        return p.name.toLowerCase().indexOf(q) >= 0 || p.sku.toLowerCase().indexOf(q) >= 0 || p.category.toLowerCase().indexOf(q) >= 0;
      }
      return true;
    });

    var cartEntries = [];
    var cartTotal = 0;
    var hasStockViolation = false;

    Object.keys(_cart).forEach(function (pid) {
      var qty = Number(_cart[pid]) || 0;
      if (qty <= 0) return;
      var prd = OTW.store.getProductById(pid);
      if (!prd) return;
      var sm = OTW.store.getProductStockSummary(pid);
      var over = qty > sm.available;
      if (over) hasStockViolation = true;
      cartTotal += qty * prd.price;
      cartEntries.push({ product: prd, qty: qty, summary: sm, over: over });
    });

    var routeInfo = OTW.store.getRouteByZone(outlet.zone);

    return (
      '<div class="stack-md">' +
        '<div class="filter-bar">' +
          '<div class="filter-pills">' +
            categories.map(function (c) {
              return '<button type="button" class="pill-btn' + (_catFilter === c ? ' is-active' : '') + '" data-action="reseller-cat-filter" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="search-wrap">' +
            '<span class="search-wrap__icon">' + ic('search', 15) + '</span>' +
            '<input id="reseller-catalog-search" class="input input--sm" type="text" placeholder="Cari bahan baku atau SKU..." value="' + esc(_catalogSearch) + '" data-action="reseller-catalog-search" />' +
          '</div>' +
        '</div>' +

        '<div class="catalog-layout">' +
          '<section class="catalog-grid">' +
            filtered.map(function (p) {
              var sm = OTW.store.getProductStockSummary(p.id);
              var qty = Number(_cart[p.id]) || 0;
              var isOver = qty > sm.available;
              var stockBadge = sm.available <= 0
                ? '<span class="badge badge--danger">Stok Habis</span>'
                : (sm.available <= p.minStock
                  ? '<span class="badge badge--warn">Tersisa ' + sm.available + '</span>'
                  : '<span class="badge badge--safe">Tersedia ' + sm.available + '</span>');

              return (
                '<article class="product-card' + (qty > 0 ? ' is-in-cart' : '') + '">' +
                  '<div class="stack-xs">' +
                    '<div class="row-between">' +
                      '<span class="product-card__cat">' + esc(p.category) + ' · <span class="mono">' + esc(p.sku) + '</span></span>' +
                      stockBadge +
                    '</div>' +
                    '<h3 class="product-card__name">' + esc(p.name) + '</h3>' +
                    '<p class="text-xs text-muted" style="line-height:1.4;">' + esc(p.description) + '</p>' +
                  '</div>' +

                  '<div class="stack-sm">' +
                    '<div><span class="product-card__price">' + esc(OTW.utils.formatRupiah(p.price)) + '</span> <span class="product-card__unit">/ ' + esc(p.unit) + '</span></div>' +
                    '<div class="product-card__meta">' +
                      '<div class="product-card__meta-row"><span class="text-muted">Stok Siap Dipesan</span><strong class="mono">' + sm.available + ' ' + esc(p.unit) + '</strong></div>' +
                      '<div class="product-card__meta-row"><span class="text-muted">Expired Terdekat</span><span class="mono">' + (sm.nearestExpiry ? esc(OTW.utils.formatDate(sm.nearestExpiry)) : '-') + '</span></div>' +
                    '</div>' +

                    (qty === 0 ? (
                      '<button type="button" class="btn btn--sm btn--full" data-action="cart-step" data-product-id="' + esc(p.id) + '" data-delta="1"' + (sm.available <= 0 ? ' disabled' : '') + '>' +
                        ic('plus', 14) + (sm.available <= 0 ? ' Stok Habis' : ' Tambah ke Keranjang') +
                      '</button>'
                    ) : (
                      '<div class="row-between">' +
                        '<div class="qty-control">' +
                          '<button type="button" class="qty-btn" data-action="cart-step" data-product-id="' + esc(p.id) + '" data-delta="-1">−</button>' +
                          '<input class="qty-input" type="number" min="0" value="' + qty + '" data-action="cart-input" data-product-id="' + esc(p.id) + '" aria-label="Jumlah ' + esc(p.name) + '" />' +
                          '<button type="button" class="qty-btn" data-action="cart-step" data-product-id="' + esc(p.id) + '" data-delta="1"' + (sm.available <= 0 ? ' disabled' : '') + '>+</button>' +
                        '</div>' +
                        '<span class="mono text-xs fw-700">' + esc(OTW.utils.formatRupiah(qty * p.price)) + '</span>' +
                      '</div>'
                    )) +
                    (isOver ? '<div class="qty-error">' + ic('alert', 12) + ' Stok kurang! Maksimal tersedia ' + sm.available + ' ' + esc(p.unit) + '. Ubah jumlah pesanan.</div>' : '') +
                  '</div>' +
                '</article>'
              );
            }).join('') +
          '</section>' +

          '<aside class="card cart-panel stack-md">' +
            '<div class="row-between">' +
              '<div><h3 class="card__title">Ringkasan Pesanan &amp; Jadwal</h3><p class="card__desc">' + esc(outlet.name) + '</p></div>' +
              (cartEntries.length ? '<button type="button" class="btn btn--ghost btn--xs" data-action="cart-clear">Kosongkan</button>' : '') +
            '</div>' +

            (cartEntries.length === 0 ? (
              '<div class="empty-state" style="padding:22px 14px;">' +
                ic('catalog', 22) +
                '<div class="empty-state__title">Keranjang Masih Kosong</div>' +
                '<div class="empty-state__desc">Tambahkan jumlah bahan baku di katalog sebelah kiri. Validasi stok berjalan otomatis.</div>' +
              '</div>'
            ) : (
              '<div>' +
                cartEntries.map(function (ce) {
                  return (
                    '<div class="cart-item">' +
                      '<div>' +
                        '<div class="fw-700 text-sm">' + esc(ce.product.name) + '</div>' +
                        '<div class="text-xs text-muted mono">' + ce.qty + ' × ' + esc(OTW.utils.formatRupiah(ce.product.price)) + '</div>' +
                        (ce.over ? '<div class="qty-error">Melebihi stok (' + ce.summary.available + ')</div>' : '') +
                      '</div>' +
                      '<div style="text-align:right;">' +
                        '<div class="mono fw-700 text-sm">' + esc(OTW.utils.formatRupiah(ce.qty * ce.product.price)) + '</div>' +
                        '<button type="button" class="btn btn--ghost btn--xs text-danger" data-action="cart-remove" data-product-id="' + esc(ce.product.id) + '">Hapus</button>' +
                      '</div>' +
                    '</div>'
                  );
                }).join('') +
              '</div>'
            )) +

            '<div class="stack-sm" style="padding-top:12px;border-top:1px solid var(--border);">' +
              '<div class="field">' +
                '<span class="field__label">Metode Pengambilan / Pengiriman</span>' +
                '<div class="segmented segmented--full">' +
                  '<button type="button" class="segmented__btn' + (_checkout.fulfillmentType === 'pickup' ? ' is-active' : '') + '" data-action="checkout-type" data-type="pickup">Ambil di Depo</button>' +
                  '<button type="button" class="segmented__btn' + (_checkout.fulfillmentType === 'delivery' ? ' is-active' : '') + '" data-action="checkout-type" data-type="delivery">Diantar Armada</button>' +
                '</div>' +
              '</div>' +

              '<div class="field">' +
                '<label class="field__label" for="checkout-date">Tanggal Jadwal</label>' +
                '<input id="checkout-date" class="input input--sm mono" type="date" min="' + OTW.utils.todayStr(0) + '" value="' + esc(_checkout.scheduleDate) + '" data-action="checkout-date" />' +
              '</div>' +

              (_checkout.fulfillmentType === 'pickup' ? (
                '<div class="field">' +
                  '<span class="field__label">Pilih Slot Pengambilan (Depo Nginden Semolo)</span>' +
                  '<div class="slot-grid">' +
                    OTW.SEED.PICKUP_SLOTS.map(function (sl) {
                      var u = OTW.store.getSlotUsage(_checkout.scheduleDate, sl.id);
                      var full = u.remaining <= 0;
                      return (
                        '<button type="button" class="slot-option' + (_checkout.slotId === sl.id ? ' is-selected' : '') + '" data-action="checkout-slot" data-slot="' + sl.id + '"' + (full ? ' disabled' : '') + '>' +
                          '<span class="slot-option__title">' + esc(sl.label) + '</span>' +
                          '<span class="slot-option__time">' + esc(sl.start + '–' + sl.end) + '</span>' +
                          '<span class="slot-option__cap">' + (full ? 'Kuota Penuh' : 'Sisa ' + u.remaining + '/' + u.max) + '</span>' +
                        '</button>'
                      );
                    }).join('') +
                  '</div>' +
                '</div>'
              ) : (
                '<div class="card card--tight card--muted">' +
                  '<div class="text-xs fw-700">' + ic('truck', 13) + ' Rute Pengantaran: ' + esc(routeInfo.zone) + '</div>' +
                  '<div class="text-xs text-muted" style="margin-top:3px;">Estimasi tiba <strong class="mono">' + esc(routeInfo.window) + '</strong> · ' + esc(routeInfo.fleet) + '</div>' +
                '</div>'
              )) +

              '<div class="field">' +
                '<label class="field__label" for="checkout-note">Catatan Pesanan (Opsional)</label>' +
                '<textarea id="checkout-note" class="textarea" rows="2" placeholder="Mis. tahu dipisah per 5 bak, diambil staf pagi..." data-action="checkout-note">' + esc(_checkout.note) + '</textarea>' +
              '</div>' +

              '<div class="row-between" style="padding:10px 0 4px;border-top:1px solid var(--border-subtle);">' +
                '<span class="fw-700">Total Estimasi</span>' +
                '<span class="mono" style="font-size:18px;font-weight:700;">' + esc(OTW.utils.formatRupiah(cartTotal)) + '</span>' +
              '</div>' +

              '<button type="button" class="btn btn--primary btn--full" style="padding:11px 14px;" data-action="reseller-submit-order"' + (cartEntries.length === 0 || hasStockViolation ? ' disabled' : '') + '>' +
                ic('check', 15) + ' Kirim Pesanan ke PT. OTW' +
              '</button>' +
              (hasStockViolation
                ? '<p class="qty-error" style="text-align:center;">Kurangi jumlah bahan yang melebihi stok gudang terlebih dahulu.</p>'
                : (cartEntries.length === 0 ? '<p class="text-xs text-muted" style="text-align:center;">Klik "+ Tambah ke Keranjang" di sebelah kiri untuk mulai memesan.</p>' : '')) +
            '</div>' +
          '</aside>' +
        '</div>' +
      '</div>'
    );
  }

  function renderOrders(state, outlet) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var myOrders = state.orders.filter(function (o) { return o.outletId === outlet.id; });
    var filtered = myOrders.filter(function (o) {
      return _orderStatusFilter === 'semua' || o.status === _orderStatusFilter;
    });

    var filters = [
      { id: 'semua', label: 'Semua (' + myOrders.length + ')' },
      { id: 'menunggu', label: 'Menunggu' },
      { id: 'diproses', label: 'Diproses' },
      { id: 'siap', label: 'Siap Diambil / Dikirim' },
      { id: 'selesai', label: 'Selesai' },
      { id: 'dibatalkan', label: 'Dibatalkan' }
    ];

    return (
      '<div class="stack-md">' +
        '<div class="filter-bar">' +
          '<div class="filter-pills">' +
            filters.map(function (f) {
              return '<button type="button" class="pill-btn' + (_orderStatusFilter === f.id ? ' is-active' : '') + '" data-action="reseller-order-filter" data-status="' + f.id + '">' + esc(f.label) + '</button>';
            }).join('') +
          '</div>' +
          '<button type="button" class="btn btn--primary btn--sm" data-action="nav-go" data-page="catalog">' + ic('plus', 14) + ' Buat Pesanan Baru</button>' +
        '</div>' +

        (filtered.length === 0 ? (
          '<div class="empty-state">' +
            ic('orders', 28) +
            '<div class="empty-state__title">Tidak Ada Pesanan di Filter Ini</div>' +
            '<div class="empty-state__desc">Klik "Buat Pesanan Baru" untuk memesan bahan baku dari PT. OTW Maju Bersama.</div>' +
          '</div>'
        ) : '<div class="stack-sm">' + filtered.map(function (o) {
          var slot = OTW.store.getSlotById(o.slotId);
          var canCancel = o.status === 'menunggu' || o.status === 'diproses';
          var canReschedule = o.status === 'menunggu' || o.status === 'diproses' || o.status === 'siap';
          return (
            '<article class="card">' +
              '<div class="row-between" style="flex-wrap:wrap;gap:10px;">' +
                '<div class="row-wrap">' +
                  '<span class="mono fw-700" style="font-size:15px;">' + esc(o.id) + '</span>' +
                  '<span class="badge badge--neutral mono">Kode: ' + esc(o.pickupCode) + '</span>' +
                  OTW.app.statusBadge(o.status, o.fulfillmentType) +
                '</div>' +
                '<div style="text-align:right;">' +
                  '<div class="mono fw-700" style="font-size:16px;">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</div>' +
                  '<div class="text-xs text-muted">Dibuat ' + esc(OTW.utils.formatDateTime(o.createdAt)) + '</div>' +
                '</div>' +
              '</div>' +

              OTW.app.orderStepper(o.status, o.fulfillmentType) +

              '<div class="card card--tight card--muted" style="margin:10px 0;">' +
                '<div class="row-between" style="flex-wrap:wrap;gap:8px;font-size:12.5px;">' +
                  '<span>' + ic(o.fulfillmentType === 'pickup' ? 'calendar' : 'truck', 14) + ' <strong>' + (o.fulfillmentType === 'pickup' ? 'Ambil di Depo Surabaya' : 'Diantar Armada OTW') + ':</strong> ' +
                    esc(OTW.utils.formatDate(o.scheduleDate)) + ' · ' + esc(slot.label + ' (' + slot.start + '–' + slot.end + ')') + '</span>' +
                  '<span class="text-xs text-muted">' + esc(o.fulfillmentType === 'pickup' ? slot.location : 'Zona ' + o.routeZone) + '</span>' +
                '</div>' +
              '</div>' +

              '<div class="table-wrap" style="margin-bottom:12px;">' +
                '<table class="table">' +
                  '<thead><tr><th>Bahan Baku</th><th>Jumlah</th><th>Kode Stok &amp; Tgl Expired</th><th class="td-right">Subtotal</th></tr></thead>' +
                  '<tbody>' +
                    o.items.map(function (it) {
                      var prd = OTW.store.getProductById(it.productId);
                      var allocHtml = (it.allocations && it.allocations.length)
                        ? it.allocations.map(function (a) {
                          return '<span class="badge badge--neutral mono">' + esc(a.batchCode) + ' (' + a.qty + ') · Exp ' + esc(OTW.utils.formatDate(a.expiryDate)) + '</span>';
                        }).join(' ')
                        : '<span class="text-xs text-muted">Dipilihkan otomatis saat Admin konfirmasi</span>';
                      return (
                        '<tr>' +
                          '<td class="fw-700">' + esc(prd ? prd.name : it.productId) + '</td>' +
                          '<td class="mono">' + it.qty + ' ' + esc(prd ? prd.unit : '') + '</td>' +
                          '<td>' + allocHtml + '</td>' +
                          '<td class="td-right mono">' + esc(OTW.utils.formatRupiah(it.qty * it.unitPrice)) + '</td>' +
                        '</tr>'
                      );
                    }).join('') +
                  '</tbody>' +
                '</table>' +
              '</div>' +

              (o.note ? '<p class="text-xs text-muted" style="margin-bottom:10px;">Catatan: ' + esc(o.note) + '</p>' : '') +
              (o.cancelReason ? '<p class="text-xs text-danger" style="margin-bottom:10px;">Alasan pembatalan: ' + esc(o.cancelReason) + '</p>' : '') +

              '<div class="row-wrap" style="justify-content:flex-end;">' +
                '<button type="button" class="btn btn--sm" data-action="print-order" data-order-id="' + esc(o.id) + '">' + ic('print', 14) + ' Cetak Bukti / Tiket</button>' +
                (canReschedule ? '<button type="button" class="btn btn--sm" data-action="open-reschedule-modal" data-order-id="' + esc(o.id) + '">' + ic('calendar', 14) + ' Ubah Jadwal</button>' : '') +
                (canCancel ? '<button type="button" class="btn btn--sm btn--danger-soft" data-action="reseller-cancel-order" data-order-id="' + esc(o.id) + '">Batalkan Pesanan</button>' : '') +
                (o.status === 'siap' ? '<button type="button" class="btn btn--sm btn--primary" data-action="reseller-complete-order" data-order-id="' + esc(o.id) + '">' + ic('check', 14) + ' Konfirmasi Diterima</button>' : '') +
              '</div>' +
            '</article>'
          );
        }).join('') + '</div>') +
      '</div>'
    );
  }

  function renderOutletStock(state, outlet) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var allMine = state.outletBatches.filter(function (b) { return b.outletId === outlet.id; });
    var active = allMine.filter(function (b) { return b.status === 'aktif' && b.qty > 0; });
    var history = allMine.filter(function (b) { return b.status !== 'aktif' || b.qty <= 0; });

    active.sort(function (a, b) { return a.expiryDate.localeCompare(b.expiryDate); });

    var warnDays = OTW.store.getAlarmSettings(outlet.id, state).expiryWarnDays;

    var expCount = active.filter(function (b) { return OTW.utils.daysUntil(b.expiryDate) < 0; }).length;
    var soonCount = active.filter(function (b) { var d = OTW.utils.daysUntil(b.expiryDate); return d >= 0 && d <= warnDays; }).length;
    var safeCount = active.length - expCount - soonCount;

    var rows = _outletStockTab === 'aktif' ? active : history;

    return (
      '<div class="stack-md">' +
        '<section class="kpi-grid">' +
          '<div class="kpi-card' + (expCount ? ' kpi-card--danger' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Sudah Expired (Wajib Buang)</span><span class="kpi-card__icon">' + ic('trash', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + expCount + '</div>' +
            '<div class="kpi-card__meta">Batch melewati tanggal expired</div>' +
          '</div>' +
          '<div class="kpi-card' + (soonCount ? ' kpi-card--warn' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Segera Expired (≤ ' + warnDays + ' Hari)</span><span class="kpi-card__icon">' + ic('clock', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + soonCount + '</div>' +
            '<div class="kpi-card__meta">Pakai lebih dulu agar tidak terbuang</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Batch Aman (&gt; ' + warnDays + ' Hari)</span><span class="kpi-card__icon">' + ic('checkCircle', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + safeCount + '</div>' +
            '<div class="kpi-card__meta">Siap dipakai operasional harian</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Riwayat Terpakai / Dibuang</span><span class="kpi-card__icon">' + ic('inventory', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + history.length + '</div>' +
            '<div class="kpi-card__meta">Tercatat otomatis dari transaksi</div>' +
          '</div>' +
        '</section>' +

        '<section class="card stack-md">' +
          '<div class="filter-bar">' +
            '<div class="segmented">' +
              '<button type="button" class="segmented__btn' + (_outletStockTab === 'aktif' ? ' is-active' : '') + '" data-action="outlet-stock-tab" data-tab="aktif">Stok Aktif Outlet (' + active.length + ')</button>' +
              '<button type="button" class="segmented__btn' + (_outletStockTab === 'riwayat' ? ' is-active' : '') + '" data-action="outlet-stock-tab" data-tab="riwayat">Riwayat Terpakai / Dibuang (' + history.length + ')</button>' +
            '</div>' +
            '<button type="button" class="btn btn--primary btn--sm" data-action="nav-go" data-page="catalog">' + ic('plus', 14) + ' Pesan Bahan Baru</button>' +
          '</div>' +

          (rows.length === 0 ? (
            '<div class="empty-state">' +
              ic('inventory', 26) +
              '<div class="empty-state__title">Belum Ada Data Batch</div>' +
              '<div class="empty-state__desc">Setiap pesanan yang dikonfirmasi diterima akan otomatis menambah batch bahan beserta tanggal expired-nya di sini.</div>' +
            '</div>'
          ) : (
            '<div class="table-wrap">' +
              '<table class="table">' +
                '<thead><tr><th>Kode Batch</th><th>Bahan Baku</th><th>Dari Pesanan</th><th>Sisa</th><th>Tgl Expired</th><th>Status Kedaluwarsa</th><th class="td-right">Aksi</th></tr></thead>' +
                '<tbody>' +
                  rows.map(function (b) {
                    var prd = OTW.store.getProductById(b.productId);
                    var dLeft = OTW.utils.daysUntil(b.expiryDate);
                    var rowCls = b.status === 'aktif' ? (dLeft < 0 ? 'is-row-danger' : (dLeft <= warnDays ? 'is-row-warn' : '')) : '';
                    return (
                      '<tr class="' + rowCls + '">' +
                        '<td class="mono fw-700">' + esc(b.batchCode) + '</td>' +
                        '<td>' + esc(prd ? prd.name : b.productId) + '</td>' +
                        '<td class="mono text-xs">' + esc(b.orderId || '-') + '</td>' +
                        '<td class="mono fw-700">' + b.qty + ' ' + esc(prd ? prd.unit : '') + '</td>' +
                        '<td class="mono">' + esc(OTW.utils.formatDate(b.expiryDate)) + '</td>' +
                        '<td>' + (b.status === 'aktif' ? OTW.app.expiryBadge(b.expiryDate, warnDays) : '<span class="badge badge--neutral">' + esc(b.status === 'musnah' ? 'Dibuang' : 'Habis Terpakai') + '</span>') + '</td>' +
                        '<td class="td-right">' +
                          (b.status === 'aktif' ? (
                            '<div class="row-wrap" style="justify-content:flex-end;">' +
                              (dLeft >= 0 ? '<button type="button" class="btn btn--xs btn--safe-soft" data-action="reseller-consume-batch" data-batch-id="' + esc(b.id) + '" data-qty="1">Pakai 1</button>' : '') +
                              (dLeft >= 0 ? '<button type="button" class="btn btn--xs" data-action="reseller-consume-all" data-batch-id="' + esc(b.id) + '">Sudah Habis</button>' : '') +
                              '<button type="button" class="btn btn--xs btn--danger-soft" data-action="reseller-dispose-batch" data-batch-id="' + esc(b.id) + '">Buang</button>' +
                              '<button type="button" class="btn btn--xs btn--primary" data-action="reseller-quick-reorder" data-product-id="' + esc(b.productId) + '">Pesan Ulang</button>' +
                            '</div>'
                          ) : '<span class="text-xs text-muted">Selesai dicatat</span>') +
                        '</td>' +
                      '</tr>'
                    );
                  }).join('') +
                '</tbody>' +
              '</table>' +
            '</div>'
          )) +
        '</section>' +
      '</div>'
    );
  }

  function renderAlarms(state, outlet, visibleAlarms) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var settings = OTW.store.getAlarmSettings(outlet.id, state);
    var soundOn = OTW.store.isAlarmSoundEnabled(null, state);

    var counts = {
      semua: visibleAlarms.all.length,
      expiry: visibleAlarms.all.filter(function (a) { return a.type === 'expiry'; }).length,
      schedule: visibleAlarms.all.filter(function (a) { return a.type === 'schedule'; }).length
    };

    var list = visibleAlarms.all.filter(function (a) {
      return _alarmTypeFilter === 'semua' || a.type === _alarmTypeFilter;
    });

    var critCount = visibleAlarms.criticalActive.length;
    var warnCount = visibleAlarms.active.length - critCount;

    return (
      '<div class="stack-md">' +
        '<section class="grid-2">' +
          '<div class="card stack-md">' +
            '<div>' +
              '<span class="badge badge--accent" style="margin-bottom:6px;">Pemantauan Otomatis Outlet</span>' +
              '<h3 class="card__title">Ringkasan Status Alarm Outlet</h3>' +
              '<p class="card__desc">Sistem otomatis memantau stok outlet mendekati/lewat expired (H-' + esc(settings.expiryWarnDays) + ') serta jadwal pengambilan atau pengantaran untuk ' + esc(outlet.name) + '.</p>' +
            '</div>' +
            '<div class="row-wrap" style="gap:10px;">' +
              '<span class="badge badge--danger">Kritis: ' + critCount + '</span>' +
              '<span class="badge badge--warn">Waspada: ' + warnCount + '</span>' +
              '<span class="badge badge--neutral">Ditunda / Selesai: ' + visibleAlarms.muted.length + '</span>' +
            '</div>' +
          '</div>' +

          '<div class="card stack-md">' +
            '<div>' +
              '<h3 class="card__title">Pengaturan Ambang Batas &amp; Suara</h3>' +
              '<p class="card__desc">Pengaturan ini khusus untuk ' + esc(outlet.name) + ' (tidak memengaruhi PT. OTW maupun outlet lain).</p>' +
            '</div>' +
            '<form data-submit="alarm-settings-save" class="stack-sm">' +
              '<div class="form-grid-2">' +
                '<div class="field">' +
                  '<label class="field__label" for="res-exp-days">Batas Peringatan Expired (Hari)</label>' +
                  '<input id="res-exp-days" name="expiryWarnDays" class="input input--sm mono" type="number" min="1" max="14" value="' + esc(settings.expiryWarnDays) + '" required />' +
                '</div>' +
                '<div class="field">' +
                  '<label class="field__label" for="res-sched-min">Pengingat Jadwal (Menit)</label>' +
                  '<input id="res-sched-min" name="scheduleLeadMinutes" class="input input--sm mono" type="number" min="15" max="240" step="15" value="' + esc(settings.scheduleLeadMinutes) + '" required />' +
                '</div>' +
              '</div>' +
              '<div class="row-wrap">' +
                '<button type="submit" class="btn btn--primary btn--sm">' + ic('check', 14) + ' Simpan Pengaturan</button>' +
                '<button type="button" class="btn btn--sm" data-action="toggle-alarm-sound">' + ic(soundOn ? 'volumeOn' : 'volumeOff', 14) + (soundOn ? ' Suara: AKTIF' : ' Suara: MATI') + '</button>' +
                '<button type="button" class="btn btn--sm" data-action="test-alarm-sound">' + ic('bellRing', 14) + ' Uji Bunyi</button>' +
                '<button type="button" class="btn btn--sm btn--ghost" data-action="alarm-clear-dismissals"' + (visibleAlarms.muted.length === 0 ? ' disabled' : '') + '>Tampilkan Ulang Semua</button>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</section>' +

        '<section class="card stack-md">' +
          '<div class="filter-bar">' +
            '<div class="filter-pills">' +
              '<button type="button" class="pill-btn' + (_alarmTypeFilter === 'semua' ? ' is-active' : '') + '" data-action="reseller-alarm-filter" data-type="semua">Semua (' + counts.semua + ')</button>' +
              '<button type="button" class="pill-btn' + (_alarmTypeFilter === 'expiry' ? ' is-active' : '') + '" data-action="reseller-alarm-filter" data-type="expiry">Expired Outlet (' + counts.expiry + ')</button>' +
              '<button type="button" class="pill-btn' + (_alarmTypeFilter === 'schedule' ? ' is-active' : '') + '" data-action="reseller-alarm-filter" data-type="schedule">Jadwal Pengambilan (' + counts.schedule + ')</button>' +
            '</div>' +
            '<span class="text-xs text-muted">' + visibleAlarms.active.length + ' aktif · ' + visibleAlarms.muted.length + ' ditunda/selesai</span>' +
          '</div>' +

          (list.length === 0 ? (
            '<div class="empty-state">' +
              ic('checkCircle', 28) +
              '<div class="empty-state__title">Tidak Ada Alarm di Kategori Ini</div>' +
              '<div class="empty-state__desc">Stok outlet aman dan jadwal pengambilan terkendali.</div>' +
            '</div>'
          ) : '<div class="stack-sm">' + list.map(function (a) {
            var cls = a.muted ? 'alarm-item--muted' : (a.severity === 'critical' ? 'alarm-item--critical' : '');
            var tLabel = OTW.app.alarmTypeLabel(a);
            var statusNote = OTW.app.alarmStatusNote(a);
            var btnLabel = OTW.app.resolveAlarmButtonLabel(a);
            return (
              '<div class="alarm-item ' + cls + '">' +
                '<div class="alarm-item__head">' +
                  '<div class="alarm-item__title">' + esc(a.title) + '</div>' +
                  '<div class="row-wrap" style="gap:6px;">' +
                    OTW.app.alarmStatusBadge(a) +
                    '<span class="badge ' + (a.severity === 'critical' ? 'badge--danger' : 'badge--warn') + '">' + esc(tLabel) + '</span>' +
                  '</div>' +
                '</div>' +
                '<div class="alarm-item__msg">' + esc(a.message) + '</div>' +
                '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
                  '<span class="text-xs text-muted mono">' + esc(a.meta || '') + (statusNote ? ' · ' + esc(statusNote) : '') + '</span>' +
                  '<div class="alarm-item__actions">' +
                    '<button type="button" class="btn btn--xs btn--primary" data-action="alarm-primary" data-alarm-id="' + esc(a.id) + '">' + esc(btnLabel) + '</button>' +
                    (!a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-snooze" data-alarm-id="' + esc(a.id) + '">Tunda 30 mnt</button>' : '') +
                    (!a.muted ? '<button type="button" class="btn btn--xs btn--ghost" data-action="alarm-ack" data-alarm-id="' + esc(a.id) + '">Tandai Selesai</button>' : '') +
                    (a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-restore" data-alarm-id="' + esc(a.id) + '">Tampilkan Lagi</button>' : '') +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          }).join('') + '</div>') +
        '</section>' +
      '</div>'
    );
  }

  function openRescheduleModal(orderId) {
    var order = OTW.store.getState().orders.find(function (o) { return o.id === orderId; });
    if (!order) return;
    var esc = OTW.utils.escapeHtml;
    var minDate = OTW.utils.todayStr(0);

    var body = (
      '<form id="form-reschedule" data-submit="reschedule-order" class="stack-md">' +
        '<input type="hidden" name="orderId" value="' + esc(order.id) + '" />' +
        '<div class="field">' +
          '<label class="field__label">Metode Pemenuhan</label>' +
          '<select name="fulfillmentType" class="select">' +
            '<option value="pickup"' + (order.fulfillmentType === 'pickup' ? ' selected' : '') + '>Ambil Sendiri di Depo Surabaya (Pickup)</option>' +
            '<option value="delivery"' + (order.fulfillmentType === 'delivery' ? ' selected' : '') + '>Diantar Armada PT. OTW</option>' +
          '</select>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Tanggal Jadwal Baru</label>' +
            '<input name="scheduleDate" class="input mono" type="date" min="' + minDate + '" value="' + esc(OTW.utils.daysUntil(order.scheduleDate) < 0 ? minDate : order.scheduleDate) + '" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Sesi Waktu</label>' +
            '<select name="slotId" class="select">' +
              OTW.SEED.PICKUP_SLOTS.map(function (sl) {
                return '<option value="' + sl.id + '"' + (order.slotId === sl.id ? ' selected' : '') + '>' + esc(sl.label + ' (' + sl.start + '–' + sl.end + ')') + '</option>';
              }).join('') +
            '</select>' +
          '</div>' +
        '</div>' +
      '</form>'
    );

    OTW.app.openModal(
      'Ubah Jadwal Pengambilan — ' + order.id,
      body,
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="submit" form="form-reschedule" class="btn btn--primary">Simpan Jadwal Baru</button>'
    );
  }

  function render(page, state, outlet, visibleAlarms) {
    if (!outlet) return '<div class="empty-state">Outlet tidak ditemukan.</div>';
    if (page === 'catalog') return renderCatalog(state, outlet);
    if (page === 'orders') return renderOrders(state, outlet);
    if (page === 'outlet-stock') return renderOutletStock(state, outlet);
    if (page === 'alarms') return renderAlarms(state, outlet, visibleAlarms);
    return renderDashboard(state, outlet, visibleAlarms);
  }

  function handleClick(action, target) {
    var state = OTW.store.getState();
    var outletId = state.session ? state.session.outletId : null;

    switch (action) {
      case 'reseller-cat-filter':
        _catFilter = target.getAttribute('data-cat') || 'Semua';
        OTW.app.render();
        return true;
      case 'reseller-order-filter':
        _orderStatusFilter = target.getAttribute('data-status') || 'semua';
        OTW.app.render();
        return true;
      case 'outlet-stock-tab':
        _outletStockTab = target.getAttribute('data-tab') || 'aktif';
        OTW.app.render();
        return true;
      case 'reseller-alarm-filter':
        _alarmTypeFilter = target.getAttribute('data-type') || 'semua';
        OTW.app.render();
        return true;
      case 'cart-step': {
        var pid = target.getAttribute('data-product-id');
        var delta = Number(target.getAttribute('data-delta')) || 0;
        var next = Math.max(0, (Number(_cart[pid]) || 0) + delta);
        if (next === 0) delete _cart[pid];
        else _cart[pid] = next;
        OTW.app.render();
        return true;
      }
      case 'cart-remove':
        delete _cart[target.getAttribute('data-product-id')];
        OTW.app.render();
        return true;
      case 'cart-clear':
        clearCart();
        OTW.app.render();
        return true;
      case 'checkout-type':
        _checkout.fulfillmentType = target.getAttribute('data-type') || 'pickup';
        OTW.app.render();
        return true;
      case 'checkout-slot':
        _checkout.slotId = target.getAttribute('data-slot') || 'pagi';
        OTW.app.render();
        return true;
      case 'reseller-submit-order': {
        ensureCheckoutDate();
        var items = Object.keys(_cart).map(function (k) { return { productId: k, qty: Number(_cart[k]) || 0 }; }).filter(function (i) { return i.qty > 0; });
        var res = OTW.store.createOrder({
          outletId: outletId,
          items: items,
          fulfillmentType: _checkout.fulfillmentType,
          scheduleDate: _checkout.scheduleDate,
          slotId: _checkout.slotId,
          note: _checkout.note
        });
        if (!res.ok) {
          OTW.app.toast(res.error, 'danger');
        } else {
          clearCart();
          OTW.app.toast('Pesanan ' + res.order.id + ' (' + res.order.pickupCode + ') berhasil dikirim ke PT. OTW!', 'safe');
          OTW.app.navigate('orders');
        }
        return true;
      }
      case 'reseller-cancel-order': {
        var oid = target.getAttribute('data-order-id');
        var rCancel = OTW.store.cancelOrder(oid, 'Dibatalkan oleh mitra sebelum pengiriman', 'Mitra Reseller');
        if (rCancel.ok) OTW.app.toast('Pesanan ' + oid + ' dibatalkan. Stok yang dikunci dikembalikan ke gudang.', 'warn');
        else OTW.app.toast(rCancel.error, 'danger');
        return true;
      }
      case 'reseller-complete-order': {
        var oidDone = target.getAttribute('data-order-id');
        var outlet = OTW.store.getOutletById(outletId);
        var rDone = OTW.store.completeOrder(oidDone, 'Mitra ' + (outlet ? outlet.name : ''));
        if (rDone.ok) OTW.app.toast('Pesanan ' + oidDone + ' selesai diterima! Batch & expired otomatis masuk ke Stok Outlet.', 'safe');
        else OTW.app.toast(rDone.error, 'danger');
        return true;
      }
      case 'reseller-consume-batch': {
        var bid = target.getAttribute('data-batch-id');
        var q = Number(target.getAttribute('data-qty')) || 1;
        var rc = OTW.store.consumeOutletBatch(bid, q);
        if (rc.ok) OTW.app.toast('Pemakaian bahan berhasil dicatat.', 'safe');
        return true;
      }
      case 'reseller-consume-all': {
        var bidAll = target.getAttribute('data-batch-id');
        var rc2 = OTW.store.consumeOutletBatch(bidAll);
        if (rc2.ok) OTW.app.toast('Batch ditandai habis terpakai.', 'safe');
        return true;
      }
      case 'reseller-dispose-batch': {
        var bidDisp = target.getAttribute('data-batch-id');
        var rd = OTW.store.disposeOutletBatch(bidDisp);
        if (rd.ok) OTW.app.toast('Stok expired ditandai dibuang dan dihapus dari stok aktif.', 'warn');
        return true;
      }
      case 'reseller-quick-reorder': {
        var rp = target.getAttribute('data-product-id');
        var sm = OTW.store.getProductStockSummary(rp);
        if (sm.available <= 0) {
          OTW.app.toast('Stok gudang untuk bahan ini sedang habis.', 'danger');
          return true;
        }
        _cart[rp] = Math.min(sm.available, (Number(_cart[rp]) || 0) + 3);
        OTW.app.toast('Ditambahkan ke keranjang pemesanan.', 'safe');
        OTW.app.navigate('catalog');
        return true;
      }
      case 'open-reschedule-modal':
        openRescheduleModal(target.getAttribute('data-order-id'));
        return true;
      default:
        return false;
    }
  }

  function handleChange(action, target) {
    if (action === 'cart-input') {
      var pid = target.getAttribute('data-product-id');
      var val = Math.max(0, Math.floor(Number(target.value) || 0));
      if (val === 0) delete _cart[pid];
      else _cart[pid] = val;
      OTW.app.render();
      return true;
    }
    if (action === 'checkout-date') {
      _checkout.scheduleDate = target.value;
      OTW.app.render();
      return true;
    }
    return false;
  }

  function handleInput(action, target) {
    if (action === 'reseller-catalog-search') {
      var pos = target.selectionStart;
      _catalogSearch = target.value;
      OTW.app.render();
      var el = document.getElementById('reseller-catalog-search');
      if (el) {
        el.focus();
        try { el.setSelectionRange(pos, pos); } catch (e) {}
      }
      return true;
    }
    if (action === 'checkout-note') {
      _checkout.note = target.value;
      return true;
    }
    return false;
  }

  function handleSubmit(action, form) {
    if (action === 'reschedule-order') {
      var fd = new FormData(form);
      var res = OTW.store.rescheduleOrder(fd.get('orderId'), {
        fulfillmentType: fd.get('fulfillmentType'),
        scheduleDate: fd.get('scheduleDate'),
        slotId: fd.get('slotId')
      });
      if (!res.ok) {
        OTW.app.toast(res.error, 'danger');
      } else {
        OTW.app.closeModal();
        OTW.app.toast('Jadwal pesanan ' + res.order.id + ' berhasil diperbarui.', 'safe');
      }
      return true;
    }
    return false;
  }

  OTW.viewsReseller = {
    render: render,
    clearCart: clearCart,
    handleClick: handleClick,
    handleChange: handleChange,
    handleInput: handleInput,
    handleSubmit: handleSubmit
  };
})(typeof window !== 'undefined' ? window : globalThis);
