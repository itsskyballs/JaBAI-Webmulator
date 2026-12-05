/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parseJar } from '../src/core/archive.js';
import { CLDCVM } from '../src/core/vm.js';
import {
  TUBOL_CONSTANTS,
  nokiaManipulationToSpriteTransform,
  transformArgbPixels
} from '../src/core/tubol-engine.js';

const jar = await parseJar(new Uint8Array(await readFile(new URL('../test-jars/JBenchmark.jar', import.meta.url))), 'JBenchmark.jar');
const graphicsCommands = [];
const deviceActions = [];
const soundActions = [];
let filledImage = null;
let loadedBytes = null;
const vm = new CLDCVM(jar, {
  width: () => 240,
  height: () => 320,
  onGraphics: command => graphicsCommands.push(command),
  onDeviceControl: action => deviceActions.push(action),
  onNokiaSound: action => soundActions.push(action),
  createMutableImage: image => { image.native.canvas = { width: image.native.width, height: image.native.height }; },
  fillMutableImage: (image, color) => { filledImage = { image, color }; },
  loadImageBytes: (...args) => { loadedBytes = args; },
  readGraphicsPixels: (_graphics, _x, _y, width, height) => {
    assert.equal(width * height, 2);
    return new Uint8ClampedArray([1, 2, 3, 255, 0x44, 0x55, 0x66, 0x80]);
  }
});

assert.equal(vm.isKnownApi('com/nokia/mid/ui/DeviceControl', 'startVibra'), true);
assert.equal(vm.isKnownApi('com/nokia/mid/sound/Sound', 'play'), true);
assert.equal(vm.isKnownApi('com/nokia/mid/ui/UnknownThing', 'doIt'), false);
assert.equal(TUBOL_CONSTANTS['com/nokia/mid/ui/DirectGraphics'].TYPE_INT_8888_ARGB, 8888);
assert.equal(TUBOL_CONSTANTS['com/nokia/mid/ui/DirectGraphics'].TYPE_BYTE_1_GRAY_VERTICAL, -1);
assert.equal(TUBOL_CONSTANTS['com/nokia/mid/sound/Sound'].SOUND_UNINITIALIZED, 3);
const nokiaCanvas = vm.makeNativeObject('com/nokia/mid/ui/FullCanvas');
assert.equal(await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'getGameAction', '(I)I', nokiaCanvas, [-1]), 1);
assert.equal(await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'getGameAction', '(I)I', nokiaCanvas, [-5]), 8);
const fullCanvasCommand = vm.makeNativeObject('javax/microedition/lcdui/Command');
const fullCanvasListener = vm.makeNativeObject('javax/microedition/lcdui/CommandListener');
await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'addCommand', '(Ljavax/microedition/lcdui/Command;)V', nokiaCanvas, [fullCanvasCommand]);
await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'setCommandListener', '(Ljavax/microedition/lcdui/CommandListener;)V', nokiaCanvas, [fullCanvasListener]);
assert.equal(nokiaCanvas.native.commands[0], fullCanvasCommand, 'FullCanvas delegates command registration to MIDP Displayable');
assert.equal(nokiaCanvas.native.commandListener, fullCanvasListener, 'FullCanvas delegates command listener registration to MIDP Displayable');

const expectedTransforms = new Map([
  [0, 0], [90, 6], [180, 3], [270, 5],
  [0x2000, 2], [0x4000, 1], [0x6000, 3],
  [90 | 0x2000, 4], [90 | 0x4000, 7], [90 | 0x6000, 5],
  [180 | 0x2000, 1], [180 | 0x4000, 2], [180 | 0x6000, 0],
  [270 | 0x2000, 7], [270 | 0x4000, 4], [270 | 0x6000, 6]
]);
for (const [manipulation, transform] of expectedTransforms) {
  assert.equal(nokiaManipulationToSpriteTransform(manipulation), transform, `manipulation ${manipulation}`);
}
assert.equal(nokiaManipulationToSpriteTransform(45), null);
assert.deepEqual(Array.from(transformArgbPixels([1, 2, 3, 4, 5, 6], 2, 3, 6).pixels), [2, 4, 6, 1, 3, 5]);

const graphics = vm.makeNativeObject('javax/microedition/lcdui/Graphics');
graphics.native.canvas = vm.makeNativeObject('javax/microedition/lcdui/Canvas');
const direct = await vm.nativeCall('com/nokia/mid/ui/DirectUtils', 'getDirectGraphics', '(Ljavax/microedition/lcdui/Graphics;)Lcom/nokia/mid/ui/DirectGraphics;', null, [graphics]);
assert.equal(direct.native.graphics, graphics);
assert.equal(await vm.nativeCall('com/nokia/mid/ui/DirectUtils', 'getDirectGraphics', '(Ljavax/microedition/lcdui/Graphics;)Lcom/nokia/mid/ui/DirectGraphics;', null, [graphics]), direct, 'DirectUtils should reuse its wrapper for the same Graphics context');

await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'setARGBColor', '(I)V', direct, [0x80112233]);
assert.equal(await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getAlphaComponent', '()I', direct, []), 0x80);
assert.equal(await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getNativePixelFormat', '()I', direct, []), 8888);

const image = vm.makeNativeObject('javax/microedition/lcdui/Image');
image.native.width = 2; image.native.height = 3;
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawImage', '(Ljavax/microedition/lcdui/Image;IIII)V', direct, [image, 10, 20, 20, 90]);
assert.equal(graphicsCommands.at(-1).operation, 'drawRegion');
assert.deepEqual(graphicsCommands.at(-1).args, [image, 0, 0, 2, 3, 6, 10, 20, 20]);

const pixels = [0xff112233, 0x80445566, 0xff778899, 0x00010203];
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawPixels', '([IZIIIIIIII)V', direct, [pixels, true, 0, 2, 4, 5, 2, 2, 90, 8888]);
assert.equal(graphicsCommands.at(-1).operation, 'drawRGB');
assert.deepEqual(graphicsCommands.at(-1).args.slice(1), [0, 2, 4, 5, 2, 2, true]);
assert.deepEqual(Array.from(graphicsCommands.at(-1).args[0]), [0x80445566, 0x00010203, 0xff112233, 0xff778899]);

// Nokia's byte[] and short[] overloads use pixel-based offset/scanlength values.
const shortPixels = new Uint16Array([0xf800, 0x07e0]);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawPixels', '([SZIIIIIIIII)V', direct, [shortPixels, true, 0, 2, 0, 0, 2, 1, 0, 565]);
assert.deepEqual(Array.from(graphicsCommands.at(-1).args[0]), [0xffff0000, 0xff00ff00]);
const bytePixels = new Uint8Array([0xe0, 0x1c]);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawPixels', '([B[BIIIIIIII)V', direct, [bytePixels, null, 0, 2, 0, 0, 2, 1, 0, 332]);
assert.deepEqual(Array.from(graphicsCommands.at(-1).args[0]), [0xffff0000, 0xff00ff00]);
const packedGray = new Uint8Array([0xc0]);
const alphaMask = new Uint8Array([0x80]);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawPixels', '([B[BIIIIIIII)V', direct, [packedGray, alphaMask, 0, 2, 0, 0, 2, 1, 0, 1]);
assert.deepEqual(Array.from(graphicsCommands.at(-1).args[0]), [0xffffffff, 0x00ffffff]);
const verticalGray = new Uint8Array([0x03]);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'drawPixels', '([B[BIIIIIIII)V', direct, [verticalGray, null, 0, 1, 0, 0, 1, 2, 0, -1]);
assert.deepEqual(Array.from(graphicsCommands.at(-1).args[0]), [0xffffffff, 0xffffffff], 'vertical 1-bit pixels are top-to-bottom, least-significant bit first');

const outputPixels = new Array(2).fill(0);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getPixels', '([IIIIIIII)V', direct, [outputPixels, 0, 2, 0, 0, 2, 1, 8888]);
assert.deepEqual(outputPixels, [0xff010203, 0x80445566]);
const shortOutput = new Uint16Array(2);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getPixels', '([SIIIIIII)V', direct, [shortOutput, 0, 2, 0, 0, 2, 1, 565]);
assert.deepEqual(Array.from(shortOutput), [0x0000, 0x42ac], 'short getPixels packs host RGBA values into 565');
const byteOutput = new Uint8Array(2), byteMaskOutput = new Uint8Array(2);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getPixels', '([B[BIIIIIIII)V', direct, [byteOutput, byteMaskOutput, 0, 2, 0, 0, 2, 1, 332]);
assert.deepEqual(Array.from(byteOutput), [0x00, 0x49]);
assert.deepEqual(Array.from(byteMaskOutput), [0xff, 0x80]);
const verticalOutput = new Uint8Array([0xff]);
await vm.nativeCall('com/nokia/mid/ui/DirectGraphics', 'getPixels', '([B[BIIIIIIII)V', direct, [verticalOutput, null, 0, 1, 0, 0, 1, 2, -1]);
assert.equal(verticalOutput[0], 0xfc, 'vertical 1-bit getPixels updates the top pixels in the least-significant bits and preserves the remaining bits');

const imageFromColor = await vm.nativeCall('com/nokia/mid/ui/DirectUtils', 'createImage', '(III)Ljavax/microedition/lcdui/Image;', null, [3, 4, 0x80445566]);
assert.equal(imageFromColor.native.mutable, true);
assert.equal(imageFromColor.native.width, 3);
assert.deepEqual(filledImage, { image: imageFromColor, color: 0x80445566 });
const imageFromBytes = await vm.nativeCall('com/nokia/mid/ui/DirectUtils', 'createImage', '([BII)Ljavax/microedition/lcdui/Image;', null, [[1, 2, 3, 4], 1, 2]);
assert.equal(imageFromBytes.native.mutable, true);
assert.equal(loadedBytes[1], imageFromBytes);
assert.deepEqual(loadedBytes.slice(2), [1, 2, { mutable: true }]);

await vm.nativeCall('com/nokia/mid/ui/DeviceControl', 'setLights', '(II)V', null, [0, 75]);
await vm.nativeCall('com/nokia/mid/ui/DeviceControl', 'startVibra', '(IJ)V', null, [80, 500]);
await vm.nativeCall('com/nokia/mid/ui/DeviceControl', 'stopVibra', '()V', null, []);
assert.deepEqual(deviceActions.map(action => action.type), ['backlight', 'vibration', 'stop-vibration']);
assert.equal(deviceActions[1].frequency, 80);

assert.deepEqual(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getSupportedFormats', '()[I', null, []), [1]);
assert.equal(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getConcurrentSoundCount', '(I)I', null, [1]), 1);
assert.equal(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getConcurrentSoundCount', '(I)I', null, [5]), 0);

const sound = vm.makeNativeObject('com/nokia/mid/sound/Sound');
await vm.nativeCall('com/nokia/mid/sound/Sound', '<init>', '(IJ)V', sound, [880, 120]);
assert.equal(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getState', '()I', sound, []), 1);
await vm.nativeCall('com/nokia/mid/sound/Sound', 'play', '(I)V', sound, [1]);
assert.equal(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getState', '()I', sound, []), 0);
await vm.nativeCall('com/nokia/mid/sound/Sound', 'stop', '()V', sound, []);
assert.equal(await vm.nativeCall('com/nokia/mid/sound/Sound', 'getState', '()I', sound, []), 1);
assert.deepEqual(soundActions.map(action => action.type), ['play', 'stop']);
assert.equal(soundActions[0].sound, sound, 'Nokia Sound playback is associated with its Sound instance for targeted stop/gain control');

console.log(`PASS TubOL Engine: ${expectedTransforms.size} Nokia manipulation cases, DirectGraphics color/image/pixel paths, DirectUtils mutable images, DeviceControl, and FullCanvas command delegation, and Nokia Sound state transitions.`);

assert.equal(await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'isDoubleBuffered', '()Z', nokiaCanvas, []), 1, 'FullCanvas delegates isDoubleBuffered to Canvas');
assert.equal(await vm.nativeCall('com/nokia/mid/ui/FullCanvas', 'getKeyCode', '(I)I', nokiaCanvas, [1]), -1, 'FullCanvas delegates getKeyCode to Canvas');

assert.equal(vm.isKnownApi('com/mascotcapsule/micro3d/v3/Graphics3D', 'bind'), true);
assert.equal(await vm.nativeCall('com/mascotcapsule/micro3d/v3/Util3D', 'sin', '(I)I', null, [1024]), 4096, 'MascotCapsule Util3D.sin(1024) == 4096');
const mcG3d = vm.makeNativeObject('com/mascotcapsule/micro3d/v3/Graphics3D');
await vm.nativeCall('com/mascotcapsule/micro3d/v3/Graphics3D', '<init>', '()V', mcG3d, []);
await vm.nativeCall('com/mascotcapsule/micro3d/v3/Graphics3D', 'bind', '(Ljavax/microedition/lcdui/Graphics;)V', mcG3d, [graphics]);
assert.equal(mcG3d.native.target, graphics, 'MascotCapsule Graphics3D.bind stores Graphics target');
await vm.nativeCall('com/mascotcapsule/micro3d/v3/Graphics3D', 'release', '(Ljavax/microedition/lcdui/Graphics;)V', mcG3d, [graphics]);
assert.equal(mcG3d.native.target, null, 'MascotCapsule Graphics3D.release clears Graphics target');
