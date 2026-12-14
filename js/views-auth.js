/* ==========================================================================
   OTW Supply — Verified B2B Portal Login (RBAC 4 Peran sesuai PDF hal. 4–5)
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var _authTab = 'reseller';
  var _selectedOutletId = 'out-01';
  var _outletSearch = '';
  var _pinInput = '';
  var _emailInput = '';
  var _passwordInput = '';
  var _errorMessage = '';

  function clearError() {
    _errorMessage = '';
  }

  function setError(msg) {
    _errorMessage = msg || '';
  }

  function prefillDistributor(email, password) {
    _authTab = 'distributor';
    _emailInput = email || '';
    _passwordInput = password || '';
    _errorMessage = '';
  }

  function prefillReseller(outletId, pin) {
    _authTab = 'reseller';
    _outletSearch = '';
    _selectedOutletId = outletId || 'out-01';
    _pinInput = pin || '';
    _errorMessage = '';
  }

  function openDemoAccountsModal() {
    var state = OTW.store.getState();
    var esc = OTW.utils.escapeHtml;

    var distRows = OTW.SEED.DISTRIBUTOR_ACCOUNTS.map(function (a) {
      return (
        '<tr>' +
          '<td><div class="fw-700">' + esc(a.title) + '</div><div class="text-xs text-muted">' + esc(a.name) + '</div></td>' +
          '<td class="mono text-xs"><div>' + esc(a.email) + '</div><div class="text-muted">Sand: ' + esc(a.password) + '</div></td>' +
          '<td class="td-right"><button type="button" class="btn btn--xs btn--primary" data-action="demo-fill-dist" data-email="' + esc(a.email) + '" data-pass="' + esc(a.password) + '">Isi Form</button></td>' +
        '</tr>'
      );
    }).join('');

    var outletRows = state.outlets.map(function (o) {
      return (
        '<tr>' +
          '<td><div class="fw-700">' + esc(o.code + ' — ' + o.name) + '</div><div class="text-xs text-muted">' + esc(o.district + ' · ' + o.zone) + '</div></td>' +
          '<td class="mono text-xs">PIN: <strong>' + esc(o.pin) + '</strong></td>' +
          '<td class="td-right"><button type="button" class="btn btn--xs" data-action="demo-fill-reseller" data-outlet-id="' + esc(o.id) + '" data-pin="' + esc(o.pin) + '">Isi Form</button></td>' +
        '</tr>'
      );
    }).join('');

    var body = (
      '<p class="text-xs text-muted">Setiap peran memiliki pembatasan hak akses dan privasi data masing-masing. Klik <strong>Isi Form</strong> untuk mengisi kredensial otomatis saat pengujian atau presentasi.</p>' +
      '<div class="stack-xs">' +
        '<div class="text-xs fw-700" style="text-transform:uppercase;letter-spacing:0.04em;color:var(--brand-green);">Akun Internal PT. OTW Maju Bersama (3 Peran)</div>' +
        '<div class="table-wrap">' +
          '<table class="table">' +
            '<thead><tr><th>Peran</th><th>Email &amp; Sandi</th><th class="td-right">Aksi</th></tr></thead>' +
            '<tbody>' + distRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>' +
      '<div class="stack-xs">' +
        '<div class="text-xs fw-700" style="text-transform:uppercase;letter-spacing:0.04em;color:var(--brand-gold);">Akun 15 Mitra UMKM Tahu Go! Surabaya (PIN 1001–1015)</div>' +
        '<div class="table-wrap" style="max-height:220px;overflow-y:auto;">' +
          '<table class="table">' +
            '<thead><tr><th>Outlet Mitra</th><th>PIN</th><th class="td-right">Aksi</th></tr></thead>' +
            '<tbody>' + outletRows + '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>'
    );

    OTW.app.openModal(
      'Daftar Akun Demo (Pengujian & Presentasi)',
      body,
      '<button type="button" class="btn btn--primary" data-action="close-modal">Tutup</button>'
    );
  }

  function render(state) {
    var esc = OTW.utils.escapeHtml;
    var ic = OTW.icons.get;

    var filteredOutlets = state.outlets.filter(function (o) {
      if (!_outletSearch) return true;
      var q = _outletSearch.toLowerCase();
      return o.name.toLowerCase().indexOf(q) >= 0 ||
        o.address.toLowerCase().indexOf(q) >= 0 ||
        o.district.toLowerCase().indexOf(q) >= 0 ||
        o.code.toLowerCase().indexOf(q) >= 0;
    });

    if (filteredOutlets.length && !filteredOutlets.some(function (o) { return o.id === _selectedOutletId; })) {
      _selectedOutletId = filteredOutlets[0].id;
    }
    var selectedOutlet = state.outlets.find(function (o) { return o.id === _selectedOutletId; }) || state.outlets[0];

    var errorBox = _errorMessage
      ? '<div class="alarm-banner" style="padding:10px 12px;"><div class="text-xs text-danger fw-700">' + ic('alert', 14) + ' ' + esc(_errorMessage) + '</div></div>'
      : '';

    var resellerForm = (
      '<form data-submit="auth-login-reseller" class="stack-md">' +
        errorBox +
        '<div class="field">' +
          '<label class="field__label" for="auth-outlet-search">Cari Outlet Mitra Surabaya (15 Outlet Terdaftar)</label>' +
          '<div class="search-wrap">' +
            '<span class="search-wrap__icon">' + ic('search', 15) + '</span>' +
            '<input id="auth-outlet-search" class="input" type="text" placeholder="Ketik kode atau nama outlet (mis. TG-01, UPN, Ketintang)..." value="' + esc(_outletSearch) + '" data-action="auth-outlet-search" />' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="auth-outlet-select">Pilih Outlet Tahu Go!</label>' +
          '<select id="auth-outlet-select" name="outletId" class="select" data-action="auth-outlet-select">' +
            filteredOutlets.map(function (o) {
              return '<option value="' + esc(o.id) + '"' + (o.id === _selectedOutletId ? ' selected' : '') + '>' +
                esc(o.code + ' — ' + o.name + ' (' + o.district + ')') +
              '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        (selectedOutlet ? (
          '<div class="card card--tight card--muted" style="border-color:var(--brand-gold-border);background:#FFFBF3;">' +
            '<div class="row-between">' +
              '<span class="fw-700" style="font-size:13px;">' + esc(selectedOutlet.name) + '</span>' +
              '<span class="badge badge--warn">' + esc(selectedOutlet.zone) + '</span>' +
            '</div>' +
            '<p class="text-xs text-muted" style="margin-top:5px;line-height:1.45;">' + ic('mapPin', 12) + ' ' + esc(selectedOutlet.address) + '</p>' +
          '</div>'
        ) : '') +
        '<div class="field">' +
          '<label class="field__label" for="auth-reseller-pin">PIN Akses Outlet</label>' +
          '<input id="auth-reseller-pin" name="pin" class="input mono" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="Masukkan 4 digit PIN outlet..." value="' + esc(_pinInput) + '" data-action="auth-pin-input" required />' +
          '<span class="field__hint">Setiap outlet hanya dapat melihat pesanan, jadwal, dan stok expired miliknya sendiri.</span>' +
        '</div>' +
        '<button type="submit" class="btn btn--primary btn--full" style="background:var(--brand-gold);border-color:var(--brand-gold);padding:11px 16px;">' +
          ic('store', 16) + ' Masuk Portal Mitra Reseller' +
        '</button>' +
      '</form>'
    );

    var distributorForm = (
      '<form data-submit="auth-login-distributor" class="stack-md">' +
        errorBox +
        '<div class="card card--tight card--muted" style="border-color:var(--brand-green-border);background:#F3FAF5;">' +
          '<div class="row-between">' +
            '<span class="fw-700" style="font-size:13px;">Akses Internal PT. OTW Maju Bersama</span>' +
            '<span class="badge badge--safe">RBAC Aktif</span>' +
          '</div>' +
          '<p class="text-xs text-muted" style="margin-top:5px;">Hak akses menu dan tindakan otomatis dibatasi sesuai akun yang masuk: <strong>Admin Operasional</strong>, <strong>Petugas Gudang</strong>, atau <strong>Manajemen (Read-Only)</strong>.</p>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="auth-dist-email">Email Akun Perusahaan</label>' +
          '<input id="auth-dist-email" name="email" class="input mono" type="email" autocomplete="username" placeholder="contoh: admin@otwmajubersama.id" value="' + esc(_emailInput) + '" data-action="auth-email-input" required />' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="auth-dist-pass">Kata Sandi</label>' +
          '<input id="auth-dist-pass" name="password" class="input mono" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi akun..." value="' + esc(_passwordInput) + '" data-action="auth-password-input" required />' +
        '</div>' +
        '<button type="submit" class="btn btn--primary btn--full" style="background:var(--brand-green);border-color:var(--brand-green);padding:11px 16px;">' +
          ic('shield', 16) + ' Masuk Portal Distributor PT. OTW' +
        '</button>' +
      '</form>'
    );

    return (
      '<main class="auth-shell">' +
        '<section class="auth-editorial">' +
          '<div class="auth-brand-row">' +
            '<div class="brand-mark">OTW</div>' +
            '<div>' +
              '<div style="font-weight:800;font-size:16px;letter-spacing:-0.02em;color:#FAF8F3;">OTW Supply</div>' +
              '<div style="font-size:12px;color:#AFC0B4;">PT. OTW Maju Bersama · Distribusi B2B Tahu Go!</div>' +
            '</div>' +
          '</div>' +

          '<div style="margin:36px 0;">' +
            '<div class="auth-kicker">' + ic('shield', 14) + ' Portal B2B Terverifikasi · Pembatasan Hak Akses</div>' +
            '<h1 class="auth-headline">Satu sistem pemesanan, stok FEFO, jadwal pickup, dan alarm operasional.</h1>' +
            '<p class="auth-lead">Menghubungkan gudang pusat PT. OTW Maju Bersama dengan 15 outlet mitra UMKM Tahu Go! di Surabaya secara terpisah sesuai hak akses — menjaga privasi data mitra, ketepatan reservasi stok, dan keamanan pangan.</p>' +

            '<div class="auth-highlights">' +
              '<div class="auth-stat">' +
                '<div class="auth-stat__val">' + state.outlets.length + '</div>' +
                '<div class="auth-stat__lbl">Outlet Mitra Tahu Go! Surabaya</div>' +
              '</div>' +
              '<div class="auth-stat">' +
                '<div class="auth-stat__val">4 Peran</div>' +
                '<div class="auth-stat__lbl">Mitra, Admin, Gudang &amp; Manajemen</div>' +
              '</div>' +
              '<div class="auth-stat">' +
                '<div class="auth-stat__val">FEFO</div>' +
                '<div class="auth-stat__lbl">Expired, Jadwal Pickup &amp; Alarm Aktif</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="auth-workflow-strip">' +
            '<span class="auth-step-pill">1. Autentikasi Peran</span>' +
            '<span class="auth-step-pill">2. Validasi &amp; Reservasi FEFO</span>' +
            '<span class="auth-step-pill">3. Jadwal Pickup / Armada</span>' +
            '<span class="auth-step-pill">4. Alarm Stok &amp; Expired</span>' +
          '</div>' +
        '</section>' +

        '<section class="auth-form-pane">' +
          '<div class="auth-card stack-md">' +
            '<div>' +
              '<span class="badge badge--neutral" style="margin-bottom:8px;">Akses Terbatas · B2B PT. OTW Maju Bersama</span>' +
              '<h2 style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">Masuk ke Portal OTW Supply</h2>' +
              '<p class="text-sm text-muted" style="margin-top:4px;">Gunakan kredensial outlet mitra atau akun internal PT. OTW Maju Bersama Anda.</p>' +
            '</div>' +

            '<div class="segmented segmented--full" role="tablist">' +
              '<button type="button" class="segmented__btn' + (_authTab === 'reseller' ? ' is-active' : '') + '" data-action="auth-tab" data-tab="reseller">Mitra Reseller (UMKM)</button>' +
              '<button type="button" class="segmented__btn' + (_authTab === 'distributor' ? ' is-active' : '') + '" data-action="auth-tab" data-tab="distributor">Distributor (PT. OTW)</button>' +
            '</div>' +

            (_authTab === 'reseller' ? resellerForm : distributorForm) +

            '<div class="row-between" style="padding-top:12px;border-top:1px solid var(--border-subtle);flex-wrap:wrap;gap:8px;">' +
              '<button type="button" class="btn btn--sm" data-action="open-demo-accounts-modal">' +
                ic('shield', 14) + ' Daftar Akun Demo' +
              '</button>' +
              '<button type="button" class="btn btn--ghost btn--xs" data-action="reset-demo-confirm">' +
                ic('refresh', 13) + ' Reset Data Simulasi' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</main>'
    );
  }

  function setTab(tab) {
    _authTab = tab === 'distributor' ? 'distributor' : 'reseller';
    _errorMessage = '';
  }

  function setOutletId(id) {
    _selectedOutletId = id;
    _errorMessage = '';
  }

  function setSearch(q) {
    _outletSearch = q;
  }

  function setPin(v) {
    _pinInput = v;
    _errorMessage = '';
  }

  function setEmail(v) {
    _emailInput = v;
    _errorMessage = '';
  }

  function setPassword(v) {
    _passwordInput = v;
    _errorMessage = '';
  }

  OTW.viewsAuth = {
    render: render,
    setTab: setTab,
    setOutletId: setOutletId,
    setSearch: setSearch,
    setPin: setPin,
    setEmail: setEmail,
    setPassword: setPassword,
    setError: setError,
    clearError: clearError,
    prefillDistributor: prefillDistributor,
    prefillReseller: prefillReseller,
    openDemoAccountsModal: openDemoAccountsModal
  };
})(typeof window !== 'undefined' ? window : globalThis);
