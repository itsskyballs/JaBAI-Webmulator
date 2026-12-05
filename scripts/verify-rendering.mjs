/* SPDX-License-Identifier: MIT */
import assert from 'node:assert/strict';
import {
  canvasFont,
  textAnchor,
  midpArcAngles,
  shouldClearCanvasFrame,
  createRGBPainter
} from '../src/core/rendering-primitives.js';

assert.equal(canvasFont({ height: 12, style: 3, face: 32 }), 'italic bold 12px monospace');
assert.equal(canvasFont({ height: 14, style: 0, face: 64 }), '14px DynaPuff, Lato, Arial, sans-serif');

const metrics = { fontBoundingBoxAscent: 8, fontBoundingBoxDescent: 2 };
assert.deepEqual(textAnchor(20, 30, 10, metrics, 10, 1 | 16), [15, 38]); // HCENTER + TOP
assert.deepEqual(textAnchor(20, 30, 10, metrics, 10, 2), [20, 33]); // VCENTER
assert.deepEqual(textAnchor(20, 30, 10, metrics, 10, 32), [20, 28]); // BOTTOM
assert.deepEqual(textAnchor(20, 30, 10, metrics, 10, 64), [20, 30]); // BASELINE

const positiveArc = midpArcAngles(0, 90);
assert.ok(Math.abs(positiveArc[0]) < 1e-12);
assert.ok(Math.abs(positiveArc[1] + Math.PI / 2) < 1e-12);
assert.equal(positiveArc[2], true, 'positive MIDP arcs must use counter-clockwise Canvas sweep');
const negativeArc = midpArcAngles(0, -90);
assert.ok(Math.abs(negativeArc[1] - Math.PI / 2) < 1e-12);
assert.equal(negativeArc[2], false);

assert.equal(shouldClearCanvasFrame(true), false, 'GameCanvas repaint must preserve the last flushed frame');
assert.equal(shouldClearCanvasFrame(false), true, 'ordinary Canvas repaint owns a freshly painted frame');

let scratchWrites = [];
let createdCanvases = 0;
function makeCanvas() {
  createdCanvases++;
  let currentImageData = null;
  const context = {
    createImageData(width, height) {
      return { width, height, data: new Uint8ClampedArray(width * height * 4) };
    },
    putImageData(imageData, x, y) {
      currentImageData = imageData;
      scratchWrites.push({ imageData, x, y });
    }
  };
  return {
    width: 1,
    height: 1,
    getContext(type) {
      assert.equal(type, '2d');
      return context;
    },
    get imageData() { return currentImageData; }
  };
}
const paintRGB = createRGBPainter(makeCanvas);
const drawn = [];
const target = { drawImage: (...args) => drawn.push(args) };
const sourcePixels = new Uint32Array([
  0xdeadbeef,
  0xff112233, 0x80445566,
  0xdeadbeef,
  0x80010203, 0x00040506
]);
assert.equal(paintRGB(target, sourcePixels, 1, 3, 7, 9, 2, 2, true), true);
assert.equal(createdCanvases, 1);
assert.equal(scratchWrites.length, 1);
assert.equal(scratchWrites[0].x, 0);
assert.equal(scratchWrites[0].y, 0);
assert.deepEqual(Array.from(scratchWrites[0].imageData.data), [
  0x11, 0x22, 0x33, 0xff,
  0x44, 0x55, 0x66, 0x80,
  0x01, 0x02, 0x03, 0x80,
  0x04, 0x05, 0x06, 0x00
]);
assert.equal(drawn.length, 1);
assert.equal(drawn[0][1], 7);
assert.equal(drawn[0][2], 9);
assert.equal(drawn[0][0].width, 2);
assert.equal(drawn[0][0].height, 2);

assert.equal(paintRGB(target, sourcePixels, 1, 3, 0, 0, 2, 2, false), true);
assert.deepEqual(Array.from(scratchWrites[1].imageData.data).filter((_, index) => index % 4 === 3), [255, 255, 255, 255]);
assert.equal(createdCanvases, 1, 'scratch canvas should be reused');
assert.equal(drawn.length, 2, 'destination receives drawImage, so its transform and clip apply');
assert.equal(paintRGB(target, sourcePixels, 0, 2, 0, 0, 0, 2, true), false, 'empty images should be ignored');

console.log('PASS rendering primitives: MIDP text anchors/styles, arc direction, GameCanvas clear policy, ARGB/scanlength drawRGB conversion and clipped/transformed drawImage presentation.');
