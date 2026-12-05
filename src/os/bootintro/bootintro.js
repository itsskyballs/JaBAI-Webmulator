/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Esmeringhoy Boot Intro (6s solid black splash + 0.2s frame sequence + 32kbps audio)

function getSharedAudioContext() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!window.__jabaiBootAudioCtx) {
    window.__jabaiBootAudioCtx = new AC();
  }
  return window.__jabaiBootAudioCtx;
}

export async function runBootIntro({ ctx, width, height, presentFrame, config, isCancelled }) {
  const splashTitle = 'JaBAI Mobile Interface Shell';
  const splashMs = Math.max(500, Number(config?.bootSplash?.durationMs ?? 6000));
  const audioUrl = config?.bootintro?.audioUrl || './src/os/bootintro/bootintro.mp3';

  // Preload bootintro audio bytes during the 6-second splash
  const audioCtx = getSharedAudioContext();
  let decodedBuffer = null;
  const audioBytesPromise = fetch(audioUrl)
    .then(r => (r.ok ? r.arrayBuffer() : null))
    .then(async buf => {
      if (buf && audioCtx) {
        try { decodedBuffer = await audioCtx.decodeAudioData(buf.slice(0)); } catch {}
      }
      return buf;
    })
    .catch(() => null);

  let htmlAudio = null;
  try {
    htmlAudio = new Audio(audioUrl);
    htmlAudio.preload = 'auto';
    htmlAudio.volume = 0.85;
  } catch {}

  let phase2StartedAt = 0;
  let audioStarted = false;
  let bufferSource = null;

  const tryStartAudio = async () => {
    if (audioStarted || !phase2StartedAt || isCancelled()) return;
    const offsetSec = Math.max(0, (performance.now() - phase2StartedAt) / 1000);
    if (audioCtx) {
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch {}
      }
      if (audioCtx.state === 'running' && decodedBuffer) {
        if (offsetSec < decodedBuffer.duration) {
          try {
            bufferSource = audioCtx.createBufferSource();
            bufferSource.buffer = decodedBuffer;
            const gain = audioCtx.createGain();
            gain.gain.value = 0.9;
            bufferSource.connect(gain);
            gain.connect(audioCtx.destination);
            bufferSource.start(0, offsetSec);
            audioStarted = true;
            return;
          } catch {}
        }
      }
    }
    if (htmlAudio) {
      try {
        if (offsetSec > 0.15 && Number.isFinite(htmlAudio.duration) && offsetSec < htmlAudio.duration) {
          htmlAudio.currentTime = offsetSec;
        }
        await htmlAudio.play();
        audioStarted = true;
      } catch {}
    }
  };

  const unlockGesture = () => {
    if (audioCtx && audioCtx.state === 'suspended') {
      void audioCtx.resume().then(() => { if (phase2StartedAt) void tryStartAudio(); }).catch(() => {});
    } else if (phase2StartedAt) {
      void tryStartAudio();
    }
  };
  if (typeof document !== 'undefined') {
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) {
      document.addEventListener(ev, unlockGesture, { passive: true });
    }
  }

  const cleanupListeners = () => {
    if (typeof document !== 'undefined') {
      for (const ev of ['pointerdown', 'keydown', 'touchstart', 'click']) {
        document.removeEventListener(ev, unlockGesture);
      }
    }
  };

  const drawSplash = () => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px DynaPuff, Lato, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(splashTitle, width / 2, height / 2, width - 20);
    ctx.restore();
    presentFrame();
  };

  // Phase 1: 6-second solid black "JaBAI Mobile Interface Shell" splash (non-skippable)
  const splashStart = performance.now();
  drawSplash();
  while (!isCancelled()) {
    const elapsed = performance.now() - splashStart;
    if (elapsed >= splashMs) break;
    await new Promise(r => setTimeout(r, Math.min(200, splashMs - elapsed)));
  }
  if (isCancelled()) {
    cleanupListeners();
    return { skipped: false };
  }

  await audioBytesPromise;

  // Phase 2: 0.2s frame-sliced video intro + 32kbps audio (non-skippable)
  const frameCount = Number(config?.bootintro?.frameCount || 48);
  const frameIntervalMs = Number(config?.bootintro?.frameIntervalMs || 200);
  const pattern = config?.bootintro?.framePattern || './src/os/bootintro/frames/frame_{index}.jpg';

  const preloadFrame = (idx) => new Promise(resolve => {
    const num = String(idx).padStart(3, '0');
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = pattern.replace('{index}', num);
  });

  const framePromises = [];
  for (let i = 1; i <= frameCount; i++) framePromises.push(preloadFrame(i));

  phase2StartedAt = performance.now();
  void tryStartAudio();

  const introStart = phase2StartedAt;
  for (let i = 0; i < frameCount; i++) {
    if (isCancelled()) break;
    const targetTime = introStart + i * frameIntervalMs;
    const waitMs = targetTime - performance.now();
    if (waitMs > 4) await new Promise(r => setTimeout(r, waitMs));
    if (isCancelled()) break;
    const img = await framePromises[i];
    if (img) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      ctx.restore();
      presentFrame();
    }
  }

  cleanupListeners();
  try { bufferSource?.stop(); } catch {}
  try { htmlAudio?.pause(); } catch {}
  return { skipped: false };
}
