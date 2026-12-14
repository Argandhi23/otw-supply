/* ==========================================================================
   OTW Supply — Portal Distributor PT. OTW Maju Bersama (Admin/Gudang/Manajemen)
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var _orderFilter = 'semua';
  var _orderSearch = '';
  var _invTab = 'produk'; // 'produk' | 'batch' | 'log'
  var _batchFilter = 'semua'; // 'semua' | 'expired' | 'segera' | 'aman'
  var _scheduleDate = '';
  var _scheduleAllDates = true;
  var _outletZoneFilter = 'Semua';
  var _outletSearch = '';
  var _reportStatusFilter = 'semua';
  var _alarmFilter = 'semua';

  function ensureScheduleDate() {
    if (!_scheduleDate) _scheduleDate = OTW.utils.todayStr(0);
  }

  function actorLabelFromSubRole(subRole) {
    var ses = OTW.store.getState().session;
    if (ses && ses.userName) {
      return ses.userName + ' (' + (ses.userTitle || subRole) + ')';
    }
    var map = {
      admin: 'Admin Operasional OTW',
      gudang: 'Petugas Gudang OTW',
      manajemen: 'Manajemen PT. OTW'
    };
    return map[subRole] || 'Admin OTW';
  }

  // ---------- 1. Dashboard Operasional ----------
  function renderDashboard(state, subRole, visibleAlarms) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var today = OTW.utils.todayStr(0);

    var distCfg = OTW.store.getAlarmSettings('distributor', state);
    var warnDays = distCfg.expiryWarnDays;

    var pendingOrders = state.orders.filter(function (o) { return o.status === 'menunggu'; });
    var processingOrders = state.orders.filter(function (o) { return o.status === 'diproses'; });
    var readyOrders = state.orders.filter(function (o) { return o.status === 'siap'; });
    var todaySchedules = state.orders.filter(function (o) {
      return o.scheduleDate === today && o.status !== 'dibatalkan' && o.status !== 'selesai';
    });

    var lowStockProducts = state.products.filter(function (p) {
      var sm = OTW.store.getProductStockSummary(p.id);
      return sm.available <= p.minStock;
    });

    var urgentBatches = state.warehouseBatches.filter(function (b) {
      return !b.disposed && b.qty > 0 && OTW.utils.daysUntil(b.expiryDate) <= warnDays;
    }).sort(function (a, b) { return a.expiryDate.localeCompare(b.expiryDate); });

    // Demand per material across non-cancelled orders
    var demandMap = {};
    state.orders.forEach(function (o) {
      if (o.status === 'dibatalkan') return;
      o.items.forEach(function (it) {
        demandMap[it.productId] = (demandMap[it.productId] || 0) + it.qty;
      });
    });
    var demandBars = Object.keys(demandMap).map(function (pid) {
      var prd = OTW.store.getProductById(pid);
      return {
        label: prd ? prd.name : pid,
        value: demandMap[pid],
        displayValue: demandMap[pid] + ' ' + (prd ? prd.unit : ''),
        tone: 'safe'
      };
    }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);

    // Orders per Surabaya Zone
    var zoneMap = { 'Surabaya Timur': 0, 'Surabaya Tengah': 0, 'Surabaya Selatan': 0, 'Surabaya Utara & Barat': 0 };
    state.orders.forEach(function (o) {
      if (o.status === 'dibatalkan') return;
      var out = OTW.store.getOutletById(o.outletId);
      var z = o.routeZone || (out ? out.zone : 'Surabaya Timur');
      zoneMap[z] = (zoneMap[z] || 0) + 1;
    });
    var zoneBars = Object.keys(zoneMap).map(function (z) {
      return { label: z, value: zoneMap[z], displayValue: zoneMap[z] + ' pesanan' };
    });

    var canConfirm = OTW.store.can('order:confirm');
    var canReady = OTW.store.can('order:ready');
    var canCompleteDist = OTW.store.can('order:complete_dist');
    var canMutateInv = OTW.store.can('inventory:mutate');
    var isReadOnly = subRole === 'manajemen';

    var roleBanner = isReadOnly
      ? '<div class="card card--tight card--muted" style="border-left:4px solid var(--brand-green);"><div class="row-between" style="flex-wrap:wrap;gap:8px;"><div><strong class="text-sm">Mode Pantau Pimpinan (Hanya Lihat)</strong><p class="text-xs text-muted" style="margin-top:2px;">Anda dapat memantau stok, 15 outlet mitra, serta mengunduh/mencetak laporan tanpa mengubah data operasional.</p></div><span class="badge badge--safe">Akses Manajemen</span></div></div>'
      : '';

    var queueOrders = subRole === 'gudang'
      ? processingOrders.concat(readyOrders)
      : pendingOrders.concat(processingOrders, readyOrders);

    return (
      '<div class="stack-lg">' +
        roleBanner +
        '<section class="kpi-grid">' +
          '<div class="kpi-card' + (pendingOrders.length ? ' kpi-card--warn' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Pesanan Menunggu Konfirmasi</span><span class="kpi-card__icon">' + ic('orders', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + pendingOrders.length + '</div>' +
            '<div class="kpi-card__meta">Menunggu dicek &amp; dikonfirmasi Admin</div>' +
          '</div>' +
          '<div class="kpi-card' + (lowStockProducts.length ? ' kpi-card--warn' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Bahan Stok Menipis</span><span class="kpi-card__icon">' + ic('alert', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + lowStockProducts.length + ' <span class="text-xs text-muted">/ ' + state.products.length + '</span></div>' +
            '<div class="kpi-card__meta">' + esc(lowStockProducts.length ? lowStockProducts.map(function (p) { return p.name.split(' ')[0]; }).join(', ') : 'Semua bahan di atas stok minimum') + '</div>' +
          '</div>' +
          '<div class="kpi-card' + (urgentBatches.length ? ' kpi-card--danger' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Stok Expired / H-' + warnDays + ' Gudang</span><span class="kpi-card__icon">' + ic('clock', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + urgentBatches.length + '</div>' +
            '<div class="kpi-card__meta">Perlu dipakai duluan atau dibuang</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Jadwal Pengambilan Hari Ini</span><span class="kpi-card__icon">' + ic('calendar', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + todaySchedules.length + '</div>' +
            '<div class="kpi-card__meta">' + readyOrders.length + ' siap serah terima · ' + visibleAlarms.active.length + ' alarm aktif</div>' +
          '</div>' +
        '</section>' +

        '<section class="grid-main-aside">' +
          '<div class="card">' +
            '<div class="card__head">' +
              '<div><h3 class="card__title">' + (isReadOnly ? 'Aktivitas Pesanan Berjalan' : (subRole === 'gudang' ? 'Antrean Penyiapan &amp; Serah Terima Gudang' : 'Antrean Pesanan Perlu Tindakan')) + '</h3><p class="card__desc">' + (isReadOnly ? 'Ringkasan pesanan mitra yang sedang diproses oleh Admin dan Gudang.' : (subRole === 'gudang' ? 'Siapkan pesanan yang sudah dikonfirmasi dan catat serah terima.' : 'Periksa stok dan konfirmasi pesanan yang baru masuk.')) + '</p></div>' +
              '<button type="button" class="btn btn--sm" data-action="nav-go" data-page="' + (isReadOnly ? 'reports' : 'orders') + '">' + (isReadOnly ? 'Buka Laporan' : 'Semua Pesanan') + '</button>' +
            '</div>' +
            (queueOrders.length === 0 ? (
              '<div class="empty-state">' + ic('checkCircle', 24) + '<div class="empty-state__title">Antrean Tindakan Bersih</div><div class="empty-state__desc">Semua pesanan pada tahap ini telah diproses.</div></div>'
            ) : (
              '<div class="table-wrap">' +
                '<table class="table">' +
                  '<thead><tr><th>ID / Outlet</th><th>Jadwal</th><th>Status</th><th class="td-right">Total</th><th class="td-right">' + (isReadOnly ? 'Tahap' : 'Aksi Cepat') + '</th></tr></thead>' +
                  '<tbody>' +
                    queueOrders.slice(0, 6).map(function (o) {
                      var out = OTW.store.getOutletById(o.outletId);
                      var sl = OTW.store.getSlotById(o.slotId);
                      var actionCell = '<span class="text-xs text-muted">Pantau</span>';
                      if (o.status === 'menunggu' && canConfirm) {
                        actionCell = '<button type="button" class="btn btn--xs btn--primary" data-action="dist-confirm-order" data-order-id="' + esc(o.id) + '">Konfirmasi</button>';
                      } else if (o.status === 'diproses' && canReady) {
                        actionCell = '<button type="button" class="btn btn--xs btn--primary" data-action="dist-ready-order" data-order-id="' + esc(o.id) + '">' + (o.fulfillmentType === 'delivery' ? 'Tandai Dikirim' : 'Siap Diambil') + '</button>';
                      } else if (o.status === 'siap' && canCompleteDist) {
                        actionCell = '<button type="button" class="btn btn--xs btn--safe-soft" data-action="dist-complete-order" data-order-id="' + esc(o.id) + '">' + (o.fulfillmentType === 'delivery' ? 'Sudah Diantar' : 'Sudah Diambil') + '</button>';
                      } else if ((o.status === 'diproses' || o.status === 'siap') && canConfirm) {
                        actionCell = '<span class="text-xs text-muted">Tugas Gudang</span>';
                      }
                      return (
                        '<tr>' +
                          '<td><div class="mono fw-700">' + esc(o.id) + '</div><div class="text-xs text-muted">' + esc(out ? out.name : o.outletId) + '</div></td>' +
                          '<td class="text-xs"><div class="mono">' + esc(OTW.utils.formatDate(o.scheduleDate)) + '</div><div class="text-muted">' + esc(sl.label) + '</div></td>' +
                          '<td>' + OTW.app.statusBadge(o.status, o.fulfillmentType) + '</td>' +
                          '<td class="td-right mono fw-700">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</td>' +
                          '<td class="td-right">' + actionCell + '</td>' +
                        '</tr>'
                      );
                    }).join('') +
                  '</tbody>' +
                '</table>' +
              '</div>'
            )) +
          '</div>' +

          '<div class="card stack-md">' +
            '<div class="card__head" style="margin-bottom:0;">' +
              '<div><h3 class="card__title">Kesehatan Umur Simpan Gudang</h3><p class="card__desc">Sebaran stok aman, segera expired (≤ ' + warnDays + ' hr), dan sudah expired.</p></div>' +
              '<button type="button" class="btn btn--sm" data-action="nav-go" data-page="inventory">Buka Gudang</button>' +
            '</div>' +
            OTW.charts.renderExpiryDistribution(state) +
            '<div class="stack-xs" style="padding-top:10px;border-top:1px solid var(--border-subtle);">' +
              '<div class="text-xs fw-700 text-muted" style="text-transform:uppercase;letter-spacing:0.04em;">Stok Paling Dekat Expired</div>' +
              (urgentBatches.length === 0
                ? '<p class="text-xs text-muted">Tidak ada stok mendekati expired.</p>'
                : urgentBatches.slice(0, 4).map(function (b) {
                  var prd = OTW.store.getProductById(b.productId);
                  var dLeft = OTW.utils.daysUntil(b.expiryDate);
                  return (
                    '<div class="row-between" style="padding:7px 9px;border-radius:8px;background:var(--surface-muted);border:1px solid var(--border-subtle);">' +
                      '<div>' +
                        '<div class="text-xs fw-700">' + esc(prd ? prd.name : b.productId) + '</div>' +
                        '<div class="mono text-xs text-muted">' + esc(b.batchCode) + ' · ' + b.qty + ' ' + esc(prd ? prd.unit : '') + '</div>' +
                      '</div>' +
                      '<div class="row-wrap">' +
                        OTW.app.expiryBadge(b.expiryDate) +
                        (dLeft < 0 && canMutateInv ? '<button type="button" class="btn btn--xs btn--danger-soft" data-action="dist-dispose-batch" data-batch-id="' + esc(b.id) + '">Buang</button>' : '') +
                      '</div>' +
                    '</div>'
                  );
                }).join('')) +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="grid-2">' +
          '<div class="card">' +
            '<div class="card__head"><div><h3 class="card__title">Permintaan Bahan Baku Tertinggi</h3><p class="card__desc">Akumulasi volume pesanan 15 mitra Tahu Go! Surabaya.</p></div></div>' +
            OTW.charts.renderHorizontalBars(demandBars) +
          '</div>' +
          '<div class="card">' +
            '<div class="card__head"><div><h3 class="card__title">Aktivitas Pesanan per Zona Surabaya</h3><p class="card__desc">Dasar perencanaan rute armada &amp; kuota Depo Nginden.</p></div></div>' +
            OTW.charts.renderHorizontalBars(zoneBars, { color: '#C2740A' }) +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  // ---------- 2. Antrean Pesanan (Admin & Gudang) ----------
  function renderOrders(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var counts = { semua: state.orders.length, menunggu: 0, diproses: 0, siap: 0, selesai: 0, dibatalkan: 0 };
    state.orders.forEach(function (o) { counts[o.status] = (counts[o.status] || 0) + 1; });

    var filtered = state.orders.filter(function (o) {
      if (_orderFilter !== 'semua' && o.status !== _orderFilter) return false;
      if (_orderSearch) {
        var q = _orderSearch.toLowerCase();
        var out = OTW.store.getOutletById(o.outletId);
        return o.id.toLowerCase().indexOf(q) >= 0 ||
          o.pickupCode.toLowerCase().indexOf(q) >= 0 ||
          (out && out.name.toLowerCase().indexOf(q) >= 0);
      }
      return true;
    });

    var pills = [
      { id: 'semua', label: 'Semua (' + counts.semua + ')' },
      { id: 'menunggu', label: 'Menunggu (' + counts.menunggu + ')' },
      { id: 'diproses', label: 'Diproses (' + counts.diproses + ')' },
      { id: 'siap', label: 'Siap Ambil/Kirim (' + counts.siap + ')' },
      { id: 'selesai', label: 'Selesai (' + counts.selesai + ')' },
      { id: 'dibatalkan', label: 'Dibatalkan (' + counts.dibatalkan + ')' }
    ];

    var roleHint = OTW.store.can('order:confirm')
      ? '<div class="card card--tight card--muted text-xs text-muted"><strong style="color:var(--ink-900);">Tugas Admin:</strong> Periksa stok lalu klik <strong>Konfirmasi Pesanan</strong> (sistem otomatis memilih stok paling dekat tanggal expired). Setelah itu, pesanan disiapkan oleh <strong>Petugas Gudang</strong>.</div>'
      : '<div class="card card--tight card--muted text-xs text-muted"><strong style="color:var(--ink-900);">Tugas Gudang:</strong> Siapkan bahan untuk pesanan berstatus <strong>Diproses</strong>, klik <strong>Tandai Siap / Dikirim</strong>, lalu klik <strong>Sudah Diambil / Diantar</strong> saat barang diserahkan.</div>';

    return (
      '<div class="stack-md">' +
        roleHint +
        '<div class="filter-bar">' +
          '<div class="filter-pills">' +
            pills.map(function (p) {
              return '<button type="button" class="pill-btn' + (_orderFilter === p.id ? ' is-active' : '') + '" data-action="dist-order-filter" data-status="' + p.id + '">' + esc(p.label) + '</button>';
            }).join('') +
          '</div>' +
          '<div class="search-wrap">' +
            '<span class="search-wrap__icon">' + ic('search', 15) + '</span>' +
            '<input id="dist-order-search" class="input input--sm" type="text" placeholder="Cari ID pesanan, kode pickup, outlet..." value="' + esc(_orderSearch) + '" data-action="dist-order-search" />' +
          '</div>' +
        '</div>' +

        (filtered.length === 0 ? (
          '<div class="empty-state">' + ic('orders', 26) + '<div class="empty-state__title">Tidak Ada Pesanan Sesuai Filter</div></div>'
        ) : '<div class="stack-sm">' + filtered.map(function (o) {
          var out = OTW.store.getOutletById(o.outletId);
          var sl = OTW.store.getSlotById(o.slotId);

          // Live stock check for pending orders
          var stockIssues = [];
          if (o.status === 'menunggu') {
            o.items.forEach(function (it) {
              var sm = OTW.store.getProductStockSummary(it.productId);
              if (it.qty > sm.available) {
                var p = OTW.store.getProductById(it.productId);
                stockIssues.push((p ? p.name : it.productId) + ' (butuh ' + it.qty + ', tersedia ' + sm.available + ')');
              }
            });
          }

          return (
            '<article class="card">' +
              '<div class="row-between" style="flex-wrap:wrap;gap:10px;">' +
                '<div>' +
                  '<div class="row-wrap">' +
                    '<span class="mono fw-700" style="font-size:15px;">' + esc(o.id) + '</span>' +
                    '<span class="badge badge--neutral mono">' + esc(o.pickupCode) + '</span>' +
                    OTW.app.statusBadge(o.status, o.fulfillmentType) +
                    (o.status === 'menunggu'
                      ? (stockIssues.length
                        ? '<span class="badge badge--danger">Stok Kurang!</span>'
                        : '<span class="badge badge--safe">Validasi Stok: Cukup</span>')
                      : '') +
                  '</div>' +
                  '<div class="text-sm fw-700" style="margin-top:6px;">' + esc(out ? out.name : o.outletId) + ' <span class="text-xs text-muted" style="font-weight:500;">· ' + esc(out ? out.district + ' (' + out.zone + ')' : '') + '</span></div>' +
                '</div>' +
                '<div style="text-align:right;">' +
                  '<div class="mono fw-700" style="font-size:16px;">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</div>' +
                  '<div class="text-xs text-muted">' + esc(o.fulfillmentType === 'pickup' ? 'Ambil Depo' : 'Armada OTW') + ' · ' + esc(OTW.utils.formatDate(o.scheduleDate)) + ' (' + esc(sl.label) + ')</div>' +
                '</div>' +
              '</div>' +

              OTW.app.orderStepper(o.status, o.fulfillmentType) +

              (stockIssues.length ? '<div class="alarm-banner" style="padding:9px 12px;margin-bottom:10px;"><div class="text-xs text-danger fw-700">' + ic('alert', 14) + ' Stok tidak mencukupi saat cek ulang: ' + esc(stockIssues.join('; ')) + '</div></div>' : '') +

              '<div class="table-wrap" style="margin-bottom:12px;">' +
                '<table class="table">' +
                  '<thead><tr><th>Bahan Baku</th><th>Jumlah</th><th>Kode Stok &amp; Tgl Expired</th><th class="td-right">Subtotal</th></tr></thead>' +
                  '<tbody>' +
                    o.items.map(function (it) {
                      var prd = OTW.store.getProductById(it.productId);
                      var sm = OTW.store.getProductStockSummary(it.productId);
                      var allocHtml = (it.allocations && it.allocations.length)
                        ? it.allocations.map(function (a) {
                          return '<span class="badge badge--neutral mono">' + esc(a.batchCode) + ' (' + a.qty + ') Exp ' + esc(OTW.utils.formatDate(a.expiryDate)) + '</span>';
                        }).join(' ')
                        : '<span class="text-xs text-muted">Stok siap dipakai di gudang: <strong class="mono">' + sm.available + '</strong></span>';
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

              '<div class="row-between" style="flex-wrap:wrap;gap:8px;">' +
                '<span class="text-xs text-muted">' + esc(o.note || 'Tanpa catatan tambahan.') + '</span>' +
                '<div class="row-wrap">' +
                  '<button type="button" class="btn btn--sm" data-action="print-order" data-order-id="' + esc(o.id) + '">' + ic('print', 14) + ' Cetak Nota</button>' +
                  (o.status === 'menunggu' && OTW.store.can('order:cancel_any') ? '<button type="button" class="btn btn--sm btn--danger-soft" data-action="dist-cancel-order" data-order-id="' + esc(o.id) + '">Tolak</button>' : '') +
                  (o.status === 'menunggu' && OTW.store.can('order:confirm') ? '<button type="button" class="btn btn--sm btn--primary" data-action="dist-confirm-order" data-order-id="' + esc(o.id) + '">' + ic('check', 14) + ' Konfirmasi Pesanan</button>' : '') +
                  (o.status === 'menunggu' && !OTW.store.can('order:confirm') ? '<span class="badge badge--neutral">Menunggu Admin</span>' : '') +
                  (o.status === 'diproses' && OTW.store.can('order:cancel_any') ? '<button type="button" class="btn btn--sm btn--danger-soft" data-action="dist-cancel-order" data-order-id="' + esc(o.id) + '">Batalkan &amp; Kembalikan Stok</button>' : '') +
                  (o.status === 'diproses' && OTW.store.can('order:ready') ? '<button type="button" class="btn btn--sm btn--primary" data-action="dist-ready-order" data-order-id="' + esc(o.id) + '">' + ic('truck', 14) + (o.fulfillmentType === 'delivery' ? ' Tandai Dikirim' : ' Tandai Siap Diambil') + '</button>' : '') +
                  (o.status === 'diproses' && !OTW.store.can('order:ready') ? '<span class="badge badge--info">Diteruskan ke Gudang</span>' : '') +
                  (o.status === 'siap' && OTW.store.can('order:complete_dist') ? '<button type="button" class="btn btn--sm btn--primary" data-action="dist-complete-order" data-order-id="' + esc(o.id) + '">' + ic('checkCircle', 14) + (o.fulfillmentType === 'delivery' ? ' Sudah Diantar (Selesai)' : ' Sudah Diambil (Selesai)') + '</button>' : '') +
                  (o.status === 'siap' && !OTW.store.can('order:complete_dist') ? '<span class="badge badge--accent">Menunggu Serah Terima Gudang</span>' : '') +
                '</div>' +
              '</div>' +
            '</article>'
          );
        }).join('') + '</div>') +
      '</div>'
    );
  }

  // ---------- 3. Stok, Tanggal Expired & Harga ----------
  function renderInventory(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var canManageProduct = OTW.store.can('product:manage');
    var canMutateInv = OTW.store.can('inventory:mutate');
    var warnDays = OTW.store.getAlarmSettings('distributor', state).expiryWarnDays;

    var activeBatches = state.warehouseBatches
      .filter(function (b) { return !b.disposed && b.qty > 0; })
      .sort(function (a, b) { return a.expiryDate.localeCompare(b.expiryDate); });

    var batchCounts = {
      semua: activeBatches.length,
      expired: activeBatches.filter(function (b) { return OTW.utils.daysUntil(b.expiryDate) < 0; }).length,
      segera: activeBatches.filter(function (b) { var d = OTW.utils.daysUntil(b.expiryDate); return d >= 0 && d <= warnDays; }).length,
      aman: activeBatches.filter(function (b) { return OTW.utils.daysUntil(b.expiryDate) > warnDays; }).length
    };

    var filteredBatches = activeBatches.filter(function (b) {
      var d = OTW.utils.daysUntil(b.expiryDate);
      if (_batchFilter === 'expired') return d < 0;
      if (_batchFilter === 'segera') return d >= 0 && d <= warnDays;
      if (_batchFilter === 'aman') return d > warnDays;
      return true;
    });

    var tabContent = '';
    if (_invTab === 'produk') {
      tabContent = (
        '<div class="table-wrap">' +
          '<table class="table">' +
            '<thead><tr><th>Bahan Baku</th><th>Harga Jual</th><th class="td-right">Total Stok</th><th class="td-right">Dipesan</th><th class="td-right">Siap Pakai</th><th class="td-right">Batas Min</th><th>Exp Terdekat</th><th>Status</th><th class="td-right">Aksi</th></tr></thead>' +
            '<tbody>' +
              state.products.map(function (p) {
                var sm = OTW.store.getProductStockSummary(p.id);
                var rowCls = sm.status === 'habis' ? 'is-row-danger' : (sm.status === 'menipis' ? 'is-row-warn' : '');
                var stBadge = sm.status === 'habis'
                  ? '<span class="badge badge--danger">Habis</span>'
                  : (sm.status === 'menipis' ? '<span class="badge badge--warn">Menipis</span>' : '<span class="badge badge--safe">Aman</span>');
                return (
                  '<tr class="' + rowCls + '">' +
                    '<td><div class="fw-700">' + esc(p.name) + '</div><div class="text-xs text-muted mono">' + esc(p.sku) + ' · ' + esc(p.category) + ' (' + esc(p.unit) + ')</div></td>' +
                    '<td class="mono fw-700">' + esc(OTW.utils.formatRupiah(p.price)) + '</td>' +
                    '<td class="td-right mono">' + sm.physical + (sm.expiredQty > 0 ? ' <span class="text-danger text-xs">(+' + sm.expiredQty + ' exp)</span>' : '') + '</td>' +
                    '<td class="td-right mono">' + sm.reserved + '</td>' +
                    '<td class="td-right mono fw-700">' + sm.available + '</td>' +
                    '<td class="td-right mono text-muted">' + p.minStock + '</td>' +
                    '<td class="mono text-xs">' + (sm.nearestExpiry ? esc(OTW.utils.formatDate(sm.nearestExpiry)) : '-') + '</td>' +
                    '<td>' + stBadge + '</td>' +
                    '<td class="td-right">' +
                      '<div class="row-wrap" style="justify-content:flex-end;">' +
                        (canMutateInv ? '<button type="button" class="btn btn--xs btn--primary" data-action="open-stock-in-modal" data-product-id="' + esc(p.id) + '">' + ic('plus', 12) + ' Masuk</button>' : '') +
                        (canManageProduct ? '<button type="button" class="btn btn--xs" data-action="open-edit-product-modal" data-product-id="' + esc(p.id) + '">' + ic('edit', 12) + ' Edit Harga/Min</button>' : '') +
                        (!canMutateInv && !canManageProduct ? '<span class="text-xs text-muted">Hanya Lihat</span>' : '') +
                      '</div>' +
                    '</td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>'
      );
    } else if (_invTab === 'batch') {
      tabContent = (
        '<div class="stack-sm">' +
          '<div class="filter-pills">' +
            '<button type="button" class="pill-btn' + (_batchFilter === 'semua' ? ' is-active' : '') + '" data-action="dist-batch-filter" data-filter="semua">Semua Batch (' + batchCounts.semua + ')</button>' +
            '<button type="button" class="pill-btn' + (_batchFilter === 'expired' ? ' is-active' : '') + '" data-action="dist-batch-filter" data-filter="expired">Expired (' + batchCounts.expired + ')</button>' +
            '<button type="button" class="pill-btn' + (_batchFilter === 'segera' ? ' is-active' : '') + '" data-action="dist-batch-filter" data-filter="segera">Segera Exp ≤ ' + warnDays + ' Hr (' + batchCounts.segera + ')</button>' +
            '<button type="button" class="pill-btn' + (_batchFilter === 'aman' ? ' is-active' : '') + '" data-action="dist-batch-filter" data-filter="aman">Aman (' + batchCounts.aman + ')</button>' +
          '</div>' +
          '<div class="table-wrap">' +
            '<table class="table">' +
              '<thead><tr><th>Kode Batch</th><th>Bahan Baku</th><th class="td-right">Total</th><th class="td-right">Dipesan</th><th class="td-right">Siap Pakai</th><th>Tgl Masuk</th><th>Tgl Expired</th><th>Status</th><th class="td-right">Aksi</th></tr></thead>' +
              '<tbody>' +
                filteredBatches.map(function (b) {
                  var prd = OTW.store.getProductById(b.productId);
                  var dLeft = OTW.utils.daysUntil(b.expiryDate);
                  var freeQty = Math.max(0, b.qty - (b.reservedQty || 0));
                  var rowCls = dLeft < 0 ? 'is-row-danger' : (dLeft <= warnDays ? 'is-row-warn' : '');
                  return (
                    '<tr class="' + rowCls + '">' +
                      '<td class="mono fw-700">' + esc(b.batchCode) + '</td>' +
                      '<td><div class="fw-700">' + esc(prd ? prd.name : b.productId) + '</div><div class="text-xs text-muted">' + esc(b.supplierNote || '') + '</div></td>' +
                      '<td class="td-right mono">' + b.qty + '</td>' +
                      '<td class="td-right mono">' + (b.reservedQty || 0) + '</td>' +
                      '<td class="td-right mono fw-700">' + freeQty + '</td>' +
                      '<td class="mono text-xs">' + esc(OTW.utils.formatDate(b.receivedDate)) + '</td>' +
                      '<td class="mono fw-700">' + esc(OTW.utils.formatDate(b.expiryDate)) + '</td>' +
                      '<td>' + OTW.app.expiryBadge(b.expiryDate) + '</td>' +
                      '<td class="td-right">' +
                        '<div class="row-wrap" style="justify-content:flex-end;">' +
                          (canMutateInv
                            ? (dLeft < 0
                              ? '<button type="button" class="btn btn--xs btn--danger" data-action="dist-dispose-batch" data-batch-id="' + esc(b.id) + '">' + ic('trash', 12) + ' Buang (Expired)</button>'
                              : (freeQty > 0 ? '<button type="button" class="btn btn--xs" data-action="open-stock-out-modal" data-batch-id="' + esc(b.id) + '">Keluar Manual</button>' : '<span class="text-xs text-muted">Sudah Dipesan Semua</span>'))
                            : '<span class="text-xs text-muted">' + (dLeft < 0 ? 'Tugas Gudang' : 'Pantau') + '</span>') +
                        '</div>' +
                      '</td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</div>'
      );
    } else {
      var logTypeBadge = function (t) {
        var m = {
          masuk: ['badge--safe', 'Barang Masuk'],
          reservasi: ['badge--info', 'Stok Dikunci'],
          rilis_batal: ['badge--warn', 'Batal (Stok Kembali)'],
          keluar: ['badge--accent', 'Keluar (Diserahkan)'],
          keluar_manual: ['badge--neutral', 'Keluar Manual'],
          musnah_expired: ['badge--danger', 'Buang Expired']
        };
        var cfg = m[t] || ['badge--neutral', t];
        return '<span class="badge ' + cfg[0] + '">' + cfg[1] + '</span>';
      };
      tabContent = (
        '<div class="table-wrap">' +
          '<table class="table">' +
            '<thead><tr><th>Waktu</th><th>Jenis Mutasi</th><th>Bahan Baku</th><th>Kode Batch</th><th class="td-right">Qty</th><th>Petugas</th><th>Keterangan</th></tr></thead>' +
            '<tbody>' +
              state.stockLogs.slice(0, 40).map(function (lg) {
                var prd = OTW.store.getProductById(lg.productId);
                return (
                  '<tr>' +
                    '<td class="mono text-xs">' + esc(OTW.utils.formatDateTime(lg.timestamp)) + '</td>' +
                    '<td>' + logTypeBadge(lg.type) + '</td>' +
                    '<td class="fw-700">' + esc(prd ? prd.name : lg.productId) + '</td>' +
                    '<td class="mono text-xs">' + esc(lg.batchCode) + '</td>' +
                    '<td class="td-right mono fw-700">' + lg.qty + '</td>' +
                    '<td class="text-xs">' + esc(lg.actor) + '</td>' +
                    '<td class="text-xs text-muted">' + esc(lg.note) + '</td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>'
      );
    }

    return (
      '<div class="stack-md">' +
        '<div class="filter-bar">' +
          '<div class="segmented">' +
            '<button type="button" class="segmented__btn' + (_invTab === 'produk' ? ' is-active' : '') + '" data-action="dist-inv-tab" data-tab="produk">Daftar Bahan &amp; Harga (' + state.products.length + ')</button>' +
            '<button type="button" class="segmented__btn' + (_invTab === 'batch' ? ' is-active' : '') + '" data-action="dist-inv-tab" data-tab="batch">Tanggal Expired &amp; Batch (' + activeBatches.length + ')</button>' +
            '<button type="button" class="segmented__btn' + (_invTab === 'log' ? ' is-active' : '') + '" data-action="dist-inv-tab" data-tab="log">Catatan Keluar-Masuk (' + state.stockLogs.length + ')</button>' +
          '</div>' +
          '<div class="row-wrap">' +
            (canManageProduct ? '<button type="button" class="btn btn--sm" data-action="open-add-product-modal">' + ic('plus', 14) + ' Bahan Baru</button>' : '') +
            (canMutateInv ? '<button type="button" class="btn btn--primary btn--sm" data-action="open-stock-in-modal">' + ic('plus', 14) + ' Catat Barang Masuk</button>' : '') +
            (!canManageProduct && !canMutateInv ? '<span class="badge badge--neutral">Mode Pantau Pimpinan (Hanya Lihat)</span>' : '') +
          '</div>' +
        '</div>' +

        '<section class="card">' + tabContent + '</section>' +
      '</div>'
    );
  }

  // ---------- 4. Jadwal Pengambilan Barang & Distribusi ----------
  function renderSchedule(state) {
    ensureScheduleDate();
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var ordersOnView = state.orders.filter(function (o) {
      if (o.status === 'dibatalkan') return false;
      if (_scheduleAllDates) return true;
      return o.scheduleDate === _scheduleDate;
    });

    return (
      '<div class="stack-md">' +
        '<div class="filter-bar">' +
          '<div class="row-wrap">' +
            '<button type="button" class="pill-btn' + (_scheduleAllDates ? ' is-active' : '') + '" data-action="dist-sched-all">Semua Jadwal</button>' +
            '<button type="button" class="pill-btn' + (!_scheduleAllDates && _scheduleDate === OTW.utils.todayStr(0) ? ' is-active' : '') + '" data-action="dist-sched-quick" data-offset="0">Hari Ini</button>' +
            '<button type="button" class="pill-btn' + (!_scheduleAllDates && _scheduleDate === OTW.utils.todayStr(1) ? ' is-active' : '') + '" data-action="dist-sched-quick" data-offset="1">Besok</button>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<label class="text-xs text-muted fw-700" for="dist-sched-date">Tanggal:</label>' +
            '<input id="dist-sched-date" class="input input--sm mono" style="width:165px;" type="date" value="' + esc(_scheduleDate) + '" data-action="dist-sched-date" />' +
          '</div>' +
        '</div>' +

        '<section class="card stack-md">' +
          '<div>' +
            '<h3 class="card__title">Slot Pengambilan Barang di Depo Surabaya (' + esc(_scheduleAllDates ? 'Hari Ini: ' + OTW.utils.formatDate(OTW.utils.todayStr(0)) : OTW.utils.formatDate(_scheduleDate)) + ')</h3>' +
            '<p class="card__desc">Lokasi: Jl. Nginden Semolo No.90, Sukolilo, Surabaya · Maksimal 5 outlet per sesi agar tidak antre.</p>' +
          '</div>' +
          '<div class="slot-grid">' +
            OTW.SEED.PICKUP_SLOTS.map(function (sl) {
              var targetDate = _scheduleAllDates ? OTW.utils.todayStr(0) : _scheduleDate;
              var u = OTW.store.getSlotUsage(targetDate, sl.id);
              var pct = Math.round((u.used / u.max) * 100);
              return (
                '<div class="card card--tight card--muted stack-sm">' +
                  '<div class="row-between">' +
                    '<div><div class="fw-700">' + esc(sl.label) + '</div><div class="mono text-xs text-muted">' + esc(sl.start + '–' + sl.end) + ' WIB</div></div>' +
                    '<span class="badge ' + (u.remaining === 0 ? 'badge--danger' : (u.used > 0 ? 'badge--info' : 'badge--safe')) + ' mono">' + u.used + '/' + u.max + ' outlet</span>' +
                  '</div>' +
                  '<div class="bar-track"><div class="bar-fill ' + (u.remaining === 0 ? 'bar-fill--danger' : 'bar-fill--safe') + '" style="width:' + pct + '%;"></div></div>' +
                  (u.orders.length === 0
                    ? '<p class="text-xs text-muted">Belum ada outlet terjadwal di sesi ini.</p>'
                    : '<div class="stack-xs">' + u.orders.map(function (o) {
                      var out = OTW.store.getOutletById(o.outletId);
                      return '<div class="row-between text-xs"><span class="fw-700">' + esc(out ? out.name : o.outletId) + '</span><span class="mono">' + esc(o.pickupCode) + '</span></div>';
                    }).join('') + '</div>') +
                '</div>'
              );
            }).join('') +
          '</div>' +
        '</section>' +

        '<section class="card stack-md">' +
          '<div class="row-between">' +
            '<div><h3 class="card__title">Daftar Jadwal Pengambilan &amp; Pengantaran Armada</h3><p class="card__desc">Check-in serah terima langsung di sini agar stok gudang terpotong &amp; batch masuk ke outlet mitra.</p></div>' +
            '<span class="badge badge--neutral">' + ordersOnView.length + ' jadwal</span>' +
          '</div>' +

          (ordersOnView.length === 0 ? (
            '<div class="empty-state">' + ic('calendar', 26) + '<div class="empty-state__title">Tidak Ada Jadwal pada Tanggal Ini</div><div class="empty-state__desc">Pilih "Semua Jadwal" untuk melihat seluruh jadwal pengambilan &amp; pengantaran.</div></div>'
          ) : (
            '<div class="table-wrap">' +
              '<table class="table">' +
                '<thead><tr><th>Kode &amp; ID</th><th>Mitra Tahu Go!</th><th>Metode &amp; Zona</th><th>Tanggal &amp; Sesi</th><th>Status</th><th class="td-right">Tindakan</th></tr></thead>' +
                '<tbody>' +
                  ordersOnView.map(function (o) {
                    var out = OTW.store.getOutletById(o.outletId);
                    var sl = OTW.store.getSlotById(o.slotId);
                    var route = OTW.store.getRouteByZone(o.routeZone || (out ? out.zone : 'Surabaya Timur'));
                    return (
                      '<tr>' +
                        '<td><div class="mono fw-700">' + esc(o.pickupCode) + '</div><div class="mono text-xs text-muted">' + esc(o.id) + '</div></td>' +
                        '<td><div class="fw-700">' + esc(out ? out.name : o.outletId) + '</div><div class="text-xs text-muted">' + esc(out ? out.pic + ' · ' + out.phone : '') + '</div></td>' +
                        '<td class="text-xs">' + (o.fulfillmentType === 'pickup' ? '<span class="badge badge--accent">Ambil Depo</span>' : '<span class="badge badge--info">Armada · ' + esc(route.fleet) + '</span>') + '</td>' +
                        '<td class="mono text-xs"><div>' + esc(OTW.utils.formatDate(o.scheduleDate)) + '</div><div class="text-muted">' + esc(sl.label + ' ' + sl.start + '–' + sl.end) + '</div></td>' +
                        '<td>' + OTW.app.statusBadge(o.status, o.fulfillmentType) + '</td>' +
                        '<td class="td-right">' +
                          '<div class="row-wrap" style="justify-content:flex-end;">' +
                            (o.status === 'menunggu' && OTW.store.can('order:confirm') ? '<button type="button" class="btn btn--xs btn--primary" data-action="dist-confirm-order" data-order-id="' + esc(o.id) + '">Konfirmasi</button>' : '') +
                            (o.status === 'diproses' && OTW.store.can('order:ready') ? '<button type="button" class="btn btn--xs btn--primary" data-action="dist-ready-order" data-order-id="' + esc(o.id) + '">' + (o.fulfillmentType === 'delivery' ? 'Tandai Dikirim' : 'Tandai Siap') + '</button>' : '') +
                            (o.status === 'siap' && OTW.store.can('order:complete_dist') ? '<button type="button" class="btn btn--xs btn--safe-soft" data-action="dist-complete-order" data-order-id="' + esc(o.id) + '">' + ic('check', 12) + (o.fulfillmentType === 'delivery' ? ' Sudah Diantar' : ' Sudah Diambil') + '</button>' : '') +
                            (o.status !== 'selesai' && OTW.store.can('order:reschedule_any') ? '<button type="button" class="btn btn--xs" data-action="open-reschedule-modal" data-order-id="' + esc(o.id) + '">Ubah</button>' : '') +
                            '<button type="button" class="btn btn--xs" data-action="print-order" data-order-id="' + esc(o.id) + '">' + ic('print', 12) + '</button>' +
                          '</div>' +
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

  // ---------- 5. Direktori 15 Outlet Mitra Tahu Go! Surabaya ----------
  function renderOutlets(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var zones = ['Semua', 'Surabaya Timur', 'Surabaya Tengah', 'Surabaya Selatan', 'Surabaya Utara & Barat'];
    var filtered = state.outlets.filter(function (o) {
      if (_outletZoneFilter !== 'Semua' && o.zone !== _outletZoneFilter) return false;
      if (_outletSearch) {
        var q = _outletSearch.toLowerCase();
        return o.name.toLowerCase().indexOf(q) >= 0 || o.address.toLowerCase().indexOf(q) >= 0 || o.district.toLowerCase().indexOf(q) >= 0;
      }
      return true;
    });

    return (
      '<div class="stack-md">' +
        '<div class="filter-bar">' +
          '<div class="filter-pills">' +
            zones.map(function (z) {
              var count = z === 'Semua' ? state.outlets.length : state.outlets.filter(function (o) { return o.zone === z; }).length;
              return '<button type="button" class="pill-btn' + (_outletZoneFilter === z ? ' is-active' : '') + '" data-action="dist-outlet-zone" data-zone="' + esc(z) + '">' + esc(z) + ' (' + count + ')</button>';
            }).join('') +
          '</div>' +
          '<div class="search-wrap">' +
            '<span class="search-wrap__icon">' + ic('search', 15) + '</span>' +
            '<input id="dist-outlet-search" class="input input--sm" type="text" placeholder="Cari nama outlet, jalan, kecamatan..." value="' + esc(_outletSearch) + '" data-action="dist-outlet-search" />' +
          '</div>' +
        '</div>' +

        '<section class="outlet-grid">' +
          filtered.map(function (o) {
            var oOrders = state.orders.filter(function (ord) { return ord.outletId === o.id && ord.status !== 'dibatalkan'; });
            var totalVal = oOrders.reduce(function (s, ord) { return s + ord.totalAmount; }, 0);
            var activeBatches = state.outletBatches.filter(function (b) { return b.outletId === o.id && b.status === 'aktif' && b.qty > 0; }).length;
            return (
              '<article class="card stack-sm">' +
                '<div class="row-between">' +
                  '<span class="badge badge--accent mono">' + esc(o.code) + '</span>' +
                  '<span class="badge badge--neutral">' + esc(o.zone) + '</span>' +
                '</div>' +
                '<div>' +
                  '<h3 style="font-size:15px;font-weight:800;">' + esc(o.name) + '</h3>' +
                  '<p class="text-xs text-muted" style="margin-top:5px;line-height:1.45;">' + ic('mapPin', 12) + ' ' + esc(o.address) + '</p>' +
                '</div>' +
                '<div class="product-card__meta">' +
                  '<div class="product-card__meta-row"><span class="text-muted">PIC Mitra</span><strong>' + esc(o.pic) + '</strong></div>' +
                  '<div class="product-card__meta-row"><span class="text-muted">Kontak</span><span class="mono">' + esc(o.phone) + '</span></div>' +
                  '<div class="product-card__meta-row"><span class="text-muted">Transaksi / Stok Batch</span><span class="mono">' + oOrders.length + ' order · ' + activeBatches + ' batch</span></div>' +
                  '<div class="product-card__meta-row"><span class="text-muted">Total Belanja</span><strong class="mono">' + esc(OTW.utils.formatRupiah(totalVal)) + '</strong></div>' +
                '</div>' +
                '<div class="row-between text-xs text-muted" style="padding-top:4px;border-top:1px solid var(--border-subtle);">' +
                  '<span>' + ic('shield', 12) + ' Akun mitra terisolasi (akses PIN outlet)</span>' +
                  '<span class="badge badge--safe">Aktif</span>' +
                '</div>' +
              '</article>'
            );
          }).join('') +
        '</section>' +
      '</div>'
    );
  }

  // ---------- 6. Laporan & Analitik (Manajemen) ----------
  function renderReports(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var done = state.orders.filter(function (o) { return o.status === 'selesai'; });
    var active = state.orders.filter(function (o) { return o.status === 'menunggu' || o.status === 'diproses' || o.status === 'siap'; });
    var doneTotal = done.reduce(function (s, o) { return s + o.totalAmount; }, 0);
    var activeTotal = active.reduce(function (s, o) { return s + o.totalAmount; }, 0);

    var disposedUnits = state.stockLogs
      .filter(function (l) { return l.type === 'musnah_expired'; })
      .reduce(function (s, l) { return s + l.qty; }, 0);
    var currentExpiredUnits = state.warehouseBatches
      .filter(function (b) { return !b.disposed && b.qty > 0 && OTW.utils.daysUntil(b.expiryDate) < 0; })
      .reduce(function (s, b) { return s + b.qty; }, 0);

    // Top outlets by spending
    var outletSpend = {};
    state.orders.forEach(function (o) {
      if (o.status === 'dibatalkan') return;
      outletSpend[o.outletId] = (outletSpend[o.outletId] || 0) + o.totalAmount;
    });
    var topOutletBars = Object.keys(outletSpend).map(function (oid) {
      var out = OTW.store.getOutletById(oid);
      return {
        label: out ? out.name : oid,
        value: outletSpend[oid],
        displayValue: OTW.utils.formatRupiah(outletSpend[oid]),
        tone: 'safe'
      };
    }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);

    // Top SKU by revenue
    var skuRev = {};
    state.orders.forEach(function (o) {
      if (o.status === 'dibatalkan') return;
      o.items.forEach(function (it) {
        skuRev[it.productId] = (skuRev[it.productId] || 0) + (it.qty * it.unitPrice);
      });
    });
    var topSkuBars = Object.keys(skuRev).map(function (pid) {
      var p = OTW.store.getProductById(pid);
      return {
        label: p ? p.name : pid,
        value: skuRev[pid],
        displayValue: OTW.utils.formatRupiah(skuRev[pid])
      };
    }).sort(function (a, b) { return b.value - a.value; }).slice(0, 6);

    var filteredOrders = state.orders.filter(function (o) {
      return _reportStatusFilter === 'semua' || o.status === _reportStatusFilter;
    });

    return (
      '<div class="stack-lg">' +
        '<div class="row-between" style="flex-wrap:wrap;gap:10px;">' +
          '<div><h3 class="card__title" style="font-size:17px;">Ringkasan Kinerja Rantai Pasok PT. OTW Maju Bersama</h3><p class="card__desc">Integrasi transaksi, permintaan bahan baku, dan pencegahan limbah kedaluwarsa.</p></div>' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn btn--sm" data-action="export-csv">' + ic('download', 14) + ' Export CSV</button>' +
            '<button type="button" class="btn btn--primary btn--sm" data-action="print-report">' + ic('print', 14) + ' Cetak Laporan</button>' +
          '</div>' +
        '</div>' +

        '<section class="kpi-grid">' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Omzet Pesanan Selesai</span><span class="kpi-card__icon">' + ic('checkCircle', 16) + '</span></div>' +
            '<div class="kpi-card__value" style="font-size:19px;">' + esc(OTW.utils.formatRupiah(doneTotal)) + '</div>' +
            '<div class="kpi-card__meta">' + done.length + ' transaksi selesai diserah terima</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Nilai Pesanan Berjalan</span><span class="kpi-card__icon">' + ic('orders', 16) + '</span></div>' +
            '<div class="kpi-card__value" style="font-size:19px;">' + esc(OTW.utils.formatRupiah(activeTotal)) + '</div>' +
            '<div class="kpi-card__meta">' + active.length + ' pesanan aktif dalam alur</div>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Jaringan Mitra Terdaftar</span><span class="kpi-card__icon">' + ic('store', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + state.outlets.length + '</div>' +
            '<div class="kpi-card__meta">Seluruh zona distribusi Surabaya</div>' +
          '</div>' +
          '<div class="kpi-card' + (currentExpiredUnits > 0 ? ' kpi-card--danger' : '') + '">' +
            '<div class="kpi-card__top"><span class="kpi-card__label">Pemantauan Limbah Expired</span><span class="kpi-card__icon">' + ic('trash', 16) + '</span></div>' +
            '<div class="kpi-card__value">' + (disposedUnits + currentExpiredUnits) + ' <span class="text-xs text-muted">unit</span></div>' +
            '<div class="kpi-card__meta">' + disposedUnits + ' dibuang · ' + currentExpiredUnits + ' menunggu dibuang</div>' +
          '</div>' +
        '</section>' +

        '<section class="grid-2">' +
          '<div class="card">' +
            '<div class="card__head"><div><h3 class="card__title">Peringkat Outlet Mitra Tertinggi</h3><p class="card__desc">Berdasarkan total nilai pesanan aktif &amp; selesai.</p></div></div>' +
            OTW.charts.renderHorizontalBars(topOutletBars) +
          '</div>' +
          '<div class="card">' +
            '<div class="card__head"><div><h3 class="card__title">Kontribusi Nilai per Bahan Baku</h3><p class="card__desc">Membantu perencanaan pengadaan menghadapi fluktuasi harga.</p></div></div>' +
            OTW.charts.renderHorizontalBars(topSkuBars, { color: '#C2740A' }) +
          '</div>' +
        '</section>' +

        '<section class="card stack-md">' +
          '<div class="filter-bar">' +
            '<h3 class="card__title">Riwayat Transaksi Lengkap</h3>' +
            '<div class="filter-pills">' +
              ['semua', 'selesai', 'siap', 'diproses', 'menunggu', 'dibatalkan'].map(function (st) {
                return '<button type="button" class="pill-btn' + (_reportStatusFilter === st ? ' is-active' : '') + '" data-action="dist-report-filter" data-status="' + st + '">' + (st === 'semua' ? 'Semua' : st.charAt(0).toUpperCase() + st.slice(1)) + '</button>';
              }).join('') +
            '</div>' +
          '</div>' +
          '<div class="table-wrap">' +
            '<table class="table">' +
              '<thead><tr><th>ID</th><th>Mitra Outlet</th><th>Metode</th><th>Jadwal</th><th>Status</th><th class="td-right">Total</th><th class="td-right">Nota</th></tr></thead>' +
              '<tbody>' +
                filteredOrders.map(function (o) {
                  var out = OTW.store.getOutletById(o.outletId);
                  return (
                    '<tr>' +
                      '<td class="mono fw-700">' + esc(o.id) + '</td>' +
                      '<td>' + esc(out ? out.name : o.outletId) + '</td>' +
                      '<td class="text-xs">' + (o.fulfillmentType === 'pickup' ? 'Ambil Depo' : 'Armada OTW') + '</td>' +
                      '<td class="mono text-xs">' + esc(OTW.utils.formatDate(o.scheduleDate)) + '</td>' +
                      '<td>' + OTW.app.statusBadge(o.status, o.fulfillmentType) + '</td>' +
                      '<td class="td-right mono fw-700">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</td>' +
                      '<td class="td-right"><button type="button" class="btn btn--xs" data-action="print-order" data-order-id="' + esc(o.id) + '">' + ic('print', 12) + '</button></td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  // ---------- 7. Pusat Alarm Sistem ----------
  function renderAlarms(state, visibleAlarms) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var settings = OTW.store.getAlarmSettings('distributor', state);
    var soundOn = OTW.store.isAlarmSoundEnabled(null, state);

    var counts = {
      semua: visibleAlarms.all.length,
      expiry: visibleAlarms.all.filter(function (a) { return a.type === 'expiry'; }).length,
      stock: visibleAlarms.all.filter(function (a) { return a.type === 'stock'; }).length,
      schedule: visibleAlarms.all.filter(function (a) { return a.type === 'schedule'; }).length
    };

    var list = visibleAlarms.all.filter(function (a) {
      return _alarmFilter === 'semua' || a.type === _alarmFilter;
    });

    var subRole = OTW.store.getActiveSubRole();
    var canCfg = OTW.store.can('alarm:configure');
    var canManageAlarms = OTW.store.can('alarm:manage');
    var critCount = visibleAlarms.criticalActive.length;
    var warnCount = visibleAlarms.active.length - critCount;
    var isManajemen = subRole === 'manajemen';
    var isAdmin = subRole === 'admin';

    var summaryDesc = isManajemen
      ? 'Akun Manajemen memantau peringatan stok, expired, dan jadwal secara real-time. Ambang batas alarm diatur Admin Kantor dan tindak lanjut fisik dilakukan Petugas Gudang.'
      : 'Alarm muncul otomatis dari data stok dan jadwal PT. OTW: stok di bawah batas minimum, bahan expired/H-' + settings.expiryWarnDays + ', serta jadwal pengambilan atau pengantaran.' + (isAdmin ? ' Pencatatan barang masuk dan pembuangan expired dilakukan oleh Petugas Gudang.' : '');

    var settingsDesc = canCfg
      ? 'Atur batas peringatan expired dan jadwal untuk seluruh operasional PT. OTW, lalu klik Simpan Pengaturan.'
      : (isManajemen
        ? 'Ambang batas alarm diatur oleh Admin Kantor. Pengaturan suara di bawah tetap berlaku untuk akun Anda.'
        : 'Ambang batas alarm PT. OTW diatur oleh Admin Kantor. Anda tetap dapat menunda, menandai selesai, atau mengatur suara alarm.');

    return (
      '<div class="stack-md">' +
        '<section class="grid-2">' +
          '<div class="card stack-md' + (isManajemen ? ' card--muted' : '') + '">' +
            '<div>' +
              '<span class="badge ' + (isManajemen ? 'badge--neutral' : 'badge--safe') + '" style="margin-bottom:6px;">' + (isManajemen ? 'Mode Pantau Pimpinan (Hanya Lihat)' : 'Pemantauan Otomatis 3 Kondisi') + '</span>' +
              '<h3 class="card__title">Ringkasan Status Alarm PT. OTW</h3>' +
              '<p class="card__desc">' + esc(summaryDesc) + '</p>' +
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
              '<p class="card__desc">' + esc(settingsDesc) + '</p>' +
            '</div>' +
            '<form data-submit="alarm-settings-save" class="stack-sm">' +
              '<div class="form-grid-2">' +
                '<div class="field">' +
                  '<label class="field__label" for="dist-exp-days">Batas Peringatan Expired (Hari)</label>' +
                  '<input id="dist-exp-days" name="expiryWarnDays" class="input input--sm mono" type="number" min="1" max="14" value="' + esc(settings.expiryWarnDays) + '"' + (canCfg ? '' : ' disabled') + ' required />' +
                '</div>' +
                '<div class="field">' +
                  '<label class="field__label" for="dist-sched-min">Pengingat Jadwal (Menit)</label>' +
                  '<input id="dist-sched-min" name="scheduleLeadMinutes" class="input input--sm mono" type="number" min="15" max="240" step="15" value="' + esc(settings.scheduleLeadMinutes) + '"' + (canCfg ? '' : ' disabled') + ' required />' +
                '</div>' +
              '</div>' +
              '<div class="row-between card card--tight card--muted" style="flex-wrap:wrap;gap:8px;padding:9px 11px;">' +
                '<span class="text-xs text-muted"><strong>Batas Stok Minimum:</strong> diatur per bahan baku di menu Stok &amp; Expired Gudang.</span>' +
                '<button type="button" class="btn btn--xs" data-action="goto-min-stock">' + (isAdmin ? 'Atur Stok Minimum' : 'Lihat Batas Stok') + '</button>' +
              '</div>' +
              '<div class="row-wrap">' +
                (canCfg ? '<button type="submit" class="btn btn--primary btn--sm">' + ic('check', 14) + ' Simpan Pengaturan</button>' : '') +
                '<button type="button" class="btn btn--sm" data-action="toggle-alarm-sound">' + ic(soundOn ? 'volumeOn' : 'volumeOff', 14) + (soundOn ? ' Suara: AKTIF' : ' Suara: MATI') + '</button>' +
                '<button type="button" class="btn btn--sm" data-action="test-alarm-sound">' + ic('bellRing', 14) + ' Uji Bunyi</button>' +
                (canManageAlarms ? '<button type="button" class="btn btn--sm btn--ghost" data-action="alarm-clear-dismissals"' + (visibleAlarms.muted.length === 0 ? ' disabled' : '') + '>Tampilkan Ulang Semua</button>' : '') +
              '</div>' +
            '</form>' +
          '</div>' +
        '</section>' +

        '<section class="card stack-md">' +
          '<div class="filter-bar">' +
            '<div class="filter-pills">' +
              '<button type="button" class="pill-btn' + (_alarmFilter === 'semua' ? ' is-active' : '') + '" data-action="dist-alarm-filter" data-type="semua">Semua (' + counts.semua + ')</button>' +
              '<button type="button" class="pill-btn' + (_alarmFilter === 'expiry' ? ' is-active' : '') + '" data-action="dist-alarm-filter" data-type="expiry">Expired (' + counts.expiry + ')</button>' +
              '<button type="button" class="pill-btn' + (_alarmFilter === 'stock' ? ' is-active' : '') + '" data-action="dist-alarm-filter" data-type="stock">Stok Minimum (' + counts.stock + ')</button>' +
              '<button type="button" class="pill-btn' + (_alarmFilter === 'schedule' ? ' is-active' : '') + '" data-action="dist-alarm-filter" data-type="schedule">Jadwal Pengambilan (' + counts.schedule + ')</button>' +
            '</div>' +
            '<span class="text-xs text-muted">' + visibleAlarms.active.length + ' aktif · ' + visibleAlarms.muted.length + ' ditunda/selesai</span>' +
          '</div>' +

          (list.length === 0 ? (
            '<div class="empty-state">' + ic('checkCircle', 28) + '<div class="empty-state__title">Tidak Ada Alarm di Kategori Ini</div><div class="empty-state__desc">Seluruh kondisi stok, tanggal expired, dan jadwal di kategori ini dalam keadaan aman.</div></div>'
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
                    (canManageAlarms && !a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-snooze" data-alarm-id="' + esc(a.id) + '">Tunda 30 mnt</button>' : '') +
                    (canManageAlarms && !a.muted ? '<button type="button" class="btn btn--xs btn--ghost" data-action="alarm-ack" data-alarm-id="' + esc(a.id) + '">Tandai Selesai</button>' : '') +
                    (canManageAlarms && a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-restore" data-alarm-id="' + esc(a.id) + '">Tampilkan Lagi</button>' : '') +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          }).join('') + '</div>') +
        '</section>' +
      '</div>'
    );
  }

  function openInventoryTab(tab, batchFilter) {
    if (tab === 'produk' || tab === 'batch' || tab === 'log') {
      _invTab = tab;
    }
    if (batchFilter === 'semua' || batchFilter === 'expired' || batchFilter === 'segera' || batchFilter === 'aman') {
      _batchFilter = batchFilter;
    }
  }

  // ---------- Distributor Modals ----------
  function openStockInModal(preselectProductId) {
    var state = OTW.store.getState();
    var esc = OTW.utils.escapeHtml;
    var defaultPid = preselectProductId || state.products[0].id;
    var prd = OTW.store.getProductById(defaultPid) || state.products[0];
    var defaultExp = OTW.utils.todayStr(prd.shelfLifeDays || 7);

    var body = (
      '<form id="form-stock-in" data-submit="dist-stock-in" class="stack-md">' +
        '<div class="field">' +
          '<label class="field__label">Pilih Bahan Baku</label>' +
          '<select name="productId" class="select" data-action="dist-stockin-product-change" required>' +
            state.products.map(function (p) {
              return '<option value="' + esc(p.id) + '"' + (p.id === defaultPid ? ' selected' : '') + '>' + esc(p.name + ' (' + p.unit + ')') + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Jumlah Masuk</label>' +
            '<input name="qty" class="input mono" type="number" min="1" value="25" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Tanggal Expired</label>' +
            '<input id="stock-in-expiry-input" name="expiryDate" class="input mono" type="date" value="' + esc(defaultExp) + '" required />' +
          '</div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Kode Batch (Opsional — Otomatis bila kosong)</label>' +
            '<input name="batchCode" class="input mono" type="text" placeholder="Contoh: THU-1211-C3" />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Sumber / Catatan Pemasok</label>' +
            '<input name="supplierNote" class="input" type="text" placeholder="Mis. Pabrik Kedelai Rungkut" />' +
          '</div>' +
        '</div>' +
      '</form>'
    );

    OTW.app.openModal(
      'Catat Barang Masuk (Batch Baru)',
      body,
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="submit" form="form-stock-in" class="btn btn--primary">Simpan Batch Masuk</button>'
    );
  }

  function openStockOutModal(batchId) {
    var batch = OTW.store.getState().warehouseBatches.find(function (b) { return b.id === batchId; });
    if (!batch) return;
    var prd = OTW.store.getProductById(batch.productId);
    var freeQty = Math.max(0, batch.qty - (batch.reservedQty || 0));
    var esc = OTW.utils.escapeHtml;

    var body = (
      '<form id="form-stock-out" data-submit="dist-stock-out" class="stack-md">' +
        '<input type="hidden" name="batchId" value="' + esc(batch.id) + '" />' +
        '<div class="card card--tight card--muted">' +
          '<div class="fw-700">' + esc(prd ? prd.name : batch.productId) + '</div>' +
          '<div class="text-xs text-muted mono">Batch ' + esc(batch.batchCode) + ' · Stok Bebas: ' + freeQty + ' ' + esc(prd ? prd.unit : '') + ' · Exp ' + esc(OTW.utils.formatDate(batch.expiryDate)) + '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label">Jumlah Keluar Manual (Maks ' + freeQty + ')</label>' +
          '<input name="qty" class="input mono" type="number" min="1" max="' + freeQty + '" value="1" required />' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label">Alasan Pengeluaran</label>' +
          '<input name="reason" class="input" type="text" value="Koreksi stok opname / sample kualitas" required />' +
        '</div>' +
      '</form>'
    );

    OTW.app.openModal(
      'Catat Barang Keluar Manual',
      body,
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="submit" form="form-stock-out" class="btn btn--primary">Catat Keluar</button>'
    );
  }

  function openEditProductModal(productId) {
    var prd = OTW.store.getProductById(productId);
    if (!prd) return;
    var esc = OTW.utils.escapeHtml;

    var body = (
      '<form id="form-edit-product" data-submit="dist-edit-product" class="stack-md">' +
        '<input type="hidden" name="productId" value="' + esc(prd.id) + '" />' +
        '<div class="field">' +
          '<label class="field__label">Nama Bahan Baku</label>' +
          '<input name="name" class="input" type="text" value="' + esc(prd.name) + '" required />' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Kategori</label>' +
            '<input name="category" class="input" type="text" value="' + esc(prd.category) + '" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Satuan</label>' +
            '<input name="unit" class="input" type="text" value="' + esc(prd.unit) + '" required />' +
          '</div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Harga Jual Mitra (IDR)</label>' +
            '<input name="price" class="input mono" type="number" min="0" step="500" value="' + prd.price + '" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Batas Stok Minimum (Pemicu Alarm)</label>' +
            '<input name="minStock" class="input mono" type="number" min="1" value="' + prd.minStock + '" required />' +
          '</div>' +
        '</div>' +
      '</form>'
    );

    OTW.app.openModal(
      'Edit Produk & Harga — ' + prd.sku,
      body,
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="submit" form="form-edit-product" class="btn btn--primary">Simpan Perubahan</button>'
    );
  }

  function openAddProductModal() {
    var body = (
      '<form id="form-add-product" data-submit="dist-add-product" class="stack-md">' +
        '<div class="field">' +
          '<label class="field__label">Nama Bahan Baku Baru</label>' +
          '<input name="name" class="input" type="text" placeholder="Contoh: Tepung Maizena Premium" required />' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Kategori</label>' +
            '<input name="category" class="input" type="text" value="Bahan Kering" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Satuan</label>' +
            '<input name="unit" class="input" type="text" value="Pack (1 kg)" required />' +
          '</div>' +
        '</div>' +
        '<div class="form-grid-2">' +
          '<div class="field">' +
            '<label class="field__label">Harga Satuan (IDR)</label>' +
            '<input name="price" class="input mono" type="number" min="1000" step="500" value="25000" required />' +
          '</div>' +
          '<div class="field">' +
            '<label class="field__label">Batas Stok Minimum</label>' +
            '<input name="minStock" class="input mono" type="number" min="1" value="15" required />' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label">Masa Simpan Standar (Hari)</label>' +
          '<input name="shelfLifeDays" class="input mono" type="number" min="1" value="30" required />' +
        '</div>' +
      '</form>'
    );

    OTW.app.openModal(
      'Tambah Bahan Baku ke Katalog OTW Supply',
      body,
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="submit" form="form-add-product" class="btn btn--primary">Tambah Produk</button>'
    );
  }

  function render(page, state, subRole, visibleAlarms) {
    if (page === 'orders') return renderOrders(state);
    if (page === 'inventory') return renderInventory(state);
    if (page === 'schedule') return renderSchedule(state);
    if (page === 'outlets') return renderOutlets(state);
    if (page === 'reports') return renderReports(state);
    if (page === 'alarms') return renderAlarms(state, visibleAlarms);
    return renderDashboard(state, subRole, visibleAlarms);
  }

  function handleClick(action, target) {
    var state = OTW.store.getState();
    var actor = actorLabelFromSubRole(state.session ? state.session.subRole : 'semua');

    switch (action) {
      case 'dist-order-filter':
        _orderFilter = target.getAttribute('data-status') || 'semua';
        OTW.app.render();
        return true;
      case 'dist-inv-tab':
        _invTab = target.getAttribute('data-tab') || 'produk';
        OTW.app.render();
        return true;
      case 'dist-batch-filter':
        _batchFilter = target.getAttribute('data-filter') || 'semua';
        OTW.app.render();
        return true;
      case 'dist-sched-quick':
        _scheduleAllDates = false;
        _scheduleDate = OTW.utils.todayStr(Number(target.getAttribute('data-offset')) || 0);
        OTW.app.render();
        return true;
      case 'dist-sched-all':
        _scheduleAllDates = true;
        OTW.app.render();
        return true;
      case 'dist-outlet-zone':
        _outletZoneFilter = target.getAttribute('data-zone') || 'Semua';
        OTW.app.render();
        return true;
      case 'dist-report-filter':
        _reportStatusFilter = target.getAttribute('data-status') || 'semua';
        OTW.app.render();
        return true;
      case 'dist-alarm-filter':
        _alarmFilter = target.getAttribute('data-type') || 'semua';
        OTW.app.render();
        return true;
      case 'dist-confirm-order': {
        var idC = target.getAttribute('data-order-id');
        var resC = OTW.store.confirmOrder(idC, actor);
        if (resC.ok) OTW.app.toast('Pesanan ' + idC + ' dikonfirmasi & stok berhasil dikunci.', 'safe');
        else OTW.app.toast(resC.error, 'danger');
        return true;
      }
      case 'dist-ready-order': {
        var idR = target.getAttribute('data-order-id');
        var resR = OTW.store.advanceOrderReady(idR, actor);
        if (resR.ok) OTW.app.toast('Pesanan ' + idR + ' ditandai Siap Diambil / Dikirim.', 'safe');
        else OTW.app.toast(resR.error, 'danger');
        return true;
      }
      case 'dist-complete-order': {
        var idD = target.getAttribute('data-order-id');
        var resD = OTW.store.completeOrder(idD, actor);
        if (resD.ok) OTW.app.toast('Serah terima ' + idD + ' selesai! Stok gudang terpotong & batch masuk ke outlet mitra.', 'safe');
        else OTW.app.toast(resD.error, 'danger');
        return true;
      }
      case 'dist-cancel-order': {
        var idX = target.getAttribute('data-order-id');
        var resX = OTW.store.cancelOrder(idX, 'Dibatalkan oleh ' + actor, actor);
        if (resX.ok) OTW.app.toast('Pesanan ' + idX + ' dibatalkan. Stok yang dikunci dikembalikan ke gudang.', 'warn');
        else OTW.app.toast(resX.error, 'danger');
        return true;
      }
      case 'dist-dispose-batch': {
        var bid = target.getAttribute('data-batch-id');
        var resB = OTW.store.disposeWarehouseBatch(bid, 'Pembuangan stok expired oleh ' + actor, actor);
        if (resB.ok) OTW.app.toast('Stok expired berhasil dibuang (' + resB.disposedQty + ' unit) dan dicatat ke riwayat.', 'safe');
        else OTW.app.toast(resB.error, 'danger');
        return true;
      }
      case 'open-stock-in-modal':
        if (!OTW.store.can('inventory:mutate')) {
          OTW.app.toast('Akses ditolak: pencatatan barang masuk hanya untuk Petugas Gudang.', 'danger');
          return true;
        }
        openStockInModal(target.getAttribute('data-product-id'));
        return true;
      case 'open-stock-out-modal':
        if (!OTW.store.can('inventory:mutate')) {
          OTW.app.toast('Akses ditolak: pengeluaran stok manual hanya untuk Petugas Gudang.', 'danger');
          return true;
        }
        openStockOutModal(target.getAttribute('data-batch-id'));
        return true;
      case 'open-edit-product-modal':
        if (!OTW.store.can('product:manage')) {
          OTW.app.toast('Akses ditolak: ubah harga & batas minimum hanya untuk Admin Operasional.', 'danger');
          return true;
        }
        openEditProductModal(target.getAttribute('data-product-id'));
        return true;
      case 'open-add-product-modal':
        if (!OTW.store.can('product:manage')) {
          OTW.app.toast('Akses ditolak: penambahan produk baru hanya untuk Admin Operasional.', 'danger');
          return true;
        }
        openAddProductModal();
        return true;
      default:
        return false;
    }
  }

  function handleChange(action, target) {
    if (action === 'dist-sched-date') {
      _scheduleAllDates = false;
      _scheduleDate = target.value;
      OTW.app.render();
      return true;
    }
    if (action === 'dist-stockin-product-change') {
      var prd = OTW.store.getProductById(target.value);
      var expEl = document.getElementById('stock-in-expiry-input');
      if (prd && expEl) {
        expEl.value = OTW.utils.todayStr(prd.shelfLifeDays || 7);
      }
      return true;
    }
    return false;
  }

  function handleInput(action, target) {
    if (action === 'dist-order-search') {
      var p1 = target.selectionStart;
      _orderSearch = target.value;
      OTW.app.render();
      var el1 = document.getElementById('dist-order-search');
      if (el1) {
        el1.focus();
        try { el1.setSelectionRange(p1, p1); } catch (e) {}
      }
      return true;
    }
    if (action === 'dist-outlet-search') {
      var p2 = target.selectionStart;
      _outletSearch = target.value;
      OTW.app.render();
      var el2 = document.getElementById('dist-outlet-search');
      if (el2) {
        el2.focus();
        try { el2.setSelectionRange(p2, p2); } catch (e) {}
      }
      return true;
    }
    return false;
  }

  function handleSubmit(action, form) {
    var state = OTW.store.getState();
    var actor = actorLabelFromSubRole(state.session ? state.session.subRole : 'semua');
    var fd = new FormData(form);

    if (action === 'dist-stock-in') {
      var res = OTW.store.addWarehouseBatch({
        productId: fd.get('productId'),
        qty: fd.get('qty'),
        expiryDate: fd.get('expiryDate'),
        batchCode: fd.get('batchCode'),
        supplierNote: fd.get('supplierNote')
      }, actor);
      if (!res.ok) OTW.app.toast(res.error, 'danger');
      else {
        OTW.app.closeModal();
        OTW.app.toast('Batch masuk ' + res.batch.batchCode + ' berhasil dicatat ke stok gudang.', 'safe');
      }
      return true;
    }
    if (action === 'dist-stock-out') {
      var r2 = OTW.store.recordManualStockOut(fd.get('batchId'), fd.get('qty'), fd.get('reason'), actor);
      if (!r2.ok) OTW.app.toast(r2.error, 'danger');
      else {
        OTW.app.closeModal();
        OTW.app.toast('Pengeluaran stok manual berhasil dicatat.', 'safe');
      }
      return true;
    }
    if (action === 'dist-edit-product') {
      var r3 = OTW.store.updateProduct(fd.get('productId'), {
        name: fd.get('name'),
        category: fd.get('category'),
        unit: fd.get('unit'),
        price: fd.get('price'),
        minStock: fd.get('minStock')
      });
      if (!r3.ok) OTW.app.toast(r3.error, 'danger');
      else {
        OTW.app.closeModal();
        OTW.app.toast('Data produk & harga berhasil diperbarui.', 'safe');
      }
      return true;
    }
    if (action === 'dist-add-product') {
      var r4 = OTW.store.addProduct({
        name: fd.get('name'),
        category: fd.get('category'),
        unit: fd.get('unit'),
        price: fd.get('price'),
        minStock: fd.get('minStock'),
        shelfLifeDays: fd.get('shelfLifeDays')
      });
      if (!r4.ok) OTW.app.toast(r4.error, 'danger');
      else {
        OTW.app.closeModal();
        OTW.app.toast('Produk baru berhasil ditambahkan. Catat barang masuk untuk mulai mengisi stok.', 'safe');
      }
      return true;
    }
    return false;
  }

  OTW.viewsDistributor = {
    render: render,
    openStockInModal: openStockInModal,
    openInventoryTab: openInventoryTab,
    handleClick: handleClick,
    handleChange: handleChange,
    handleInput: handleInput,
    handleSubmit: handleSubmit
  };
})(typeof window !== 'undefined' ? window : globalThis);
