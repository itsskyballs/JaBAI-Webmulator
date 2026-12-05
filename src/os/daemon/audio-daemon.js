/* SPDX-License-Identifier: MIT */
// Uyab Mobile — EMI Audio Daemon (Key-press beep inside EMI ONLY; muted during MIDlet games)

export class EmiAudioDaemon {
  constructor(options = {}) {
    this.enabled = options.keyBeep !== false;
    this.beepFreqHz = Number(options.beepFreqHz || 880);
    this.softkeyFreqHz = Number(options.beepSoftkeyFreqHz || 660);
    this.beepDurationMs = Number(options.beepDurationMs || 28);
    this.mutedByGame = false;
    this.ctx = null;
  }

  unlock() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setGameMuted(muted) {
    this.mutedByGame = Boolean(muted);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  playKeyBeep(key = '') {
    // Strictly mute EMI key beeps whenever a J2ME game is active
    if (!this.enabled || this.mutedByGame) return;
    const ctx = this.unlock();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const isSoft = key === 'SOFT1' || key === 'SOFT2' || key === 'FIRE';
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isSoft ? this.softkeyFreqHz : this.beepFreqHz, now);
      const dur = Math.max(0.015, this.beepDurationMs / 1000);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.005);
    } catch {}
  }
}
