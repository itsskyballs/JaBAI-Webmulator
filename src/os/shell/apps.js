import { getWallpaperChoice, setWallpaperChoice } from '../assets/icons.js';
import { T9InputEngine } from '../../core/t9.js';
/* SPDX-License-Identifier: MIT */
// Uyab Mobile — Esmeringhoy Mobile Interface (EMI) Built-in Apps (9 Symbian S60 Apps)

function decodeIconBytesToImage(bytes) {
  if (!bytes || !bytes.length) return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      const mime = b[0] === 137 && b[1] === 80 ? 'image/png' : (b[0] === 255 && b[1] === 216 ? 'image/jpeg' : 'image/png');
      let bin = '';
      for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = `data:${mime};base64,${btoa(bin)}`;
    } catch { resolve(null); }
  });
}

export function createEmiApps(kernel, shell) {
  const storage = kernel.daemons.storage;
  const host = kernel.host;
  const iconCache = new Map();

  // Hidden file pickers for Music (.mp3) and Videos (.mp4)
  const makePicker = (accept, onFile) => {
    if (typeof document === 'undefined') return null;
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = accept;
    inp.hidden = true;
    document.body.appendChild(inp);
    inp.addEventListener('change', () => {
      const f = inp.files?.[0];
      if (f) onFile(f);
      inp.value = '';
    });
    return inp;
  };

  // --- 1. MUSIC (.mp3) ---
  const musicState = { audio: null, name: 'No MP3 loaded', playing: false, duration: 0, currentTime: 0, timer: 0 };
  const musicPicker = makePicker('.mp3,audio/mpeg,audio/*', file => {
    try {
      if (musicState.audio) { musicState.audio.pause(); }
      const reader = new FileReader();
      reader.onload = () => {
        const a = new Audio(reader.result);
        a.onloadedmetadata = () => { musicState.duration = a.duration || 0; shell.render(); };
        a.onended = () => { musicState.playing = false; shell.render(); };
        musicState.audio = a;
        musicState.name = file.name;
        musicState.playing = true;
        void a.play().catch(() => {});
        shell.render();
      };
      reader.readAsDataURL(file);
    } catch {}
  });

  // --- 2. VIDEOS (.mp4) ---
  const videoState = { video: null, name: 'No MP4 loaded', playing: false, raf: 0 };
  const videoPicker = makePicker('.mp4,video/mp4,video/*', file => {
    try {
      if (videoState.video) videoState.video.pause();
      const reader = new FileReader();
      reader.onload = () => {
        const v = document.createElement('video');
        v.playsInline = true;
        v.muted = false;
        v.src = reader.result;
        videoState.video = v;
        videoState.name = file.name;
        videoState.playing = true;
        void v.play().catch(() => {});
        shell.render();
      };
      reader.readAsDataURL(file);
    } catch {}
  });

  // --- 3. CAMERA (downscaled 160x120 photo & .3gp video saved to Gallery) ---
  const camState = {
    stream: null, videoEl: null, recorder: null, chunks: [],
    recording: false, syntheticAngle: 0, status: 'Ready (160x120)', active: false
  };
  const camCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (camCanvas) { camCanvas.width = 160; camCanvas.height = 120; }

  async function startCamera() {
    camState.active = true;
    camState.status = '160x120 Retro Cam';
    if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia && !camState.stream) {
      try {
        camState.stream = await navigator.mediaDevices.getUserMedia({ video: { width: 160, height: 120 }, audio: true });
        const v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.srcObject = camState.stream;
        await v.play();
        camState.videoEl = v;
        camState.status = 'Live 160x120';
      } catch {
        camState.status = 'Sim Cam (No HW)';
      }
    } else if (!camState.stream) {
      camState.status = 'Sim Cam (160x120)';
    }
    shell.render();
  }

  function stopCamera() {
    camState.active = false;
    if (camState.recording && camState.recorder) {
      try { camState.recorder.stop(); } catch {}
    }
    camState.recording = false;
    if (camState.stream) {
      for (const t of camState.stream.getTracks()) t.stop();
      camState.stream = null;
      camState.videoEl = null;
    }
  }

  function drawCameraFrame() {
    if (!camCanvas) return;
    const c = camCanvas.getContext('2d');
    if (camState.videoEl && camState.videoEl.readyState >= 2) {
      c.drawImage(camState.videoEl, 0, 0, 160, 120);
    } else {
      camState.syntheticAngle += 0.08;
      const g = c.createLinearGradient(0, 0, 0, 120);
      g.addColorStop(0, '#1a385c'); g.addColorStop(1, '#3b7a9e');
      c.fillStyle = g; c.fillRect(0, 0, 160, 120);
      c.fillStyle = '#ffd15c';
      c.beginPath();
      c.arc(80 + Math.cos(camState.syntheticAngle) * 35, 56 + Math.sin(camState.syntheticAngle) * 16, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.font = 'bold 9px monospace';
      c.fillText('UYAB 160x120 CAM', 8, 14);
      c.fillText(new Date().toLocaleTimeString(), 8, 112);
    }
  }

  async function takeCameraPhoto() {
    drawCameraFrame();
    if (!camCanvas) return;
    const dataUrl = camCanvas.toDataURL('image/jpeg', 0.65);
    const entry = await storage.saveMedia({ kind: 'photo', name: `IMG_${Date.now()}.jpg`, mime: 'image/jpeg', dataUrl, width: 160, height: 120 });
    camState.status = `Saved ${entry.name.slice(-12)}`;
    shell.render();
  }

  function toggleCameraVideo() {
    if (camState.recording) {
      try { camState.recorder?.stop(); } catch {}
      camState.recording = false;
      camState.status = 'Saving .3gp...';
      shell.render();
      return;
    }
    if (!camCanvas || typeof MediaRecorder === 'undefined') {
      camState.status = 'Recorder N/A';
      shell.render();
      return;
    }
    try {
      const stream = camState.stream || camCanvas.captureStream(10);
      const mime = ['video/3gpp', 'video/webm;codecs=vp8', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 96000 } : { videoBitsPerSecond: 96000 });
      camState.chunks = [];
      rec.ondataavailable = e => { if (e.data?.size) camState.chunks.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(camState.chunks, { type: mime || 'video/webm' });
        const reader = new FileReader();
        reader.onload = async () => {
          const entry = await storage.saveMedia({ kind: 'video', name: `VID_${Date.now()}.3gp`, mime: blob.type, dataUrl: reader.result, width: 160, height: 120 });
          camState.status = `Saved ${entry.name.slice(-12)}`;
          shell.render();
        };
        reader.readAsDataURL(blob);
      };
      rec.start();
      camState.recorder = rec;
      camState.recording = true;
      camState.status = 'REC 3GP...';
      shell.render();
    } catch {
      camState.status = 'REC failed';
      shell.render();
    }
  }

  // --- 4. GALLERY ---
  const galleryState = { index: 0, viewing: null, previewImg: null, previewVideo: null };

  // --- 5. CALENDAR ---
  const now = new Date();
  const calState = { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };

  // --- 6. CALCULATOR ---
  const calcState = { display: '0', acc: null, op: null, fresh: true };

  // --- 7. SETTINGS ---
  const settingsState = { index: 0, page: null, subIndex: 0 };

  // --- 8. GAMES ---
  const gamesState = { index: 0 };

  // --- 9. INTERNET (iframe) ---
  const netState = { url: 'https://example.com', draftUrl: 'https://example.com', t9: new T9InputEngine('Abc'), active: false, iframe: null };
  const RADIO_STATIONS = [
    { freq: '88.5 FM', name: 'SomaFM Groove Salad', url: 'https://ice1.somafm.com/groovesalad-128-mp3' },
    { freq: '91.3 FM', name: 'SomaFM Drone Zone', url: 'https://ice1.somafm.com/dronezone-128-mp3' },
    { freq: '94.7 FM', name: 'SomaFM DEF CON Radio', url: 'https://ice1.somafm.com/defcon-128-mp3' },
    { freq: '98.1 FM', name: 'SomaFM Lush', url: 'https://ice1.somafm.com/lush-128-mp3' },
    { freq: '101.9 FM', name: 'Radio Paradise', url: 'https://stream.radioparadise.com/mp3-128' },
    { freq: '105.5 FM', name: 'SomaFM Beat Blender', url: 'https://ice1.somafm.com/beatblender-128-mp3' }
  ];
  const radioState = { index: 0, playing: false, volume: 0.8, status: 'Stopped', audio: null };
  function mountIframe(url) {
    netState.url = url;
    netState.active = true;
    if (typeof document === 'undefined') return;
    if (!netState.iframe) {
      const f = document.createElement('iframe');
      f.sandbox = 'allow-scripts allow-forms allow-same-origin';
      f.style.cssText = 'position:absolute;z-index:20;border:1px solid #215c9e;background:#fff;border-radius:4px;';
      netState.iframe = f;
    }
    const screenEl = host.screen;
    const stage = screenEl?.parentElement;
    if (stage && netState.iframe.parentElement !== stage) {
      stage.appendChild(netState.iframe);
    }
    const r = screenEl.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const scaleY = r.height / 320;
    const topPx = (r.top - sr.top) + Math.round(44 * scaleY);
    const botPx = Math.round(26 * scaleY);
    netState.iframe.style.left = `${Math.round(r.left - sr.left + 4)}px`;
    netState.iframe.style.top = `${topPx}px`;
    netState.iframe.style.width = `${Math.max(120, Math.round(r.width - 8))}px`;
    netState.iframe.style.height = `${Math.max(100, Math.round(r.height - (topPx - (r.top - sr.top)) - botPx))}px`;
    netState.iframe.style.display = 'block';
    netState.iframe.src = url;
  }
  function unmountIframe() {
    netState.active = false;
    if (netState.iframe) netState.iframe.style.display = 'none';
  }

  return {
    list: [
      { id: 'music', label: 'Music' },
      { id: 'videos', label: 'Videos' },
      { id: 'camera', label: 'Camera' },
      { id: 'gallery', label: 'Gallery' },
      { id: 'calendar', label: 'Calendar' },
      { id: 'calculator', label: 'Calculator' },
      { id: 'settings', label: 'Settings' },
      { id: 'games', label: 'Games' },
      { id: 'internet', label: 'Internet' },
      { id: 'radio', label: 'Radio' }
    ],

    onEnter(appId) {
      if (appId === 'camera') void startCamera();
      if (appId === 'internet') mountIframe(netState.url);
    },

    onExit(appId) {
      if (appId === 'camera') stopCamera();
      if (appId === 'internet') unmountIframe();
      if (appId === 'gallery' && galleryState.previewVideo) {
        galleryState.previewVideo.pause();
        galleryState.previewVideo = null;
      }
    },

    softkeys(appId) {
      if (appId === 'music') return ['Open MP3', 'Back'];
      if (appId === 'videos') return ['Open MP4', 'Back'];
      if (appId === 'camera') return [camState.recording ? 'Stop 3GP' : 'Rec 3GP', 'Back'];
      if (appId === 'gallery') return [galleryState.viewing ? 'Delete' : 'Open', 'Back'];
      if (appId === 'calendar') return ['Today', 'Back'];
      if (appId === 'calculator') return ['Clear', 'Back'];
      if (appId === 'settings') return ['Toggle', 'Back'];
      if (appId === 'games') return ['Launch', 'Back'];
      if (appId === 'internet') return ['Go URL', 'Back'];
      return ['Options', 'Back'];
    },

    render(appId, ctx, area) {
      const { x, y, w, h } = area;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.fillStyle = '#eef4fb';
      ctx.fillRect(x, y, w, h);

      if (appId === 'music') {
        ctx.fillStyle = '#142d4c'; ctx.font = 'bold 12px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText('EMI Music Player (MP3)', x + 10, y + 20);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 10, y + 34, w - 20, 68);
        ctx.strokeStyle = '#9bb8d6'; ctx.strokeRect(x + 10, y + 34, w - 20, 68);
        ctx.fillStyle = '#102236'; ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(musicState.name.slice(0, 28), x + 18, y + 54, w - 36);
        ctx.fillStyle = '#4f6d8a'; ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
        const cur = musicState.audio?.currentTime || 0, dur = musicState.duration || 0;
        ctx.fillText(`${musicState.playing ? 'Playing' : 'Paused'}  ${Math.floor(cur)}s / ${Math.floor(dur)}s`, x + 18, y + 74);
        ctx.fillStyle = '#d3e1f0'; ctx.fillRect(x + 18, y + 86, w - 36, 6);
        ctx.fillStyle = '#2b7de0'; ctx.fillRect(x + 18, y + 86, Math.round((w - 36) * (dur ? Math.min(1, cur / dur) : 0)), 6);
        ctx.fillStyle = '#415a73'; ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText('Select: Play/Pause · LSK: Load MP3', x + 10, y + 128);
      } else if (appId === 'videos') {
        ctx.fillStyle = '#101824'; ctx.fillRect(x, y, w, h);
        if (videoState.video && videoState.video.readyState >= 2) {
          ctx.drawImage(videoState.video, x + 4, y + 18, w - 8, h - 42);
        } else {
          ctx.fillStyle = '#9ec4e8'; ctx.font = '11px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText('EMI Video Player (MP4)', x + 14, y + 40);
          ctx.fillText(videoState.name.slice(0, 28), x + 14, y + 62);
          ctx.fillText('Press LSK to pick an .mp4 file', x + 14, y + 86);
        }
        ctx.fillStyle = '#ffffff'; ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(videoState.playing ? 'Playing (Select: Pause)' : 'Paused (Select: Play)', x + 10, y + h - 8);
      } else if (appId === 'camera') {
        drawCameraFrame();
        ctx.fillStyle = '#0e1722'; ctx.fillRect(x, y, w, h);
        if (camCanvas) ctx.drawImage(camCanvas, x + 8, y + 14, w - 16, Math.round((w - 16) * 0.75));
        ctx.fillStyle = camState.recording ? '#ff4d4d' : '#ffffff';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(camState.status, x + 10, y + h - 24);
        ctx.fillStyle = '#a8c6e6'; ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText('Select: Photo · LSK: Rec/Stop 3GP', x + 10, y + h - 8);
      } else if (appId === 'gallery') {
        const items = storage.listMedia();
        if (galleryState.viewing) {
          const it = galleryState.viewing;
          ctx.fillStyle = '#111'; ctx.fillRect(x, y, w, h);
          if (it.kind === 'photo') {
            if (!galleryState.previewImg || galleryState.previewImg.src !== it.dataUrl) {
              const im = new Image(); im.onload = () => shell.render(); im.src = it.dataUrl;
              galleryState.previewImg = im;
            }
            if (galleryState.previewImg.complete) ctx.drawImage(galleryState.previewImg, x + 8, y + 20, w - 16, Math.round((w - 16) * 0.75));
          } else if (galleryState.previewVideo && galleryState.previewVideo.readyState >= 2) {
            ctx.drawImage(galleryState.previewVideo, x + 8, y + 20, w - 16, Math.round((w - 16) * 0.75));
          }
          ctx.fillStyle = '#fff'; ctx.font = '10px monospace';
          ctx.fillText(`${it.name} (${it.kind})`, x + 10, y + h - 10);
        } else {
          ctx.fillStyle = '#142d4c'; ctx.font = 'bold 12px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText(`Gallery (${items.length})`, x + 10, y + 18);
          if (!items.length) {
            ctx.fillStyle = '#516982'; ctx.font = '11px DynaPuff, Lato, Arial, sans-serif';
            ctx.fillText('No saved photos or 3gp videos.', x + 10, y + 48);
          } else {
            const rowH = 26;
            const start = Math.max(0, galleryState.index - 5);
            for (let i = start; i < Math.min(items.length, start + 7); i++) {
              const ry = y + 26 + (i - start) * rowH;
              const sel = i === galleryState.index;
              if (sel) { ctx.fillStyle = '#2b7de0'; ctx.fillRect(x + 6, ry, w - 12, rowH - 2); }
              ctx.fillStyle = sel ? '#fff' : '#102236';
              ctx.font = '11px DynaPuff, Lato, Arial, sans-serif';
              ctx.fillText(`[${items[i].kind === 'video' ? '3GP' : 'JPG'}] ${items[i].name.slice(0, 22)}`, x + 12, ry + 16);
            }
          }
        }
      } else if (appId === 'calendar') {
        const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        ctx.fillStyle = '#215c9e'; ctx.fillRect(x, y, w, 24);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(`< ${months[calState.month]} ${calState.year} >`, x + 10, y + 16);
        const days = ['Su','Mo','Tu','We','Th','Fr','Sa'];
        const cw = Math.floor((w - 16) / 7);
        ctx.fillStyle = '#415a73'; ctx.font = 'bold 10px DynaPuff, Lato, Arial, sans-serif';
        for (let d = 0; d < 7; d++) ctx.fillText(days[d], x + 10 + d * cw, y + 40);
        const first = new Date(calState.year, calState.month, 1).getDay();
        const total = new Date(calState.year, calState.month + 1, 0).getDate();
        for (let day = 1; day <= total; day++) {
          const cell = first + day - 1;
          const col = cell % 7, row = Math.floor(cell / 7);
          const cx = x + 8 + col * cw, cy = y + 48 + row * 24;
          const isSel = day === calState.day;
          if (isSel) { ctx.fillStyle = '#2b7de0'; ctx.fillRect(cx, cy, cw - 2, 20); }
          ctx.fillStyle = isSel ? '#fff' : '#102236';
          ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText(String(day), cx + 5, cy + 14);
        }
      } else if (appId === 'calculator') {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 10, y + 10, w - 20, 40);
        ctx.strokeStyle = '#7e9ab8'; ctx.strokeRect(x + 10, y + 10, w - 20, 40);
        ctx.fillStyle = '#102236'; ctx.font = 'bold 18px monospace';
        ctx.textAlign = 'right';
        ctx.fillText(String(calcState.display).slice(0, 14), x + w - 16, y + 36);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#334e68'; ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText('0-9: Digits · *: Decimal · #: =', x + 12, y + 70);
        ctx.fillText('Up:+  Down:-  Left:x  Right:/  Center:=', x + 12, y + 88);
        ctx.fillText(`Pending op: ${calcState.op || 'none'}`, x + 12, y + 110);
      } else if (appId === 'settings') {
        const s = host.getSettings();
        const lib = host.getLibrary();
        const media = kernel.daemons.storage.listMedia();
        const topItems = ['General', 'Contents', 'Display', 'Wallpaper', 'About'];
        let heading = 'Settings';
        let rows = topItems;
        let activeIdx = settingsState.index;
        if (settingsState.page === 'General') {
          heading = 'General';
          rows = [
            `key beep: ${kernel.daemons.audio.enabled ? 'on' : 'off'}`,
            `soundtrip gain: ${Math.round((s.soundtrip?.masterGain ?? 0.35) * 100)}%`
          ];
          activeIdx = settingsState.subIndex;
        } else if (settingsState.page === 'Contents') {
          heading = 'Contents';
          rows = [
            `games loaded: ${lib.length}`,
            `gallery items: ${media.length}`,
            `storage: indexeddb`
          ];
          activeIdx = settingsState.subIndex;
        } else if (settingsState.page === 'Display') {
          heading = 'Display';
          rows = [
            `resolution: ${host.screen.width}x${host.screen.height}`,
            `font: dynapuff`,
            `home clock: top-left`
          ];
          activeIdx = settingsState.subIndex;
        } else if (settingsState.page === 'Wallpaper') {
          heading = 'Wallpaper';
          const curWp = getWallpaperChoice();
          rows = [
            `flowers ${curWp === 'flowers' ? '(active)' : ''}`,
            `classic ${curWp === 'classic' ? '(active)' : ''}`,
            `solid ${curWp === 'solid' ? '(active)' : ''}`
          ];
          activeIdx = settingsState.subIndex;
        } else if (settingsState.page === 'About') {
          heading = 'About';
          rows = [
            'Uyab Mobile',
            'Esmeringhoy Mobile Interface',
            'JaBAI Webmulator 0.5.0 BETA'
          ];
          activeIdx = settingsState.subIndex;
        }
        ctx.fillStyle = '#142d4c'; ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(heading, x + 10, y + 18);
        for (let i = 0; i < rows.length; i++) {
          const ry = y + 28 + i * 28;
          const sel = i === activeIdx;
          if (sel) { ctx.fillStyle = '#2b7de0'; ctx.fillRect(x + 6, ry, w - 12, 24); }
          ctx.fillStyle = sel ? '#fff' : '#102236';
          ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText(rows[i], x + 12, ry + 16, w - 24);
        }
      } else if (appId === 'games') {
        const lib = host.getLibrary();
        ctx.fillStyle = '#142d4c'; ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(`Games (${lib.length})`, x + 10, y + 18);
        if (!lib.length) {
          ctx.fillStyle = '#516982'; ctx.font = '11px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText('No JARs loaded.', x + 10, y + 48);
        } else {
          const rowH = 30;
          const start = Math.max(0, gamesState.index - 4);
          for (let i = start; i < Math.min(lib.length, start + 6); i++) {
            const item = lib[i];
            const ry = y + 26 + (i - start) * rowH;
            const sel = i === gamesState.index;
            if (sel) { ctx.fillStyle = '#2b7de0'; ctx.fillRect(x + 6, ry, w - 12, rowH - 2); }
            // Render parsed MIDlet-Icon from JAR!
            const iconKey = item.id;
            if (item.jar?.iconBytes && !iconCache.has(iconKey)) {
              iconCache.set(iconKey, null);
              void decodeIconBytesToImage(item.jar.iconBytes).then(img => {
                if (img) { iconCache.set(iconKey, img); shell.render(); }
              });
            }
            const iconImg = iconCache.get(iconKey);
            if (iconImg) {
              ctx.drawImage(iconImg, x + 10, ry + 3, 22, 22);
            } else {
              ctx.fillStyle = sel ? 'rgba(255,255,255,0.28)' : '#c7daee';
              ctx.fillRect(x + 10, ry + 3, 22, 22);
              ctx.fillStyle = sel ? '#fff' : '#215c9e';
              ctx.font = 'bold 11px sans-serif';
              ctx.fillText('J', x + 18, ry + 18);
            }
            ctx.fillStyle = sel ? '#fff' : '#102236';
            ctx.font = 'bold 11px DynaPuff, Lato, Arial, sans-serif';
            ctx.fillText(String(item.name || item.jar?.fileName || 'MIDlet').slice(0, 22), x + 38, ry + 13, w - 48);
            ctx.fillStyle = sel ? '#d9ecff' : '#516982';
            ctx.font = '9px DynaPuff, Lato, Arial, sans-serif';
            ctx.fillText(String(item.vendor || 'J2ME').slice(0, 26), x + 38, ry + 24, w - 48);
          }
        }
      } else if (appId === 'internet') {
        const preview = netState.t9.getDisplayText(netState.draftUrl);
        ctx.fillStyle = '#142d4c'; ctx.font = 'bold 10px monospace';
        ctx.fillText(`URL [${netState.t9.mode}]: ${preview.slice(-22)}`, x + 8, y + 14);
      } else if (appId === 'radio') {
        const st = RADIO_STATIONS[radioState.index];
        ctx.fillStyle = '#142d4c';
        ctx.fillRect(x + 8, y + 8, w - 16, 62);
        ctx.fillStyle = '#7be3ff';
        ctx.font = 'bold 18px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(st.freq, x + 16, y + 32);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(st.name, x + 16, y + 52, w - 32);
        ctx.fillStyle = '#9ecaff';
        ctx.font = '9px DynaPuff, Lato, Arial, sans-serif';
        ctx.fillText(`${radioState.status} · Vol ${Math.round(radioState.volume * 100)}%`, x + 16, y + 65);
        for (let i = 0; i < RADIO_STATIONS.length; i++) {
          const ry = y + 78 + i * 24;
          const sel = i === radioState.index;
          if (sel) { ctx.fillStyle = '#2b7de0'; ctx.fillRect(x + 8, ry, w - 16, 22); }
          ctx.fillStyle = sel ? '#ffffff' : '#102236';
          ctx.font = '10px DynaPuff, Lato, Arial, sans-serif';
          ctx.fillText(`${RADIO_STATIONS[i].freq} · ${RADIO_STATIONS[i].name}`, x + 14, ry + 15, w - 28);
        }
      }
      ctx.restore();
    },

    handleKey(appId, key, pressed) {
      if (!pressed) return false;
      if (key === 'SOFT2') {
        if (appId === 'settings' && settingsState.page) {
          settingsState.page = null;
          settingsState.subIndex = 0;
          shell.render();
          return true;
        }
        if (appId === 'gallery' && galleryState.viewing) {
          galleryState.viewing = null;
          if (galleryState.previewVideo) { galleryState.previewVideo.pause(); galleryState.previewVideo = null; }
          shell.render();
          return true;
        }
        return false; // let shell return to menu
      }
      if (appId === 'music') {
        if (key === 'SOFT1') { musicPicker?.click(); return true; }
        if (key === 'FIRE' && musicState.audio) {
          if (musicState.playing) { musicState.audio.pause(); musicState.playing = false; }
          else { void musicState.audio.play().catch(() => {}); musicState.playing = true; }
          shell.render();
          return true;
        }
      } else if (appId === 'videos') {
        if (key === 'SOFT1') { videoPicker?.click(); return true; }
        if (key === 'FIRE' && videoState.video) {
          if (videoState.playing) { videoState.video.pause(); videoState.playing = false; }
          else { void videoState.video.play().catch(() => {}); videoState.playing = true; }
          shell.render();
          return true;
        }
      } else if (appId === 'camera') {
        if (key === 'FIRE' || key === '1') { void takeCameraPhoto(); return true; }
        if (key === 'SOFT1' || key === '2') { toggleCameraVideo(); return true; }
      } else if (appId === 'gallery') {
        const items = storage.listMedia();
        if (galleryState.viewing) {
          if (key === 'SOFT1') {
            void storage.deleteMedia(galleryState.viewing.id);
            galleryState.viewing = null;
            galleryState.index = Math.max(0, Math.min(items.length - 2, galleryState.index));
            shell.render();
            return true;
          }
        } else if (items.length) {
          if (key === 'UP') { galleryState.index = (galleryState.index - 1 + items.length) % items.length; shell.render(); return true; }
          if (key === 'DOWN') { galleryState.index = (galleryState.index + 1) % items.length; shell.render(); return true; }
          if (key === 'FIRE' || key === 'SOFT1') {
            const it = items[galleryState.index];
            galleryState.viewing = it;
            if (it.kind === 'video') {
              const v = document.createElement('video');
              v.src = it.dataUrl; v.loop = true; v.playsInline = true;
              void v.play().catch(() => {});
              galleryState.previewVideo = v;
            }
            shell.render();
            return true;
          }
        }
      } else if (appId === 'calendar') {
        if (key === 'LEFT') calState.day = Math.max(1, calState.day - 1);
        else if (key === 'RIGHT') calState.day = Math.min(31, calState.day + 1);
        else if (key === 'UP') calState.month = (calState.month + 11) % 12;
        else if (key === 'DOWN') calState.month = (calState.month + 1) % 12;
        else if (key === 'SOFT1') { const d = new Date(); calState.year = d.getFullYear(); calState.month = d.getMonth(); calState.day = d.getDate(); }
        shell.render();
        return true;
      } else if (appId === 'calculator') {
        const evalOp = () => {
          const cur = parseFloat(calcState.display) || 0;
          if (calcState.acc === null || !calcState.op) return cur;
          if (calcState.op === '+') return calcState.acc + cur;
          if (calcState.op === '-') return calcState.acc - cur;
          if (calcState.op === '*') return calcState.acc * cur;
          if (calcState.op === '/') return cur === 0 ? 0 : calcState.acc / cur;
          return cur;
        };
        if (/^[0-9]$/.test(key)) {
          calcState.display = calcState.fresh ? key : (calcState.display === '0' ? key : calcState.display + key);
          calcState.fresh = false;
        } else if (key === '*') {
          if (!calcState.display.includes('.')) { calcState.display += '.'; calcState.fresh = false; }
        } else if (key === 'SOFT1') {
          calcState.display = '0'; calcState.acc = null; calcState.op = null; calcState.fresh = true;
        } else if (key === 'UP' || key === 'DOWN' || key === 'LEFT' || key === 'RIGHT') {
          calcState.acc = evalOp();
          calcState.display = String(calcState.acc);
          calcState.op = ({ UP: '+', DOWN: '-', LEFT: '*', RIGHT: '/' })[key];
          calcState.fresh = true;
        } else if (key === 'FIRE' || key === '#') {
          calcState.display = String(evalOp());
          calcState.acc = null; calcState.op = null; calcState.fresh = true;
        }
        shell.render();
        return true;
      } else if (appId === 'settings') {
        const topItems = ['General', 'Contents', 'Display', 'Wallpaper', 'About'];
        const pageLens = { General: 2, Contents: 3, Display: 3, Wallpaper: 3, About: 3 };
        if (settingsState.page) {
          const len = pageLens[settingsState.page] || 1;
          if (key === 'UP') { settingsState.subIndex = (settingsState.subIndex - 1 + len) % len; shell.render(); return true; }
          if (key === 'DOWN') { settingsState.subIndex = (settingsState.subIndex + 1) % len; shell.render(); return true; }
          if (key === 'FIRE' || key === 'SOFT1') {
            const s = host.getSettings();
            if (settingsState.page === 'General') {
              if (settingsState.subIndex === 0) kernel.daemons.audio.setEnabled(!kernel.daemons.audio.enabled);
              else if (settingsState.subIndex === 1) {
                const next = ((s.soundtrip?.masterGain ?? 0.35) + 0.25) > 1.0 ? 0.15 : Math.min(1, (s.soundtrip?.masterGain ?? 0.35) + 0.25);
                host.updateSoundtripGain?.(next);
              }
            } else if (settingsState.page === 'Wallpaper') {
              const choices = ['flowers', 'classic', 'solid'];
              setWallpaperChoice(choices[settingsState.subIndex] || 'flowers');
            }
            shell.render();
            return true;
          }
        } else {
          if (key === 'UP') { settingsState.index = (settingsState.index + 4) % 5; shell.render(); return true; }
          if (key === 'DOWN') { settingsState.index = (settingsState.index + 1) % 5; shell.render(); return true; }
          if (key === 'FIRE' || key === 'SOFT1') {
            settingsState.page = topItems[settingsState.index];
            settingsState.subIndex = 0;
            shell.render();
            return true;
          }
        }
      } else if (appId === 'games') {
        const lib = host.getLibrary();
        if (!lib.length) return false;
        if (key === 'UP') { gamesState.index = (gamesState.index - 1 + lib.length) % lib.length; shell.render(); return true; }
        if (key === 'DOWN') { gamesState.index = (gamesState.index + 1) % lib.length; shell.render(); return true; }
        if (key === 'FIRE' || key === 'SOFT1') {
          void kernel.spawnMidlet(lib[gamesState.index]);
          return true;
        }
      } else if (appId === 'internet') {
        if (/^[0-9*#]$/.test(String(key)) || key === 'LEFT') {
          const k = key === 'LEFT' ? 'BACKSPACE' : String(key);
          const res = netState.t9.handleKey(k, netState.draftUrl, 128);
          netState.draftUrl = res.text;
          shell.render();
          return true;
        }
        if (key === 'FIRE') {
          const committed = netState.t9.commit(netState.draftUrl, 128).trim();
          if (committed) {
            netState.draftUrl = committed;
            mountIframe(/^https?:\/\//i.test(committed) ? committed : `https://${committed}`);
          }
          shell.render();
          return true;
        }
        if (key === 'SOFT1' && typeof window !== 'undefined') {
          const next = window.prompt('Enter URL for EMI Internet:', netState.draftUrl || netState.url);
          if (next) {
            netState.draftUrl = next;
            mountIframe(/^https?:\/\//i.test(next) ? next : `https://${next}`);
          }
          shell.render();
          return true;
        }
      } else if (appId === 'radio') {
        const tune = (idx) => {
          radioState.index = (idx + RADIO_STATIONS.length) % RADIO_STATIONS.length;
          if (radioState.playing) startRadio();
        };
        const startRadio = () => {
          const st = RADIO_STATIONS[radioState.index];
          try {
            if (!radioState.audio) radioState.audio = new Audio();
            radioState.audio.pause();
            radioState.audio.src = st.url;
            radioState.audio.volume = radioState.volume;
            radioState.playing = true;
            radioState.status = 'Tuning...';
            void radioState.audio.play().then(() => {
              radioState.status = 'Live';
              shell.render();
            }).catch(() => {
              radioState.playing = false;
              radioState.status = 'Stream blocked/offline';
              shell.render();
            });
          } catch {
            radioState.playing = false;
            radioState.status = 'Unavailable';
          }
        };
        if (key === 'UP') { tune(radioState.index - 1); shell.render(); return true; }
        if (key === 'DOWN') { tune(radioState.index + 1); shell.render(); return true; }
        if (key === 'LEFT') {
          radioState.volume = Math.max(0, Math.round((radioState.volume - 0.1) * 10) / 10);
          if (radioState.audio) radioState.audio.volume = radioState.volume;
          shell.render(); return true;
        }
        if (key === 'RIGHT') {
          radioState.volume = Math.min(1, Math.round((radioState.volume + 0.1) * 10) / 10);
          if (radioState.audio) radioState.audio.volume = radioState.volume;
          shell.render(); return true;
        }
        if (key === 'FIRE' || key === 'SOFT1') {
          if (radioState.playing) {
            radioState.audio?.pause();
            radioState.playing = false;
            radioState.status = 'Stopped';
          } else {
            startRadio();
          }
          shell.render();
          return true;
        }
      }
      return false;
    },

    tick() {
      if (shell.activeApp === 'camera' && camState.active) shell.render();
      else if (shell.activeApp === 'videos' && videoState.playing) shell.render();
      else if (shell.activeApp === 'music' && musicState.playing) shell.render();
      else if (shell.activeApp === 'gallery' && galleryState.viewing?.kind === 'video') shell.render();
    }
  };
}
