<!-- SPDX-License-Identifier: WTFPL -->

# Changelog

## 0.4.1 BETA — JBenchmark 2 results-screen fix

- Fix `java/lang/System.getProperty(String)` to return the requested MIDP/CLDC system property instead of the VM's void sentinel. This was the direct cause of the JBenchmark 2 `stopbenchmark()` operand-stack underflow at bytecode offset 742.
- Source the configuration and profile values from the imported JAR manifest; provide browser-runtime values for platform, encoding and locale; return `null` for unknown properties.
- Add a regression that boots the real JBenchmark 2 MIDlet, executes its real `stopbenchmark()V` bytecode, and verifies the Results Form is populated with 37 items and no stack underflow.

## 0.4.1 BETA — frame and string regression patch

- Render MIDP content into an application-owned offscreen 2D frame surface and publish only completed frames to the visible canvas.
- Use an application-owned Iyot render target with `preserveDrawingBuffer: false` on the backend WebGL context.
- Route `Canvas.paint(Graphics)` to the display surface; reserve the persistent private buffer for `GameCanvas.getGraphics()`.
- Fix `String.valueOf(long)` dispatch so JavaScript's inherited `Object.prototype.valueOf` cannot return the String method table.
- Add regression coverage for primitive-backed and object-backed Java Strings, long-to-string conversion, and GameCanvas Graphics target identity.
- Verify JBenchmark 1 in Chromium (329 Canvas frames, 0 flushes; no console/page/network errors), JBenchmark 2 after Start (17 frames / 17 flushes), and JBenchmark 3D after Start (975 frames / 489 flushes; WebGL 1.0, live `teapot.m3g` rendering).

The included JBenchmark observations are short runtime smoke tests, not full benchmark scores. Bounce Tales and Asphalt 3 JAR files were not included in the supplied archive and therefore were not boot-tested.

## 0.4.1 BETA — rendering and MIDP compatibility repair

- Route `Graphics.drawRGB()` pixels through a reusable off-screen image and then `drawImage()` into the destination, so the destination transform and active clip are respected. Preserve ARGB, `offset`, `scanlength`, and `processAlpha` handling.
- Preserve the visible GameCanvas frame across key-triggered and service repaint calls; only ordinary Canvas repaint clears the display surface before painting.
- Correct text anchor placement using Canvas font metrics, apply italic font style, and use host font measurement for `Font.stringWidth()` when the browser hook is available.
- Correct MIDP arc sweep direction for positive and negative angles.
- Add category-2 operand-stack tracking and the missing `dup2_x1` / `dup2_x2` stack operations. Correct category-width results for integer, long, float, and double arithmetic.
- Implement the core MIDP `List` constructor, item append/insert/update/delete, selection, and item access methods.
- Add orthographic projection for M3G parallel cameras and WebGL 1-safe texture wrapping/filtering for non-power-of-two images.
- Release temporary WebGL buffers created by the Iyot renderer self-test and avoid counting the same M3G frame twice.
- Add focused automated regressions for rendering primitives, pixel conversion, stack forms, List behavior, and font metrics.

Browser-level visual validation could not be completed in this environment because the local Chromium navigation was blocked by `ERR_BLOCKED_BY_ADMINISTRATOR`. The automated suite validates the underlying rendering helpers and runtime logic, but the JBenchmark text-flood flicker and Mona Lisa zoom still need a visual run in a normal browser environment.
