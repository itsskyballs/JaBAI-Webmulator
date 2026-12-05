/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Power & Input Daemons

export class EmiPowerDaemon {
  constructor() {
    this.backlight = 100;
    this.lastActivity = Date.now();
  }
  touch() { this.lastActivity = Date.now(); }
  getBatteryPercent() { return 88; }
  getSignalBars() { return 4; }
}

export class EmiInputDaemon {
  constructor(audioDaemon, powerDaemon) {
    this.audio = audioDaemon;
    this.power = powerDaemon;
    this.handler = null;
  }
  setHandler(fn) { this.handler = fn; }
  dispatch(key, pressed) {
    this.power?.touch();
    const handled = this.handler?.(key, pressed);
    if (pressed && handled) this.audio?.playKeyBeep(key);
    return handled;
  }
}
