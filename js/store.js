/* ==========================================================================
   OTW Supply — Persistent LocalStorage Store & FEFO Supply Chain Engine
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};
  var STORAGE_KEY = 'otw_supply_state_v1';

  var _state = null;
  var _listeners = [];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function hasStorage() {
    try {
      return typeof global.localStorage !== 'undefined' && global.localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  function persist() {
    if (!hasStorage() || !_state) return;
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(_state));
    } catch (e) {
      // Ignore quota issues in private browsing
    }
  }

  function notify() {
    for (var i = 0; i < _listeners.length; i++) {
      try {
        _listeners[i](_state);
      } catch (e) {
        if (global.console && global.console.error) {
          global.console.error('OTW store listener error:', e);
        }
      }
    }
  }

  function init(baseNow) {
    if (hasStorage()) {
      try {
        var raw = global.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && parsed.version === 2 && Array.isArray(parsed.outlets) && Array.isArray(parsed.products)) {
            _state = parsed;
            return _state;
          }
        }
      } catch (e) {
        // Fall through to fresh seed
      }
    }
    _state = OTW.SEED.createInitialState(baseNow);
    persist();
    return _state;
  }

  function getState() {
    if (!_state) init();
    return _state;
  }

  function subscribe(fn) {
    _listeners.push(fn);
    return function () {
      _listeners = _listeners.filter(function (item) { return item !== fn; });
    };
  }

  function resetDemoData(keepSession, baseNow) {
    if (keepSession && _state && _state.session) {
      var guard = checkGuard(['demo:reset'], 'Akses ditolak: reset data simulasi di dalam portal hanya untuk Admin Operasional.');
      if (guard) return guard;
    }
    var prevSession = keepSession && _state ? clone(_state.session) : null;
    _state = OTW.SEED.createInitialState(baseNow);
    if (prevSession) {
      _state.session = prevSession;
    }
    persist();
    notify();
    return _state;
  }

  // ---------- Verified Authentication & Role-Based Access Control (RBAC) ----------
  var ROLE_PERMISSIONS = {
    mitra: [
      'order:create',
      'order:cancel_own',
      'order:complete_own',
      'order:reschedule_own',
      'outlet:stock_manage',
      'alarm:configure'
    ],
    admin: [
      'order:confirm',
      'order:cancel_any',
      'order:reschedule_any',
      'product:manage',
      'outlets:view',
      'report:view',
      'report:export',
      'alarm:configure',
      'demo:reset'
    ],
    gudang: [
      'order:ready',
      'order:complete_dist',
      'order:reschedule_any',
      'inventory:mutate',
      'alarm:configure'
    ],
    manajemen: [
      'outlets:view',
      'report:view',
      'report:export'
    ]
  };

  function getActiveSubRole(session) {
    var ses = session !== undefined ? session : getState().session;
    if (!ses) return null;
    return ses.role === 'reseller' ? 'mitra' : ses.subRole;
  }

  function can(permission) {
    var sr = getActiveSubRole();
    if (!sr) return false;
    var list = ROLE_PERMISSIONS[sr] || [];
    return list.indexOf(permission) >= 0;
  }

  function checkGuard(allowedPermissions, errorMessage) {
    var s = getState();
    // Enforce strictly whenever a user session is active
    if (!s.session) return null;
    for (var i = 0; i < allowedPermissions.length; i++) {
      if (can(allowedPermissions[i])) return null;
    }
    return { ok: false, error: errorMessage || 'Akses ditolak: peran akun Anda tidak memiliki izin untuk tindakan ini.' };
  }

  function loginResellerWithPin(outletIdOrCode, pin) {
    var s = getState();
    var q = String(outletIdOrCode || '').trim().toLowerCase();
    var found = s.outlets.find(function (o) {
      return o.id.toLowerCase() === q || o.code.toLowerCase() === q;
    });
    if (!found) {
      return { ok: false, error: 'Outlet mitra tidak ditemukan. Pilih outlet atau masukkan kode TG-01 s.d. TG-15.' };
    }
    var enteredPin = String(pin || '').trim();
    if (!enteredPin) {
      return { ok: false, error: 'PIN outlet wajib diisi.' };
    }
    if (enteredPin !== found.pin) {
      return { ok: false, error: 'PIN untuk ' + found.name + ' tidak sesuai. Periksa kembali PIN outlet Anda.' };
    }
    s.session = {
      role: 'reseller',
      subRole: 'mitra',
      outletId: found.id,
      userName: found.pic,
      userTitle: 'PIC ' + found.name,
      email: found.code.toLowerCase() + '@tahugo-sby.id',
      loggedInAt: new Date().toISOString()
    };
    persist();
    notify();
    return { ok: true, outlet: found };
  }

  function loginDistributorWithCredentials(email, password) {
    var s = getState();
    var em = String(email || '').trim().toLowerCase();
    var pw = String(password || '').trim();
    if (!em || !pw) {
      return { ok: false, error: 'Email dan kata sandi wajib diisi.' };
    }
    var acct = OTW.SEED.DISTRIBUTOR_ACCOUNTS.find(function (a) {
      return a.email.toLowerCase() === em && a.password === pw;
    });
    if (!acct) {
      return { ok: false, error: 'Email atau kata sandi PT. OTW Maju Bersama tidak sesuai.' };
    }
    s.session = {
      role: 'distributor',
      subRole: acct.subRole,
      outletId: null,
      userName: acct.name,
      userTitle: acct.title,
      email: acct.email,
      loggedInAt: new Date().toISOString()
    };
    persist();
    notify();
    return { ok: true, account: acct };
  }

  function logout() {
    var s = getState();
    s.session = null;
    persist();
    notify();
  }

  // ---------- Query Helpers ----------
  function getProductById(productId) {
    return getState().products.find(function (p) { return p.id === productId; }) || null;
  }

  function getOutletById(outletId) {
    return getState().outlets.find(function (o) { return o.id === outletId; }) || null;
  }

  function getSlotById(slotId) {
    return OTW.SEED.PICKUP_SLOTS.find(function (sl) { return sl.id === slotId; }) || OTW.SEED.PICKUP_SLOTS[0];
  }

  function getRouteByZone(zone) {
    return OTW.SEED.DELIVERY_ROUTES.find(function (r) { return r.zone === zone; }) || OTW.SEED.DELIVERY_ROUTES[0];
  }

  function getProductStockSummary(productId, baseNow) {
    var s = getState();
    var product = getProductById(productId);
    var batches = s.warehouseBatches.filter(function (b) {
      return b.productId === productId && !b.disposed && b.qty > 0;
    });

    var activeBatches = [];
    var expiredBatches = [];
    var physical = 0;
    var reserved = 0;
    var expiredQty = 0;

    batches.forEach(function (b) {
      var dLeft = OTW.utils.daysUntil(b.expiryDate, baseNow);
      var freeQty = Math.max(0, b.qty - (b.reservedQty || 0));
      var enriched = Object.assign({}, b, { daysLeft: dLeft, freeQty: freeQty });
      if (dLeft < 0) {
        expiredBatches.push(enriched);
        expiredQty += b.qty;
      } else {
        activeBatches.push(enriched);
        physical += b.qty;
        reserved += (b.reservedQty || 0);
      }
    });

    // Sort active batches strictly by FEFO (earliest expiry first)
    activeBatches.sort(function (a, b) {
      return a.expiryDate.localeCompare(b.expiryDate);
    });

    var available = Math.max(0, physical - reserved);
    var minStock = product ? product.minStock : 10;
    var status = available <= 0 ? 'habis' : (available <= minStock ? 'menipis' : 'aman');
    var nearestExpiry = activeBatches.length ? activeBatches[0].expiryDate : null;
    var nearestDaysLeft = activeBatches.length ? activeBatches[0].daysLeft : null;

    return {
      productId: productId,
      physical: physical,
      reserved: reserved,
      available: available,
      expiredQty: expiredQty,
      nearestExpiry: nearestExpiry,
      nearestDaysLeft: nearestDaysLeft,
      activeBatches: activeBatches,
      expiredBatches: expiredBatches,
      status: status
    };
  }

  function getSlotUsage(dateStr, slotId, excludeOrderId) {
    var s = getState();
    var slot = getSlotById(slotId);
    var matched = s.orders.filter(function (o) {
      if (excludeOrderId && o.id === excludeOrderId) return false;
      return o.fulfillmentType === 'pickup' &&
        o.scheduleDate === dateStr &&
        o.slotId === slotId &&
        o.status !== 'dibatalkan';
    });
    return {
      slot: slot,
      used: matched.length,
      max: slot.maxOutlets,
      remaining: Math.max(0, slot.maxOutlets - matched.length),
      orders: matched
    };
  }

  function addLog(entry) {
    var s = getState();
    s.stockLogs.unshift({
      id: OTW.utils.uid('LOG'),
      timestamp: new Date().toISOString(),
      type: entry.type,
      productId: entry.productId,
      batchCode: entry.batchCode || '-',
      qty: Number(entry.qty) || 0,
      actor: entry.actor || 'Sistem OTW',
      note: entry.note || ''
    });
  }

  // ---------- Order Lifecycle (Strict PDF Section 7.2 Workflow + FEFO + RBAC) ----------
  function createOrder(payload, baseNow) {
    var guard = checkGuard(['order:create'], 'Hanya akun Mitra Reseller Tahu Go! yang dapat membuat pesanan bahan baku.');
    if (guard) return guard;
    var s = getState();
    if (s.session && s.session.role === 'reseller' && payload.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: Anda hanya dapat membuat pesanan untuk outlet Anda sendiri.' };
    }
    var outlet = getOutletById(payload.outletId);
    if (!outlet) return { ok: false, error: 'Outlet mitra tidak valid.' };

    var items = Array.isArray(payload.items) ? payload.items.filter(function (it) { return Number(it.qty) > 0; }) : [];
    if (!items.length) return { ok: false, error: 'Pilih minimal 1 bahan baku sebelum mengirim pesanan.' };

    var fulfillmentType = payload.fulfillmentType === 'delivery' ? 'delivery' : 'pickup';
    var scheduleDate = payload.scheduleDate || OTW.utils.todayStr(0, baseNow);
    var slotId = payload.slotId || 'pagi';

    if (OTW.utils.daysUntil(scheduleDate, baseNow) < 0) {
      return { ok: false, error: 'Tanggal jadwal pengambilan/pengiriman tidak boleh di masa lalu.' };
    }

    if (fulfillmentType === 'pickup') {
      var usage = getSlotUsage(scheduleDate, slotId);
      if (usage.remaining <= 0) {
        return { ok: false, error: 'Kuota ' + usage.slot.label + ' pada ' + OTW.utils.formatDate(scheduleDate) + ' sudah penuh (' + usage.max + '/' + usage.max + ' outlet). Silakan pilih sesi lain.' };
      }
    }

    // Validate stock availability before accepting order
    var normalizedItems = [];
    var totalAmount = 0;

    for (var i = 0; i < items.length; i++) {
      var req = items[i];
      var qty = Math.floor(Number(req.qty));
      var product = getProductById(req.productId);
      if (!product) return { ok: false, error: 'Produk tidak ditemukan di katalog.' };
      if (!qty || qty <= 0) return { ok: false, error: 'Jumlah pesanan untuk ' + product.name + ' harus lebih dari 0.' };

      var summary = getProductStockSummary(product.id, baseNow);
      if (qty > summary.available) {
        return {
          ok: false,
          error: 'Stok ' + product.name + ' tidak mencukupi (diminta ' + qty + ', tersedia ' + summary.available + ' ' + product.unit + '). Silakan ubah jumlah pesanan.'
        };
      }

      normalizedItems.push({
        productId: product.id,
        qty: qty,
        unitPrice: product.price,
        allocations: []
      });
      totalAmount += qty * product.price;
    }

    var seq = 2606 + s.orders.length;
    var orderId = 'ORD-' + seq;
    var codePrefix = fulfillmentType === 'pickup' ? 'PKP-' : 'DLV-';
    var pickupCode = codePrefix + Math.floor(1000 + Math.random() * 9000);
    var nowIso = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();

    var order = {
      id: orderId,
      pickupCode: pickupCode,
      outletId: outlet.id,
      status: 'menunggu',
      fulfillmentType: fulfillmentType,
      scheduleDate: scheduleDate,
      slotId: slotId,
      routeZone: outlet.zone,
      note: (payload.note || '').trim(),
      createdAt: nowIso,
      updatedAt: nowIso,
      items: normalizedItems,
      totalAmount: totalAmount
    };

    s.orders.unshift(order);
    persist();
    notify();
    return { ok: true, order: order };
  }

  function confirmOrder(orderId, actorLabel, baseNow) {
    var guard = checkGuard(['order:confirm'], 'Akses ditolak: konfirmasi & reservasi stok FEFO hanya dapat dilakukan oleh Admin Operasional.');
    if (guard) return guard;
    var s = getState();
    var order = s.orders.find(function (o) { return o.id === orderId; });
    if (!order) return { ok: false, error: 'Pesanan tidak ditemukan.' };
    if (order.status !== 'menunggu') {
      return { ok: false, error: 'Hanya pesanan berstatus Menunggu Konfirmasi yang dapat dikonfirmasi.' };
    }

    // Re-validate ALL items atomically BEFORE mutating any batch (Review Focus #1 & #2)
    var plannedAllocations = [];
    for (var i = 0; i < order.items.length; i++) {
      var item = order.items[i];
      var product = getProductById(item.productId);
      var summary = getProductStockSummary(item.productId, baseNow);

      if (item.qty > summary.available) {
        return {
          ok: false,
          error: 'Gagal konfirmasi: stok ' + (product ? product.name : item.productId) + ' tersisa ' + summary.available + ' (dibutuhkan ' + item.qty + '). Segera restok atau ubah pesanan.'
        };
      }

      // Compute FEFO allocation across non-expired active batches
      var remainingToAllocate = item.qty;
      var itemAllocs = [];
      for (var j = 0; j < summary.activeBatches.length && remainingToAllocate > 0; j++) {
        var b = summary.activeBatches[j];
        if (b.freeQty <= 0) continue;
        var take = Math.min(remainingToAllocate, b.freeQty);
        itemAllocs.push({
          batchId: b.id,
          batchCode: b.batchCode,
          expiryDate: b.expiryDate,
          qty: take
        });
        remainingToAllocate -= take;
      }

      if (remainingToAllocate > 0) {
        return {
          ok: false,
          error: 'Gagal alokasi batch FEFO untuk ' + (product ? product.name : item.productId) + '.'
        };
      }
      plannedAllocations.push({ itemIndex: i, allocations: itemAllocs });
    }

    // Commit reservations atomically
    var outlet = getOutletById(order.outletId);
    plannedAllocations.forEach(function (plan) {
      var item = order.items[plan.itemIndex];
      item.allocations = plan.allocations;
      plan.allocations.forEach(function (alloc) {
        var batch = s.warehouseBatches.find(function (wb) { return wb.id === alloc.batchId; });
        if (batch) {
          batch.reservedQty = (batch.reservedQty || 0) + alloc.qty;
          addLog({
            type: 'reservasi',
            productId: item.productId,
            batchCode: alloc.batchCode,
            qty: alloc.qty,
            actor: actorLabel || 'Admin OTW',
            note: 'Reservasi FEFO pesanan ' + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')'
          });
        }
      });
    });

    order.status = 'diproses';
    order.updatedAt = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();
    persist();
    notify();
    return { ok: true, order: order };
  }

  function advanceOrderReady(orderId, actorLabel, baseNow) {
    var guard = checkGuard(['order:ready'], 'Akses ditolak: penyiapan barang & status Siap Diambil/Dikirim hanya wewenang Petugas Gudang.');
    if (guard) return guard;
    var s = getState();
    var order = s.orders.find(function (o) { return o.id === orderId; });
    if (!order) return { ok: false, error: 'Pesanan tidak ditemukan.' };
    if (order.status !== 'diproses') {
      return { ok: false, error: 'Pesanan harus berstatus Diproses sebelum ditandai Siap Diambil / Dikirim.' };
    }
    order.status = 'siap';
    order.updatedAt = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();
    persist();
    notify();
    return { ok: true, order: order };
  }

  function completeOrder(orderId, actorLabel, baseNow) {
    var guard = checkGuard(['order:complete_dist', 'order:complete_own'], 'Akses ditolak: serah terima pesanan hanya dapat dikonfirmasi oleh Petugas Gudang atau Mitra pemesan.');
    if (guard) return guard;
    var s = getState();
    var order = s.orders.find(function (o) { return o.id === orderId; });
    if (!order) return { ok: false, error: 'Pesanan tidak ditemukan.' };
    if (s.session && s.session.role === 'reseller' && order.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: pesanan ini milik outlet mitra lain.' };
    }
    if (order.status !== 'siap') {
      return { ok: false, error: 'Pesanan hanya bisa diselesaikan dari status Siap Diambil / Dikirim.' };
    }

    var outlet = getOutletById(order.outletId);
    var today = OTW.utils.todayStr(0, baseNow);

    order.items.forEach(function (item) {
      var allocs = Array.isArray(item.allocations) ? item.allocations : [];
      allocs.forEach(function (alloc) {
        var wb = s.warehouseBatches.find(function (b) { return b.id === alloc.batchId; });
        if (wb) {
          wb.qty = Math.max(0, wb.qty - alloc.qty);
          wb.reservedQty = Math.max(0, (wb.reservedQty || 0) - alloc.qty);
        }
        addLog({
          type: 'keluar',
          productId: item.productId,
          batchCode: alloc.batchCode,
          qty: alloc.qty,
          actor: actorLabel || 'Petugas Gudang',
          note: 'Serah terima ' + order.id + ' ke ' + (outlet ? outlet.name : order.outletId)
        });

        // Push received batch into Reseller outlet expiry tracker!
        s.outletBatches.unshift({
          id: OTW.utils.uid('OB'),
          outletId: order.outletId,
          productId: item.productId,
          batchCode: alloc.batchCode,
          qty: alloc.qty,
          expiryDate: alloc.expiryDate,
          receivedAt: today,
          orderId: order.id,
          status: 'aktif'
        });
      });
    });

    order.status = 'selesai';
    order.completedAt = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();
    order.updatedAt = order.completedAt;
    persist();
    notify();
    return { ok: true, order: order };
  }

  function cancelOrder(orderId, reason, actorLabel, baseNow) {
    var guard = checkGuard(['order:cancel_any', 'order:cancel_own'], 'Akses ditolak: hanya Admin Operasional atau Mitra pemesan yang dapat membatalkan pesanan.');
    if (guard) return guard;
    var s = getState();
    var order = s.orders.find(function (o) { return o.id === orderId; });
    if (!order) return { ok: false, error: 'Pesanan tidak ditemukan.' };
    if (s.session && s.session.role === 'reseller' && order.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: Anda tidak dapat membatalkan pesanan milik outlet lain.' };
    }
    if (order.status !== 'menunggu' && order.status !== 'diproses') {
      return {
        ok: false,
        error: 'Pesanan yang sudah dikirim/siap serah terima atau selesai tidak dapat dibatalkan.'
      };
    }

    var outlet = getOutletById(order.outletId);
    if (order.status === 'diproses') {
      order.items.forEach(function (item) {
        (item.allocations || []).forEach(function (alloc) {
          var wb = s.warehouseBatches.find(function (b) { return b.id === alloc.batchId; });
          if (wb) {
            wb.reservedQty = Math.max(0, (wb.reservedQty || 0) - alloc.qty);
          }
          addLog({
            type: 'rilis_batal',
            productId: item.productId,
            batchCode: alloc.batchCode,
            qty: alloc.qty,
            actor: actorLabel || 'Admin OTW',
            note: 'Rilis reservasi dari pembatalan ' + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')'
          });
        });
        item.allocations = [];
      });
    }

    order.status = 'dibatalkan';
    order.cancelReason = (reason || 'Dibatalkan sebelum pengiriman').trim();
    order.updatedAt = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();
    persist();
    notify();
    return { ok: true, order: order };
  }

  function rescheduleOrder(orderId, payload, baseNow) {
    var guard = checkGuard(['order:reschedule_any', 'order:reschedule_own'], 'Akses ditolak: peran Anda tidak dapat mengubah jadwal pesanan.');
    if (guard) return guard;
    var s = getState();
    var order = s.orders.find(function (o) { return o.id === orderId; });
    if (!order) return { ok: false, error: 'Pesanan tidak ditemukan.' };
    if (s.session && s.session.role === 'reseller' && order.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: Anda tidak dapat mengubah jadwal outlet lain.' };
    }
    if (order.status === 'selesai' || order.status === 'dibatalkan') {
      return { ok: false, error: 'Jadwal pesanan yang sudah selesai atau dibatalkan tidak bisa diubah.' };
    }

    var newType = payload.fulfillmentType === 'delivery' ? 'delivery' : 'pickup';
    var newDate = payload.scheduleDate || order.scheduleDate;
    var newSlot = payload.slotId || order.slotId;

    if (OTW.utils.daysUntil(newDate, baseNow) < 0) {
      return { ok: false, error: 'Tanggal jadwal baru tidak boleh di masa lalu.' };
    }

    if (newType === 'pickup') {
      var usage = getSlotUsage(newDate, newSlot, order.id);
      if (usage.remaining <= 0) {
        return { ok: false, error: 'Kuota ' + usage.slot.label + ' pada ' + OTW.utils.formatDate(newDate) + ' sudah penuh.' };
      }
    }

    order.fulfillmentType = newType;
    order.scheduleDate = newDate;
    order.slotId = newSlot;
    delete order.dueAtIso;
    order.updatedAt = (baseNow ? new Date(baseNow.getTime()) : new Date()).toISOString();
    persist();
    notify();
    return { ok: true, order: order };
  }

  // ---------- Inventory & Product Management ----------
  function addWarehouseBatch(payload, actorLabel, baseNow) {
    var guard = checkGuard(['inventory:mutate'], 'Akses ditolak: pencatatan barang masuk gudang hanya wewenang Petugas Gudang.');
    if (guard) return guard;
    var s = getState();
    var product = getProductById(payload.productId);
    if (!product) return { ok: false, error: 'Produk tidak ditemukan.' };
    var qty = Math.floor(Number(payload.qty));
    if (!qty || qty <= 0) return { ok: false, error: 'Jumlah barang masuk harus lebih dari 0.' };
    if (!payload.expiryDate) return { ok: false, error: 'Tanggal kedaluwarsa (expired) wajib diisi.' };

    var code = (payload.batchCode || '').trim().toUpperCase();
    if (!code) {
      var prefix = product.sku.split('-')[1] || 'BCH';
      var dt = baseNow ? new Date(baseNow.getTime()) : new Date();
      code = prefix + '-' + OTW.utils.pad2(dt.getMonth() + 1) + OTW.utils.pad2(dt.getDate()) + '-' + Math.floor(10 + Math.random() * 89);
    }

    var batch = {
      id: OTW.utils.uid('WB'),
      productId: product.id,
      batchCode: code,
      qty: qty,
      reservedQty: 0,
      receivedDate: OTW.utils.todayStr(0, baseNow),
      expiryDate: payload.expiryDate,
      supplierNote: (payload.supplierNote || 'Penerimaan gudang PT. OTW Maju Bersama').trim(),
      disposed: false
    };

    s.warehouseBatches.push(batch);
    addLog({
      type: 'masuk',
      productId: product.id,
      batchCode: batch.batchCode,
      qty: qty,
      actor: actorLabel || 'Petugas Gudang',
      note: batch.supplierNote + ' (Exp ' + batch.expiryDate + ')'
    });

    persist();
    notify();
    return { ok: true, batch: batch };
  }

  function disposeWarehouseBatch(batchId, reason, actorLabel) {
    var guard = checkGuard(['inventory:mutate'], 'Akses ditolak: pemusnahan batch kadaluwarsa hanya wewenang Petugas Gudang.');
    if (guard) return guard;
    var s = getState();
    var batch = s.warehouseBatches.find(function (b) { return b.id === batchId; });
    if (!batch || batch.disposed) return { ok: false, error: 'Batch tidak ditemukan atau sudah dimusnahkan.' };
    var freeQty = Math.max(0, batch.qty - (batch.reservedQty || 0));
    if (freeQty <= 0) {
      return { ok: false, error: 'Batch sedang direservasi penuh untuk pesanan aktif.' };
    }

    batch.qty -= freeQty;
    if (batch.qty <= 0) {
      batch.disposed = true;
    }

    addLog({
      type: 'musnah_expired',
      productId: batch.productId,
      batchCode: batch.batchCode,
      qty: freeQty,
      actor: actorLabel || 'Petugas Gudang',
      note: (reason || 'Pemusnahan batch kedaluwarsa / tidak layak edar').trim()
    });

    persist();
    notify();
    return { ok: true, disposedQty: freeQty };
  }

  function recordManualStockOut(batchId, qty, reason, actorLabel) {
    var guard = checkGuard(['inventory:mutate'], 'Akses ditolak: pengeluaran stok manual hanya wewenang Petugas Gudang.');
    if (guard) return guard;
    var s = getState();
    var batch = s.warehouseBatches.find(function (b) { return b.id === batchId; });
    if (!batch || batch.disposed) return { ok: false, error: 'Batch tidak ditemukan.' };
    var n = Math.floor(Number(qty));
    var freeQty = Math.max(0, batch.qty - (batch.reservedQty || 0));
    if (!n || n <= 0 || n > freeQty) {
      return { ok: false, error: 'Jumlah keluar harus antara 1 sampai ' + freeQty + ' (stok bebas non-reservasi).' };
    }
    batch.qty -= n;
    if (batch.qty <= 0 && (batch.reservedQty || 0) <= 0) {
      batch.disposed = true;
    }
    addLog({
      type: 'keluar_manual',
      productId: batch.productId,
      batchCode: batch.batchCode,
      qty: n,
      actor: actorLabel || 'Petugas Gudang',
      note: (reason || 'Pengeluaran stok manual / koreksi opname').trim()
    });
    persist();
    notify();
    return { ok: true };
  }

  function updateProduct(productId, patch) {
    var guard = checkGuard(['product:manage'], 'Akses ditolak: pengelolaan produk & harga jual hanya wewenang Admin Operasional.');
    if (guard) return guard;
    var s = getState();
    var product = getProductById(productId);
    if (!product) return { ok: false, error: 'Produk tidak ditemukan.' };
    if (patch.name !== undefined && String(patch.name).trim()) product.name = String(patch.name).trim();
    if (patch.category !== undefined && String(patch.category).trim()) product.category = String(patch.category).trim();
    if (patch.unit !== undefined && String(patch.unit).trim()) product.unit = String(patch.unit).trim();
    if (patch.price !== undefined && Number(patch.price) >= 0) product.price = Math.round(Number(patch.price));
    if (patch.minStock !== undefined && Number(patch.minStock) >= 0) product.minStock = Math.floor(Number(patch.minStock));
    persist();
    notify();
    return { ok: true, product: product };
  }

  function addProduct(payload) {
    var guard = checkGuard(['product:manage'], 'Akses ditolak: penambahan produk katalog hanya wewenang Admin Operasional.');
    if (guard) return guard;
    var s = getState();
    var name = (payload.name || '').trim();
    if (!name) return { ok: false, error: 'Nama produk wajib diisi.' };
    var price = Math.round(Number(payload.price) || 0);
    var minStock = Math.max(1, Math.floor(Number(payload.minStock) || 10));
    var id = OTW.utils.uid('prd').toLowerCase();
    var sku = 'BB-' + name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase().padEnd(3, 'X') + '-' + OTW.utils.pad2(s.products.length + 1);
    var product = {
      id: id,
      sku: sku,
      name: name,
      category: (payload.category || 'Bahan Baku').trim(),
      unit: (payload.unit || 'Pack').trim(),
      price: price,
      minStock: minStock,
      shelfLifeDays: Math.max(1, Math.floor(Number(payload.shelfLifeDays) || 14)),
      expiryWarnDays: Math.max(1, Math.floor(Number(payload.expiryWarnDays) || 3)),
      description: (payload.description || 'Bahan baku resmi PT. OTW Maju Bersama.').trim()
    };
    s.products.push(product);
    persist();
    notify();
    return { ok: true, product: product };
  }

  // ---------- Reseller Outlet Batch Actions ----------
  function consumeOutletBatch(outletBatchId, qtyToUse) {
    var guard = checkGuard(['outlet:stock_manage'], 'Akses ditolak: pemakaian stok outlet hanya dapat dicatat oleh Mitra outlet terkait.');
    if (guard) return guard;
    var s = getState();
    var ob = s.outletBatches.find(function (b) { return b.id === outletBatchId; });
    if (!ob || ob.status !== 'aktif') return { ok: false, error: 'Batch outlet tidak aktif.' };
    if (s.session && ob.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: batch ini milik outlet mitra lain.' };
    }
    var n = qtyToUse === undefined ? ob.qty : Math.floor(Number(qtyToUse));
    if (!n || n <= 0) return { ok: false, error: 'Jumlah terpakai tidak valid.' };
    ob.qty = Math.max(0, ob.qty - n);
    if (ob.qty === 0) {
      ob.status = 'terpakai';
    }
    persist();
    notify();
    return { ok: true };
  }

  function disposeOutletBatch(outletBatchId) {
    var guard = checkGuard(['outlet:stock_manage'], 'Akses ditolak: pemusnahan stok outlet hanya dapat dicatat oleh Mitra outlet terkait.');
    if (guard) return guard;
    var s = getState();
    var ob = s.outletBatches.find(function (b) { return b.id === outletBatchId; });
    if (!ob || ob.status !== 'aktif') return { ok: false, error: 'Batch outlet tidak aktif.' };
    if (s.session && ob.outletId !== s.session.outletId) {
      return { ok: false, error: 'Akses ditolak: batch ini milik outlet mitra lain.' };
    }
    ob.status = 'musnah';
    ob.qty = 0;
    persist();
    notify();
    return { ok: true };
  }

  // ---------- Alarm Settings, Snooze & Acknowledge ----------
  function updateAlarmSettings(partial) {
    var s = getState();
    // Sound toggle is personal UI preference; threshold changes require alarm:configure
    var changingThresholds = partial.expiryWarnDays !== undefined || partial.scheduleLeadMinutes !== undefined;
    if (changingThresholds) {
      var guard = checkGuard(['alarm:configure'], 'Akses ditolak: akun Manajemen bersifat Hanya Lihat dan tidak mengubah ambang alarm.');
      if (guard) return guard;
    }
    s.alarmSettings = Object.assign({}, s.alarmSettings, partial);
    persist();
    notify();
    return { ok: true };
  }

  function snoozeAlarm(alarmId, minutes) {
    var guard = checkGuard(['alarm:configure'], 'Akses ditolak: akun Manajemen bersifat Hanya Lihat dan tidak dapat menunda alarm.');
    if (guard) return guard;
    var s = getState();
    s.alarmState = s.alarmState || { snoozedUntil: {}, acknowledgedIds: [] };
    s.alarmState.snoozedUntil[alarmId] = Date.now() + (minutes || 30) * 60000;
    s.alarmState.acknowledgedIds = (s.alarmState.acknowledgedIds || []).filter(function (id) { return id !== alarmId; });
    persist();
    notify();
    return { ok: true };
  }

  function acknowledgeAlarm(alarmId) {
    var guard = checkGuard(['alarm:configure'], 'Akses ditolak: akun Manajemen bersifat Hanya Lihat dan tidak dapat menandai selesai alarm.');
    if (guard) return guard;
    var s = getState();
    s.alarmState = s.alarmState || { snoozedUntil: {}, acknowledgedIds: [] };
    if (s.alarmState.snoozedUntil && s.alarmState.snoozedUntil[alarmId]) {
      delete s.alarmState.snoozedUntil[alarmId];
    }
    if (s.alarmState.acknowledgedIds.indexOf(alarmId) < 0) {
      s.alarmState.acknowledgedIds.push(alarmId);
    }
    persist();
    notify();
    return { ok: true };
  }

  function restoreAlarm(alarmId) {
    var guard = checkGuard(['alarm:configure'], 'Akses ditolak: akun Manajemen bersifat Hanya Lihat dan tidak dapat mengubah status alarm.');
    if (guard) return guard;
    var s = getState();
    s.alarmState = s.alarmState || { snoozedUntil: {}, acknowledgedIds: [] };
    if (s.alarmState.snoozedUntil && s.alarmState.snoozedUntil[alarmId]) {
      delete s.alarmState.snoozedUntil[alarmId];
    }
    s.alarmState.acknowledgedIds = (s.alarmState.acknowledgedIds || []).filter(function (id) { return id !== alarmId; });
    persist();
    notify();
    return { ok: true };
  }

  function clearAlarmDismissals() {
    var guard = checkGuard(['alarm:configure'], 'Akses ditolak: akun Manajemen bersifat Hanya Lihat dan tidak dapat mengubah status alarm.');
    if (guard) return guard;
    var s = getState();
    s.alarmState = { snoozedUntil: {}, acknowledgedIds: [] };
    persist();
    notify();
    return { ok: true };
  }

  // ---------- CSV Export Helper ----------
  function exportOrdersCSV(ordersList) {
    var s = getState();
    var list = ordersList || s.orders;
    var headers = ['ID Pesanan', 'Kode Ambil/Kirim', 'Mitra Outlet', 'Zona', 'Metode', 'Tanggal Jadwal', 'Sesi', 'Status', 'Jumlah Item', 'Total (IDR)', 'Dibuat'];
    var rows = [headers.join(',')];

    function csvCell(val) {
      var str = String(val === null || val === undefined ? '' : val).replace(/"/g, '""');
      return '"' + str + '"';
    }

    list.forEach(function (o) {
      var outlet = getOutletById(o.outletId);
      var slot = getSlotById(o.slotId);
      var itemQty = o.items.reduce(function (sum, it) { return sum + it.qty; }, 0);
      rows.push([
        csvCell(o.id),
        csvCell(o.pickupCode),
        csvCell(outlet ? outlet.name : o.outletId),
        csvCell(o.routeZone || (outlet ? outlet.zone : '')),
        csvCell(o.fulfillmentType === 'pickup' ? 'Ambil di Depo' : 'Diantar Armada'),
        csvCell(o.scheduleDate),
        csvCell(slot ? slot.label + ' (' + slot.start + '-' + slot.end + ')' : o.slotId),
        csvCell(o.status.toUpperCase()),
        csvCell(itemQty),
        csvCell(o.totalAmount),
        csvCell(OTW.utils.formatDateTime(o.createdAt))
      ].join(','));
    });

    return '\uFEFF' + rows.join('\r\n');
  }

  OTW.store = {
    STORAGE_KEY: STORAGE_KEY,
    init: init,
    getState: getState,
    subscribe: subscribe,
    resetDemoData: resetDemoData,
    can: can,
    getActiveSubRole: getActiveSubRole,
    loginResellerWithPin: loginResellerWithPin,
    loginDistributorWithCredentials: loginDistributorWithCredentials,
    logout: logout,
    getProductById: getProductById,
    getOutletById: getOutletById,
    getSlotById: getSlotById,
    getRouteByZone: getRouteByZone,
    getProductStockSummary: getProductStockSummary,
    getSlotUsage: getSlotUsage,
    createOrder: createOrder,
    confirmOrder: confirmOrder,
    advanceOrderReady: advanceOrderReady,
    completeOrder: completeOrder,
    cancelOrder: cancelOrder,
    rescheduleOrder: rescheduleOrder,
    addWarehouseBatch: addWarehouseBatch,
    disposeWarehouseBatch: disposeWarehouseBatch,
    recordManualStockOut: recordManualStockOut,
    updateProduct: updateProduct,
    addProduct: addProduct,
    consumeOutletBatch: consumeOutletBatch,
    disposeOutletBatch: disposeOutletBatch,
    updateAlarmSettings: updateAlarmSettings,
    snoozeAlarm: snoozeAlarm,
    acknowledgeAlarm: acknowledgeAlarm,
    restoreAlarm: restoreAlarm,
    clearAlarmDismissals: clearAlarmDismissals,
    exportOrdersCSV: exportOrdersCSV
  };
})(typeof window !== 'undefined' ? window : globalThis);
