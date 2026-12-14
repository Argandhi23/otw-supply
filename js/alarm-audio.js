/* ==========================================================================
   OTW Supply — Offline Web Audio API Alarm Synthesizer
   No external audio files required; handles browser autoplay safely.
   ========================================================================== */

(function (global) {
  'use strict';

  var OTW = global.OTW = global.OTW || {};
  var _ctx = null;
  var _lastPlayedAt = 0;

  function getAudioContext() {
    if (_ctx) return _ctx;
    var Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return null;
    try {
      _ctx = new Ctor();
    } catch (e) {
      return null;
    }
    return _ctx;
  }

  function playTone(ctx, freq, startOffset, duration, volume, wave) {
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = wave || 'triangle';
    osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);

    gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + startOffset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime + startOffset);
    osc.stop(ctx.currentTime + startOffset + duration + 0.02);
  }

  function play(severity, force) {
    var state = OTW.store ? OTW.store.getState() : null;
    var soundEnabled = OTW.store && OTW.store.isAlarmSoundEnabled
      ? OTW.store.isAlarmSoundEnabled(null, state)
      : (!state || !state.alarmSettings || state.alarmSettings.soundEnabled !== false);
    if (!force && !soundEnabled) return false;

    var now = Date.now();
    if (!force && now - _lastPlayedAt < 2500) return false;

    var ctx = getAudioContext();
    if (!ctx) return false;

    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume();
      }
      if (severity === 'critical') {
        // Clear 3-pulse operational alert chime
        playTone(ctx, 880, 0.00, 0.16, 0.16, 'triangle');
        playTone(ctx, 660, 0.18, 0.16, 0.14, 'triangle');
        playTone(ctx, 880, 0.36, 0.24, 0.18, 'triangle');
      } else {
        // Gentle 2-tone reminder chime
        playTone(ctx, 660, 0.00, 0.16, 0.12, 'sine');
        playTone(ctx, 784, 0.18, 0.22, 0.12, 'sine');
      }
      _lastPlayedAt = now;
      return true;
    } catch (e) {
      return false;
    }
  }

  function testSound() {
    return play('critical', true);
  }

  OTW.alarmAudio = {
    play: play,
    testSound: testSound
  };
})(typeof window !== 'undefined' ? window : globalThis);
