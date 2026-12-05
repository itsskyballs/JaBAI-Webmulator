/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Esmeringhoy Mobile Interface (EMI) Symbian S60 Shell

import { drawSymbianAppIcon, getWallpaperImage, preloadSymbianIcons } from '../assets/icons.js';
import { createEmiApps } from './apps.js';

export class EsmeringhoyShell {
  constructor(kernel) {
    this.kernel = kernel;
    this.screenState = 'HOME'; // HOME | MENU | APP
    this.menuIndex = 7; // Default focus on Games
    this.activeApp = null;
    this.apps = createEmiApps(kernel, this);
    this._tickId = 0;
  }

  start() {
    this.screenState = 'HOME';
    this.activeApp = null;
    if (!this._tickId && typeof setInterval === 'function') {
      this._tickId = setInterval(() => {
        if (this.kernel.state === 'SHELL') {
          if (this.screenState === 'APP') this.apps.tick();
          else this.render();
        }
      }, 250);
    }
    preloadSymbianIcons(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
    this.render();
  }

  stop() {
    if (this._tickId) { clearInterval(this._tickId); this._tickId = 0; }
    if (this.activeApp) { this.apps.onExit(this.activeApp); this.activeApp = null; }
  }

  openGames() {
    this.screenState = 'APP';
    this.activeApp = 'games';
    this.apps.onEnter('games');
    preloadSymbianIcons(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
    this.render();
  }

  handleKey(key, pressed) {
    if (this.kernel.state !== 'SHELL' || !pressed) return false;
    if (this.screenState === 'HOME') {
      if (key === 'SOFT1' || key === 'FIRE') {
        this.screenState = 'MENU';
        preloadSymbianIcons(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
    this.render();
        return true;
      }
      if (key === 'SOFT2') {
        this.openGames();
        return true;
      }
      return true;
    }

    if (this.screenState === 'MENU') {
      const count = this.apps.list.length;
      if (key === 'LEFT') this.menuIndex = (this.menuIndex - 1 + count) % count;
      else if (key === 'RIGHT') this.menuIndex = (this.menuIndex + 1) % count;
      else if (key === 'UP') this.menuIndex = (this.menuIndex - 3 + count) % count;
      else if (key === 'DOWN') this.menuIndex = (this.menuIndex + 3) % count;
      else if (key === 'FIRE' || key === 'SOFT1') {
        const chosen = this.apps.list[this.menuIndex];
        this.screenState = 'APP';
        this.activeApp = chosen.id;
        this.apps.onEnter(chosen.id);
      } else if (key === 'SOFT2') {
        this.screenState = 'HOME';
      }
      preloadSymbianIcons(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
    this.render();
      return true;
    }

    if (this.screenState === 'APP' && this.activeApp) {
      const handled = this.apps.handleKey(this.activeApp, key, pressed);
      if (!handled && key === 'SOFT2') {
        this.apps.onExit(this.activeApp);
        this.activeApp = null;
        this.screenState = 'MENU';
        preloadSymbianIcons(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
    this.render();
        return true;
      }
      return true;
    }
    return false;
  }

  render() {
    if (this.kernel.state !== 'SHELL') return;
    const { ctx, screen, presentFrame } = this.kernel.host;
    const theme = this.kernel.theme;
    const w = screen.width, h = screen.height;

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // 1. Symbian S60 Status Pane (top 24px)
    const statusH = 24;
    const sg = ctx.createLinearGradient(0, 0, 0, statusH);
    sg.addColorStop(0, theme.statusBarBgTop);
    sg.addColorStop(1, theme.statusBarBgBottom);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, statusH);

    // Top-left: Signal antenna + 4 bars
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, 6, 2, 12);
    ctx.fillRect(4, 6, 6, 2);
    const bars = this.kernel.daemons.power.getSignalBars();
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = b < bars ? '#7be3ff' : 'rgba(255,255,255,0.25)';
      const bh = 3 + b * 2;
      ctx.fillRect(12 + b * 4, 18 - bh, 2.5, bh);
    }

    // Center: Uyab Mobile + Clock
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px DynaPuff, Lato, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Uyab Mobile · ${hhmm}`, w / 2, statusH / 2);

    // Top-right: Battery indicator
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
    ctx.strokeRect(w - 24, 7, 16, 9);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(w - 8, 9, 2, 5);
    ctx.fillStyle = '#7dff9e'; ctx.fillRect(w - 22, 9, 11, 5);

    // 2. Title / Navi Pane (20px, omitted on HOME)
    const titleH = this.screenState === 'HOME' ? 0 : 20;
    if (titleH > 0) {
      ctx.fillStyle = theme.titlePaneBg;
      ctx.fillRect(0, statusH, w, titleH);
      ctx.fillStyle = '#e7f2ff';
      ctx.font = 'bold 10px DynaPuff, Lato, Arial, sans-serif';
      const titleLabel = this.screenState === 'MENU' ? 'Menu' : (this.apps.list.find(a => a.id === this.activeApp)?.label || 'App');
      ctx.fillText(titleLabel, 8, statusH + 10);
    }

    // 3. Main Pane
    const mainY = statusH + titleH;
    const softH = 24;
    const mainH = h - mainY - softH;

    if (this.screenState === 'HOME') {
      const wp = getWallpaperImage(() => { if (this.kernel.state === 'SHELL' && this.screenState === 'HOME') this.render(); });
      if (wp) {
        const scale = Math.max(w / wp.naturalWidth, mainH / wp.naturalHeight);
        const dw = wp.naturalWidth * scale, dh = wp.naturalHeight * scale;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, mainY, w, mainH); ctx.clip();
        ctx.drawImage(wp, (w - dw) / 2, mainY + (mainH - dh) / 2, dw, dh);
        ctx.fillStyle = 'rgba(8,18,36,0.28)';
        ctx.fillRect(0, mainY, w, mainH);
        ctx.restore();
      } else {
        const wg = ctx.createLinearGradient(0, mainY, 0, mainY + mainH);
        wg.addColorStop(0, theme.wallpaperTop);
        wg.addColorStop(1, theme.wallpaperBottom);
        ctx.fillStyle = wg;
        ctx.fillRect(0, mainY, w, mainH);
      }

      // Symbian Standby Clock on top-left
      ctx.fillStyle = 'rgba(10,22,42,0.45)';
      ctx.fillRect(10, mainY + 10, 122, 48);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px DynaPuff, DynaPuff, Lato, Arial, sans-serif';
      ctx.fillText(hhmm, 18, mainY + 26);
      ctx.font = '9px DynaPuff, Lato, Arial, sans-serif';
      ctx.fillStyle = '#cde4ff';
      ctx.fillText(now.toDateString(), 18, mainY + 45);

      ctx.textAlign = 'left';
    } else if (this.screenState === 'MENU') {
      ctx.fillStyle = theme.mainPaneBg;
      ctx.fillRect(0, mainY, w, mainH);
      const cols = 3, rows = Math.max(3, Math.ceil(this.apps.list.length / cols));
      const cellW = Math.floor((w - 16) / cols);
      const cellH = Math.floor((mainH - 10) / rows);
      const iconSize = rows > 3 ? 30 : 36;
      for (let i = 0; i < this.apps.list.length; i++) {
        const app = this.apps.list[i];
        const col = i % cols, row = Math.floor(i / cols);
        const cx = 8 + col * cellW, cy = mainY + 5 + row * cellH;
        const sel = i === this.menuIndex;
        if (sel) {
          ctx.fillStyle = theme.selectionBg;
          ctx.beginPath();
          ctx.roundRect(cx + 3, cy + 2, cellW - 6, cellH - 4, 8);
          ctx.fill();
        }
        drawSymbianAppIcon(ctx, app.id, cx + Math.round((cellW - iconSize) / 2), cy + 5, iconSize, sel, () => { if (this.kernel.state === 'SHELL' && this.screenState === 'MENU') this.render(); });
        ctx.fillStyle = sel ? theme.selectionText : theme.textPrimary;
        ctx.font = sel ? 'bold 9px DynaPuff, Lato, Arial, sans-serif' : '9px DynaPuff, Lato, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(app.label, cx + cellW / 2, cy + cellH - 9, cellW - 8);
      }
      ctx.textAlign = 'left';
    } else if (this.screenState === 'APP' && this.activeApp) {
      this.apps.render(this.activeApp, ctx, { x: 0, y: mainY, w, h: mainH });
    }

    // 4. Control Pane (Softkey bar)
    const softY = h - softH;
    const cg = ctx.createLinearGradient(0, softY, 0, h);
    cg.addColorStop(0, theme.softkeyBgTop);
    cg.addColorStop(1, theme.softkeyBgBottom);
    ctx.fillStyle = cg;
    ctx.fillRect(0, softY, w, softH);
    ctx.strokeStyle = '#9bb6d4';
    ctx.beginPath(); ctx.moveTo(0, softY + 0.5); ctx.lineTo(w, softY + 0.5); ctx.stroke();

    const [leftLbl, rightLbl] = this.screenState === 'HOME'
      ? ['Menu', 'Games']
      : (this.screenState === 'MENU' ? ['Open', 'Back'] : this.apps.softkeys(this.activeApp));

    ctx.fillStyle = theme.softkeyText;
    ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(leftLbl, 10, softY + softH / 2);
    ctx.textAlign = 'right';
    ctx.fillText(rightLbl, w - 10, softY + softH / 2);

    // Sync HTML softkey labels
    const softBtns = typeof document !== 'undefined' ? document.querySelectorAll('.softkey') : [];
    if (softBtns[0]) softBtns[0].textContent = leftLbl;
    if (softBtns[1]) softBtns[1].textContent = rightLbl;

    ctx.restore();
    presentFrame();
  }
}
