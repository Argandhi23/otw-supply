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
    var distSettings = OTW.store.getAlarmSettings
      ? OTW.store.getAlarmSettings('distributor', s)
      : (s.alarmSettings || { expiryWarnDays: 2, scheduleLeadMinutes: 60 });
    var alarmState = s.alarmState || { snoozedUntil: {}, acknowledgedIds: [] };
    var alarms = [];

    function decorate(item) {
      var snoozeTs = (alarmState.snoozedUntil || {})[item.id] || 0;
      item.snoozed = snoozeTs > nowMs;
      item.snoozedUntil = item.snoozed ? snoozeTs : null;
      item.acknowledged = (alarmState.acknowledgedIds || []).indexOf(item.id) >= 0;
      item.muted = item.snoozed || item.acknowledged;
      return item;
    }

    var distExpiryWarnDays = Math.max(1, Number(distSettings.expiryWarnDays) || 2);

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
          message: 'Stok siap pakai 0 ' + product.unit + ' (batas minimum ' + product.minStock + '). Pesanan mitra untuk bahan ini tidak bisa dikirim sampai stok ditambah.',
          meta: 'SKU ' + product.sku + ' · Dipesan ' + summary.reserved,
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
          message: 'Stok siap pakai ' + summary.available + ' ' + product.unit + ' (di bawah batas minimum ' + product.minStock + '). Segera jadwalkan pasokan baru.',
          meta: 'Total stok ' + summary.physical + ' · Dipesan ' + summary.reserved,
          actionType: 'restock-product',
          actionLabel: 'Catat Barang Masuk',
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

      if (dLeft < 0) {
        alarms.push(decorate({
          id: 'alm-wexp-' + batch.id,
          scope: 'distributor',
          type: 'expiry',
          severity: 'critical',
          title: 'Sudah Expired: ' + product.name,
          message: 'Batch ' + batch.batchCode + ' (' + batch.qty + ' ' + product.unit + ') melewati tanggal expired pada ' + OTW.utils.formatDate(batch.expiryDate) + '. Otomatis diblokir dari katalog pesanan.',
          meta: 'Terlewat ' + Math.abs(dLeft) + ' hari · Wajib dibuang',
          actionType: 'dispose-warehouse-batch',
          actionLabel: 'Buang (Expired)',
          actionPayload: { batchId: batch.id }
        }));
      } else if (dLeft <= distExpiryWarnDays) {
        alarms.push(decorate({
          id: 'alm-wexp-' + batch.id,
          scope: 'distributor',
          type: 'expiry',
          severity: dLeft === 0 ? 'critical' : 'warning',
          title: (dLeft === 0 ? 'Expired Hari Ini: ' : 'Segera Expired: ') + product.name,
          message: 'Batch ' + batch.batchCode + ' tersisa ' + batch.qty + ' ' + product.unit + ' dengan batas ' + OTW.utils.formatDate(batch.expiryDate) + '. Keluarkan lebih dulu agar tidak terbuang.',
          meta: dLeft === 0 ? 'Batas akhir hari ini' : 'Sisa ' + dLeft + ' hari lagi',
          actionType: 'goto-inventory',
          actionLabel: 'Lihat Stok Expired',
          actionPayload: { productId: product.id, tab: 'batch', batchFilter: 'segera' }
        }));
      }
    });

    // ---------- 2B. OUTLET EXPIRED / NEAR EXPIRY (Reseller) ----------
    s.outletBatches.forEach(function (ob) {
      if (ob.status !== 'aktif' || ob.qty <= 0) return;
      var product = OTW.store.getProductById(ob.productId);
      if (!product) return;
      var dLeft = OTW.utils.daysUntil(ob.expiryDate, now);
      var outletCfg = OTW.store.getAlarmSettings
        ? OTW.store.getAlarmSettings(ob.outletId, s)
        : distSettings;
      var outletExpiryWarnDays = Math.max(1, Number(outletCfg.expiryWarnDays) || 2);

      if (dLeft < 0) {
        alarms.push(decorate({
          id: 'alm-oexp-' + ob.id,
          scope: 'reseller',
          outletId: ob.outletId,
          type: 'expiry',
          severity: 'critical',
          title: 'Stok Outlet Expired: ' + product.name,
          message: 'Batch ' + ob.batchCode + ' (' + ob.qty + ' ' + product.unit + ') sudah melewati tanggal expired (' + OTW.utils.formatDate(ob.expiryDate) + '). Jangan digunakan untuk produksi.',
          meta: 'Terlewat ' + Math.abs(dLeft) + ' hari · Wajib dibuang',
          actionType: 'dispose-outlet-batch',
          actionLabel: 'Buang (Expired)',
          actionPayload: { outletBatchId: ob.id }
        }));
      } else if (dLeft <= outletExpiryWarnDays) {
        alarms.push(decorate({
          id: 'alm-oexp-' + ob.id,
          scope: 'reseller',
          outletId: ob.outletId,
          type: 'expiry',
          severity: dLeft === 0 ? 'critical' : 'warning',
          title: (dLeft === 0 ? 'Habiskan Hari Ini: ' : 'Stok Segera Expired: ') + product.name,
          message: 'Batch ' + ob.batchCode + ' (' + ob.qty + ' ' + product.unit + ') berakhir pada ' + OTW.utils.formatDate(ob.expiryDate) + '. Pakai lebih dulu agar tidak terbuang atau pesan ulang.',
          meta: dLeft === 0 ? 'Batas akhir hari ini' : 'Sisa ' + dLeft + ' hari',
          actionType: 'goto-outlet-stock',
          actionLabel: 'Cek Stok Outlet',
          actionPayload: { productId: product.id }
        }));
      }
    });

    // ---------- 3. JADWAL PENGAMBILAN / PENGANTARAN (Both Portals) ----------
    var distLeadMs = Math.max(15, Number(distSettings.scheduleLeadMinutes) || 60) * 60000;
    s.orders.forEach(function (order) {
      if (order.status !== 'siap' && order.status !== 'diproses') return;
      var outlet = OTW.store.getOutletById(order.outletId);
      var slot = OTW.store.getSlotById(order.slotId);
      var startTs = computeDueTimestamp(order);
      var endTs = computeEndTimestamp(order);
      if (!startTs || !endTs) return;

      var outletCfg = OTW.store.getAlarmSettings
        ? OTW.store.getAlarmSettings(order.outletId, s)
        : distSettings;
      var resLeadMs = Math.max(15, Number(outletCfg.scheduleLeadMinutes) || 60) * 60000;

      var isPickup = order.fulfillmentType === 'pickup';
      var modeLabel = isPickup ? 'Pengambilan barang' : 'Pengantaran armada';
      var diffToStart = startTs - nowMs;

      if (nowMs > endTs) {
        var minsLate = Math.max(1, Math.round((nowMs - endTs) / 60000));
        var lateText = minsLate >= 60 ? Math.floor(minsLate / 60) + ' jam ' + (minsLate % 60) + ' mnt' : minsLate + ' menit';

        alarms.push(decorate({
          id: 'alm-sched-dist-' + order.id,
          scope: 'distributor',
          type: 'schedule',
          fulfillmentType: order.fulfillmentType,
          severity: 'critical',
          title: (isPickup ? 'Jadwal Ambil Terlewat: ' : 'Jadwal Antar Terlewat: ') + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')',
          message: modeLabel + ' kode ' + order.pickupCode + ' melewati jadwal (' + OTW.utils.formatDate(order.scheduleDate) + ', ' + slot.label + '). Segera hubungi PIC outlet agar bahan segar tetap terjaga.',
          meta: 'Terlewat ' + lateText + (outlet ? ' · ' + outlet.phone : ''),
          actionType: 'goto-schedule',
          actionLabel: 'Buka Jadwal',
          actionPayload: { orderId: order.id }
        }));

        alarms.push(decorate({
          id: 'alm-sched-res-' + order.id,
          scope: 'reseller',
          outletId: order.outletId,
          type: 'schedule',
          fulfillmentType: order.fulfillmentType,
          severity: 'critical',
          title: (isPickup ? 'Jadwal Ambil Terlewat: ' : 'Jadwal Antar Terlewat: ') + order.id,
          message: isPickup
            ? 'Pesanan ' + order.pickupCode + ' sudah melewati ' + slot.label + ' (' + slot.start + '–' + slot.end + '). Segera ambil di Depo Surabaya atau hubungi PT. OTW.'
            : 'Pengantaran armada kode ' + order.pickupCode + ' sudah melewati ' + slot.label + ' (' + slot.start + '–' + slot.end + '). Hubungi PT. OTW untuk konfirmasi pengantaran.',
          meta: 'Terlewat ' + lateText,
          actionType: 'goto-reseller-orders',
          actionLabel: isPickup ? 'Lihat Tiket Ambil' : 'Lihat Pesanan',
          actionPayload: { orderId: order.id }
        }));
      } else if (nowMs <= endTs) {
        var minsLeft = Math.max(1, Math.round(Math.max(0, diffToStart) / 60000));
        var soonText = diffToStart <= 0 ? 'Sesi sedang berlangsung' : 'Dalam ' + minsLeft + ' menit';

        if (diffToStart <= distLeadMs) {
          alarms.push(decorate({
            id: 'alm-sched-dist-' + order.id,
            scope: 'distributor',
            type: 'schedule',
            fulfillmentType: order.fulfillmentType,
            severity: 'warning',
            title: (isPickup ? 'Jadwal Ambil Mendekat: ' : 'Jadwal Antar Mendekat: ') + order.id + ' (' + (outlet ? outlet.name : order.outletId) + ')',
            message: modeLabel + ' kode ' + order.pickupCode + ' (' + slot.label + ' ' + slot.start + '–' + slot.end + ') segera tiba. Pastikan pesanan sudah siap diserahkan.',
            meta: soonText,
            actionType: 'goto-schedule',
            actionLabel: 'Cek Jadwal',
            actionPayload: { orderId: order.id }
          }));
        }

        if (diffToStart <= resLeadMs) {
          alarms.push(decorate({
            id: 'alm-sched-res-' + order.id,
            scope: 'reseller',
            outletId: order.outletId,
            type: 'schedule',
            fulfillmentType: order.fulfillmentType,
            severity: 'warning',
            title: (isPickup ? 'Pengingat Jadwal Ambil: ' : 'Pengingat Pengantaran: ') + order.id,
            message: isPickup
              ? 'Pesanan ' + order.pickupCode + ' dijadwalkan pada ' + slot.label + ' (' + slot.start + '–' + slot.end + ') di ' + slot.location + '.'
              : 'Pesanan ' + order.pickupCode + ' dijadwalkan diantar armada pada ' + slot.label + ' (' + slot.start + '–' + slot.end + ') ke zona ' + (order.routeZone || (outlet ? outlet.zone : 'Surabaya')) + '.',
            meta: soonText,
            actionType: 'goto-reseller-orders',
            actionLabel: isPickup ? 'Buka Tiket Ambil' : 'Lihat Pesanan',
            actionPayload: { orderId: order.id }
          }));
        }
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
