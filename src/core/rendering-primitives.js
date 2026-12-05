/* SPDX-License-Identifier: MIT */

export function canvasFont(fontN = {}) {
  const size = fontN.height || 12;
  const italic = (fontN.style & 2) ? 'italic ' : '';
  const bold = (fontN.style & 1) ? 'bold ' : '';
  const family = fontN.face === 32 ? 'monospace' : 'DynaPuff, Lato, Arial, sans-serif';
  return `${italic}${bold}${size}px ${family}`;
}

export function textAnchor(x, y, width, metrics, size, mask = 0) {
  let px = x, py = y;
  if (mask & 1) px -= width / 2;
  else if (mask & 8) px -= width;
  const ascent = metrics?.fontBoundingBoxAscent || metrics?.actualBoundingBoxAscent || size * 0.8;
  const descent = metrics?.fontBoundingBoxDescent ?? metrics?.actualBoundingBoxDescent ?? size * 0.2;
  if (mask & 2) py += (ascent - descent) / 2;
  else if (mask & 32) py -= descent;
  else if (!(mask & 64)) py += ascent;
  return [px, py];
}

export function midpArcAngles(startAngle = 0, arcAngle = 0) {
  const start = -(Number(startAngle) || 0) * Math.PI / 180;
  const arc = Number(arcAngle) || 0;
  const end = -((Number(startAngle) || 0) + arc) * Math.PI / 180;
  return [start, end, arc > 0];
}

export function shouldClearCanvasFrame(isGameCanvas) {
  return !isGameCanvas;
}

export function createRGBPainter(createCanvas) {
  let scratchCanvas = null;
  let scratchContext = null;
  let cachedImageData = null;
  return function drawRGBPixels(target, pixels, offset, scanlength, x, y, width, height, processAlpha) {
    if (!pixels || width <= 0 || height <= 0 || width * height >= 1000000 || !Number.isFinite(scanlength)) return false;
    if (!scratchCanvas) {
      scratchCanvas = createCanvas();
      scratchCanvas.width = 1;
      scratchCanvas.height = 1;
      scratchContext = scratchCanvas.getContext('2d');
    }
    if (scratchCanvas.width !== width || scratchCanvas.height !== height) {
      scratchCanvas.width = width;
      scratchCanvas.height = height;
      scratchContext = scratchCanvas.getContext('2d');
    }
    if (!cachedImageData || cachedImageData.width !== width || cachedImageData.height !== height) cachedImageData = scratchContext.createImageData(width, height);
    const imageData = cachedImageData;
    const data = imageData.data;
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const value = Number(pixels[offset + row * scanlength + col] ?? 0) >>> 0;
        const index = (row * width + col) * 4;
        data[index] = (value >>> 16) & 255;
        data[index + 1] = (value >>> 8) & 255;
        data[index + 2] = value & 255;
        data[index + 3] = processAlpha ? (value >>> 24) & 255 : 255;
      }
    }
    scratchContext.putImageData(imageData, 0, 0);
    // drawImage, unlike putImageData, obeys the destination transform and clip.
    target.drawImage(scratchCanvas, x, y);
    return true;
  };
}
