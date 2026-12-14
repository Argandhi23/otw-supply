/* ==========================================================================
   OTW Supply — Lightweight Offline Data Visualizers (HTML + SVG)
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};

  function renderHorizontalBars(items, options) {
    var opts = options || {};
    var esc = OTW.utils.escapeHtml;
    if (!items || !items.length) {
      return '<p class="text-sm text-muted">Belum ada data untuk ditampilkan.</p>';
    }
    var maxVal = items.reduce(function (m, it) { return Math.max(m, Number(it.value) || 0); }, 0) || 1;
    return items.map(function (it) {
      var pct = Math.max(4, Math.round(((Number(it.value) || 0) / maxVal) * 100));
      var fillClass = it.tone ? 'bar-fill--' + it.tone : '';
      return (
        '<div class="chart-row">' +
          '<div class="chart-row__head">' +
            '<span class="fw-700" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(it.label) + '</span>' +
            '<span class="mono text-xs text-muted">' + esc(it.displayValue !== undefined ? it.displayValue : String(it.value)) + '</span>' +
          '</div>' +
          '<div class="bar-track">' +
            '<div class="bar-fill ' + fillClass + '" style="width:' + pct + '%;' + (opts.color ? 'background:' + opts.color + ';' : '') + '"></div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderExpiryDistribution(state) {
    var esc = OTW.utils.escapeHtml;
    var warnDays = OTW.store && OTW.store.getAlarmSettings
      ? OTW.store.getAlarmSettings('distributor', state).expiryWarnDays
      : 2;
    var expired = 0;
    var urgent = 0;
    var safe = 0;

    state.warehouseBatches.forEach(function (b) {
      if (b.disposed || b.qty <= 0) return;
      var d = OTW.utils.daysUntil(b.expiryDate);
      if (d < 0) expired += b.qty;
      else if (d <= warnDays) urgent += b.qty;
      else safe += b.qty;
    });

    var total = expired + urgent + safe || 1;
    var pExp = Math.round((expired / total) * 100);
    var pUrg = Math.round((urgent / total) * 100);
    var pSaf = Math.max(0, 100 - pExp - pUrg);

    return (
      '<div class="stack-sm">' +
        '<div style="display:flex;height:14px;border-radius:999px;overflow:hidden;background:var(--bg-subtle);border:1px solid var(--border);">' +
          (pSaf > 0 ? '<div style="width:' + pSaf + '%;background:#1B5E3A;" title="Stok Aman (>' + warnDays + ' hari)"></div>' : '') +
          (pUrg > 0 ? '<div style="width:' + pUrg + '%;background:#D97706;" title="Segera Expired (≤' + warnDays + ' hari)"></div>' : '') +
          (pExp > 0 ? '<div style="width:' + pExp + '%;background:#B91C1C;" title="Sudah Expired"></div>' : '') +
        '</div>' +
        '<div class="row-wrap" style="justify-content:space-between;font-size:12px;">' +
          '<span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#1B5E3A;margin-right:6px;"></span>Aman (&gt;' + warnDays + ' hr): <strong class="mono">' + esc(safe) + '</strong></span>' +
          '<span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#D97706;margin-right:6px;"></span>Segera Exp (≤' + warnDays + ' hr): <strong class="mono">' + esc(urgent) + '</strong></span>' +
          '<span><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#B91C1C;margin-right:6px;"></span>Expired: <strong class="mono">' + esc(expired) + '</strong></span>' +
        '</div>' +
      '</div>'
    );
  }

  OTW.charts = {
    renderHorizontalBars: renderHorizontalBars,
    renderExpiryDistribution: renderExpiryDistribution
  };
})(typeof window !== 'undefined' ? window : globalThis);
