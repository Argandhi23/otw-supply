/* ==========================================================================
   OTW Supply — Utilities & Dynamic Surabaya Dummy Seed Data
   15 Outlet Mitra UMKM Tahu Go! Surabaya + Bahan Baku + Batch FEFO + Jadwal
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  var MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function localDateStr(dateObj) {
    return dateObj.getFullYear() + '-' + pad2(dateObj.getMonth() + 1) + '-' + pad2(dateObj.getDate());
  }

  function todayStr(offsetDays, baseNow) {
    var d = baseNow ? new Date(baseNow.getTime()) : new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() + (offsetDays || 0));
    return localDateStr(d);
  }

  function parseLocalDate(dateStr) {
    if (!dateStr) return null;
    var parts = String(dateStr).split('-');
    if (parts.length !== 3) return null;
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 0, 0, 0, 0);
  }

  function daysUntil(dateStr, baseNow) {
    var target = parseLocalDate(dateStr);
    if (!target) return 999;
    var ref = baseNow ? new Date(baseNow.getTime()) : new Date();
    ref.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - ref.getTime()) / 86400000);
  }

  function formatRupiah(amount) {
    var n = Math.round(Number(amount) || 0);
    var sign = n < 0 ? '-' : '';
    var s = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return sign + 'Rp ' + s;
  }

  function formatDate(dateStr) {
    var d = parseLocalDate(dateStr);
    if (!d) return '-';
    return pad2(d.getDate()) + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatLongToday(baseNow) {
    var d = baseNow ? new Date(baseNow.getTime()) : new Date();
    return DAYS_ID[d.getDay()] + ', ' + pad2(d.getDate()) + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear();
  }

  function formatDateTime(isoStr) {
    if (!isoStr) return '-';
    var d = new Date(isoStr);
    if (isNaN(d.getTime())) return String(isoStr);
    return pad2(d.getDate()) + ' ' + MONTHS_ID[d.getMonth()] + ' ' + d.getFullYear() + ', ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    var rand = Math.floor(1000 + Math.random() * 9000);
    var stamp = Date.now().toString(36).slice(-4).toUpperCase();
    return (prefix || 'ID') + '-' + stamp + '-' + rand;
  }

  OTW.utils = {
    pad2: pad2,
    localDateStr: localDateStr,
    todayStr: todayStr,
    parseLocalDate: parseLocalDate,
    daysUntil: daysUntil,
    formatRupiah: formatRupiah,
    formatDate: formatDate,
    formatLongToday: formatLongToday,
    formatDateTime: formatDateTime,
    escapeHtml: escapeHtml,
    uid: uid
  };

  var PICKUP_SLOTS = [
    {
      id: 'pagi',
      label: 'Sesi Pagi',
      start: '06:00',
      end: '08:00',
      maxOutlets: 5,
      location: 'Depo Surabaya — Jl. Nginden Semolo No.90'
    },
    {
      id: 'siang',
      label: 'Sesi Siang',
      start: '11:00',
      end: '13:00',
      maxOutlets: 5,
      location: 'Depo Surabaya — Jl. Nginden Semolo No.90'
    },
    {
      id: 'sore',
      label: 'Sesi Sore',
      start: '15:00',
      end: '17:00',
      maxOutlets: 5,
      location: 'Depo Surabaya — Jl. Nginden Semolo No.90'
    }
  ];

  var DELIVERY_ROUTES = [
    { zone: 'Surabaya Timur', window: '07:00–09:30', fleet: 'Armada Box-01 (Pak Hendra)' },
    { zone: 'Surabaya Tengah', window: '09:30–11:30', fleet: 'Armada Box-02 (Pak Agus)' },
    { zone: 'Surabaya Selatan', window: '10:00–12:30', fleet: 'Armada Box-01 (Pak Hendra)' },
    { zone: 'Surabaya Utara & Barat', window: '13:00–15:30', fleet: 'Armada Box-03 (Pak Rudi)' }
  ];

  var DISTRIBUTOR_ACCOUNTS = [
    {
      email: 'admin@otwmajubersama.id',
      password: 'admin123',
      name: 'Sinta Permata',
      title: 'Admin Kantor',
      subRole: 'admin',
      scopeDesc: 'Kelola bahan baku, harga, batas minimum, konfirmasi pesanan, ambang alarm, serta laporan.'
    },
    {
      email: 'gudang@otwmajubersama.id',
      password: 'gudang123',
      name: 'Eko Santoso',
      title: 'Petugas Gudang Depo',
      subRole: 'gudang',
      scopeDesc: 'Catat barang masuk/keluar, pantau & buang stok expired, serta serah terima jadwal.'
    },
    {
      email: 'manajemen@otwmajubersama.id',
      password: 'manajemen123',
      name: 'Budi Hartono',
      title: 'Manajer Operasional',
      subRole: 'manajemen',
      scopeDesc: 'Pantau persediaan, 15 mitra, alarm, serta ekspor/cetak laporan (Hanya Lihat).'
    }
  ];

  var OUTLETS = [
    {
      id: 'out-01',
      code: 'TG-01',
      name: 'Tahu Go UPN',
      address: 'Jl. Rungkut Madya RW No.241RW, RW.Rt. 2, Medokan Ayu, Kec. Rungkut, Surabaya, Jawa Timur 60295',
      district: 'Kec. Rungkut',
      zone: 'Surabaya Timur',
      pic: 'Rizky Pratama',
      phone: '0812-3101-4401',
      pin: '1001'
    },
    {
      id: 'out-02',
      code: 'TG-02',
      name: 'Tahu Go! Pandugo',
      address: 'Jl. Raya Pandugo No.82, Penjaringan Sari, Kec. Rungkut, Surabaya, Jawa Timur 60296',
      district: 'Kec. Rungkut',
      zone: 'Surabaya Timur',
      pic: 'Siti Rahmawati',
      phone: '0812-3101-4402',
      pin: '1002'
    },
    {
      id: 'out-03',
      code: 'TG-03',
      name: 'TAHU GO! Depo Surabaya',
      address: 'Jl. Nginden Semolo No.90, Nginden Jangkungan, Kec. Sukolilo, Surabaya, Jawa Timur 60118',
      district: 'Kec. Sukolilo',
      zone: 'Surabaya Timur',
      pic: 'Dimas Kurniawan',
      phone: '0812-3101-4403',
      pin: '1003'
    },
    {
      id: 'out-04',
      code: 'TG-04',
      name: 'Tahu Go! Pucang Anom - Surabaya',
      address: 'Jl. Pucang Anom Tim. No.41, Kertajaya, Kec. Gubeng, Surabaya, Jawa Timur 60282',
      district: 'Kec. Gubeng',
      zone: 'Surabaya Tengah',
      pic: 'Nadia Kusuma',
      phone: '0812-3101-4404',
      pin: '1004'
    },
    {
      id: 'out-05',
      code: 'TG-05',
      name: 'Tahu Go! Kutisari',
      address: 'Jl. Kutisari Utara No.54, Kutisari, Kec. Tenggilis Mejoyo, Surabaya, Jawa Timur 60291',
      district: 'Kec. Tenggilis Mejoyo',
      zone: 'Surabaya Selatan',
      pic: 'Fajar Hidayat',
      phone: '0812-3101-4405',
      pin: '1005'
    },
    {
      id: 'out-06',
      code: 'TG-06',
      name: 'TAHU GO KLAMPIS',
      address: 'Jl. Klampis Harapan No.G-133, Klampis Ngasem, Kec. Sukolilo, Surabaya, Jawa Timur 60117',
      district: 'Kec. Sukolilo',
      zone: 'Surabaya Timur',
      pic: 'Bagus Santoso',
      phone: '0812-3101-4406',
      pin: '1006'
    },
    {
      id: 'out-07',
      code: 'TG-07',
      name: 'Tahu Go Ketintang',
      address: 'Jl. Ketintang No.87, Wonokromo, Kec. Wonokromo, Surabaya, Jawa Timur 60231',
      district: 'Kec. Wonokromo',
      zone: 'Surabaya Selatan',
      pic: 'Dewi Lestari',
      phone: '0812-3101-4407',
      pin: '1007'
    },
    {
      id: 'out-08',
      code: 'TG-08',
      name: 'TAHU GO! KEPUTIH',
      address: 'Jl. Keputih Tegal Timur No.67, Keputih, Kec. Sukolilo, Surabaya, Jawa Timur 60111',
      district: 'Kec. Sukolilo',
      zone: 'Surabaya Timur',
      pic: 'Arif Budiman',
      phone: '0812-3101-4408',
      pin: '1008'
    },
    {
      id: 'out-09',
      code: 'TG-09',
      name: 'Tahu Go Dinoyo Surabaya',
      address: 'Jl. Dinoyo No.92, Keputran, Kec. Tegalsari, Surabaya, Jawa Timur 60265',
      district: 'Kec. Tegalsari',
      zone: 'Surabaya Tengah',
      pic: 'Lina Marlina',
      phone: '0812-3101-4409',
      pin: '1009'
    },
    {
      id: 'out-10',
      code: 'TG-10',
      name: 'Tahu Go! Putro Agung Surabaya',
      address: 'Putro Agung Wetan No.26, Ploso, Kec. Tambaksari, Surabaya, Jawa Timur 60133',
      district: 'Kec. Tambaksari',
      zone: 'Surabaya Utara & Barat',
      pic: 'Eko Prasetyo',
      phone: '0812-3101-4410',
      pin: '1010'
    },
    {
      id: 'out-11',
      code: 'TG-11',
      name: 'Tahu Go Kodam Brawijaya',
      address: 'Jl. Brawijaya, Sawunggaling, Kec. Wonokromo, Surabaya, Jawa Timur 60242',
      district: 'Kec. Wonokromo',
      zone: 'Surabaya Selatan',
      pic: 'Hendra Wijaya',
      phone: '0812-3101-4411',
      pin: '1011'
    },
    {
      id: 'out-12',
      code: 'TG-12',
      name: 'Tahu Go! Tanjung Perak Surabaya',
      address: 'Jl. Perak Timur No.80 001, RT.001/RW.05, Perak Tim., Kec. Pabean Cantian, Surabaya, Jawa Timur 60164',
      district: 'Kec. Pabean Cantian',
      zone: 'Surabaya Utara & Barat',
      pic: 'Yusuf Mahendra',
      phone: '0812-3101-4412',
      pin: '1012'
    },
    {
      id: 'out-13',
      code: 'TG-13',
      name: 'Tahu GO! SMAN9 Sby',
      address: 'Jl. Bkr Pelajar No.34, Ketabang, Kec. Genteng, Surabaya, Jawa Timur 60272',
      district: 'Kec. Genteng',
      zone: 'Surabaya Tengah',
      pic: 'Putri Wulandari',
      phone: '0812-3101-4413',
      pin: '1013'
    },
    {
      id: 'out-14',
      code: 'TG-14',
      name: 'Tahu Go! Siwalankerto',
      address: 'Jl. Siwalankerto No.128, Siwalankerto, Kec. Wonocolo, Surabaya, Jawa Timur 60234',
      district: 'Kec. Wonocolo',
      zone: 'Surabaya Selatan',
      pic: 'Andi Saputra',
      phone: '0812-3101-4414',
      pin: '1014'
    },
    {
      id: 'out-15',
      code: 'TG-15',
      name: 'Tahu go! Kupang jaya',
      address: 'Jl. Kupang Jaya No.125, Sonokwijenan, Kec. Sukomanunggal, Surabaya, Jawa Timur 60189',
      district: 'Kec. Sukomanunggal',
      zone: 'Surabaya Utara & Barat',
      pic: 'Rina Anggraini',
      phone: '0812-3101-4415',
      pin: '1015'
    }
  ];

  var DEFAULT_PRODUCTS = [
    {
      id: 'prd-tahu',
      sku: 'BB-THU-01',
      name: 'Tahu Putih Mentah Segar',
      category: 'Bahan Segar',
      unit: 'Bak (100 pcs)',
      price: 42000,
      minStock: 25,
      shelfLifeDays: 2,
      expiryWarnDays: 1,
      description: 'Tahu putih kedelai murni potongan standar Tahu Go! — simpan dingin & keluarkan batch terdekat expired lebih dulu.'
    },
    {
      id: 'prd-tepung',
      sku: 'BB-TPG-02',
      name: 'Tepung Bumbu Krispi Tahu Go!',
      category: 'Bahan Kering',
      unit: 'Pack (2 kg)',
      price: 34000,
      minStock: 30,
      shelfLifeDays: 45,
      expiryWarnDays: 7,
      description: 'Racikan tepung krispi khusus waralaba Tahu Go! untuk tekstur renyah tahan lama.'
    },
    {
      id: 'prd-bumbu',
      sku: 'BB-BMB-03',
      name: 'Bumbu Tabur Pedas & Balado',
      category: 'Bumbu',
      unit: 'Pack (500 g)',
      price: 26000,
      minStock: 20,
      shelfLifeDays: 60,
      expiryWarnDays: 7,
      description: 'Campuran bumbu tabur gurih-pedas racikan standar PT. OTW Maju Bersama.'
    },
    {
      id: 'prd-minyak',
      sku: 'BB-MYK-04',
      name: 'Minyak Goreng Sawit Refill',
      category: 'Minyak',
      unit: 'Jerigen (5 L)',
      price: 88000,
      minStock: 18,
      shelfLifeDays: 180,
      expiryWarnDays: 14,
      description: 'Minyak goreng padat titik asap tinggi agar gorengan tidak cepat gosong.'
    },
    {
      id: 'prd-saus',
      sku: 'BB-SAS-05',
      name: 'Saus Sambal & Petis Sachet',
      category: 'Pelengkap',
      unit: 'Pack (100 pcs)',
      price: 28000,
      minStock: 20,
      shelfLifeDays: 30,
      expiryWarnDays: 5,
      description: 'Saus sambal pedas & petis khas Surabaya kemasan sachet higienis.'
    },
    {
      id: 'prd-cabai',
      sku: 'BB-CBI-06',
      name: 'Cabai Rawit Hijau Segar',
      category: 'Bahan Segar',
      unit: 'Kg',
      price: 46000,
      minStock: 15,
      shelfLifeDays: 3,
      expiryWarnDays: 1,
      description: 'Cabai rawit hijau sortir harian langsung dari petani pemasok Jawa Timur.'
    },
    {
      id: 'prd-box',
      sku: 'KM-BOX-07',
      name: 'Paper Box Kemasan Tahu Go!',
      category: 'Kemasan',
      unit: 'Pack (100 pcs)',
      price: 55000,
      minStock: 25,
      shelfLifeDays: 365,
      expiryWarnDays: 30,
      description: 'Kotak kertas food-grade tahan minyak dengan cetakan resmi Tahu Go!.'
    },
    {
      id: 'prd-plastik',
      sku: 'KM-PLS-08',
      name: 'Kantong Takeaway & Tusuk Bambu',
      category: 'Kemasan',
      unit: 'Pack (100 set)',
      price: 18000,
      minStock: 25,
      shelfLifeDays: 365,
      expiryWarnDays: 30,
      description: 'Paket kantong kresek HD + tusuk bambu steril untuk transaksi bungkus.'
    }
  ];

  function createInitialState(baseNow) {
    var now = baseNow ? new Date(baseNow.getTime()) : new Date();
    var dMinus2 = todayStr(-2, now);
    var dMinus1 = todayStr(-1, now);
    var dToday = todayStr(0, now);
    var dPlus1 = todayStr(1, now);
    var dPlus2 = todayStr(2, now);
    var dPlus3 = todayStr(3, now);
    var dPlus4 = todayStr(4, now);
    var dPlus20 = todayStr(20, now);
    var dPlus38 = todayStr(38, now);
    var dPlus52 = todayStr(52, now);
    var dPlus120 = todayStr(120, now);
    var dPlus280 = todayStr(280, now);

    var tag = pad2(now.getMonth() + 1) + pad2(now.getDate());
    var hour = now.getHours();

    // Ensure one pickup order is genuinely overdue and one is upcoming soon regardless of demo hour
    var overdueDate = hour >= 9 ? dToday : dMinus1;
    var overdueSlot = hour >= 9 ? 'pagi' : 'sore';
    var upcomingSlot = hour < 10 ? 'siang' : (hour < 14 ? 'sore' : 'sore');
    var upcomingDueIso = new Date(now.getTime() + 35 * 60000).toISOString();

    var warehouseBatches = [
      // Tahu Putih Mentah: 1 expired batch (for critical alarm demo), 1 near-expiry (+1d), 1 fresh (+2d)
      {
        id: 'wb-01',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-E0',
        qty: 4,
        reservedQty: 0,
        receivedDate: todayStr(-3, now),
        expiryDate: dMinus1,
        supplierNote: 'Sisa produksi pagi — lewat batas layak goreng',
        disposed: false
      },
      {
        id: 'wb-02',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-A1',
        qty: 28,
        reservedQty: 14,
        receivedDate: dMinus1,
        expiryDate: dPlus1,
        supplierNote: 'Pabrik Kedelai Rungkut — Batch Pagi',
        disposed: false
      },
      {
        id: 'wb-03',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-B2',
        qty: 42,
        reservedQty: 0,
        receivedDate: dToday,
        expiryDate: dPlus2,
        supplierNote: 'Pabrik Kedelai Rungkut — Batch Segar Hari Ini',
        disposed: false
      },

      // Tepung Krispi
      {
        id: 'wb-04',
        productId: 'prd-tepung',
        batchCode: 'TPG-' + tag + '-A1',
        qty: 24,
        reservedQty: 10,
        receivedDate: todayStr(-14, now),
        expiryDate: dPlus20,
        supplierNote: 'Gudang Utama PT. OTW Maju Bersama',
        disposed: false
      },
      {
        id: 'wb-05',
        productId: 'prd-tepung',
        batchCode: 'TPG-' + tag + '-B2',
        qty: 40,
        reservedQty: 0,
        receivedDate: todayStr(-3, now),
        expiryDate: dPlus38,
        supplierNote: 'Pengiriman Pabrik Sidoarjo',
        disposed: false
      },

      // Bumbu Tabur
      {
        id: 'wb-06',
        productId: 'prd-bumbu',
        batchCode: 'BMB-' + tag + '-A1',
        qty: 34,
        reservedQty: 6,
        receivedDate: todayStr(-10, now),
        expiryDate: dPlus52,
        supplierNote: 'Racikan Bumbu Sentral OTW',
        disposed: false
      },

      // Minyak Goreng
      {
        id: 'wb-07',
        productId: 'prd-minyak',
        batchCode: 'MYK-' + tag + '-A1',
        qty: 32,
        reservedQty: 6,
        receivedDate: todayStr(-12, now),
        expiryDate: dPlus120,
        supplierNote: 'Distributor Sawit Gresik',
        disposed: false
      },

      // Saus Sambal & Petis — LOW STOCK (available 12 <= minStock 20) + near-expiry batch
      {
        id: 'wb-08',
        productId: 'prd-saus',
        batchCode: 'SAS-' + tag + '-A1',
        qty: 16,
        reservedQty: 4,
        receivedDate: todayStr(-20, now),
        expiryDate: dPlus3,
        supplierNote: 'Batch lama — keluarkan lebih dulu',
        disposed: false
      },

      // Cabai Rawit Hijau — LOW STOCK (available 10 <= minStock 15) + near-expiry (+1d)
      {
        id: 'wb-09',
        productId: 'prd-cabai',
        batchCode: 'CBI-' + tag + '-A1',
        qty: 12,
        reservedQty: 2,
        receivedDate: dMinus1,
        expiryDate: dPlus1,
        supplierNote: 'Pasok Pasar Induk Osowilangun',
        disposed: false
      },

      // Kemasan Paper Box
      {
        id: 'wb-10',
        productId: 'prd-box',
        batchCode: 'BOX-' + tag + '-A1',
        qty: 55,
        reservedQty: 8,
        receivedDate: todayStr(-20, now),
        expiryDate: dPlus280,
        supplierNote: 'Percetakan Kemasan Margomulyo',
        disposed: false
      },

      // Plastik & Tusuk
      {
        id: 'wb-11',
        productId: 'prd-plastik',
        batchCode: 'PLS-' + tag + '-A1',
        qty: 48,
        reservedQty: 4,
        receivedDate: todayStr(-18, now),
        expiryDate: dPlus280,
        supplierNote: 'Supplier Kemasan Surabaya Barat',
        disposed: false
      }
    ];

    var orders = [
      // 1. Menunggu Konfirmasi — Tahu Go UPN (siap dikonfirmasi Admin saat demo)
      {
        id: 'ORD-2601',
        pickupCode: 'PKP-4101',
        outletId: 'out-01',
        status: 'menunggu',
        fulfillmentType: 'pickup',
        scheduleDate: dToday,
        slotId: upcomingSlot,
        routeZone: 'Surabaya Timur',
        note: 'Mohon tahu potongan rata, diambil staf outlet UPN.',
        createdAt: new Date(now.getTime() - 40 * 60000).toISOString(),
        updatedAt: new Date(now.getTime() - 40 * 60000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 8, unitPrice: 42000, allocations: [] },
          { productId: 'prd-tepung', qty: 5, unitPrice: 34000, allocations: [] },
          { productId: 'prd-box', qty: 3, unitPrice: 55000, allocations: [] }
        ],
        totalAmount: 8 * 42000 + 5 * 34000 + 3 * 55000
      },
      // 2. Menunggu Konfirmasi — Tahu Go! Pandugo
      {
        id: 'ORD-2602',
        pickupCode: 'DLV-4102',
        outletId: 'out-02',
        status: 'menunggu',
        fulfillmentType: 'delivery',
        scheduleDate: dPlus1,
        slotId: 'pagi',
        routeZone: 'Surabaya Timur',
        note: 'Antar ke gerobak Raya Pandugo sebelum buka jam 10.',
        createdAt: new Date(now.getTime() - 95 * 60000).toISOString(),
        updatedAt: new Date(now.getTime() - 95 * 60000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 6, unitPrice: 42000, allocations: [] },
          { productId: 'prd-minyak', qty: 2, unitPrice: 88000, allocations: [] },
          { productId: 'prd-cabai', qty: 3, unitPrice: 46000, allocations: [] }
        ],
        totalAmount: 6 * 42000 + 2 * 88000 + 3 * 46000
      },
      // 3. Diproses (Stok FEFO Direservasi) — TAHU GO! Depo Surabaya
      {
        id: 'ORD-2603',
        pickupCode: 'PKP-4103',
        outletId: 'out-03',
        status: 'diproses',
        fulfillmentType: 'pickup',
        scheduleDate: hour >= 15 ? dPlus1 : dToday,
        slotId: hour >= 15 ? 'pagi' : upcomingSlot,
        routeZone: 'Surabaya Timur',
        note: 'Reservasi stok rutin Depo Nginden.',
        createdAt: new Date(now.getTime() - 180 * 60000).toISOString(),
        updatedAt: new Date(now.getTime() - 120 * 60000).toISOString(),
        items: [
          {
            productId: 'prd-tahu',
            qty: 8,
            unitPrice: 42000,
            allocations: [{ batchId: 'wb-02', batchCode: 'THU-' + tag + '-A1', expiryDate: dPlus1, qty: 8 }]
          },
          {
            productId: 'prd-tepung',
            qty: 6,
            unitPrice: 34000,
            allocations: [{ batchId: 'wb-04', batchCode: 'TPG-' + tag + '-A1', expiryDate: dPlus20, qty: 6 }]
          },
          {
            productId: 'prd-minyak',
            qty: 4,
            unitPrice: 88000,
            allocations: [{ batchId: 'wb-07', batchCode: 'MYK-' + tag + '-A1', expiryDate: dPlus120, qty: 4 }]
          },
          {
            productId: 'prd-box',
            qty: 5,
            unitPrice: 55000,
            allocations: [{ batchId: 'wb-10', batchCode: 'BOX-' + tag + '-A1', expiryDate: dPlus280, qty: 5 }]
          }
        ],
        totalAmount: 8 * 42000 + 6 * 34000 + 4 * 88000 + 5 * 55000
      },
      // 4. Siap Diambil (Mendekati jadwal pickup — memicu alarm pengingat jadwal!) — Tahu Go UPN
      {
        id: 'ORD-2604',
        pickupCode: 'PKP-4104',
        outletId: 'out-01',
        status: 'siap',
        fulfillmentType: 'pickup',
        scheduleDate: dToday,
        slotId: upcomingSlot,
        dueAtIso: upcomingDueIso,
        routeZone: 'Surabaya Timur',
        note: 'Sudah disiapkan di rak dingin Depo Surabaya, siap serah terima.',
        createdAt: new Date(now.getTime() - 260 * 60000).toISOString(),
        updatedAt: new Date(now.getTime() - 50 * 60000).toISOString(),
        items: [
          {
            productId: 'prd-tahu',
            qty: 6,
            unitPrice: 42000,
            allocations: [{ batchId: 'wb-02', batchCode: 'THU-' + tag + '-A1', expiryDate: dPlus1, qty: 6 }]
          },
          {
            productId: 'prd-bumbu',
            qty: 4,
            unitPrice: 26000,
            allocations: [{ batchId: 'wb-06', batchCode: 'BMB-' + tag + '-A1', expiryDate: dPlus52, qty: 4 }]
          },
          {
            productId: 'prd-saus',
            qty: 4,
            unitPrice: 28000,
            allocations: [{ batchId: 'wb-08', batchCode: 'SAS-' + tag + '-A1', expiryDate: dPlus3, qty: 4 }]
          }
        ],
        totalAmount: 6 * 42000 + 4 * 26000 + 4 * 28000
      },
      // 5. Siap Diambil (TERLEWAT — memicu alarm kritis keterlambatan pengambilan!) — Tahu Go! Pucang Anom
      {
        id: 'ORD-2605',
        pickupCode: 'PKP-4105',
        outletId: 'out-04',
        status: 'siap',
        fulfillmentType: 'pickup',
        scheduleDate: overdueDate,
        slotId: overdueSlot,
        dueAtIso: new Date(now.getTime() - 55 * 60000).toISOString(),
        routeZone: 'Surabaya Tengah',
        note: 'Menunggu perwakilan outlet Pucang Anom mengambil di Depo.',
        createdAt: new Date(now.getTime() - 420 * 60000).toISOString(),
        updatedAt: new Date(now.getTime() - 200 * 60000).toISOString(),
        items: [
          {
            productId: 'prd-tepung',
            qty: 4,
            unitPrice: 34000,
            allocations: [{ batchId: 'wb-04', batchCode: 'TPG-' + tag + '-A1', expiryDate: dPlus20, qty: 4 }]
          },
          {
            productId: 'prd-bumbu',
            qty: 2,
            unitPrice: 26000,
            allocations: [{ batchId: 'wb-06', batchCode: 'BMB-' + tag + '-A1', expiryDate: dPlus52, qty: 2 }]
          },
          {
            productId: 'prd-minyak',
            qty: 2,
            unitPrice: 88000,
            allocations: [{ batchId: 'wb-07', batchCode: 'MYK-' + tag + '-A1', expiryDate: dPlus120, qty: 2 }]
          },
          {
            productId: 'prd-cabai',
            qty: 2,
            unitPrice: 46000,
            allocations: [{ batchId: 'wb-09', batchCode: 'CBI-' + tag + '-A1', expiryDate: dPlus1, qty: 2 }]
          },
          {
            productId: 'prd-box',
            qty: 3,
            unitPrice: 55000,
            allocations: [{ batchId: 'wb-10', batchCode: 'BOX-' + tag + '-A1', expiryDate: dPlus280, qty: 3 }]
          },
          {
            productId: 'prd-plastik',
            qty: 4,
            unitPrice: 18000,
            allocations: [{ batchId: 'wb-11', batchCode: 'PLS-' + tag + '-A1', expiryDate: dPlus280, qty: 4 }]
          }
        ],
        totalAmount: 4 * 34000 + 2 * 26000 + 2 * 88000 + 2 * 46000 + 3 * 55000 + 4 * 18000
      },
      // 6. Selesai — Tahu Go! Kutisari
      {
        id: 'ORD-2598',
        pickupCode: 'DLV-4098',
        outletId: 'out-05',
        status: 'selesai',
        fulfillmentType: 'delivery',
        scheduleDate: dMinus1,
        slotId: 'pagi',
        routeZone: 'Surabaya Selatan',
        note: 'Diterima langsung oleh Fajar (PIC Kutisari).',
        createdAt: new Date(now.getTime() - 28 * 3600000).toISOString(),
        updatedAt: new Date(now.getTime() - 22 * 3600000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 10, unitPrice: 42000, allocations: [{ batchId: 'wb-hist-1', batchCode: 'THU-HIST-01', expiryDate: dPlus1, qty: 10 }] },
          { productId: 'prd-tepung', qty: 6, unitPrice: 34000, allocations: [{ batchId: 'wb-hist-2', batchCode: 'TPG-HIST-01', expiryDate: dPlus38, qty: 6 }] },
          { productId: 'prd-minyak', qty: 3, unitPrice: 88000, allocations: [{ batchId: 'wb-hist-3', batchCode: 'MYK-HIST-01', expiryDate: dPlus120, qty: 3 }] }
        ],
        totalAmount: 10 * 42000 + 6 * 34000 + 3 * 88000
      },
      // 7. Selesai — Tahu Go Ketintang
      {
        id: 'ORD-2597',
        pickupCode: 'PKP-4097',
        outletId: 'out-07',
        status: 'selesai',
        fulfillmentType: 'pickup',
        scheduleDate: dMinus1,
        slotId: 'siang',
        routeZone: 'Surabaya Selatan',
        note: 'Pengambilan tepat waktu di Depo Nginden.',
        createdAt: new Date(now.getTime() - 32 * 3600000).toISOString(),
        updatedAt: new Date(now.getTime() - 25 * 3600000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 9, unitPrice: 42000, allocations: [{ batchId: 'wb-hist-4', batchCode: 'THU-HIST-02', expiryDate: dPlus1, qty: 9 }] },
          { productId: 'prd-bumbu', qty: 5, unitPrice: 26000, allocations: [{ batchId: 'wb-hist-5', batchCode: 'BMB-HIST-01', expiryDate: dPlus52, qty: 5 }] },
          { productId: 'prd-box', qty: 4, unitPrice: 55000, allocations: [{ batchId: 'wb-hist-6', batchCode: 'BOX-HIST-01', expiryDate: dPlus280, qty: 4 }] }
        ],
        totalAmount: 9 * 42000 + 5 * 26000 + 4 * 55000
      },
      // 8. Selesai — Tahu Go! Tanjung Perak Surabaya
      {
        id: 'ORD-2595',
        pickupCode: 'DLV-4095',
        outletId: 'out-12',
        status: 'selesai',
        fulfillmentType: 'delivery',
        scheduleDate: dMinus2,
        slotId: 'sore',
        routeZone: 'Surabaya Utara & Barat',
        note: 'Dikirim Armada Box-03 ke Jl. Perak Timur.',
        createdAt: new Date(now.getTime() - 52 * 3600000).toISOString(),
        updatedAt: new Date(now.getTime() - 46 * 3600000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 12, unitPrice: 42000, allocations: [{ batchId: 'wb-hist-7', batchCode: 'THU-HIST-03', expiryDate: dToday, qty: 12 }] },
          { productId: 'prd-tepung', qty: 8, unitPrice: 34000, allocations: [{ batchId: 'wb-hist-8', batchCode: 'TPG-HIST-02', expiryDate: dPlus38, qty: 8 }] },
          { productId: 'prd-saus', qty: 6, unitPrice: 28000, allocations: [{ batchId: 'wb-hist-9', batchCode: 'SAS-HIST-01', expiryDate: dPlus20, qty: 6 }] },
          { productId: 'prd-plastik', qty: 6, unitPrice: 18000, allocations: [{ batchId: 'wb-hist-10', batchCode: 'PLS-HIST-01', expiryDate: dPlus280, qty: 6 }] }
        ],
        totalAmount: 12 * 42000 + 8 * 34000 + 6 * 28000 + 6 * 18000
      },
      // 9. Dibatalkan (contoh pengembalian stok) — TAHU GO KLAMPIS
      {
        id: 'ORD-2594',
        pickupCode: 'PKP-4094',
        outletId: 'out-06',
        status: 'dibatalkan',
        fulfillmentType: 'pickup',
        scheduleDate: dMinus1,
        slotId: 'sore',
        routeZone: 'Surabaya Timur',
        note: 'Dibatalkan mitra karena gerobak libur pemeliharaan (reservasi dikembalikan).',
        cancelReason: 'Outlet libur pemeliharaan harian',
        createdAt: new Date(now.getTime() - 35 * 3600000).toISOString(),
        updatedAt: new Date(now.getTime() - 33 * 3600000).toISOString(),
        items: [
          { productId: 'prd-tahu', qty: 5, unitPrice: 42000, allocations: [] }
        ],
        totalAmount: 5 * 42000
      }
    ];

    // Pre-populated Reseller outlet batches (so Reseller portal immediately demonstrates FEFO & Expired alarms!)
    var outletBatches = [
      {
        id: 'ob-01',
        outletId: 'out-01',
        productId: 'prd-tahu',
        batchCode: 'THU-UPN-01',
        qty: 3,
        expiryDate: dToday,
        receivedAt: dMinus2,
        orderId: 'ORD-2590',
        status: 'aktif'
      },
      {
        id: 'ob-02',
        outletId: 'out-01',
        productId: 'prd-cabai',
        batchCode: 'CBI-UPN-02',
        qty: 2,
        expiryDate: dPlus1,
        receivedAt: dMinus1,
        orderId: 'ORD-2590',
        status: 'aktif'
      },
      {
        id: 'ob-03',
        outletId: 'out-01',
        productId: 'prd-tepung',
        batchCode: 'TPG-UPN-03',
        qty: 7,
        expiryDate: dPlus20,
        receivedAt: todayStr(-6, now),
        orderId: 'ORD-2584',
        status: 'aktif'
      },
      {
        id: 'ob-04',
        outletId: 'out-02',
        productId: 'prd-tahu',
        batchCode: 'THU-PDG-01',
        qty: 2,
        expiryDate: dMinus1,
        receivedAt: todayStr(-3, now),
        orderId: 'ORD-2588',
        status: 'aktif'
      },
      {
        id: 'ob-05',
        outletId: 'out-02',
        productId: 'prd-minyak',
        batchCode: 'MYK-PDG-02',
        qty: 3,
        expiryDate: dPlus120,
        receivedAt: todayStr(-5, now),
        orderId: 'ORD-2588',
        status: 'aktif'
      },
      {
        id: 'ob-06',
        outletId: 'out-05',
        productId: 'prd-tahu',
        batchCode: 'THU-HIST-01',
        qty: 6,
        expiryDate: dPlus1,
        receivedAt: dMinus1,
        orderId: 'ORD-2598',
        status: 'aktif'
      },
      {
        id: 'ob-07',
        outletId: 'out-05',
        productId: 'prd-tepung',
        batchCode: 'TPG-HIST-01',
        qty: 5,
        expiryDate: dPlus38,
        receivedAt: dMinus1,
        orderId: 'ORD-2598',
        status: 'aktif'
      },
      {
        id: 'ob-08',
        outletId: 'out-07',
        productId: 'prd-tahu',
        batchCode: 'THU-HIST-02',
        qty: 5,
        expiryDate: dPlus1,
        receivedAt: dMinus1,
        orderId: 'ORD-2597',
        status: 'aktif'
      },
      {
        id: 'ob-09',
        outletId: 'out-12',
        productId: 'prd-tahu',
        batchCode: 'THU-HIST-03',
        qty: 4,
        expiryDate: dToday,
        receivedAt: dMinus2,
        orderId: 'ORD-2595',
        status: 'aktif'
      }
    ];

    var stockLogs = [
      {
        id: 'log-01',
        timestamp: new Date(now.getTime() - 360 * 60000).toISOString(),
        type: 'masuk',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-B2',
        qty: 42,
        actor: 'Petugas Gudang (Pak Eko)',
        note: 'Penerimaan pagi dari Pabrik Kedelai Rungkut (Exp ' + dPlus2 + ')'
      },
      {
        id: 'log-02',
        timestamp: new Date(now.getTime() - 120 * 60000).toISOString(),
        type: 'reservasi',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-A1',
        qty: 8,
        actor: 'Admin OTW',
        note: 'Stok dikunci untuk pesanan ORD-2603 (TAHU GO! Depo Surabaya)'
      },
      {
        id: 'log-03',
        timestamp: new Date(now.getTime() - 200 * 60000).toISOString(),
        type: 'reservasi',
        productId: 'prd-cabai',
        batchCode: 'CBI-' + tag + '-A1',
        qty: 2,
        actor: 'Admin OTW',
        note: 'Stok dikunci untuk pesanan ORD-2605 (Tahu Go! Pucang Anom)'
      },
      {
        id: 'log-04',
        timestamp: new Date(now.getTime() - 33 * 3600000).toISOString(),
        type: 'rilis_batal',
        productId: 'prd-tahu',
        batchCode: 'THU-' + tag + '-A1',
        qty: 5,
        actor: 'Admin OTW',
        note: 'Pengembalian stok dari pembatalan ORD-2594 (TAHU GO KLAMPIS)'
      },
      {
        id: 'log-05',
        timestamp: new Date(now.getTime() - 22 * 3600000).toISOString(),
        type: 'keluar',
        productId: 'prd-tahu',
        batchCode: 'THU-HIST-01',
        qty: 10,
        actor: 'Petugas Gudang',
        note: 'Serah terima pesanan ORD-2598 ke Tahu Go! Kutisari'
      }
    ];

    return {
      version: 2,
      session: null,
      outlets: JSON.parse(JSON.stringify(OUTLETS)),
      products: JSON.parse(JSON.stringify(DEFAULT_PRODUCTS)),
      warehouseBatches: warehouseBatches,
      outletBatches: outletBatches,
      orders: orders,
      stockLogs: stockLogs,
      alarmSettings: {
        distributor: {
          expiryWarnDays: 2,
          scheduleLeadMinutes: 60
        },
        outlets: {},
        soundPrefs: {}
      },
      alarmState: {
        snoozedUntil: {},
        acknowledgedIds: []
      }
    };
  }

  OTW.SEED = {
    DISTRIBUTOR_ACCOUNTS: DISTRIBUTOR_ACCOUNTS,
    PICKUP_SLOTS: PICKUP_SLOTS,
    DELIVERY_ROUTES: DELIVERY_ROUTES,
    OUTLETS: OUTLETS,
    DEFAULT_PRODUCTS: DEFAULT_PRODUCTS,
    createInitialState: createInitialState
  };
})(typeof window !== 'undefined' ? window : globalThis);
