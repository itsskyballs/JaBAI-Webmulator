/* SPDX-License-Identifier: MIT */
// uyab mobile - esmeringhoy mobile interface icons and wallpaper loader

const ICON_PATHS = {
  music: './src/os/assets/icons/music.png',
  videos: './src/os/assets/icons/video_player.png',
  camera: './src/os/assets/icons/camera.png',
  gallery: './src/os/assets/icons/gallery.png',
  calendar: './src/os/assets/icons/calendar.png',
  calculator: './src/os/assets/icons/calculator.png',
  settings: './src/os/assets/icons/settings.png',
  games: './src/os/assets/icons/app.png',
  internet: './src/os/assets/icons/browser.png',
  radio: './src/os/assets/icons/fm_radio.png'
};

const WALLPAPER_PATHS = {
  flowers: './src/os/assets/icons/wallpaper.jpg',
  classic: './src/os/assets/icons/wallpaper_classic.jpg'
};

const imageCache = new Map();
const wallpaperCache = new Map();
let wallpaperChoice = 'flowers';

export function getWallpaperChoice() {
  return wallpaperChoice;
}

export function setWallpaperChoice(choice) {
  wallpaperChoice = (choice === 'classic' || choice === 'solid') ? choice : 'flowers';
}

export function getWallpaperImage(onLoad) {
  if (wallpaperChoice === 'solid') return null;
  const cached = wallpaperCache.get(wallpaperChoice);
  if (cached && cached.complete && cached.naturalWidth > 0) return cached;
  if (!wallpaperCache.has(wallpaperChoice) && typeof Image !== 'undefined') {
    const img = new Image();
    wallpaperCache.set(wallpaperChoice, img);
    img.onload = () => onLoad?.();
    img.src = WALLPAPER_PATHS[wallpaperChoice] || WALLPAPER_PATHS.flowers;
  }
  return null;
}

export function preloadSymbianIcons(onLoad) {
  if (typeof Image === 'undefined') return;
  for (const [id, src] of Object.entries(ICON_PATHS)) {
    if (imageCache.has(id)) continue;
    const img = new Image();
    img.onload = () => { imageCache.set(id, img); onLoad?.(); };
    img.src = src;
  }
}

export function drawSymbianAppIcon(ctx, id, x, y, size, selected = false, onLoad = null) {
  const img = imageCache.get(id);
  if (!img && typeof Image !== 'undefined') {
    preloadSymbianIcons(onLoad);
  }
  ctx.save();
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, size, size);
  } else {
    const r = Math.round(size * 0.22);
    ctx.fillStyle = selected ? '#2b7de0' : '#3a6fa8';
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, r);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(size * 0.42)}px DynaPuff, Lato, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(id || '?')[0].toLowerCase(), x + size / 2, y + size / 2);
  }
  ctx.restore();
}
