/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Esmeringhoy Mobile Interface (EMI) OS Boot Entry Point

import { runBootIntro } from './bootintro/bootintro.js';
import { EmiAudioDaemon } from './daemon/audio-daemon.js';
import { EmiStorageDaemon } from './daemon/storage-daemon.js';
import { EmiPowerDaemon, EmiInputDaemon } from './daemon/power-daemon.js';
import { EsmeringhoyMicrokernel } from './microkernel.js';
import { EsmeringhoyShell } from './shell/shell.js';

export async function bootUyabOS(host) {
  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined') {
    try {
      const f = new FontFace('DynaPuff', 'url(./src/os/assets/DynaPuff.ttf)');
      const loaded = await f.load();
      document.fonts.add(loaded);
    } catch {}
  }
  let bootConfig = {
    brand: 'Uyab Mobile',
    osName: 'Esmeringhoy Mobile Interface',
    bootSplash: { title: 'JaBAI Webmulator Mobile Shell', durationMs: 6000 },
    bootintro: { frameCount: 48, frameIntervalMs: 200, framePattern: './src/os/bootintro/frames/frame_{index}.jpg', audioUrl: './src/os/bootintro/bootintro.mp3' }
  };
  let theme = {
    statusBarBgTop: '#103a6b', statusBarBgBottom: '#1b5da8', titlePaneBg: '#215c9e',
    mainPaneBg: '#eef4fb', wallpaperTop: '#102848', wallpaperBottom: '#2d6cb5',
    selectionBg: '#2b7de0', selectionText: '#ffffff', textPrimary: '#102236',
    softkeyBgTop: '#dce7f5', softkeyBgBottom: '#b8cce4', softkeyText: '#0e2744'
  };
  try {
    const res = await fetch('./src/os/bootloader.json');
    if (res.ok) bootConfig = await res.json();
  } catch {}
  try {
    const res = await fetch('./src/os/assets/os-theme.json');
    if (res.ok) theme = await res.json();
  } catch {}

  const settings = host.getSettings?.() || {};
  const audio = new EmiAudioDaemon(settings.emi || {});
  const storage = new EmiStorageDaemon();
  const power = new EmiPowerDaemon();
  const input = new EmiInputDaemon(audio, power);

  const kernel = new EsmeringhoyMicrokernel({
    bootConfig,
    theme,
    daemons: { audio, storage, power, input },
    host
  });

  const shell = new EsmeringhoyShell(kernel);
  let cancelled = false;

  input.setHandler((key, pressed) => {
    if (kernel.state === 'BOOT') {
      return false;
    }
    if (kernel.state === 'SHELL') {
      return shell.handleKey(key, pressed);
    }
    return false;
  });

  kernel.on('game-start', () => shell.stop());
  kernel.on('game-exit', () => shell.start());

  const bootPromise = (async () => {
    await storage.ready;
    await runBootIntro({
      ctx: host.ctx,
      width: host.screen.width,
      height: host.screen.height,
      presentFrame: host.presentFrame,
      config: bootConfig,
      isCancelled: () => cancelled
    });
    if (cancelled) return;
    kernel.state = 'SHELL';
    shell.start();
  })();

  return {
    kernel,
    shell,
    daemons: { audio, storage, power, input },
    handleKey: (key, pressed) => input.dispatch(key, pressed),
    openGames: () => {
      if (kernel.state !== 'BOOT') {
        if (kernel.state === 'GAME') kernel.exitGameToShell();
        shell.openGames();
      }
    },
    shutdown: () => {
      cancelled = true;
      shell.stop();
      audio.setGameMuted(true);
    },
    ready: bootPromise
  };
}
