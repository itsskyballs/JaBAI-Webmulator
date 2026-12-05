/* SPDX-License-Identifier: MIT */
/**
 * TubOL Engine — OEM API compatibility bridge for JaBAI Webmulator.
 *
 * The first adapter targets Nokia UI API 1.1 and the legacy Nokia Sound API.
 * This module intentionally keeps manufacturer shims separate from the
 * standard CLDC/MIDP implementation.
 */

export const TUBOL_CONSTANTS = {
  'com/nokia/mid/ui/DirectGraphics': {
    FLIP_HORIZONTAL: 0x2000,
    FLIP_VERTICAL: 0x4000,
    ROTATE_90: 90,
    ROTATE_180: 180,
    ROTATE_270: 270,
    TYPE_BYTE_1_GRAY: 1,
    TYPE_BYTE_1_GRAY_VERTICAL: -1,
    TYPE_BYTE_2_GRAY: 2,
    TYPE_BYTE_4_GRAY: 4,
    TYPE_BYTE_8_GRAY: 8,
    TYPE_BYTE_332_RGB: 332,
    TYPE_USHORT_4444_ARGB: 4444,
    TYPE_USHORT_444_RGB: 444,
    TYPE_USHORT_555_RGB: 555,
    TYPE_USHORT_565_RGB: 565,
    TYPE_USHORT_1555_ARGB: 1555,
    TYPE_INT_888_RGB: 888,
    TYPE_INT_8888_ARGB: 8888
  },
  'com/nokia/mid/ui/FullCanvas': {
    KEY_SOFTKEY1: -6,
    KEY_SOFTKEY2: -7,
    KEY_SOFTKEY3: -5,
    KEY_SEND: -10,
    KEY_END: -11,
    KEY_UP_ARROW: -1,
    KEY_DOWN_ARROW: -2,
    KEY_LEFT_ARROW: -3,
    KEY_RIGHT_ARROW: -4
  },
  'com/nokia/mid/sound/Sound': {
    FORMAT_TONE: 1,
    FORMAT_WAV: 5,
    SOUND_PLAYING: 0,
    SOUND_STOPPED: 1,
    SOUND_UNINITIALIZED: 3
  },
  'com/mascotcapsule/micro3d/v3/Graphics3D': {
    COMMAND_LIST_VERSION_1_0: 0x01000000,
    COMMAND_END: 0x80000000 | 0,
    COMMAND_NOP: 0x81000000 | 0,
    COMMAND_FLUSH: 0x82000000 | 0,
    COMMAND_ATTRIBUTE: 0x83000000 | 0,
    COMMAND_CLIP: 0x84000000 | 0,
    COMMAND_CENTER: 0x85000000 | 0,
    COMMAND_TEXTURE_INDEX: 0x86000000 | 0,
    COMMAND_AFFINE_INDEX: 0x87000000 | 0,
    COMMAND_PARALLEL_SCALE: 0x90000000 | 0,
    COMMAND_PARALLEL_SIZE: 0x91000000 | 0,
    COMMAND_PERSPECTIVE_FOV: 0x92000000 | 0,
    COMMAND_PERSPECTIVE_WH: 0x93000000 | 0,
    PRIMITVE_POINTS: 0x01000000,
    PRIMITVE_LINES: 0x02000000,
    PRIMITVE_TRIANGLES: 0x03000000,
    PRIMITVE_QUADS: 0x04000000,
    PRIMITVE_POINT_SPRITES: 0x05000000
  }
};

const RESULT_NOT_HANDLED = Object.freeze({ handled: false });
const handled = value => ({ handled: true, value });

/**
 * Convert Nokia's rotate-CCW, then flip-V, then flip-H manipulation flags to
 * the corresponding MIDP Sprite transform index used by JaBAI's renderer.
 */
export function nokiaManipulationToSpriteTransform(manipulation = 0) {
  const value = Number(manipulation) | 0;
  const rotation = value & 0x01ff;
  const flipH = (value & 0x2000) !== 0;
  const flipV = (value & 0x4000) !== 0;
  if (value & ~(0x01ff | 0x2000 | 0x4000)) return null;
  if (![0, 90, 180, 270].includes(rotation)) return null;
  // Rows are rotation 0/90/180/270; columns are no-flip, V, H, V+H.
  const table = {
    0: [0, 1, 2, 3],
    90: [6, 7, 4, 5],
    180: [3, 2, 1, 0],
    270: [5, 4, 7, 6]
  };
  return table[rotation][(flipV ? 1 : 0) | (flipH ? 2 : 0)];
}

export function transformArgbPixels(source, width, height, transform = 0) {
  const src = source || [];
  const swaps = transform >= 4;
  const outWidth = swaps ? height : width;
  const outHeight = swaps ? width : height;
  const out = new Uint32Array(Math.max(0, outWidth * outHeight));
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let dx = x, dy = y;
      switch (transform) {
        case 1: dy = height - 1 - y; break;                         // vertical flip
        case 2: dx = width - 1 - x; break;                         // horizontal flip
        case 3: dx = width - 1 - x; dy = height - 1 - y; break;   // 180°
        case 4: dx = height - 1 - y; dy = width - 1 - x; break;   // anti-diagonal
        case 5: dx = height - 1 - y; dy = x; break;               // 90° CW
        case 6: dx = y; dy = width - 1 - x; break;                // 90° CCW
        case 7: dx = y; dy = x; break;                            // diagonal
        default: break;
      }
      out[dy * outWidth + dx] = Number(src[y * width + x] ?? 0) >>> 0;
    }
  }
  return { pixels: out, width: outWidth, height: outHeight };
}

const clamp8 = value => Math.max(0, Math.min(255, Math.round(value)));
const expand = (value, bits) => Math.round((value * 255) / ((1 << bits) - 1));
const compress = (value, bits) => Math.round((clamp8(value) * ((1 << bits) - 1)) / 255);
const argb = (a, r, g, b) => (((a & 255) << 24) | ((r & 255) << 16) | ((g & 255) << 8) | (b & 255)) >>> 0;
const channels = value => ({ a: value >>> 24, r: (value >>> 16) & 255, g: (value >>> 8) & 255, b: value & 255 });
const gray = c => clamp8(c.r * 0.299 + c.g * 0.587 + c.b * 0.114);

function packedByteIndex(offset, scanlength, x, y, bits) {
  const pixel = offset + y * scanlength + x;
  return { index: Math.floor(pixel / (8 / bits)), shift: 8 - bits - (pixel % (8 / bits)) * bits };
}

function readPackedByte(array, offset, scanlength, x, y, format) {
  const bytesPerPixel = ({ 8: 1, 332: 1 })[format];
  if (bytesPerPixel) return Number(array[offset + y * scanlength + x] ?? 0) & 255;
  if (format === -1) {
    const row = Math.floor(offset / scanlength) + y;
    const col = (offset % scanlength) + x;
    const bitLocation = ((((row / 8) | 0) * scanlength + col) * 8) + 7 - (row % 8);
    const byte = Number(array[bitLocation >> 3] ?? 0) & 255;
    return (byte >> (7 - (bitLocation & 7))) & 1;
  }
  const bits = format === 1 ? 1 : format === 2 ? 2 : format === 4 ? 4 : 0;
  if (!bits) return 0;
  const { index, shift } = packedByteIndex(offset, scanlength, x, y, bits);
  return ((Number(array[index] ?? 0) & 255) >> shift) & ((1 << bits) - 1);
}

function decodeBytePixel(array, mask, offset, scanlength, x, y, format) {
  const value = readPackedByte(array, offset, scanlength, x, y, format);
  let r = 0, g = 0, b = 0, a = 255;
  if (format === 1 || format === -1) r = g = b = value ? 255 : 0;
  else if (format === 2) r = g = b = expand(value, 2);
  else if (format === 4) r = g = b = expand(value, 4);
  else if (format === 8) r = g = b = value;
  else if (format === 332) { r = expand((value >> 5) & 7, 3); g = expand((value >> 2) & 7, 3); b = expand(value & 3, 2); }
  if (mask != null) {
    const alphaValue = readPackedByte(mask, offset, scanlength, x, y, format);
    const maskBits = format === 1 || format === -1 ? 1 : format === 2 ? 2 : format === 4 ? 4 : 8;
    a = expand(alphaValue, maskBits);
  }
  return argb(a, r, g, b);
}

function decodeShortPixel(value, format) {
  const v = Number(value) & 0xffff;
  if (format === 4444) return argb(expand((v >> 12) & 15, 4), expand((v >> 8) & 15, 4), expand((v >> 4) & 15, 4), expand(v & 15, 4));
  if (format === 444) return argb(255, expand((v >> 8) & 15, 4), expand((v >> 4) & 15, 4), expand(v & 15, 4));
  if (format === 555) return argb(255, expand((v >> 10) & 31, 5), expand((v >> 5) & 31, 5), expand(v & 31, 5));
  if (format === 565) return argb(255, expand((v >> 11) & 31, 5), expand((v >> 5) & 63, 6), expand(v & 31, 5));
  if (format === 1555) return argb((v & 0x8000) ? 255 : 0, expand((v >> 10) & 31, 5), expand((v >> 5) & 31, 5), expand(v & 31, 5));
  return 0;
}

function decodePixels(pixels, mask, storage, format, offset, scanlength, width, height, transparency) {
  const out = new Uint32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let value = 0;
      if (storage === 'int') {
        value = Number(pixels[offset + y * scanlength + x] ?? 0) >>> 0;
        if (format === 888) value = (value & 0x00ffffff) | 0xff000000;
        else if (!transparency) value = (value & 0x00ffffff) | 0xff000000;
      } else if (storage === 'short') {
        value = decodeShortPixel(pixels[offset + y * scanlength + x], format);
        if (!transparency) value = (value & 0x00ffffff) | 0xff000000;
      } else {
        value = decodeBytePixel(pixels, mask, offset, scanlength, x, y, format);
      }
      out[y * width + x] = value >>> 0;
    }
  }
  return out;
}

function encodeShortPixel(value, format) {
  const c = channels(value);
  if (format === 4444) return ((compress(c.a, 4) << 12) | (compress(c.r, 4) << 8) | (compress(c.g, 4) << 4) | compress(c.b, 4)) & 0xffff;
  if (format === 444) return ((compress(c.r, 4) << 8) | (compress(c.g, 4) << 4) | compress(c.b, 4)) & 0xffff;
  if (format === 555) return ((compress(c.r, 5) << 10) | (compress(c.g, 5) << 5) | compress(c.b, 5)) & 0xffff;
  if (format === 565) return ((compress(c.r, 5) << 11) | (compress(c.g, 6) << 5) | compress(c.b, 5)) & 0xffff;
  if (format === 1555) return (((c.a > 0 ? 1 : 0) << 15) | (compress(c.r, 5) << 10) | (compress(c.g, 5) << 5) | compress(c.b, 5)) & 0xffff;
  return 0;
}

function writePackedByte(array, offset, scanlength, x, y, format, value) {
  if (format === 8 || format === 332) { array[offset + y * scanlength + x] = value & 255; return; }
  if (format === -1) {
    const row = Math.floor(offset / scanlength) + y;
    const col = (offset % scanlength) + x;
    const bitLocation = ((((row / 8) | 0) * scanlength + col) * 8) + 7 - (row % 8);
    const index = bitLocation >> 3, bit = 7 - (bitLocation & 7), mask = 1 << bit;
    array[index] = ((Number(array[index] ?? 0) & 255) & ~mask) | ((value ? 1 : 0) << bit);
    return;
  }
  const bits = format === 1 ? 1 : format === 2 ? 2 : format === 4 ? 4 : 0;
  if (!bits) return;
  const { index, shift } = packedByteIndex(offset, scanlength, x, y, bits);
  const max = (1 << bits) - 1, bitMask = max << shift;
  array[index] = ((Number(array[index] ?? 0) & 255) & ~bitMask) | ((value & max) << shift);
}

function encodePixels(rgba, storage, format, target, mask, offset, scanlength, width, height) {
  if (!target) return;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3] ?? 255, r = rgba[i] ?? 0, g = rgba[i + 1] ?? 0, b = rgba[i + 2] ?? 0;
      const packed = argb(a, r, g, b);
      if (storage === 'int') {
        target[offset + y * scanlength + x] = format === 888 ? (packed & 0x00ffffff) : packed;
      } else if (storage === 'short') {
        target[offset + y * scanlength + x] = encodeShortPixel(packed, format);
      } else {
        const c = { a, r, g, b };
        const grayValue = gray(c);
        let value = 0;
        if (format === 1 || format === -1) value = grayValue >= 128 ? 1 : 0;
        else if (format === 2) value = compress(grayValue, 2);
        else if (format === 4) value = compress(grayValue, 4);
        else if (format === 8) value = grayValue;
        else if (format === 332) value = (compress(r, 3) << 5) | (compress(g, 3) << 2) | compress(b, 2);
        writePackedByte(target, offset, scanlength, x, y, format, value);
        if (mask) {
          const maxBits = format === 1 || format === -1 ? 1 : format === 2 ? 2 : format === 4 ? 4 : 8;
          writePackedByte(mask, offset, scanlength, x, y, format, compress(a, maxBits));
        }
      }
    }
  }
}

function imageSize(image) {
  const n = image?.native || {};
  const source = n.canvas || n.image;
  return {
    width: n.width || source?.naturalWidth || source?.width || 1,
    height: n.height || source?.naturalHeight || source?.height || 1
  };
}

function emit(vm, operation, args, graphics, stateOverride = null) {
  const g = graphics || null;
  const state = stateOverride || g?.native?.state || { color: 0, tx: 0, ty: 0 };
  vm.hooks.onGraphics?.({
    operation,
    args,
    state,
    receiver: g || { native: { canvas: vm.currentDisplayable, gameCanvas: vm.isGameCanvasClass(vm.currentDisplayable?.className) } },
    gameCanvas: !!g?.native?.gameCanvas
  });
}

/** Handle a manufacturer-native call. Returns { handled, value }. */
export async function handleTubOLApi(vm, owner, name, descriptor, receiver, args, noReturn) {
  const n = receiver?.native || (receiver && typeof receiver === 'object' ? (receiver.native = Object.create(null)) : null);
  const arg = index => args[index];
  const make = className => vm.makeNativeObject(className);

  if (owner === 'com/nokia/mid/ui/DirectUtils') {
    if (name === 'getDirectGraphics') {
      const graphics = arg(0);
      if (!graphics) return handled(null);
      graphics.native ||= Object.create(null);
      if (graphics.native.directGraphics) return handled(graphics.native.directGraphics);
      const direct = make('com/nokia/mid/ui/DirectGraphics');
      direct.native.graphics = graphics;
      graphics.native.directGraphics = direct;
      return handled(direct);
    }
    if (name === 'createImage') {
      const image = make('javax/microedition/lcdui/Image');
      image.native.mutable = true;
      if (descriptor === '(III)Ljavax/microedition/lcdui/Image;') {
        const width = Math.max(1, arg(0) | 0), height = Math.max(1, arg(1) | 0), color = Number(arg(2)) >>> 0;
        image.native.width = width; image.native.height = height;
        vm.hooks.createMutableImage?.(image, width, height);
        vm.hooks.fillMutableImage?.(image, color);
      } else {
        const bytes = arg(0), offset = arg(1) | 0, length = arg(2) | 0;
        image.native.bytes = bytes;
        await vm.hooks.loadImageBytes?.(bytes, image, offset, length, { mutable: true });
      }
      return handled(image);
    }
  
  // Siemens Mobile OEM APIs (com.siemens.mp.*)
  if (owner.startsWith('com/siemens/mp/')) {
    const sub = owner.slice('com/siemens/mp/'.length);
    if (sub === 'game/Light') {
      if (name === 'setLightOn') { vm.hooks.onDeviceControl?.({ type: 'backlight', level: 100 }); return handled(noReturn); }
      if (name === 'setLightOff') { vm.hooks.onDeviceControl?.({ type: 'backlight', level: 0 }); return handled(noReturn); }
      return handled(noReturn);
    }
    if (sub === 'game/MelodyComposer' || sub === 'game/Melody') {
      if (name === '<init>') { receiver.native.notes = []; return handled(noReturn); }
      if (name === 'appendNote') { receiver.native.notes?.push({ note: arg(0) | 0, len: arg(1) | 0 }); return handled(noReturn); }
      if (name === 'getMelody') { const m = vm.makeNativeObject('com/siemens/mp/game/Melody'); m.native.notes = receiver.native.notes || []; return handled(m); }
      if (name === 'play') return handled(noReturn);
      if (name === 'stop') return handled(noReturn);
      return handled(noReturn);
    }
    if (sub === 'game/ExtendedImage') {
      if (name === '<init>') { receiver.native.image = arg(0) || null; return handled(noReturn); }
      if (name === 'getImage') return handled(receiver.native.image || null);
      if (name === 'blitToScreen') {
        const img = receiver.native.image;
        if (img) vm.hooks.onGraphics?.({ operation: 'drawImage', args: [img, arg(0) | 0, arg(1) | 0, 20], state: { color: 0, tx: 0, ty: 0, clip: null }, receiver: null, gameCanvas: false });
        return handled(noReturn);
      }
      if (name === 'clear') {
        const img = receiver.native.image;
        if (img) vm.hooks.fillMutableImage?.(img, (arg(0) & 0xff) ? 0xff000000 : 0xffffffff);
        return handled(noReturn);
      }
      if (name === 'setPixels' || name === 'getPixel' || name === 'setPixel') return handled(0);
      return handled(noReturn);
    }
    if (sub === 'ui/Image') {
      if (name === 'createImageWithoutScaling') {
        const img = vm.makeNativeObject('javax/microedition/lcdui/Image');
        await vm.hooks.loadImage?.(String(arg(0) || ''), img);
        return handled(img);
      }
      if (name === 'createRGBImage' || name === 'createImageFromBitmap') {
        const img = vm.makeNativeObject('javax/microedition/lcdui/Image');
        const w = Math.max(1, arg(1) | 0), h = Math.max(1, arg(2) | 0);
        img.native.width = w; img.native.height = h;
        vm.hooks.createMutableImage?.(img, w, h);
        return handled(img);
      }
      return handled(null);
    }
    if (sub === 'color_game/GameCanvas') {
      return handled(await vm.nativeCall('javax/microedition/lcdui/game/GameCanvas', name, descriptor, receiver, args));
    }
    if (sub === 'color_game/Sprite' || sub === 'color_game/TiledLayer' || sub === 'game/Sprite' || sub === 'game/TiledBackground' || sub === 'game/GraphicObjectManager') {
      if (name === '<init>') return handled(noReturn);
      if (name === 'getWidth' || name === 'getHeight') return handled(16);
      if (name === 'collidesWith' || name === 'isVisible') return handled(0);
      return handled(noReturn);
    }
    if (sub === 'io/File') {
      if (name === 'exists') return handled(-1);
      if (name === 'open') return handled(0);
      if (name === 'length') return handled(0);
      return handled(0);
    }
    if (sub === 'media/Manager') {
      if (name === 'createPlayer') {
        const p = vm.makeNativeObject('javax/microedition/media/Player');
        p.native.state = 300;
        return handled(p);
      }
      return handled(null);
    }
    return handled(noReturn);
  }

  return RESULT_NOT_HANDLED;
  }

  if (owner === 'com/nokia/mid/ui/FullCanvas') {
    if (name === '<init>') { n.fullCanvas = true; return handled(noReturn); }
    if (name === 'getWidth') return handled(vm.hooks.width?.() || 240);
    if (name === 'getHeight') return handled(vm.hooks.height?.() || 320);
    if (name === 'getGameAction') { const map = { '-1': 1, '-2': 6, '-3': 2, '-4': 5, '-5': 8, 49: 9, 51: 10, 55: 11, 57: 12 }; return handled(map[arg(0)] || 0); }
    if (name === 'getKeyName') {
      const key = Number(arg(0)) | 0;
      return handled(({ '-1': 'Up', '-2': 'Down', '-3': 'Left', '-4': 'Right', '-5': 'Select', '-6': 'Softkey 1', '-7': 'Softkey 2', '-10': 'Send', '-11': 'End' })[key] || String.fromCharCode(key > 0 ? key : 0));
    }
    if (name === 'setFullScreenMode') { n.fullScreen = !!arg(0); return handled(noReturn); }
    if (name === 'addCommand' || name === 'removeCommand' || name === 'setCommandListener') {
      // FullCanvas inherits Displayable command support; route these legacy
      // owner references through the standard MIDP Displayable implementation.
      return handled(await vm.nativeCall('javax/microedition/lcdui/Displayable', name, descriptor, receiver, args));
    }
    if (name === 'repaint' || name === 'serviceRepaints') {
      await vm.repaintCanvas(receiver);
      return handled(noReturn);
    }
    if (['getGraphics', 'getKeyCode', 'hasPointerEvents', 'hasPointerMotionEvents', 'isDoubleBuffered'].includes(name)) {
      return handled(await vm.nativeCall('javax/microedition/lcdui/Canvas', name, descriptor, receiver, args));
    }
    return RESULT_NOT_HANDLED;
  }

  if (owner === 'com/nokia/mid/ui/DeviceControl') {
    if (name === 'setLights') {
      const device = arg(0) | 0, level = arg(1) | 0;
      vm.deviceControlState ||= { backlight: 100, vibration: false };
      vm.deviceControlState.backlight = Math.max(0, Math.min(100, level));
      vm.hooks.onDeviceControl?.({ type: 'backlight', device, level: vm.deviceControlState.backlight });
      return handled(noReturn);
    }
    if (name === 'flashLights') {
      const duration = Number(arg(0));
      vm.hooks.onDeviceControl?.({ type: 'flash', duration: Math.max(0, duration) });
      return handled(noReturn);
    }
    if (name === 'startVibra') {
      const frequency = Math.max(0, Math.min(100, arg(0) | 0));
      const duration = Math.max(0, Number(arg(1)) || 0);
      vm.deviceControlState ||= { backlight: 100, vibration: false };
      vm.deviceControlState.vibration = frequency > 0 && duration > 0;
      vm.hooks.onDeviceControl?.({ type: 'vibration', frequency, duration });
      return handled(noReturn);
    }
    if (name === 'stopVibra') {
      vm.deviceControlState ||= { backlight: 100, vibration: false };
      vm.deviceControlState.vibration = false;
      vm.hooks.onDeviceControl?.({ type: 'stop-vibration' });
      return handled(noReturn);
    }
    return RESULT_NOT_HANDLED;
  }

  if (owner === 'com/nokia/mid/ui/DirectGraphics') {
    const graphics = n.graphics || null;
    const state = graphics?.native?.state || (graphics ? (graphics.native.state = { color: 0, tx: 0, ty: 0, clip: null }) : { color: 0, tx: 0, ty: 0, clip: null });
    if (name === 'getNativePixelFormat') return handled(8888);
    if (name === 'getAlphaComponent') return handled(state.argbColor === undefined ? 255 : ((state.argbColor >>> 24) & 255));
    if (name === 'setARGBColor') {
      const color = Number(arg(0)) >>> 0;
      state.argbColor = color;
      state.color = color & 0x00ffffff;
      return handled(noReturn);
    }
    if (name === 'drawImage') {
      const image = arg(0), { width, height } = imageSize(image);
      const transform = nokiaManipulationToSpriteTransform(arg(4) | 0);
      if (transform == null) { vm.emit('warn', `TubOL: unsupported Nokia image manipulation ${arg(4)}.`); return handled(noReturn); }
      emit(vm, 'drawRegion', [image, 0, 0, width, height, transform, arg(1) | 0, arg(2) | 0, arg(3) | 0], graphics);
      return handled(noReturn);
    }
    if (name === 'drawPixels') {
      const isByte = descriptor.includes('([B[B');
      const isShort = descriptor.startsWith('([S');
      const isInt = descriptor.startsWith('([I');
      if (!isByte && !isShort && !isInt) return handled(noReturn);
      const pixels = arg(0);
      const mask = isByte ? arg(1) : null;
      const offset = arg(2) | 0;
      const scanlength = arg(3) | 0;
      const x = arg(4) | 0, y = arg(5) | 0, width = arg(6) | 0, height = arg(7) | 0;
      const manipulation = arg(8) | 0, format = arg(9) | 0;
      if (!pixels || width < 0 || height < 0 || scanlength === 0) return handled(noReturn);
      const expected = isInt ? [888, 8888] : isShort ? [444, 4444, 555, 565, 1555] : [1, -1, 2, 4, 8, 332];
      if (!expected.includes(format)) { vm.emit('warn', `TubOL: unsupported Nokia drawPixels format ${format}.`); return handled(noReturn); }
      const transform = nokiaManipulationToSpriteTransform(manipulation);
      if (transform == null) { vm.emit('warn', `TubOL: unsupported Nokia pixel manipulation ${manipulation}.`); return handled(noReturn); }
      const converted = decodePixels(pixels, mask, isInt ? 'int' : isShort ? 'short' : 'byte', format, offset, scanlength, width, height, isByte ? true : !!arg(1));
      const result = transformArgbPixels(converted, width, height, transform);
      emit(vm, 'drawRGB', [result.pixels, 0, result.width, x, y, result.width, result.height, true], graphics);
      return handled(noReturn);
    }
    if (name === 'getPixels') {
      const isByte = descriptor.startsWith('([B[B');
      const isShort = descriptor.startsWith('([S');
      const isInt = descriptor.startsWith('([I');
      if (!isByte && !isShort && !isInt) return handled(noReturn);
      const target = arg(0), mask = isByte ? arg(1) : null;
      const offset = (isByte ? arg(2) : arg(1)) | 0;
      const scanlength = (isByte ? arg(3) : arg(2)) | 0;
      const x = (isByte ? arg(4) : arg(3)) | 0, y = (isByte ? arg(5) : arg(4)) | 0;
      const width = (isByte ? arg(6) : arg(5)) | 0, height = (isByte ? arg(7) : arg(6)) | 0;
      const format = (isByte ? arg(8) : arg(7)) | 0;
      const allowed = isInt ? [888, 8888] : isShort ? [444, 4444, 555, 565, 1555] : [1, -1, 2, 4, 8, 332];
      if (!target || width < 0 || height < 0 || !allowed.includes(format)) return handled(noReturn);
      const rgba = vm.hooks.readGraphicsPixels?.(graphics, x, y, width, height);
      if (!rgba) return handled(noReturn);
      encodePixels(rgba, isInt ? 'int' : isShort ? 'short' : 'byte', format, target, mask, offset, scanlength, width, height);
      return handled(noReturn);
    }
    if (name === 'drawTriangle' || name === 'fillTriangle') {
      const color = Number(arg(6)) >>> 0;
      emit(vm, name, args, graphics, { ...state, color: color & 0x00ffffff, argbColor: color });
      return handled(noReturn);
    }
    if (name === 'drawPolygon' || name === 'fillPolygon') {
      const color = Number(arg(5)) >>> 0;
      emit(vm, name, args, graphics, { ...state, color: color & 0x00ffffff, argbColor: color });
      return handled(noReturn);
    }
    // Some Nokia SDKs expose compatible convenience wrappers on concrete
    // DirectGraphics implementations even though they are not in API 1.1.
    if (name === 'drawLine' || name === 'drawRect' || name === 'fillRect') {
      emit(vm, name, args, graphics, state);
      return handled(noReturn);
    }
    return RESULT_NOT_HANDLED;
  }

  if (owner === 'com/nokia/mid/sound/Sound') {
    // These Nokia Sound queries are static and may arrive without an object receiver.
    if (name === 'getSupportedFormats') return handled([1]);
    if (name === 'getConcurrentSoundCount') return handled((arg(0) | 0) === 1 ? 1 : 0);
    const sound = n || Object.create(null);
    sound.gain ??= 255;
    sound.state ??= 1;
    sound.format ??= 1;
    if (name === '<init>') {
      if (descriptor === '(IJ)V') { sound.frequency = Number(arg(0)) || 0; sound.duration = Number(arg(1)) || 0; sound.format = 1; }
      else { sound.data = arg(0); sound.format = arg(1) | 0; }
      sound.state = 1;
      return handled(noReturn);
    }
    if (name === 'init') {
      if (descriptor === '(IJ)V') { sound.frequency = Number(arg(0)) || 0; sound.duration = Number(arg(1)) || 0; sound.format = 1; }
      else { sound.data = arg(0); sound.format = arg(1) | 0; }
      sound.state = 1;
      return handled(noReturn);
    }
    if (name === 'play') {
      if (sound.state !== 3) {
        const loops = Math.max(0, arg(0) | 0);
        sound.state = 0;
        vm.hooks.onNokiaSound?.({ type: 'play', sound: receiver, format: sound.format, frequency: sound.frequency || 0, duration: sound.duration || 0, data: sound.data || null, loops, gain: sound.gain });
      }
      return handled(noReturn);
    }
    if (name === 'stop') { if (sound.state === 0) vm.hooks.onNokiaSound?.({ type: 'stop', sound: receiver }); if (sound.state !== 3) sound.state = 1; return handled(noReturn); }
    if (name === 'resume') { if (sound.state === 1) { sound.state = 0; vm.hooks.onNokiaSound?.({ type: 'resume', sound: receiver, format: sound.format, frequency: sound.frequency || 0, duration: sound.duration || 0, data: sound.data || null, gain: sound.gain }); } return handled(noReturn); }
    if (name === 'release') { vm.hooks.onNokiaSound?.({ type: 'stop', sound: receiver }); sound.state = 3; sound.data = null; return handled(noReturn); }
    if (name === 'getState') return handled(sound.state);
    if (name === 'setGain') { sound.gain = Math.max(0, Math.min(255, arg(0) | 0)); vm.hooks.onNokiaSound?.({ type: 'gain', sound: receiver, gain: sound.gain }); return handled(noReturn); }
    if (name === 'getGain') return handled(sound.gain);
    if (name === 'setSoundListener') { sound.listener = arg(0) || null; return handled(noReturn); }
    return RESULT_NOT_HANDLED;
  }


  if (owner.startsWith('com/mascotcapsule/micro3d/v3/')) {
    const cls = owner.slice('com/mascotcapsule/micro3d/v3/'.length);
    if (cls === 'Util3D') {
      if (name === 'sin') return handled(Math.round(Math.sin((Number(arg(0) || 0) * Math.PI * 2) / 4096) * 4096));
      if (name === 'cos') return handled(Math.round(Math.cos((Number(arg(0) || 0) * Math.PI * 2) / 4096) * 4096));
      if (name === 'sqrt') return handled(Math.floor(Math.sqrt(Math.max(0, Number(arg(0) || 0)))));
      return handled(0);
    }
    if (cls === 'Vector3D') {
      if (name === '<init>') { n.x = arg(0) | 0; n.y = arg(1) | 0; n.z = arg(2) | 0; return handled(noReturn); }
      if (name === 'getX') return handled(n.x | 0);
      if (name === 'getY') return handled(n.y | 0);
      if (name === 'getZ') return handled(n.z | 0);
      if (name === 'setX') { n.x = arg(0) | 0; return handled(noReturn); }
      if (name === 'setY') { n.y = arg(0) | 0; return handled(noReturn); }
      if (name === 'setZ') { n.z = arg(0) | 0; return handled(noReturn); }
      if (name === 'set') { n.x = arg(0) | 0; n.y = arg(1) | 0; n.z = arg(2) | 0; return handled(noReturn); }
      if (name === 'unit') { const l = Math.hypot(n.x || 0, n.y || 0, n.z || 0) || 1; n.x = Math.round((n.x || 0) * 4096 / l); n.y = Math.round((n.y || 0) * 4096 / l); n.z = Math.round((n.z || 0) * 4096 / l); return handled(noReturn); }
      return handled(noReturn);
    }
    if (cls === 'AffineTrans') {
      if (name === '<init>') { n.m = [4096,0,0,0, 0,4096,0,0, 0,0,4096,0]; return handled(noReturn); }
      if (name === 'setIdentity') { n.m = [4096,0,0,0, 0,4096,0,0, 0,0,4096,0]; return handled(noReturn); }
      if (name === 'set') { const src = arg(0)?.native?.m || arg(0); if (src) n.m = Array.from(src).slice(0, 12); return handled(noReturn); }
      if (name === 'setViewTrans') { n.m = [4096,0,0,0, 0,4096,0,0, 0,0,4096,0]; return handled(noReturn); }
      return handled(noReturn);
    }
    if (cls === 'FigureLayout' || cls === 'Effect3D' || cls === 'ActionTable' || cls === 'Texture' || cls === 'Figure' || cls === 'Light') {
      if (name === '<init>') {
        if (cls === 'Texture' && typeof arg(0) === 'string') {
          n.bytes = vm.hooks.loadResourceBytes?.(arg(0)) || null;
        } else if (cls === 'Figure' && typeof arg(0) === 'string') {
          n.bytes = vm.hooks.loadResourceBytes?.(arg(0)) || null;
        } else if (cls === 'ActionTable' && typeof arg(0) === 'string') {
          n.bytes = vm.hooks.loadResourceBytes?.(arg(0)) || null;
        }
        return handled(noReturn);
      }
      if (name === 'getNumActions' || name === 'getNumPatterns') return handled(1);
      if (name === 'getNumFrames') return handled(1);
      if (name === 'setPosture' || name === 'setTexture' || name === 'setAffineTrans' || name === 'setCenter' || name === 'setScale' || name === 'setPerspective' || name === 'setParallel' || name === 'dispose') return handled(noReturn);
      return handled(noReturn);
    }
    if (cls === 'Graphics3D') {
      if (name === '<init>') { n.target = null; return handled(noReturn); }
      if (name === 'bind') { n.target = arg(0); return handled(noReturn); }
      if (name === 'release') { await vm.hooks.onM3GRelease?.(n.target, null); n.target = null; return handled(noReturn); }
      if (name === 'flush') { await vm.hooks.onM3GRelease?.(n.target, null); return handled(noReturn); }
      if (name === 'renderPrimitives' || name === 'renderFigure' || name === 'drawFigure' || name === 'drawCommandList') {
        vm.emit('info', `TubOL MascotCapsule V3: ${cls}.${name} invoked.`);
        return handled(noReturn);
      }
      if (name === 'dispose') { n.target = null; return handled(noReturn); }
      return handled(noReturn);
    }
  }

  return RESULT_NOT_HANDLED;
}
