/* ==========================================================================
   OTW Supply — 3-Trigger Live Alarm System Engine
   Triggers: (1) Low/Empty Stock, (2) Expired / Near-Expiry FEFO, (3) Pickup Schedule
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  function computeDueTimestamp(order) {
    if (order.dueAtIso) {
      var parsed = new Date(order.dueAtIso);
      if (!isNaN(parsed.getTime())) return parsed.getTime();
    }
    var slot = OTW.store.getSlotById(order.slotId);
    var base = OTW.utils.parseLocalDate(order.scheduleDate);
    if (!base || !slot) return null;
    var hm = slot.start.split(':');
    base.setHours(Number(hm[0]) || 8, Number(hm[1]) || 0, 0, 0);
    return base.getTime();
  }

  function computeEndTimestamp(order) {
    if (order.dueAtIso) {
      var parsed = new Date(order.dueAtIso);
      if (!isNaN(parsed.getTime())) return parsed.getTime();
    }
    var slot = OTW.store.getSlotById(order.slotId);
    var base = OTW.utils.parseLocalDate(order.scheduleDate);
    if (!base || !slot) return null;
    var hm = slot.end.split(':');
    base.setHours(Number(hm[0]) || 17, Number(hm[1]) || 0, 0, 0);
    return base.getTime();
  }

  function evaluate(state, baseNow) {
    var s = state || OTW.store.getState();
    var now = baseNow ? new Date(baseNow.getTime()) : new Date();
    var nowMs = now.getTime();
    var settings = s.alarmSettings || { soundEnabled: true, expiryWarnDays: 2, scheduleLeadMinutes: 60 };
    var alarmState = s.alarmState || { snoozedUntil: {}, acknowledgedIds: [] };
    var alarms = [];

    function decorate(item) {
      var snoozeTs = (alarmState.snoozedUntil || {})[item.id] || 0;
      item.snoozed = snoozeTs > nowMs;
      item.acknowledged = (alarmState.acknowledgedIds || []).indexOf(item.id) >= 0;
      item.muted = item.snoozed || item.acknowledged;
      return item;
    }

    // ---------- 1. STOCK MINIMUM / HABIS (Distributor) ----------
    s.products.forEach(function (product) {
      var summary = OTW.store.getProductStockSummary(product.id, now);
      if (summary.available <= 0) {
        alarms.push(decorate({
          id: 'alm-stock-' + product.id,
          scope: 'distributor',
          type: 'stock',
          severity: 'critical',
          title: 'Stok Habis: ' + product.name,
          message: 'Stok tersedia 0 ' + product.unit + ' (batas minimum ' + product.minStock + '). Pesanan mitra untuk bahan ini akan tertolak sampai stok ditambah.',
          meta: 'SKU ' + product.sku + ' · Direservasi ' + summary.reserved,
          actionType: 'restock-product',
          actionLabel: 'Catat Barang Masuk',
          actionPayload: { productId: product.id }
        }));
      } else if (summary.available <= product.minStock) {
        alarms.push(decorate({
          id: 'alm-stock-' + product.id,
          scope: 'distributor',
          type: 'stock',
          severity: 'warning',
          title: 'Stok Menipis: ' + product.name,
          message: 'Stok tersedia ' + summary.available + ' ' + product.unit + ' (di bawah batas minimum ' + product.minStock + '). Segera jadwalkan pasokan baru.',
          meta: 'Fisik ' + summary.physical + ' · Direservasi ' + summary.reserved,
          actionType: 'restock-product',
          actionLabel: 'Tambah Batch Masuk',
          actionPayload: { productId: product.id }
        }));
      }
    });

    // ---------- 2A. WAREHOUSE EXPIRED / NEAR EXPIRY (Distributor) ----------
    s.warehouseBatches.forEach(function (batch) {
      if (batch.disposed || batch.qty <= 0) return;
      var product = OTW.store.getProductById(batch.productId);
      if (!product) return;
      var dLeft = OTW.utils.daysUntil(batch.expiryDate, now);
      var warnThreshold = Math.max(settings.expiryWarnDays || 2, Math.min(product.expiryWarnDays || 2, 3));

      if (dLeft < 0) {
        alarms.push(decorate({
          id: 'alm-wexp-' + batch.id,
          scope: 'distributor',
          type: 'expiry',
          severity: 'critical',
          title: 'Batch Kadaluwarsa: ' + product.name,
          message: 'Batch ' + batch.batchCode + ' (' + batch.qty + ' ' + product.unit + ') melewati batas expired pada ' + OTW.utils.formatDate(batch.expiryDate) + '. Otomatis diblokir dari katalog & FEFO.',
          meta: 'Terlewat ' + Math.abs(dLeft) + ' hari · Wajib musnahkan',
          actionType: 'dispose-warehouse-batch',
          actionLabel: 'Musnahkan Batch',
          actionPayload: { batchId: batch.id }
        }));
      } else if (dLeft <= warnThreshold) {
        alarms.push(decorate({
          id: 'alm-wexp-' + batch.id,
          scope: 'distributor',
          type: 'expiry',
          severity: dLeft === 0 ? 'critical' : 'warning',
          title: (dLeft === 0 ? 'Expired Hari Ini: ' : 'Segera Expired: ') + product.name,
          message: 'Batch ' + batch.batchCode + ' tersisa ' + batch.qty + ' ' + product.unit + ' dengan batas ' + OTW.utils.formatDate(batch.expiryDate) + '. Prioritaskan keluar lebih dulu (FEFO).',
          meta: dLeft === 0 ? 'Hari ini batas akhir' : 'Sisa ' + dLeft + ' hari lagi',
          actionType: 'goto-inventory',
          actionLabel: 'Lihat Gudang FEFO',
          actionPayload: { productId: product.id }
        }));
      }
    });

    // ---------- 2B. OUTLET EXPIRED / NEAR EXPIRY (Reseller) ----------
    s.outletBatches.forEach(function (ob) {
      if (ob.status !== 'aktif' || ob.qty <= 0) return;
      var product = OTW.store.getProductById(ob.productId);
      if (!product) return;
      var dLeft = OTW.utils.daysUntil(ob.expiryDate, now);
      var warnThreshold = settings.expiryWarnDays || 2;

      if (dLeft < 0) {
        alarms.push(decorate({
          id: 'alm-oexp-' + ob.id,
          scope: 'reseller',
          outletId: ob.outletId,
          type: 'expiry',
          severity: 'critical',
          title: 'Stok Outlet Kadaluwarsa: ' + product.name,
          message: 'Batch ' + ob.batchCode + ' (' + ob.qty + ' ' + product.unit + ') sudah melewati tanggal expired (' + OTW.utils.formatDate(ob.expiryDate) + '). Jangan digunakan untuk produksi.',
          meta: 'Terlewat ' + Math.abs(dLeft) + ' hari',
          actionType: 'dispose-outlet-batch',
          actionLabel: 'Musnahkan Stok',
          actionPayload: { outletBatchId: ob.id }
        }));
      } else if (dLeft <= warnThreshold) {
        alarms.push(decorate({
          id: 'alm-oexp-' + ob.id,
          scope: 'reseller',
          outletId: ob.outletId,
          type: 'expiry',
          severity: dLeft === 0 ? 'critical' : 'warning',
          title: (dLeft === 0 ? 'Habiskan Hari Ini: ' : 'Stok Segera Expired: ') + product.name,
          message: 'Batch ' + ob.batchCode + ' (' + ob.qty + ' ' + product.unit + ') berakhir pada ' + OTW.utils.formatDate(ob.expiryDate) + '. Gunakan lebih dulu (FEFO) atau siapkan pesanan pengganti.',
          meta: dLeft === 0 ? 'Batas akhir hari ini' : 'Sisa ' + dLeft + ' hari',
          actionType: 'goto-outlet-stock',
          actionLabel: 'Cek Stok Outlet',
          actionPayload: { productId: product.id }
        }));
      }
    });

    // ---------- 3. JADWAL PENGAMBILAN / PENGIRIMAN (Both Portals) ----------
    var leadMs = (settings.scheduleLeadMinutes || 60) * 60000;
    s.orders.forEach(function (order) {
      if (order.status !== 'siap' && order.status !== 'diproses') return;
      var outlet = OTW.store.getOutletById(order.outletId);
      var slot = OTW.store.getSlotById(order.slotId);
      var startTs = computeDueTimestamp(order);
      var endTs = computeEndTimestamp(order);
      if (!startTs || !endTs) return;

      var isPickup = order.fulfillmentType === 'pickup';
      var modeLabel = isPickup ? 'Pengambilan Barang' : 'Pengantaran Armada';
      var diffToStart = startTs - nowMs;

      if (nowMs > endTs) {
        var minsLate = Math.max(1, Math.round((nowMs - endTs) / 60000));
        var lateText = minsLate >= 60 ? Math.floor(minsLate / 60) + ' jam ' + (minsLate % 60) + ' mnt' : minsLate + ' menit';

        alarms.push(decorate({
          id: 'alm-sched-dist-' + order.id,
          scope: 'distributor',
          type: 'schedule',
          severity: 'critical',
          title: 'Jadwal Terlewat: ' + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')',
          message: modeLabel + ' kode ' + order.pickupCode + ' melewati jadwal (' + OTW.utils.formatDate(order.scheduleDate) + ', ' + slot.label + '). Segera hubungi PIC outlet agar bahan segar tidak rusak.',
          meta: 'Terlewat ' + lateText + ' · ' + (outlet ? outlet.phone : ''),
          actionType: 'goto-schedule',
          actionLabel: 'Buka Jadwal',
          actionPayload: { orderId: order.id }
        }));

        alarms.push(decorate({
          id: 'alm-sched-res-' + order.id,
          scope: 'reseller',
          outletId: order.outletId,
          type: 'schedule',
          severity: 'critical',
          title: 'Jadwal Pengambilan Terlewat: ' + order.id,
          message: 'Pesanan ' + order.pickupCode + ' sudah melewati sesi ' + slot.label + ' (' + slot.start + '–' + slot.end + '). Segera ambil di Depo Surabaya atau hubungi Distributor.',
          meta: 'Terlewat ' + lateText,
          actionType: 'goto-reseller-orders',
          actionLabel: 'Lihat Tiket Ambil',
          actionPayload: { orderId: order.id }
        }));
      } else if (diffToStart <= leadMs && diffToStart >= -120 * 60000) {
        var minsLeft = Math.max(1, Math.round(Math.max(0, diffToStart) / 60000));
        var soonText = diffToStart <= 0 ? 'Sesi sedang berlangsung' : 'Dalam ' + minsLeft + ' menit';

        alarms.push(decorate({
          id: 'alm-sched-dist-' + order.id,
          scope: 'distributor',
          type: 'schedule',
          severity: 'warning',
          title: 'Jadwal Mendekat: ' + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')',
          message: modeLabel + ' kode ' + order.pickupCode + ' (' + slot.label + ' ' + slot.start + '–' + slot.end + ') segera tiba. Pastikan paket FEFO siap serah terima.',
          meta: soonText,
          actionType: 'goto-schedule',
          actionLabel: 'Cek Jadwal',
          actionPayload: { orderId: order.id }
        }));

        alarms.push(decorate({
          id: 'alm-sched-res-' + order.id,
          scope: 'reseller',
          outletId: order.outletId,
          type: 'schedule',
          severity: 'warning',
          title: 'Pengingat Pengambilan: ' + order.id,
          message: 'Pesanan ' + order.pickupCode + ' siap pada ' + slot.label + ' (' + slot.start + '–' + slot.end + ') di ' + slot.location + '.',
          meta: soonText,
          actionType: 'goto-reseller-orders',
          actionLabel: 'Buka Kode Ambil',
          actionPayload: { orderId: order.id }
        }));
      }
    });

    // Sort: unmuted first, critical before warning, then expiry -> schedule -> stock
    var sevRank = { critical: 0, warning: 1 };
    var typeRank = { expiry: 0, schedule: 1, stock: 2 };
    alarms.sort(function (a, b) {
      if (a.muted !== b.muted) return a.muted ? 1 : -1;
      if (sevRank[a.severity] !== sevRank[b.severity]) return sevRank[a.severity] - sevRank[b.severity];
      return (typeRank[a.type] || 9) - (typeRank[b.type] || 9);
    });

    return alarms;
  }

  function getVisibleAlarms(state, role, outletId, baseNow) {
    var all = evaluate(state, baseNow);
    var scoped = all.filter(function (a) {
      if (role === 'distributor') return a.scope === 'distributor';
      if (role === 'reseller') return a.scope === 'reseller' && a.outletId === outletId;
      return false;
    });
    return {
      all: scoped,
      active: scoped.filter(function (a) { return !a.muted; }),
      criticalActive: scoped.filter(function (a) { return !a.muted && a.severity === 'critical'; }),
      muted: scoped.filter(function (a) { return a.muted; })
    };
  }

  OTW.alarmEngine = {
    evaluate: evaluate,
    getVisibleAlarms: getVisibleAlarms
  };
})(typeof window !== 'undefined' ? window : globalThis);
