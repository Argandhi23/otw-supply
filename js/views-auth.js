/* ==========================================================================
   OTW Supply — Verified B2B Portal Login (Ringkas, Jelas & Ramah Pengguna)
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var _authTab = 'reseller';
  var _selectedOutletId = 'out-01';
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
          '<td class="mono text-xs"><div>' + esc(a.email) + '</div><div class="text-muted">Sandi: ' + esc(a.password) + '</div></td>' +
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
      '<p class="text-xs text-muted">Setiap akun hanya membuka menu sesuai tugasnya. Klik <strong>Isi Form</strong> untuk mengisi email/PIN otomatis saat mencoba atau presentasi.</p>' +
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
        '<div class="text-xs fw-700" style="text-transform:uppercase;letter-spacing:0.04em;color:var(--brand-gold);">Akun 15 Outlet Mitra Tahu Go! Surabaya (PIN 1001–1015)</div>' +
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
    var selectedOutlet = state.outlets.find(function (o) { return o.id === _selectedOutletId; }) || state.outlets[0];

    var errorBox = _errorMessage
      ? '<div class="alarm-banner" style="padding:10px 12px;"><div class="text-xs text-danger fw-700">' + ic('alert', 14) + ' ' + esc(_errorMessage) + '</div></div>'
      : '';

    var resellerForm = (
      '<form data-submit="auth-login-reseller" class="stack-md">' +
        errorBox +
        '<div class="field">' +
          '<label class="field__label" for="auth-outlet-select">Pilih Outlet Tahu Go! (15 Outlet Surabaya)</label>' +
          '<select id="auth-outlet-select" name="outletId" class="select" data-action="auth-outlet-select">' +
            state.outlets.map(function (o) {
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
          '<label class="field__label" for="auth-reseller-pin">PIN Outlet</label>' +
          '<input id="auth-reseller-pin" name="pin" class="input mono" type="password" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="Masukkan 4 digit PIN (lihat Daftar Akun Demo)..." value="' + esc(_pinInput) + '" data-action="auth-pin-input" required />' +
          '<span class="field__hint">Tiap outlet hanya dapat melihat pesanan, jadwal, dan stok expired miliknya sendiri.</span>' +
        '</div>' +
        '<button type="submit" class="btn btn--primary btn--full" style="background:var(--brand-gold);border-color:var(--brand-gold);padding:11px 16px;">' +
          ic('store', 16) + ' Masuk sebagai Mitra Outlet' +
        '</button>' +
      '</form>'
    );

    var distributorForm = (
      '<form data-submit="auth-login-distributor" class="stack-md">' +
        errorBox +
        '<div class="card card--tight card--muted" style="border-color:var(--brand-green-border);background:#F3FAF5;">' +
          '<div class="row-between">' +
            '<span class="fw-700" style="font-size:13px;">PT. OTW Maju Bersama</span>' +
            '<span class="badge badge--safe">Akses Sesuai Peran</span>' +
          '</div>' +
          '<p class="text-xs text-muted" style="margin-top:5px;">Menu otomatis menyesuaikan akun yang masuk: <strong>Admin</strong> (pesanan &amp; harga), <strong>Gudang</strong> (stok &amp; jadwal), atau <strong>Manajemen</strong> (hanya pantau &amp; laporan).</p>' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="auth-dist-email">Email Perusahaan</label>' +
          '<input id="auth-dist-email" name="email" class="input mono" type="email" autocomplete="username" placeholder="contoh: admin@otwmajubersama.id" value="' + esc(_emailInput) + '" data-action="auth-email-input" required />' +
        '</div>' +
        '<div class="field">' +
          '<label class="field__label" for="auth-dist-pass">Kata Sandi</label>' +
          '<input id="auth-dist-pass" name="password" class="input mono" type="password" autocomplete="current-password" placeholder="Masukkan kata sandi..." value="' + esc(_passwordInput) + '" data-action="auth-password-input" required />' +
        '</div>' +
        '<button type="submit" class="btn btn--primary btn--full" style="background:var(--brand-green);border-color:var(--brand-green);padding:11px 16px;">' +
          ic('shield', 16) + ' Masuk sebagai Distributor PT. OTW' +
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
              '<div style="font-size:12px;color:#AFC0B4;">PT. OTW Maju Bersama · Distribusi Bahan Baku Tahu Go!</div>' +
            '</div>' +
          '</div>' +

          '<div style="margin:36px 0;">' +
            '<div class="auth-kicker">' + ic('shield', 14) + ' Sistem B2B Pemasok &amp; Mitra Waralaba</div>' +
            '<h1 class="auth-headline">Pemesanan bahan baku, pantauan expired, jadwal ambil, dan alarm dalam satu tempat.</h1>' +
            '<p class="auth-lead">Menghubungkan gudang PT. OTW Maju Bersama dengan 15 outlet UMKM Tahu Go! di Surabaya agar stok akurat, bahan paling dekat kedaluwarsa keluar lebih dulu, dan pengambilan barang tidak antre.</p>' +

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
                '<div class="auth-stat__val">3 Alarm</div>' +
                '<div class="auth-stat__lbl">Stok Menipis, Expired &amp; Jadwal Ambil</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          '<div class="auth-workflow-strip">' +
            '<span class="auth-step-pill">1. Outlet Pesan Bahan</span>' +
            '<span class="auth-step-pill">2. Admin Kunci Stok</span>' +
            '<span class="auth-step-pill">3. Gudang Siapkan &amp; Serahkan</span>' +
            '<span class="auth-step-pill">4. Alarm &amp; Laporan Otomatis</span>' +
          '</div>' +
        '</section>' +

        '<section class="auth-form-pane">' +
          '<div class="auth-card stack-md">' +
            '<div>' +
              '<span class="badge badge--neutral" style="margin-bottom:8px;">Portal Khusus Mitra &amp; Internal PT. OTW</span>' +
              '<h2 style="font-size:20px;font-weight:800;letter-spacing:-0.02em;">Masuk ke OTW Supply</h2>' +
              '<p class="text-sm text-muted" style="margin-top:4px;">Pilih jenis akun Anda, lalu masukkan PIN outlet atau email perusahaan.</p>' +
            '</div>' +

            '<div class="segmented segmented--full" role="tablist">' +
              '<button type="button" class="segmented__btn' + (_authTab === 'reseller' ? ' is-active' : '') + '" data-action="auth-tab" data-tab="reseller">Mitra Outlet (Tahu Go!)</button>' +
              '<button type="button" class="segmented__btn' + (_authTab === 'distributor' ? ' is-active' : '') + '" data-action="auth-tab" data-tab="distributor">Distributor (PT. OTW)</button>' +
            '</div>' +

            (_authTab === 'reseller' ? resellerForm : distributorForm) +

            '<div class="row-between" style="padding-top:12px;border-top:1px solid var(--border-subtle);flex-wrap:wrap;gap:8px;">' +
              '<button type="button" class="btn btn--sm" data-action="open-demo-accounts-modal">' +
                ic('shield', 14) + ' Daftar Akun Demo' +
              '</button>' +
              '<button type="button" class="btn btn--ghost btn--xs" data-action="reset-demo-confirm">' +
                ic('refresh', 13) + ' Reset Data Awal' +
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
