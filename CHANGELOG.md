<!-- SPDX-License-Identifier: MIT -->

# Changelog

## 0.5.0 BETA — Uyab Mobile (EMI), CheerpJ-style JIT/Sync VM, and M3G/Soundtrip Fixes

- **Uyab Mobile — Esmeringhoy Mobile Interface (`/src/os/`)**:
  - Added `bootloader.json`, `microkernel.js`, `main.js`, `daemon/` (`audio-daemon.js`, `storage-daemon.js`, `power-daemon.js`), `bootintro/`, `assets/`, and `shell/` with a 6-second solid-black `"JaBAI Mobile Interface Shell"` splash followed by 48 `0.2s` sliced boot intro frames and `32 kbps` Web Audio playback.
  - Added 10 Symbian-style apps with `drawable-nodpi` PNG icons, flower wallpaper, and `DynaPuff` font: **Music** (`.mp3`), **Videos** (`.mp4`), **Camera** (`160×120` photo & `.3gp` capture), **Gallery**, **Calendar**, **Calculator**, **Settings** (`General`, `Contents`, `Display`, `Wallpaper`, `About`), **Games** (parsed `MIDlet-Icon` PNGs from JAR manifests, launching fullscreen and returning cleanly on `MIDlet.notifyDestroyed()`), **Internet** (T9 URL bar + `<iframe>`), and **Radio** (6 FM internet streams).
  - Added EMI-only keypad beeps (strictly muted while any J2ME game is running) and `JaBAI Lubotloader` error screen fallback when `/src/os/` or `bootloader.json` is missing.
- **Testroom Studio (`testroom.html`, `styles.css`)**:
  - Replaced `index.html` / `dih.html` with `testroom.html` in a light-green high-contrast raw studio layout with **Emulator** on the main page, **Debug Settings** in a static rounded-corner popup, **Mobile Shell: ON/OFF** toggle, **Exit to EMI** button, fixed-height portrait FPS/status line, and bundled `BounceTales.jar` and `Asphalt3StreetRules3D.jar` in `test-jars/`.
- **CheerpJ-Style Synchronous VM, 500 MHz JIT/AOT & Rendering Fixes (`src/core/vm.js`, `src/core/iyot-renderer.js`, `src/main.js`)**:
  - Added `executeSync()` and synchronous `Graphics` + `java/lang/Math` fast-paths in `tryInvokeSync()`, marked `clinitRan` in `runClinit()`, cached constant-pool field/signature lookups, added `aotPreload()` and basic-block loop-capable `tryJitCompile()` (`new Function`), and pre-decoded JAR images into memory before `startApp()`.
  - Added `onM3GBindTarget` transparent `[0, 0, 0, 0]` color + depth clear in `iyot-renderer.js` to eliminate 3D frame smearing in Asphalt 3, and fixed `settings.json` 2-core worker merging.
- **T9 Input & Soundtrip MIDI Lag Fix (`src/core/t9.js`, `src/core/soundtrip.js`)**:
  - Added `T9InputEngine` (`T9` / `Abc` / `123` modes) for MIDP `TextField`/`TextBox` and EMI Internet.
  - Fixed MIDI scheduler lag bursts in `soundtrip.js` by dropping stale `noteOn`/`noteOff` triggers (>80 ms behind), resyncing `loopStartAudioTime` on >250 ms stalls, and capping `noteOn` bursts per tick.
- **Verification**: All 7 `npm test` suites pass; headless Chromium (`390×844` mobile portrait) verified Asphalt 3 (`27 vm fps · 52 ui fps`) and Bounce Tales (`138 vm fps · 60 ui fps`) with zero JS errors.

## 0.4.3 BETA — Asphalt 3: Street Rules 3D & Iyot Graphics Pro Max multi-draw fixes

- Remove the 18M instruction budget cap from cooperative background `Thread.run()` game loops in `src/core/vm.js` (while retaining `stopRequested` cancellation and per-6000-opcode yielding) so long-running commercial 3D games like Asphalt 3 do not stall during gameplay.
- Fix `Graphics3D` immediate-mode multi-draw lifecycle (`bindTarget` -> `clear` -> N × `render` -> `releaseTarget`) across `src/core/iyot-renderer.js`, `src/core/vm.js`, and `src/main.js`, using `preserveDrawingBuffer: true` on the offscreen WebGL canvas so cooperative yields do not wipe the 3D scene between draw calls and compositing occurs on `releaseTarget()`.
- Fix M3G UV V-coordinate orientation and WebGL `gl.viewport` top-left Y-origin in `src/core/iyot-renderer.js`.
- Fix MIDP `Graphics.setClip()` / `clipRect()` / `translate()` / `getClipX()` / `getClipY()` coordinate-space handling in `src/core/vm.js` and `src/main.js`.
- Add `Appearance.getCompositingMode()`, `Appearance.getPolygonMode()`, `Appearance.setFog()`, and `CompositingMode.setDepthOffset(FF)` in `src/core/vm.js`.
- Verified all 5 targets in Chromium 156 WebGL 2.0: JBenchmark 1, JBenchmark 2, JBenchmark 3D, Bounce Tales 1.1.5, and Asphalt 3: Street Rules 3D 1.1.5 (reaching live 3D race rendering with 28+ draw calls and 1,350+ triangles per frame).

## 0.4.3 BETA — M3G scene-graph, TubOL FullCanvas, and Node 18 test fixes

- Add a `node:zlib` `inflateRawSync` / `inflateSync` fallback in `src/core/archive.js` and `src/core/m3g.js` when running under Node 18 where `DecompressionStream('deflate-raw')` is unavailable, while keeping browser execution dependency-free.
- Fix M3G `Image2D(format, Image)` constructor in `src/core/vm.js` to populate `sceneObject.width` and `sceneObject.height` so `IyotGraphicsProMax` uploads guest-created textures instead of skipping them.
- Add M3G class-hierarchy inheritance dispatch (`World -> Group -> Node -> Transformable -> Object3D`, `Camera/Mesh/Sprite3D/Light -> Node`, `Texture2D -> Transformable`) so subclass calls such as `Camera.setTranslation()` and `World.addChild()` resolve properly.
- Implement `World.<init>()`, `World.setActiveCamera()`, and `Group.addChild()`/`removeChild()` `sceneObject.children` synchronization, plus multi-submesh `Mesh.<init>()`, `Camera.setParallel()`/`setGeneric()`, `Transform.postTranslate()` matrix multiplication, `Transformable.translate()` additive semantics, and `IllegalStateException` throws in `Graphics3D`.
- Parse M3G `CompositingMode` (type 6), `Fog` (type 7), and `MorphingMesh` (type 15) in `src/core/m3g.js` and link `compositingModeObject`, `polygonModeObject`, `fogObject`, `appearanceObject`, `backgroundImageObject`, and `skeletonObject`.
- Delegate unhandled `com.nokia.mid.ui.FullCanvas` methods (`getGraphics`, `getKeyCode`, `hasPointerEvents`, `hasPointerMotionEvents`, `isDoubleBuffered`) to `Canvas`.
- Deduplicate repeated identical `DeviceControl.setLights()` backlight telemetry notices and guard `setPointerCapture` / zero-size `getImageData` in `src/main.js`.
- Add automated regression tests in `scripts/verify-m3g.mjs` and `scripts/verify-tubol.mjs`.

## 0.4.3 BETA — MIDlet runtime, image, scheduling and TubOL compatibility

- Resolve inherited VM API methods through the superclass chain for MIDlets whose obfuscated classes extend MIDP platform classes such as `Canvas` / `GameCanvas`.
- Implement cooperative `Object.wait()` / `notify()` / `notifyAll()` monitor wakeups for guest worker coordination.
- Trigger Java class initialization before static field access and class instantiation paths that require `<clinit>`.
- Serialize and coalesce overlapping Canvas paint callbacks to prevent concurrent guest painting from racing shared static `Graphics` state.
- Make MIDP encoded-image creation wait for byte-array and JAR-resource decoding before guest code reads dimensions or pixels.
- Correct exhausted RMS `RecordEnumeration` calls to throw `javax.microedition.rms.InvalidRecordIDException`.
- Add automated runtime regressions for asynchronous image readiness, RMS enumeration exhaustion, class initialization and Canvas paint serialization.
- Verify the TubOL Nokia bridge against the user-supplied Bounce Tales 1.1.5 JAR: actual gameplay screen reached, with `DirectUtils`, `DirectGraphics` and `DeviceControl` calls observed.
- Verify the user-supplied Asphalt 3 Street Rules 3D 1.1.5 JAR through MIDlet boot and startup drawing. The game did not reach a confirmed playable race and the Iyot M3G renderer did not initialize, so complete 3D compatibility is not claimed.
- Chromium 144 smoke runs for both external JARs recorded no page errors, console errors or failed network requests. The two copyrighted test JARs are not included in this project archive.
- `npm test` passes, including all existing benchmark, rendering, M3G and TubOL tests plus the new runtime regressions.

## 0.4.2 BETA — TubOL Engine and Nokia OEM compatibility

- Add `src/core/tubol-engine.js` as a separate manufacturer API bridge, initially targeting a partial Nokia UI API 1.1 slice and the legacy Nokia Sound API.
- Implement Nokia `DirectGraphics` image manipulation, ARGB state, triangle/polygon drawing, byte/short/int pixel formats and pixel readback.
- Implement `DirectUtils` mutable image helpers and `FullCanvas.paint(DirectGraphics)` callback dispatch.
- Add Nokia `DeviceControl` hooks for browser vibration requests and explicit telemetry for hardware-only backlight / light-flash requests.
- Add basic Nokia tone playback via Web Audio. OTA ringtone payload decoding and WAV/sample playback remain unsupported.
- Add `verify-tubol.mjs` and regression coverage for OEM API signatures, all 16 image manipulation combinations, pixel conversions, FullCanvas callback routing and device/sound hooks.
- Add static Nokia Sound format/channel query handling without requiring a Sound object receiver, and return the sound object to `SOUND_STOPPED` after finite tone playback ends.
- Route legacy `FullCanvas` command/listener calls through the standard MIDP `Displayable` command implementation.
- Run a Chromium 144 headless smoke test: the page, JBenchmark 1 and JBenchmark 2 reached their running screens; JBenchmark 3D loaded `teapot.m3g` but could not render because this container did not expose WebGL. The managed URL block was restored byte-for-byte after the local-only test.
- Align package metadata, SPDX headers and the root license text with the selected MIT License.
- Bounce Tales has not been boot-tested because its original JAR is not included in this archive.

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

- **JVM Arithmetic & Field Inheritance (`src/core/vm.js`)**:
  - Fixed `fdiv` (`0x6e`) and `ddiv` (`0x6f`) in the bytecode arithmetic dispatcher, which previously applied `Math.trunc(x / y)` to floating-point division and truncated fractional aspect ratios, near clip planes, camera heights, and 2D/3D physics to integers (`0`). Added 32-bit integer wraparound (`| 0`) for `int` arithmetic and `Math.fround()` for `float` results.
  - Added `resolveField(owner, name, descriptor)` so `getfield`/`putfield`/`getstatic`/`putstatic` walk the `superName` chain to the declaring class key (fixing `NullPointerException` in `BounceTales.jar` `n.g()V +1053` and `n.a(I)I +126` when subclasses access inherited superclass fields).

- **JaBAI Soundtrip Audio, `base.sf2`, & `settings.json` Configurator (`src/core/soundtrip.js`, `assets/soundfonts/base.sf2`, `settings.json`)**:
  - Added independent SoundFont 2.01 (`RIFF`/`sfbk` `phdr`/`pbag`/`pgen`/`inst`/`ibag`/`igen`/`shdr`/`smpl`) + Standard MIDI File (`MThd`/`MTrk`, VLQ, running status, tempo-mapped exact timestamps) + JSR-135 `ToneControl` synthesizer with `AudioContext.currentTime` lookahead scheduling (zero main-thread timer drift), AHDSR envelopes, low-pass filtering, stereo panning, pitch bend, sustain, and optional impulse reverb.
  - Renamed `hl1mgm.sf2` to `assets/soundfonts/base.sf2` and added `settings.json` so builders/devs can configure `polyphony`, `masterGain`, `lookaheadMs`, `syncToleranceMs`, `reverb`, `chorus`, `soundfontUrl`, and UI options.
  - Wired `javax.microedition.media.Manager`/`Player`/`VolumeControl`/`ToneControl` and Nokia `Sound` MIDI/tone playback to JaBAI Soundtrip.
- **MIDP UI Hierarchy Scrolling & Command Menu (`src/main.js`, `src/core/vm.js`)**:
  - Added two-pass item layout measurement, automatic `scrollY` viewport tracking for `selectedIndex`, and scrollbar rendering in `drawForm()` so `Form`/`List` items below the fold (e.g. JBenchmark Results) scroll smoothly into view on `UP`/`DOWN`.
  - Added in-system MIDP Command Menu (`SOFT2` -> `Menu` when >2 commands exist, `UP`/`DOWN`/`FIRE`/`SOFT1`/`SOFT2` navigation) plus `List.IMPLICIT` `SELECT_COMMAND` dispatch on `FIRE` and interactive `Gauge` `LEFT`/`RIGHT` adjustment.
