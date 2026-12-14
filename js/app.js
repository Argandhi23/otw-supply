/* ==========================================================================
   OTW Supply — Application Controller, Strict RBAC Shell, Drawer, Modals & Print
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var _activePage = 'dashboard';
  var _drawerOpen = false;
  var _modal = null;
  var _lastAlarmSignature = '';

  var RESELLER_NAV = [
    { id: 'dashboard', label: 'Ringkasan Outlet', icon: 'dashboard' },
    { id: 'catalog', label: 'Katalog & Pesan', icon: 'catalog' },
    { id: 'orders', label: 'Pesanan & Jadwal', icon: 'calendar' },
    { id: 'outlet-stock', label: 'Stok & Expired Outlet', icon: 'inventory' },
    { id: 'alarms', label: 'Pusat Alarm', icon: 'bell' }
  ];

  var DISTRIBUTOR_NAV = [
    { id: 'dashboard', label: 'Ringkasan Utama', icon: 'dashboard', roles: ['admin', 'gudang', 'manajemen'] },
    { id: 'orders', label: 'Antrean Pesanan', icon: 'orders', roles: ['admin', 'gudang'] },
    { id: 'inventory', label: 'Stok & Expired Gudang', icon: 'inventory', roles: ['admin', 'gudang', 'manajemen'] },
    { id: 'schedule', label: 'Jadwal Pengambilan', icon: 'calendar', roles: ['admin', 'gudang'] },
    { id: 'outlets', label: '15 Mitra Tahu Go!', icon: 'store', roles: ['admin', 'manajemen'] },
    { id: 'reports', label: 'Laporan & Analitik', icon: 'chart', roles: ['admin', 'manajemen'] },
    { id: 'alarms', label: 'Pusat Alarm', icon: 'bell', roles: ['admin', 'gudang', 'manajemen'] }
  ];

  var PAGE_TITLES = {
    reseller: {
      dashboard: 'Ringkasan Outlet',
      catalog: 'Pesan Bahan Baku',
      orders: 'Pesanan & Jadwal Saya',
      'outlet-stock': 'Stok & Expired di Outlet',
      alarms: 'Pusat Alarm Outlet'
    },
    distributor: {
      dashboard: 'Ringkasan Operasional PT. OTW',
      orders: 'Antrean Pesanan Mitra',
      inventory: 'Stok, Tanggal Expired & Harga',
      schedule: 'Jadwal Pengambilan & Pengantaran',
      outlets: 'Daftar 15 Outlet Mitra Surabaya',
      reports: 'Laporan Transaksi & Analitik',
      alarms: 'Pusat Alarm Sistem'
    }
  };

  var SUBROLE_META = {
    admin: { short: 'ADMIN', label: 'Admin Kantor', desc: 'Konfirmasi pesanan, atur harga & laporan' },
    gudang: { short: 'GUDANG', label: 'Petugas Gudang', desc: 'Stok masuk/keluar, expired & serah terima' },
    manajemen: { short: 'MANAJEMEN', label: 'Manajemen (Hanya Lihat)', desc: 'Pantau stok, 15 mitra & cetak laporan' }
  };

  function statusBadge(status, fulfillmentType) {
    var map = {
      menunggu: { cls: 'badge--warn', label: 'Menunggu Konfirmasi' },
      diproses: { cls: 'badge--info', label: 'Diproses (Stok Dikunci)' },
      siap: { cls: 'badge--accent', label: fulfillmentType === 'delivery' ? 'Dikirim Armada' : 'Siap Diambil' },
      selesai: { cls: 'badge--safe', label: 'Selesai' },
      dibatalkan: { cls: 'badge--danger', label: 'Dibatalkan' }
    };
    var cfg = map[status] || { cls: 'badge--neutral', label: status };
    return '<span class="badge ' + cfg.cls + '">' + OTW.utils.escapeHtml(cfg.label) + '</span>';
  }

  function expiryBadge(dateStr, warnDaysOverride) {
    var d = OTW.utils.daysUntil(dateStr);
    var warnDays = warnDaysOverride !== undefined
      ? Math.max(1, Number(warnDaysOverride) || 2)
      : (OTW.store && OTW.store.getAlarmSettings ? OTW.store.getAlarmSettings().expiryWarnDays : 2);
    if (d < 0) return '<span class="badge badge--danger">Expired (' + Math.abs(d) + ' hr lalu)</span>';
    if (d === 0) return '<span class="badge badge--danger">Expired Hari Ini</span>';
    if (d <= warnDays) return '<span class="badge badge--warn">Segera Exp (H-' + d + ')</span>';
    if (d <= Math.max(7, warnDays + 3)) return '<span class="badge badge--info">H-' + d + ' hari</span>';
    return '<span class="badge badge--safe">Aman (' + d + ' hr)</span>';
  }

  function orderStepper(status, fulfillmentType) {
    var steps = [
      { key: 'menunggu', label: '1. Pesanan Masuk' },
      { key: 'diproses', label: '2. Stok Dikunci' },
      { key: 'siap', label: fulfillmentType === 'delivery' ? '3. Dikirim' : '3. Siap Diambil' },
      { key: 'selesai', label: '4. Selesai' }
    ];
    if (status === 'dibatalkan') {
      return (
        '<div class="stepper">' +
          '<div class="stepper__item is-cancel"><div class="stepper__bar"></div><span class="stepper__label">Pesanan Dibatalkan (Stok Dikembalikan)</span></div>' +
        '</div>'
      );
    }
    var idxMap = { menunggu: 0, diproses: 1, siap: 2, selesai: 3 };
    var currentIdx = idxMap[status] !== undefined ? idxMap[status] : 0;
    return (
      '<div class="stepper">' +
        steps.map(function (st, i) {
          var cls = i < currentIdx || (status === 'selesai' && i === 3) ? 'is-done' : (i === currentIdx ? 'is-current' : '');
          return '<div class="stepper__item ' + cls + '"><div class="stepper__bar"></div><span class="stepper__label">' + st.label + '</span></div>';
        }).join('') +
      '</div>'
    );
  }

  function toast(message, tone) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast' + (tone ? ' toast--' + tone : '');
    el.innerHTML = '<span>' + OTW.utils.escapeHtml(message) + '</span>';
    root.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function openModal(title, bodyHtml, footHtml) {
    _modal = { title: title, bodyHtml: bodyHtml, footHtml: footHtml || '' };
    renderOverlays();
  }

  function closeModal() {
    _modal = null;
    renderOverlays();
  }

  function openAlarmDrawer() {
    _drawerOpen = true;
    renderOverlays();
  }

  function closeAlarmDrawer() {
    _drawerOpen = false;
    renderOverlays();
  }

  function navigate(page) {
    _activePage = page;
    document.body.classList.remove('nav-open');
    render();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function resolveAlarmButtonLabel(alarm) {
    var canMutateInv = OTW.store.can('inventory:mutate');
    if (alarm.actionType === 'restock-product' && !canMutateInv) return 'Lihat Stok Gudang';
    if (alarm.actionType === 'dispose-warehouse-batch' && !canMutateInv) return 'Lihat Stok Expired';
    if (alarm.actionType === 'goto-schedule' && OTW.store.getActiveSubRole() === 'manajemen') return 'Lihat di Laporan';
    return alarm.actionLabel || 'Tindak Lanjuti';
  }

  function alarmTypeLabel(alarm) {
    if (alarm.type === 'expiry') return alarm.scope === 'reseller' ? 'Expired Outlet' : 'Expired';
    if (alarm.type === 'schedule') return alarm.fulfillmentType === 'delivery' ? 'Jadwal Antar' : 'Jadwal Ambil';
    return 'Stok Minimum';
  }

  function formatClockTime(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    return OTW.utils.pad2(d.getHours()) + ':' + OTW.utils.pad2(d.getMinutes());
  }

  function alarmStatusNote(alarm) {
    if (alarm.acknowledged) return 'Ditandai selesai';
    if (alarm.snoozed) {
      var until = alarm.snoozedUntil ? formatClockTime(alarm.snoozedUntil) : '';
      return until ? 'Ditunda s.d. ' + until : 'Ditunda 30 mnt';
    }
    return '';
  }

  function alarmStatusBadge(alarm) {
    if (alarm.acknowledged) return '<span class="badge badge--neutral">Selesai</span>';
    if (alarm.snoozed) return '<span class="badge badge--neutral">Ditunda</span>';
    return '';
  }

  function renderAlarmDrawerHtml(state, visibleAlarms) {
    if (!_drawerOpen) return '';
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var soundOn = OTW.store.isAlarmSoundEnabled(null, state);
    var canManageAlarms = OTW.store.can('alarm:manage');
    var isReseller = state.session && state.session.role === 'reseller';

    return (
      '<div class="drawer-overlay" data-action="close-drawer-backdrop">' +
        '<aside class="drawer-panel" role="dialog" aria-label="Pusat Alarm Aktif">' +
          '<div class="drawer-head">' +
            '<div>' +
              '<div class="row-wrap">' +
                '<h3 style="font-size:16px;font-weight:800;">Alarm Sistem Aktif</h3>' +
                '<span class="badge ' + (visibleAlarms.criticalActive.length ? 'badge--danger' : (visibleAlarms.active.length ? 'badge--warn' : 'badge--safe')) + '">' + visibleAlarms.active.length + ' aktif</span>' +
              '</div>' +
              '<p class="text-xs text-muted" style="margin-top:2px;">' + (isReseller
                ? 'Memantau tanggal expired stok outlet dan jadwal pengambilan.'
                : 'Memantau stok minimum, tanggal expired, dan jadwal pengambilan.') + '</p>' +
            '</div>' +
            '<button type="button" class="btn-icon" data-action="close-alarm-drawer" aria-label="Tutup panel alarm">' + ic('x', 16) + '</button>' +
          '</div>' +
          '<div style="padding:12px 20px;border-bottom:1px solid var(--border);background:var(--surface-muted);" class="row-between">' +
            '<button type="button" class="btn btn--sm" data-action="toggle-alarm-sound">' +
              ic(soundOn ? 'volumeOn' : 'volumeOff', 14) + (soundOn ? ' Suara Aktif' : ' Suara Dimatikan') +
            '</button>' +
            '<div class="row-wrap">' +
              '<button type="button" class="btn btn--sm" data-action="nav-go" data-page="alarms">Pusat Alarm</button>' +
            '</div>' +
          '</div>' +
          '<div class="drawer-body">' +
            (visibleAlarms.all.length === 0 ? (
              '<div class="empty-state">' +
                ic('checkCircle', 28) +
                '<div class="empty-state__title">Semua Kondisi Operasional Aman</div>' +
                '<div class="empty-state__desc">Tidak ada stok kritis, bahan expired, atau jadwal pengambilan yang terlewat.</div>' +
              '</div>'
            ) : visibleAlarms.all.map(function (a) {
              var cls = a.muted ? 'alarm-item--muted' : (a.severity === 'critical' ? 'alarm-item--critical' : '');
              var typeBadge = alarmTypeLabel(a);
              var statusNote = alarmStatusNote(a);
              var btnLbl = resolveAlarmButtonLabel(a);
              return (
                '<div class="alarm-item ' + cls + '">' +
                  '<div class="alarm-item__head">' +
                    '<div class="alarm-item__title">' + esc(a.title) + '</div>' +
                    '<div class="row-wrap" style="gap:4px;">' +
                      alarmStatusBadge(a) +
                      '<span class="badge ' + (a.severity === 'critical' ? 'badge--danger' : 'badge--warn') + '">' + esc(typeBadge) + '</span>' +
                    '</div>' +
                  '</div>' +
                  '<div class="alarm-item__msg">' + esc(a.message) + '</div>' +
                  '<div class="text-xs text-muted mono">' + esc(a.meta || '') + (statusNote ? ' · ' + esc(statusNote) : '') + '</div>' +
                  '<div class="alarm-item__actions">' +
                    '<button type="button" class="btn btn--xs btn--primary" data-action="alarm-primary" data-alarm-id="' + esc(a.id) + '">' + esc(btnLbl) + '</button>' +
                    (canManageAlarms && !a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-snooze" data-alarm-id="' + esc(a.id) + '">Tunda 30 mnt</button>' : '') +
                    (canManageAlarms && !a.muted ? '<button type="button" class="btn btn--xs btn--ghost" data-action="alarm-ack" data-alarm-id="' + esc(a.id) + '">Tandai Selesai</button>' : '') +
                    (canManageAlarms && a.muted ? '<button type="button" class="btn btn--xs" data-action="alarm-restore" data-alarm-id="' + esc(a.id) + '">Tampilkan Lagi</button>' : '') +
                  '</div>' +
                '</div>'
              );
            }).join('')) +
          '</div>' +
        '</aside>' +
      '</div>'
    );
  }

  function renderOverlays() {
    var state = OTW.store.getState();
    var drawerRoot = document.getElementById('drawer-root');
    var modalRoot = document.getElementById('modal-root');
    if (drawerRoot && state.session) {
      var vis = OTW.alarmEngine.getVisibleAlarms(state, state.session.role, state.session.outletId);
      drawerRoot.innerHTML = renderAlarmDrawerHtml(state, vis);
    } else if (drawerRoot) {
      drawerRoot.innerHTML = '';
    }

    if (modalRoot) {
      if (!_modal) {
        modalRoot.innerHTML = '';
      } else {
        modalRoot.innerHTML = (
          '<div class="modal-overlay" data-action="close-modal-backdrop">' +
            '<div class="modal-box" role="dialog" aria-modal="true">' +
              '<div class="modal-head">' +
                '<h3 style="font-size:16px;font-weight:800;">' + OTW.utils.escapeHtml(_modal.title) + '</h3>' +
                '<button type="button" class="btn-icon" data-action="close-modal" aria-label="Tutup">' + OTW.icons.get('x', 16) + '</button>' +
              '</div>' +
              '<div class="modal-body">' + _modal.bodyHtml + '</div>' +
              (_modal.footHtml ? '<div class="modal-foot">' + _modal.footHtml + '</div>' : '') +
            '</div>' +
          '</div>'
        );
      }
    }
  }

  function renderShell(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;
    var session = state.session;
    var isReseller = session.role === 'reseller';
    var activeOutlet = isReseller ? OTW.store.getOutletById(session.outletId) : null;
    var subRole = session.subRole || 'admin';
    var roleMeta = SUBROLE_META[subRole] || SUBROLE_META.admin;

    var visibleAlarms = OTW.alarmEngine.getVisibleAlarms(state, session.role, session.outletId);
    _lastAlarmSignature = visibleAlarms.active.map(function (a) { return a.id; }).join('|');
    var activeAlarmCount = visibleAlarms.active.length;
    var hasCritical = visibleAlarms.criticalActive.length > 0;
    var soundOn = OTW.store.isAlarmSoundEnabled(null, state);

    var pendingOrdersCount = state.orders.filter(function (o) {
      if (isReseller) {
        return o.outletId === session.outletId && (o.status === 'menunggu' || o.status === 'diproses' || o.status === 'siap');
      }
      if (subRole === 'gudang') {
        return o.status === 'diproses' || o.status === 'siap';
      }
      return o.status === 'menunggu';
    }).length;

    var navItems = isReseller
      ? RESELLER_NAV
      : DISTRIBUTOR_NAV.filter(function (n) { return n.roles.indexOf(subRole) >= 0; });

    if (!navItems.some(function (n) { return n.id === _activePage; })) {
      _activePage = navItems[0].id;
    }

    var pageTitle = (PAGE_TITLES[session.role] && PAGE_TITLES[session.role][_activePage]) || 'OTW Supply';

    var urgentBanner = '';
    if (visibleAlarms.active.length > 0 && _activePage === 'dashboard') {
      var topAlarm = visibleAlarms.active[0];
      var isCrit = topAlarm.severity === 'critical';
      urgentBanner = (
        '<div class="alarm-banner' + (isCrit ? '' : ' alarm-banner--warn') + '">' +
          '<div class="alarm-banner__body">' +
            '<span class="alarm-banner__icon">' + ic(isCrit ? 'bellRing' : 'alert', 20) + '</span>' +
            '<div>' +
              '<div class="alarm-banner__title">' + esc(topAlarm.title) + (visibleAlarms.active.length > 1 ? ' <span class="text-xs text-muted">(+' + (visibleAlarms.active.length - 1) + ' alarm lainnya)</span>' : '') + '</div>' +
              '<div class="alarm-banner__msg">' + esc(topAlarm.message) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="alarm-banner__actions">' +
            '<button type="button" class="btn btn--sm ' + (isCrit ? 'btn--danger' : 'btn--warn-soft') + '" data-action="alarm-primary" data-alarm-id="' + esc(topAlarm.id) + '">' + esc(resolveAlarmButtonLabel(topAlarm)) + '</button>' +
            '<button type="button" class="btn btn--sm" data-action="open-alarm-drawer">Semua Alarm (' + activeAlarmCount + ')</button>' +
          '</div>' +
        '</div>'
      );
    }

    var contentHtml = '';
    if (isReseller) {
      contentHtml = OTW.viewsReseller.render(_activePage, state, activeOutlet, visibleAlarms);
    } else {
      contentHtml = OTW.viewsDistributor.render(_activePage, state, subRole, visibleAlarms);
    }

    var identityRoleText = isReseller ? (activeOutlet ? activeOutlet.code : 'MITRA') : roleMeta.short;
    var identityNameText = isReseller ? (activeOutlet ? activeOutlet.name : '-') : (session.userName || roleMeta.label);

    return (
      '<div class="app-shell">' +
        '<div class="portal-accent-bar"></div>' +
        '<div class="sidebar-backdrop" data-action="close-mobile-nav"></div>' +
        '<div class="app-body">' +
          '<aside class="sidebar" aria-label="Navigasi Utama">' +
            '<div class="sidebar__header">' +
              '<div class="brand-mark brand-mark--sm" style="background:' + (isReseller ? 'var(--brand-gold)' : 'var(--brand-green)') + ';color:#FFFFFF;">OTW</div>' +
              '<div>' +
                '<div class="sidebar__title">OTW Supply</div>' +
                '<div class="sidebar__sub">' + (isReseller ? 'Portal Mitra Tahu Go!' : 'PT. OTW Maju Bersama') + '</div>' +
              '</div>' +
            '</div>' +

            '<div class="sidebar__context">' +
              '<div class="sidebar__context-label">' + (isReseller ? 'Outlet Mitra' : esc(roleMeta.label)) + '</div>' +
              '<div class="sidebar__context-name">' + esc(isReseller ? (activeOutlet ? activeOutlet.name : '-') : (session.userName || 'PT. OTW Maju Bersama')) + '</div>' +
              '<div class="sidebar__context-meta">' +
                esc(isReseller
                  ? (activeOutlet ? activeOutlet.code + ' · ' + activeOutlet.district : '')
                  : roleMeta.desc) +
              '</div>' +
            '</div>' +

            '<nav class="sidebar__nav">' +
              '<div class="nav-section-title">Menu</div>' +
              navItems.map(function (item) {
                var badgeHtml = '';
                if (item.id === 'alarms' && activeAlarmCount > 0) {
                  badgeHtml = '<span class="nav-item__badge ' + (hasCritical ? 'nav-item__badge--danger' : 'nav-item__badge--warn') + '">' + activeAlarmCount + '</span>';
                } else if (item.id === 'orders' && pendingOrdersCount > 0) {
                  badgeHtml = '<span class="nav-item__badge nav-item__badge--warn">' + pendingOrdersCount + '</span>';
                }
                return (
                  '<button type="button" class="nav-item' + (_activePage === item.id ? ' is-active' : '') + '" data-action="nav-go" data-page="' + item.id + '">' +
                    '<span class="nav-item__icon">' + ic(item.icon, 16) + '</span>' +
                    '<span class="nav-item__label">' + esc(item.label) + '</span>' +
                    badgeHtml +
                  '</button>'
                );
              }).join('') +
            '</nav>' +

            '<div class="sidebar__footer">' +
              (OTW.store.can('demo:reset')
                ? '<button type="button" class="btn btn--sm btn--full" data-action="reset-demo-confirm">' + ic('refresh', 14) + ' Reset Data Simulasi</button>'
                : '') +
              '<button type="button" class="btn btn--danger-soft btn--sm btn--full" data-action="logout">' + ic('logout', 14) + ' Keluar / Ganti Akun</button>' +
            '</div>' +
          '</aside>' +

          '<div class="main-col">' +
            '<header class="topbar">' +
              '<div class="topbar__left">' +
                '<button type="button" class="topbar__menu-btn" data-action="toggle-mobile-nav" aria-label="Buka menu">' + ic('menu', 18) + '</button>' +
                '<div class="topbar__title-wrap">' +
                  '<div class="topbar__title">' + esc(pageTitle) + '</div>' +
                  '<div class="topbar__date hide-sm">' + esc(OTW.utils.formatLongToday()) + '</div>' +
                '</div>' +
              '</div>' +

              '<div class="topbar__right">' +
                '<div class="user-identity" title="Akun aktif — keluar terlebih dahulu untuk berpindah peran">' +
                  '<span class="user-identity__role">' + esc(identityRoleText) + '</span>' +
                  '<span class="user-identity__sep hide-sm">·</span>' +
                  '<span class="user-identity__name hide-sm">' + esc(identityNameText) + '</span>' +
                '</div>' +

                '<button type="button" class="btn-icon hide-sm" data-action="toggle-alarm-sound" title="' + (soundOn ? 'Matikan suara alarm' : 'Aktifkan suara alarm') + '" aria-label="Toggle suara alarm">' +
                  ic(soundOn ? 'volumeOn' : 'volumeOff', 16) +
                '</button>' +

                '<button type="button" class="btn-icon' + (hasCritical ? ' btn-icon--alarm-active alarm-pulse' : '') + '" data-action="open-alarm-drawer" title="Buka Alarm Sistem" aria-label="Alarm Sistem">' +
                  ic(hasCritical ? 'bellRing' : 'bell', 17) +
                  (activeAlarmCount > 0 ? '<span class="alarm-count-dot">' + activeAlarmCount + '</span>' : '') +
                '</button>' +

                '<button type="button" class="btn-icon hide-sm" data-action="logout" title="Keluar dari akun ini" aria-label="Keluar">' +
                  ic('logout', 16) +
                '</button>' +
              '</div>' +
            '</header>' +

            '<main class="workspace">' +
              urgentBanner +
              contentHtml +
            '</main>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function render() {
    var state = OTW.store.getState();
    var root = document.getElementById('app-root');
    if (!root) return;

    if (!state.session) {
      document.body.setAttribute('data-portal', 'auth');
      root.innerHTML = OTW.viewsAuth.render(state);
    } else {
      document.body.setAttribute('data-portal', state.session.role);
      root.innerHTML = renderShell(state);
    }

    renderOverlays();
  }

  // ---------- Print Documents (Formal B2B Receipts & Reports) ----------
  function printOrder(orderId) {
    var state = OTW.store.getState();
    var order = state.orders.find(function (o) { return o.id === orderId; });
    if (!order) return;
    if (state.session && state.session.role === 'reseller' && order.outletId !== state.session.outletId) {
      toast('Akses ditolak: nota ini milik outlet mitra lain.', 'danger');
      return;
    }
    var outlet = OTW.store.getOutletById(order.outletId);
    var slot = OTW.store.getSlotById(order.slotId);
    var esc = OTW.utils.escapeHtml;

    var sheet = document.getElementById('print-sheet');
    if (!sheet) return;

    var docTitle = order.fulfillmentType === 'pickup' ? 'BUKTI PESANAN & TIKET PENGAMBILAN BARANG' : 'SURAT JALAN & NOTA DISTRIBUSI BAHAN BAKU';

    sheet.innerHTML = (
      '<div class="print-doc">' +
        '<div class="print-doc__header">' +
          '<div>' +
            '<h1 style="font-size:18px;font-weight:800;margin:0;">PT. OTW MAJU BERSAMA — OTW SUPPLY</h1>' +
            '<p style="font-size:12px;margin-top:4px;">Depo Distribusi Surabaya: Jl. Nginden Semolo No.90, Kec. Sukolilo, Surabaya 60118</p>' +
          '</div>' +
          '<div style="text-align:right;">' +
            '<div style="font-weight:700;font-size:12px;">' + docTitle + '</div>' +
            '<div class="mono" style="font-size:14px;font-weight:700;margin-top:4px;">' + esc(order.id) + ' / ' + esc(order.pickupCode) + '</div>' +
          '</div>' +
        '</div>' +

        '<table class="print-doc__table">' +
          '<tr><th style="width:26%;">Mitra Franchise</th><td><strong>' + esc(outlet ? outlet.name : order.outletId) + '</strong> (' + esc(outlet ? outlet.code : '') + ')</td></tr>' +
          '<tr><th>Alamat Outlet</th><td>' + esc(outlet ? outlet.address : '-') + '</td></tr>' +
          '<tr><th>PIC &amp; Telepon</th><td>' + esc(outlet ? outlet.pic + ' · ' + outlet.phone : '-') + '</td></tr>' +
          '<tr><th>Metode &amp; Jadwal</th><td>' + (order.fulfillmentType === 'pickup' ? 'Ambil Sendiri di Depo Surabaya' : 'Diantar Armada PT. OTW (' + esc(order.routeZone) + ')') + ' — ' + esc(OTW.utils.formatDate(order.scheduleDate)) + ', ' + esc(slot.label + ' (' + slot.start + '–' + slot.end + ')') + '</td></tr>' +
          '<tr><th>Status Pesanan</th><td>' + esc(order.status.toUpperCase()) + ' · Dicetak ' + esc(OTW.utils.formatDateTime(new Date().toISOString())) + '</td></tr>' +
        '</table>' +

        '<table class="print-doc__table">' +
          '<thead><tr><th>Bahan Baku</th><th>Jumlah</th><th>Harga Satuan</th><th>Kode Batch &amp; Tgl Expired</th><th>Subtotal</th></tr></thead>' +
          '<tbody>' +
            order.items.map(function (it) {
              var prd = OTW.store.getProductById(it.productId);
              var allocTxt = (it.allocations && it.allocations.length)
                ? it.allocations.map(function (a) { return a.batchCode + ' (' + a.qty + ') Exp ' + OTW.utils.formatDate(a.expiryDate); }).join('; ')
                : 'Menunggu konfirmasi Admin';
              return (
                '<tr>' +
                  '<td>' + esc(prd ? prd.name : it.productId) + '</td>' +
                  '<td class="mono">' + it.qty + ' ' + esc(prd ? prd.unit : '') + '</td>' +
                  '<td class="mono">' + esc(OTW.utils.formatRupiah(it.unitPrice)) + '</td>' +
                  '<td class="mono" style="font-size:11px;">' + esc(allocTxt) + '</td>' +
                  '<td class="mono">' + esc(OTW.utils.formatRupiah(it.qty * it.unitPrice)) + '</td>' +
                '</tr>'
              );
            }).join('') +
            '<tr><th colspan="4" style="text-align:right;">TOTAL NILAI PESANAN</th><th class="mono">' + esc(OTW.utils.formatRupiah(order.totalAmount)) + '</th></tr>' +
          '</tbody>' +
        '</table>' +

        (order.note ? '<p style="font-size:12px;margin-top:8px;"><strong>Catatan:</strong> ' + esc(order.note) + '</p>' : '') +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:32px;margin-top:34px;font-size:12px;text-align:center;">' +
          '<div><p>Diserahkan oleh Petugas Gudang OTW</p><div style="height:56px;"></div><p>( ________________________ )</p></div>' +
          '<div><p>Diterima oleh Mitra ' + esc(outlet ? outlet.name : '') + '</p><div style="height:56px;"></div><p>( ' + esc(outlet ? outlet.pic : '________________________') + ' )</p></div>' +
        '</div>' +
      '</div>'
    );

    window.print();
  }

  function printReport() {
    if (!OTW.store.can('report:export')) {
      toast('Akses ditolak: cetak laporan hanya untuk Admin atau Manajemen.', 'danger');
      return;
    }
    var state = OTW.store.getState();
    var esc = OTW.utils.escapeHtml;
    var sheet = document.getElementById('print-sheet');
    if (!sheet) return;

    var doneOrders = state.orders.filter(function (o) { return o.status === 'selesai'; });
    var totalRev = doneOrders.reduce(function (s, o) { return s + o.totalAmount; }, 0);

    sheet.innerHTML = (
      '<div class="print-doc">' +
        '<div class="print-doc__header">' +
          '<div>' +
            '<h1 style="font-size:18px;font-weight:800;margin:0;">LAPORAN OPERASIONAL OTW SUPPLY</h1>' +
            '<p style="font-size:12px;margin-top:4px;">PT. OTW Maju Bersama — Rantai Pasok 15 Mitra Tahu Go! Surabaya</p>' +
          '</div>' +
          '<div style="text-align:right;font-size:12px;">' +
            '<div>Dicetak: ' + esc(OTW.utils.formatDateTime(new Date().toISOString())) + '</div>' +
            '<div class="mono">Omzet Selesai: ' + esc(OTW.utils.formatRupiah(totalRev)) + '</div>' +
          '</div>' +
        '</div>' +
        '<h3 style="font-size:13px;margin:10px 0 6px;">Ringkasan Persediaan Gudang</h3>' +
        '<table class="print-doc__table">' +
          '<thead><tr><th>SKU</th><th>Bahan Baku</th><th>Total Stok</th><th>Dipesan</th><th>Siap Pakai</th><th>Min</th><th>Exp Terdekat</th></tr></thead>' +
          '<tbody>' +
            state.products.map(function (p) {
              var sm = OTW.store.getProductStockSummary(p.id);
              return '<tr><td class="mono">' + esc(p.sku) + '</td><td>' + esc(p.name) + '</td><td class="mono">' + sm.physical + '</td><td class="mono">' + sm.reserved + '</td><td class="mono">' + sm.available + '</td><td class="mono">' + p.minStock + '</td><td class="mono">' + esc(sm.nearestExpiry ? OTW.utils.formatDate(sm.nearestExpiry) : '-') + '</td></tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
        '<h3 style="font-size:13px;margin:14px 0 6px;">Daftar Transaksi Pesanan</h3>' +
        '<table class="print-doc__table">' +
          '<thead><tr><th>ID</th><th>Mitra Outlet</th><th>Jadwal</th><th>Status</th><th>Total</th></tr></thead>' +
          '<tbody>' +
            state.orders.map(function (o) {
              var out = OTW.store.getOutletById(o.outletId);
              return '<tr><td class="mono">' + esc(o.id) + '</td><td>' + esc(out ? out.name : o.outletId) + '</td><td class="mono">' + esc(OTW.utils.formatDate(o.scheduleDate)) + '</td><td>' + esc(o.status.toUpperCase()) + '</td><td class="mono">' + esc(OTW.utils.formatRupiah(o.totalAmount)) + '</td></tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>'
    );
    window.print();
  }

  function downloadOrdersCSV() {
    if (!OTW.store.can('report:export')) {
      toast('Akses ditolak: ekspor CSV hanya untuk Admin atau Manajemen.', 'danger');
      return;
    }
    var csv = OTW.store.exportOrdersCSV();
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-otw-supply-' + OTW.utils.todayStr(0) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('File CSV laporan transaksi berhasil diunduh.', 'safe');
  }

  function handleAlarmPrimaryAction(alarmId) {
    var state = OTW.store.getState();
    var all = OTW.alarmEngine.evaluate(state);
    var alarm = all.find(function (a) { return a.id === alarmId; });
    if (!alarm) return;
    closeAlarmDrawer();

    if (alarm.actionType === 'restock-product') {
      if (OTW.viewsDistributor && OTW.viewsDistributor.openInventoryTab) {
        OTW.viewsDistributor.openInventoryTab('produk');
      }
      navigate('inventory');
      if (OTW.store.can('inventory:mutate') && OTW.viewsDistributor && OTW.viewsDistributor.openStockInModal) {
        OTW.viewsDistributor.openStockInModal(alarm.actionPayload.productId);
      }
    } else if (alarm.actionType === 'dispose-warehouse-batch') {
      if (OTW.store.can('inventory:mutate')) {
        var res = OTW.store.disposeWarehouseBatch(alarm.actionPayload.batchId, 'Pembuangan stok expired dari Pusat Alarm');
        if (res.ok) toast('Stok expired berhasil dibuang dan dicatat ke riwayat.', 'safe');
        else toast(res.error, 'danger');
      } else {
        if (OTW.viewsDistributor && OTW.viewsDistributor.openInventoryTab) {
          OTW.viewsDistributor.openInventoryTab('batch', 'expired');
        }
        navigate('inventory');
      }
    } else if (alarm.actionType === 'dispose-outlet-batch') {
      var r2 = OTW.store.disposeOutletBatch(alarm.actionPayload.outletBatchId);
      if (r2.ok) toast('Stok outlet expired telah ditandai dibuang.', 'safe');
      else toast(r2.error, 'danger');
    } else if (alarm.actionType === 'goto-inventory') {
      if (OTW.viewsDistributor && OTW.viewsDistributor.openInventoryTab) {
        var payload = alarm.actionPayload || {};
        OTW.viewsDistributor.openInventoryTab(payload.tab || 'batch', payload.batchFilter || 'segera');
      }
      navigate('inventory');
    } else if (alarm.actionType === 'goto-schedule') {
      navigate(OTW.store.getActiveSubRole() === 'manajemen' ? 'reports' : 'schedule');
    } else if (alarm.actionType === 'goto-outlet-stock') {
      navigate('outlet-stock');
    } else if (alarm.actionType === 'goto-reseller-orders') {
      navigate('orders');
    }
  }

  function openResetConfirmModal() {
    openModal(
      'Reset Data Simulasi ke Kondisi Awal?',
      '<p class="text-sm">Seluruh pesanan baru, perubahan stok, log mutasi, dan pengaturan alarm akan dikembalikan ke data simulasi awal 15 outlet Surabaya dengan tanggal hari ini.</p>' +
      '<p class="text-xs text-muted">Berguna untuk merapikan kembali data simulasi sebelum presentasi ke dosen.</p>',
      '<button type="button" class="btn" data-action="close-modal">Batal</button>' +
      '<button type="button" class="btn btn--danger" data-action="reset-demo-execute">Ya, Reset Data Simulasi</button>'
    );
  }

  // ---------- Global Delegated Event Handler ----------
  function onDocumentClick(e) {
    var target = e.target.closest('[data-action]');
    if (!target) return;
    var action = target.getAttribute('data-action');

    if (action === 'close-drawer-backdrop') {
      if (e.target === target) closeAlarmDrawer();
      return;
    }
    if (action === 'close-modal-backdrop') {
      if (e.target === target) closeModal();
      return;
    }

    switch (action) {
      case 'auth-tab':
        OTW.viewsAuth.setTab(target.getAttribute('data-tab'));
        render();
        break;
      case 'open-demo-accounts-modal':
        OTW.viewsAuth.openDemoAccountsModal();
        break;
      case 'demo-fill-dist':
        OTW.viewsAuth.prefillDistributor(target.getAttribute('data-email'), target.getAttribute('data-pass'));
        closeModal();
        render();
        toast('Kredensial akun diisi ke form. Klik Masuk untuk autentikasi.', 'safe');
        break;
      case 'demo-fill-reseller':
        OTW.viewsAuth.prefillReseller(target.getAttribute('data-outlet-id'), target.getAttribute('data-pin'));
        closeModal();
        render();
        toast('Outlet & PIN diisi ke form. Klik Masuk untuk autentikasi.', 'safe');
        break;
      case 'logout':
        _drawerOpen = false;
        _modal = null;
        if (OTW.viewsReseller && OTW.viewsReseller.clearCart) OTW.viewsReseller.clearCart();
        OTW.viewsAuth.setPin('');
        OTW.viewsAuth.setPassword('');
        OTW.viewsAuth.clearError();
        OTW.store.logout();
        toast('Anda telah keluar dari sesi.');
        break;
      case 'nav-go':
        closeAlarmDrawer();
        navigate(target.getAttribute('data-page'));
        break;
      case 'toggle-mobile-nav':
        document.body.classList.toggle('nav-open');
        break;
      case 'close-mobile-nav':
        document.body.classList.remove('nav-open');
        break;
      case 'open-alarm-drawer':
        openAlarmDrawer();
        break;
      case 'close-alarm-drawer':
        closeAlarmDrawer();
        break;
      case 'close-modal':
        closeModal();
        break;
      case 'toggle-alarm-sound': {
        var st = OTW.store.getState();
        var next = !OTW.store.isAlarmSoundEnabled(null, st);
        OTW.store.updateAlarmSettings({ soundEnabled: next });
        if (next) OTW.alarmAudio.play('warning', true);
        toast(next ? 'Suara alarm diaktifkan untuk akun ini.' : 'Suara alarm dimatikan untuk akun ini.');
        break;
      }
      case 'goto-min-stock':
        if (OTW.viewsDistributor && OTW.viewsDistributor.openInventoryTab) {
          OTW.viewsDistributor.openInventoryTab('produk');
        }
        navigate('inventory');
        break;
      case 'test-alarm-sound':
        OTW.alarmAudio.testSound();
        toast('Memutar bunyi uji alarm sistem OTW Supply.', 'warn');
        break;
      case 'alarm-snooze': {
        var rSnz = OTW.store.snoozeAlarm(target.getAttribute('data-alarm-id'), 30);
        if (rSnz && rSnz.ok === false) toast(rSnz.error, 'danger');
        else toast('Alarm ditunda selama 30 menit.');
        break;
      }
      case 'alarm-ack': {
        var rAck = OTW.store.acknowledgeAlarm(target.getAttribute('data-alarm-id'));
        if (rAck && rAck.ok === false) toast(rAck.error, 'danger');
        else toast('Alarm ditandai selesai.');
        break;
      }
      case 'alarm-restore': {
        var rRes = OTW.store.restoreAlarm(target.getAttribute('data-alarm-id'));
        if (rRes && rRes.ok === false) toast(rRes.error, 'danger');
        else toast('Alarm ditampilkan kembali sebagai aktif.');
        break;
      }
      case 'alarm-clear-dismissals': {
        var rClr = OTW.store.clearAlarmDismissals();
        if (rClr && rClr.ok === false) toast(rClr.error, 'danger');
        else toast('Seluruh alarm aktif ditampilkan kembali.');
        break;
      }
      case 'alarm-primary':
        handleAlarmPrimaryAction(target.getAttribute('data-alarm-id'));
        break;
      case 'print-order':
        printOrder(target.getAttribute('data-order-id'));
        break;
      case 'print-report':
        printReport();
        break;
      case 'export-csv':
        downloadOrdersCSV();
        break;
      case 'reset-demo-confirm':
        openResetConfirmModal();
        break;
      case 'reset-demo-execute': {
        var keep = !!OTW.store.getState().session;
        var resReset = OTW.store.resetDemoData(keep);
        closeModal();
        if (resReset && resReset.ok === false) {
          toast(resReset.error, 'danger');
        } else {
          if (OTW.viewsReseller && OTW.viewsReseller.clearCart) OTW.viewsReseller.clearCart();
          toast('Data simulasi berhasil dikembalikan ke kondisi awal.', 'safe');
        }
        break;
      }
      default:
        if (OTW.viewsReseller && OTW.viewsReseller.handleClick && OTW.viewsReseller.handleClick(action, target, e)) {
          return;
        }
        if (OTW.viewsDistributor && OTW.viewsDistributor.handleClick && OTW.viewsDistributor.handleClick(action, target, e)) {
          return;
        }
        break;
    }
  }

  function onDocumentChange(e) {
    var target = e.target;
    var action = target.getAttribute('data-action');
    if (!action) return;

    if (action === 'auth-outlet-select') {
      OTW.viewsAuth.setOutletId(target.value);
      render();
      return;
    }

    if (OTW.viewsReseller && OTW.viewsReseller.handleChange && OTW.viewsReseller.handleChange(action, target, e)) return;
    if (OTW.viewsDistributor && OTW.viewsDistributor.handleChange && OTW.viewsDistributor.handleChange(action, target, e)) return;
  }

  function onDocumentInput(e) {
    var target = e.target;
    var action = target.getAttribute('data-action');
    if (!action) return;

    if (action === 'auth-pin-input') {
      OTW.viewsAuth.setPin(target.value);
      return;
    }
    if (action === 'auth-email-input') {
      OTW.viewsAuth.setEmail(target.value);
      return;
    }
    if (action === 'auth-password-input') {
      OTW.viewsAuth.setPassword(target.value);
      return;
    }

    if (OTW.viewsReseller && OTW.viewsReseller.handleInput && OTW.viewsReseller.handleInput(action, target, e)) return;
    if (OTW.viewsDistributor && OTW.viewsDistributor.handleInput && OTW.viewsDistributor.handleInput(action, target, e)) return;
  }

  function onDocumentSubmit(e) {
    var form = e.target;
    var action = form.getAttribute('data-submit');
    if (!action) return;
    e.preventDefault();

    if (action === 'auth-login-reseller') {
      var fdR = new FormData(form);
      _activePage = 'dashboard';
      var rLogin = OTW.store.loginResellerWithPin(fdR.get('outletId'), fdR.get('pin'));
      if (!rLogin.ok) {
        OTW.viewsAuth.setError(rLogin.error);
        render();
      } else {
        OTW.viewsAuth.setPin('');
        OTW.viewsAuth.clearError();
        toast('Selamat datang, ' + rLogin.outlet.name + '.', 'safe');
      }
      return;
    }

    if (action === 'auth-login-distributor') {
      var fdD = new FormData(form);
      _activePage = 'dashboard';
      var dLogin = OTW.store.loginDistributorWithCredentials(fdD.get('email'), fdD.get('password'));
      if (!dLogin.ok) {
        OTW.viewsAuth.setError(dLogin.error);
        render();
      } else {
        OTW.viewsAuth.setPassword('');
        OTW.viewsAuth.clearError();
        toast('Masuk sebagai ' + dLogin.account.name + ' (' + dLogin.account.title + ').', 'safe');
      }
      return;
    }

    if (action === 'alarm-settings-save') {
      var fdAlm = new FormData(form);
      var rawDays = Number(fdAlm.get('expiryWarnDays'));
      var rawMins = Number(fdAlm.get('scheduleLeadMinutes'));
      var resAlm = OTW.store.updateAlarmSettings({
        expiryWarnDays: isNaN(rawDays) || rawDays <= 0 ? 2 : rawDays,
        scheduleLeadMinutes: isNaN(rawMins) || rawMins <= 0 ? 60 : rawMins
      });
      if (!resAlm.ok) {
        toast(resAlm.error, 'danger');
      } else {
        toast('Pengaturan ambang batas disimpan (Expired H-' + resAlm.settings.expiryWarnDays + ' hari, Jadwal ' + resAlm.settings.scheduleLeadMinutes + ' menit).', 'safe');
      }
      return;
    }

    if (OTW.viewsReseller && OTW.viewsReseller.handleSubmit && OTW.viewsReseller.handleSubmit(action, form, e)) return;
    if (OTW.viewsDistributor && OTW.viewsDistributor.handleSubmit && OTW.viewsDistributor.handleSubmit(action, form, e)) return;
  }

  function startAlarmWatcher() {
    setInterval(function () {
      var st = OTW.store.getState();
      if (!st.session) return;
      var vis = OTW.alarmEngine.getVisibleAlarms(st, st.session.role, st.session.outletId);
      var sig = vis.active.map(function (a) { return a.id; }).join('|');
      if (sig !== _lastAlarmSignature) {
        _lastAlarmSignature = sig;
        var activeTag = document.activeElement ? document.activeElement.tagName : '';
        if (activeTag !== 'INPUT' && activeTag !== 'TEXTAREA' && activeTag !== 'SELECT') {
          render();
        }
      }
    }, 30000);
  }

  function boot() {
    OTW.store.init();
    OTW.store.subscribe(function () {
      render();
    });

    document.addEventListener('click', onDocumentClick);
    document.addEventListener('change', onDocumentChange);
    document.addEventListener('input', onDocumentInput);
    document.addEventListener('submit', onDocumentSubmit);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (_modal) closeModal();
        else if (_drawerOpen) closeAlarmDrawer();
      }
    });

    render();
    startAlarmWatcher();
  }

  OTW.app = {
    render: render,
    navigate: navigate,
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    openAlarmDrawer: openAlarmDrawer,
    closeAlarmDrawer: closeAlarmDrawer,
    statusBadge: statusBadge,
    expiryBadge: expiryBadge,
    orderStepper: orderStepper,
    resolveAlarmButtonLabel: resolveAlarmButtonLabel,
    alarmTypeLabel: alarmTypeLabel,
    alarmStatusNote: alarmStatusNote,
    alarmStatusBadge: alarmStatusBadge,
    printOrder: printOrder,
    printReport: printReport,
    downloadOrdersCSV: downloadOrdersCSV
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', boot);
  }
})(typeof window !== 'undefined' ? window : globalThis);
