/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Esmeringhoy Mobile Interface (EMI) Microkernel

export class EsmeringhoyMicrokernel {
  constructor({ bootConfig, theme, daemons, host }) {
    this.bootConfig = bootConfig;
    this.theme = theme;
    this.daemons = daemons;
    this.host = host; // { ctx, screen, presentFrame, getLibrary, addJarFile, launchJar, stopActiveJar, getSettings, updateSettings }
    this.state = 'BOOT'; // BOOT | SHELL | GAME
    this.listeners = new Map();
    this.activeGame = null;
  }

  on(event, cb) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event).add(cb);
    return () => this.listeners.get(event)?.delete(cb);
  }

  emit(event, payload) {
    for (const cb of this.listeners.get(event) || []) {
      try { cb(payload); } catch {}
    }
  }

  async spawnMidlet(jarItem) {
    if (!jarItem) return false;
    this.state = 'GAME';
    // Mute EMI key beeping while any game is running
    this.daemons.audio.setGameMuted(true);
    this.activeGame = jarItem;
    this.emit('game-start', jarItem);
    if (this.host?.ctx && this.host?.screen) {
      this.host.ctx.save();
      this.host.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.host.ctx.fillStyle = '#000000';
      this.host.ctx.fillRect(0, 0, this.host.screen.width, this.host.screen.height);
      this.host.ctx.restore();
      this.host.presentFrame?.();
    }
    await this.host.launchJar(jarItem);
    return true;
  }

  exitGameToShell() {
    this.host.stopActiveJar?.();
    this.activeGame = null;
    this.state = 'SHELL';
    this.daemons.audio.setGameMuted(false);
    this.emit('game-exit');
  }
}
