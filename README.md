<!-- SPDX-License-Identifier: MIT -->

# JaBAI Webmulator

**TigbasonKaKaronCompany · version 0.4.3 BETA · MIT-licensed open-source prototype**

![MIT License](https://img.shields.io/github/license/itsskyballs/JaBAI-Webmulator)
![Last Commit](https://img.shields.io/github/last-commit/itsskyballs/JaBAI-Webmulator)
![Repository Size](https://img.shields.io/github/repo-size/itsskyballs/JaBAI-Webmulator)
![GitHub Stars](https://img.shields.io/github/stars/itsskyballs/JaBAI-Webmulator)
![GitHub Issues](https://img.shields.io/github/issues/itsskyballs/JaBAI-Webmulator)
![Status](https://img.shields.io/badge/status-active_development-orange)

JaBAI Webmulator is an entirely in-house, dependency-free browser J2ME runtime project by TigbasonKaKaronCompany. Its VM, CLDC/MIDP shims, LCDUI implementation, archive and class-file parsers, M3G parser, TubOL OEM compatibility bridge, telemetry and rendering integrations are project-owned code. It does not embed or delegate execution to CheerpJ, FreeJ2ME, or another emulator/runtime engine. Browser-native HTML Canvas 2D and WebGL are used as graphics APIs only; the Java ME execution and compatibility layers remain in JaBAI.

> This is an experimental compatibility slice, not a complete CLDC 1.1 / MIDP 2.0 or JSR-184 implementation. It parses real MIDlet JARs, runs selected Java bytecodes and renders tested 2D and 3D paths, but does not claim complete benchmark compatibility or a final certified score.

## 0.4.3 BETA external MIDlet validation

The following two user-supplied JARs were tested separately in Chromium 144 at the 240 × 320 device resolution. They are **not redistributed** in this project archive.

| External MIDlet | Observed result | Remaining limitation |
|---|---|---|
| Bounce Tales 1.1.5 (`BounceTales.jar`) | Booted and reached an actual gameplay scene. Nokia `DirectUtils`, `DirectGraphics` and `DeviceControl` calls were exercised by the game. No Chromium page errors, console errors or failed requests were observed in the smoke run. | This is a short gameplay smoke test, not a complete level/controls or long-session certification. |
| Asphalt 3 Street Rules 3D 1.1.5 (`Asphalt3StreetRules3D.jar`) | MIDlet lifecycle started, 18 classes / 608 methods were loaded, image assets decoded, and its logo/startup drawing path ran. No Chromium page errors, console errors, failed requests or unimplemented VM API calls were observed in the checked run. | It did not reach a confirmed playable race. The Iyot M3G renderer remained uninitialized; full 3D rendering is **not verified**. The game probes optional Samsung / Bluetooth / messaging APIs that are not bundled and catches those missing-class exceptions. |

### 0.4.3 runtime and TubOL fixes

- Resolve inherited VM methods through the superclass chain, including MIDP `Canvas` / `GameCanvas` APIs used by obfuscated MIDlets.
- Implement cooperative monitor wait/notify wakeups so background asset workers can coordinate instead of spinning on a no-op `Object.wait()`.
- Run class static initializers before first static-field access and object construction paths that require initialized class state.
- Serialize and coalesce overlapping Canvas paint callbacks to prevent concurrent paint routines from racing over game-owned static `Graphics` references.
- Wait for encoded JAR image resources to finish decoding before returning from the MIDP image creation call, so guest code sees the decoded dimensions and pixels.
- Match empty RMS enumeration behavior by throwing `javax.microedition.rms.InvalidRecordIDException` for exhausted `nextRecord()` / `nextRecordId()` calls.
- Add regression tests for image decode readiness, empty RMS enumeration exceptions, JVM static initialization and serialized Canvas paints.
- Continue exercising TubOL's Nokia `DirectGraphics`, `DirectUtils`, `DeviceControl`, `FullCanvas` and Sound shims, including live calls from Bounce Tales.

`npm test` passes with the added regressions. External game results above are limited to the exact smoke paths described; neither game is claimed to have full MIDP/OEM compatibility.

## Run in Chromium

Requirements: a current Chromium/Chrome browser and Python 3. No `npm install`, framework download or build step is required.

1. Extract the ZIP to a folder named `jabai-webmulator`.
2. Open a terminal in that folder.
3. Start a local HTTP server:

   **Windows PowerShell:**
   ```powershell
   py -m http.server 8080 --bind 127.0.0.1
   ```

   **Linux / macOS:**
   ```bash
   python3 -m http.server 8080 --bind 127.0.0.1
   ```

4. Open either URL in Chromium:
   - `http://127.0.0.1:8080/`
   - `http://127.0.0.1:8080/dih.html` (alias retained for the previous local page path)
5. Choose **JBenchmark** in the library and press **Boot MIDlet**. The app should replace its splash/preview with the MIDlet's current `Displayable`. Try the **Start** command in the JBenchmark 2 suite to enter its next test/configuration screen.
6. Use **Add JAR / JAD** or drag `.jar` / `.jad` files into the drop zone to add more MIDlets.

Keep the server terminal open while Chromium is using the app. Do not open the page with `file://`: ES module and bundled-JAR fetches require an HTTP origin.

## Included test suites

The three uploaded JARs are included unchanged under `test-jars/`:

| Archive | Manifest profile | MIDlet entry | Compatibility status in this build |
|---|---|---|---|
| `JBenchmark.jar` | MIDP-1.0 / CLDC-1.0 | `JBenchmark/JBenchmark` | Boots and invokes guest Canvas `paint(Graphics)`; the browser smoke test observed repeated paint frames. Full benchmark stages and final score are not certified. |
| `JBenchmark2.jar` | MIDP-2.0 / CLDC-1.0 | `JBenchmark2/JBenchmark2` | Boots, accepts the Start softkey, and reaches its GameCanvas/Form test path with image and Gauge rendering. The full benchmark stages and final score are not certified. |
| `JBenchmark 3D.jar` | MIDP-2.0 / CLDC-1.1 | `JBenchmark3D/JBenchmark3D` | In-house JSR-184 parser and WebGL backend render all four bundled M3G scenes. The actual MIDlet Start path loads and renders `teapot.m3g`; the full timed benchmark result is not certified. |

## What the 0.4.3 BETA build implements

### Archive and class inspection

- ZIP/JAR central-directory parsing for ordinary ZIP32 archives using stored and DEFLATE entries.
- `META-INF/MANIFEST.MF` parsing, including continuation lines and `MIDlet-N` entry discovery.
- Basic `.jad` parsing and descriptor overlay onto a subsequently added JAR.
- Multiple JAR library entries, drag-and-drop, file picker, configurable device resolution and scale.
- Java class-file parsing for the constant-pool tags used by the included suites, class headers, interfaces, fields, methods and attributes; `Code` attributes include max stack/locals, bytecode, exception table and nested attributes.
- Static bytecode disassembly and opcode histograms.

### VM and scheduling

- A bounded interpreter slice for common constants, local variables, stack operations, arrays, arithmetic, comparisons, branches, switches, fields, object allocation, method calls and returns.
- Asynchronous interpreter execution with periodic browser event-loop yields. `Thread.start()` schedules a cooperative guest `run()` method; `Thread.sleep()` yields to the browser timer. This is not full Java thread priority, interrupt or monitor semantics.
- Basic native shims for selected `java.lang` and `java.util` classes, MIDlet lifecycle calls, and selected CLDC methods.
- Unknown opcodes and API calls are surfaced in the telemetry panel instead of being silently reported as supported.

### MIDP display and input

- `Display.setCurrent()` selects the active `Displayable`.
- Guest Canvas `paint(Graphics)` is called and the implemented drawing commands are sent to the HTML5 device Canvas. The current renderer supports common color, clip, translation, line, rectangle, rounded rectangle, arc, triangle, text, image, region and RGB drawing calls.
- The UI draws basic `Form`, `StringItem`, `ImageItem`, `ChoiceGroup`, `Gauge` and `CustomItem` content. CustomItem guest `paint(Graphics,int,int)` methods can be invoked.
- Canvas key press/release and pointer callbacks are dispatched to guest methods. The on-screen keypad and physical keyboard share the same input path. Form navigation and a basic ChoiceGroup selection interaction are included.
- `GameCanvas` uses an off-screen HTML Canvas backing surface and copies it to the device screen when `flushGraphics()` is called. `getKeyStates()` reports the standard directional/fire/game-button bit masks for the mapped keys.
- Initial `LayerManager`, `Layer`, `Sprite` and `TiledLayer` shims support basic positioning, visibility, frame/cell storage and image drawing. These APIs are not a complete JSR-118 game engine.

### Images, RMS and telemetry

- JAR image resources can be decoded by the browser. Mutable `Image.createImage(width,height)` surfaces, `Image.getGraphics()`, `Image.getRGB()`, `createRGBImage()` and common Graphics image drawing paths have basic support. `ImageItem` uses its decoded image without adding placeholder debug text.
- A minimal RecordStore API supports record creation, reads, updates and deletes. In Chromium, record data is saved to `localStorage` for persistence across reloads on that same origin. This is not a full RMS implementation or a portable save-file format.
- Telemetry reports current display class, loaded classes/methods, executed opcodes, API hits, unimplemented calls, interpreter runtime, host UI FPS, MIDlet paint/flush counts, and a copyable diagnostic report. Host FPS telemetry is outside the MIDP drawing surface.

### TubOL Engine — OEM API compatibility bridge

TubOL Engine keeps manufacturer-specific APIs separate from the standard CLDC/MIDP implementation. The first adapter targets a partial Nokia UI API 1.1 compatibility slice:

- `com.nokia.mid.ui.DirectGraphics`: shared Graphics state, ARGB color, image rotation/flips, triangle and polygon drawing, and byte/short/int pixel drawing and readback for the documented Nokia pixel formats.
- `com.nokia.mid.ui.DirectUtils`: `getDirectGraphics()` and mutable image creation helpers.
- `com.nokia.mid.ui.FullCanvas`: fullscreen state, dimensions, Nokia key-code mapping, repaint, and the Nokia `paint(DirectGraphics)` callback. Its legacy `addCommand()`, `removeCommand()` and `setCommandListener()` calls delegate to the standard MIDP `Displayable` implementation.
- `com.nokia.mid.ui.DeviceControl`: vibration requests are bridged to `navigator.vibrate()` where the browser exposes it. Backlight and physical light-flash requests are recorded, because a browser cannot control a handset's physical backlight or LEDs.
- `com.nokia.mid.sound.Sound`: basic synthesized tone playback through Web Audio, gain/state handling, and static format/channel queries. Nokia OTA ringtone byte-payload decoding and WAV/sample playback are not implemented yet.
- `System.getProperty("com.nokia.mid.ui.version")` reports the compatibility profile version `1.1`.

The Nokia API methods are compatibility shims, not access to a real Nokia firmware environment. Unsupported operations are reported in telemetry. Other manufacturer adapters (Sony Ericsson, Motorola, Samsung, Siemens and carrier APIs) are not implemented in this build.

Bounce Tales is a known target for this bridge: a community preservation/code study identifies Nokia `DirectGraphics` and `DeviceControl` dependencies. Its original JAR is not included in this upload, so Bounce Tales has **not** been boot-tested here. The included JBenchmark JARs do not verify Bounce Tales compatibility.

### JaBAI Iyot Graphics Pro Max (JSR-184 / M3G slice)

- `src/core/m3g.js` contains an in-house JSR-184 binary scene parser. It validates M3G section checksums, inflates compressed sections and reconstructs object references, meshes, vertex arrays, triangle-strip/index data, appearances, materials, cameras, worlds, image data and textures used by the supplied scenes.
- The Java-facing bridge includes `Graphics3D.getInstance()`, `bindTarget()`, `releaseTarget()`, `setViewport()`, `getViewport()` and `render()`, plus `Loader.load()` for resources inside the active JAR.
- The in-house `src/core/iyot-renderer.js` WebGL backend uploads mesh buffers and texture data, traverses scene graph nodes, applies node/world/camera transforms, issues triangle draws and composites the result into the active MIDP `Graphics` / GameCanvas target.
- The browser self-test exercises the actual four scenes embedded in `JBenchmark 3D.jar`: `maplow.m3g`, `maphigh.m3g`, `teapot.m3g` and `texel.m3g`.

## Known gaps and partial implementations

The following are intentionally not claimed as complete:

- **JVM / CLDC:** no full CLDC verifier, class-loader/linker, Java exception table execution, garbage collection, reflection, complete class library, exact `long` / `double` slot semantics, or full floating-point behavior. Some bytecodes and API overloads remain unsupported.
- **MIDP LCDUI:** the widget model, layout, font metrics, form scrolling, text editing, command priority/softkey policy and item interaction are approximations. Pointer/key behavior is not equivalent to all handsets.
- **Game API:** `GameCanvas`, `LayerManager`, `Sprite` and `TiledLayer` are partial. Sprite transform behavior, collision detection, animated tiles, viewport clipping, layer ordering details and timing have not been validated against the full MIDP 2.0 specification.
- **Images:** browser decoding is used for PNG/JPEG/GIF resources. Palette/alpha edge cases, mutable-image behavior and all transform/anchor combinations need additional conformance work.
- **RMS:** basic record operations are persisted in `localStorage`, but locking, record enumerations/listeners, vendor portability and all error conditions are incomplete.
- **Network:** `Connector.open()` is deliberately not connected to arbitrary network access in this prototype. HTTP requests, response streams, upload endpoints and cross-origin behavior therefore do not work. This avoids silently allowing an untrusted uploaded MIDlet to initiate network requests from the browser.
- **3D / JSR-184:** JaBAI Iyot Graphics Pro Max is an early renderer, not a complete M3G implementation. Scene parsing and the tested mesh/texture path work for the bundled benchmark assets, but lighting models, fog, compositing modes, mipmapping, skinning, animation controllers, picking, full transform semantics, material/shader fidelity, mip-level selection and many API overloads remain incomplete. The current backend targets WebGL 1.0 and is not yet a conformance implementation.
- **Optional APIs and OEMs:** camera, Bluetooth, location, push registry and non-Nokia OEM APIs are not implemented. MMAPI playback remains a silent stub; TubOL currently provides basic Nokia tone playback only. Nokia OTA ringtone payloads and WAV/sample decoding are not supported.
- **ZIP:** ZIP64, encrypted entries, multi-disk archives and compression methods other than stored / DEFLATE are unsupported.

A successful `startApp()` return only means that the interpreter returned from that lifecycle method. It does not establish benchmark correctness, full graphics output, stable frame rate or full device compatibility.

## Test the bundled archives

Node.js is only needed for the local smoke tests (not to serve the app):

```bash
npm test
```

The tests check archive parsing, class parsing, JBenchmark Canvas paint dispatch, JBenchmark 2 Form/Start/GameCanvas and MIDP image primitives, all four JBenchmark 3D M3G scenes, section checksums, mesh/index/texture decoding, the Java-facing `Loader` / `Graphics3D` bridge, selected immediate-mode M3G, String, RMS, MMAPI and opcode compatibility. The TubOL regression suite covers Nokia image manipulations, DirectGraphics pixel formats and readback, DirectUtils mutable images, FullCanvas paint dispatch, DeviceControl hooks and Nokia Sound state transitions.

The initial v0.3.0 browser verification in Chromium (headed under Xvfb with SwiftShader WebGL) observed:

- All three bundled MIDlets loaded in the library.
- JBenchmark 1.1.1 booted and produced repeated Canvas paint frames.
- JBenchmark 2.1.1 accepted its Start softkey and rendered its Form/GameCanvas path, images and Gauge.
- JaBAI Iyot Graphics Pro Max rendered 4 real M3G scenes: **38 draw calls, 3,252 triangles and 15 WebGL textures uploaded**.
- The JBenchmark 3D MIDlet accepted Start, loaded `/JBenchmark3D/teapot.m3g` and produced live frames on the MIDP display canvas.

The complete timed JBenchmark 1 / 2 workflows and the 90-second JBenchmark 3D score/result flow are not certified in this build. A browser attempt to wait for the full 3D timing did not complete within the sandbox test limit; no final benchmark score is claimed. These tests also do not replace device coverage or formal MIDP/JSR conformance testing.

## Project layout

```text
jabai-webmulator/
├── index.html
├── dih.html                 # compatibility alias for the earlier page URL
├── favicon.svg
├── styles.css
├── package.json
├── README.md
├── test-jars/
│   ├── JBenchmark.jar
│   ├── JBenchmark2.jar
│   └── JBenchmark 3D.jar
├── scripts/
│   ├── verify-jars.mjs
│   ├── verify-tubol.mjs
│   ├── verify-m3g.mjs
│   ├── verify-rendering.mjs
│   ├── verify-runtime.mjs
│   └── verify-compat.mjs
└── src/
    ├── main.js
    └── core/
        ├── archive.js
        ├── classfile.js
        ├── iyot-renderer.js
        ├── m3g.js
        ├── tubol-engine.js
        └── vm.js
```

## OEM API references

- [Nokia UI API 1.1 overview](https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/overview-summary.html)
- [Nokia DirectGraphics reference](https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/com/nokia/mid/ui/DirectGraphics.html)
- [Nokia DeviceControl reference](https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/com/nokia/mid/ui/DeviceControl.html)
- [Nokia FullCanvas reference](https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/com/nokia/mid/ui/FullCanvas.html)
- [Nokia Sound reference](https://nikita36078.github.io/J2ME_Docs/docs/Nokia_UI_API_1_1/com/nokia/mid/sound/Sound.html)
- [J2ME API Tester OEM API catalogue](https://github.com/shinovon/j2me-api-tester/blob/master/src/A.java)

## Font

Lato is the preferred base font. The page falls back to Segoe UI / Arial if Lato is not installed locally; the project does not fetch a font from a third-party server.


## 0.4.0 BETA compatibility additions

- The project is released under the **MIT License**; see the root `LICENSE` and SPDX source headers.
- `java/lang/String` VM instances now unwrap through the VM string conversion helper and `Graphics.drawString()` / `drawSubstring()`; `StringBuffer` / `StringBuilder` conversions use the same unwrapping path. The MIDP canvas has no FPS text overlay; UI FPS remains in the surrounding telemetry bar.
- JaBAI Iyot Graphics Pro Max now binds a 1×1 opaque-white fallback texture on texture unit 0 for untextured draws, and supports a browser-renderable immediate-mode M3G path for `VertexArray`, `VertexBuffer`, `TriangleStripArray` / `IndexBuffer`, `Appearance`, `Texture2D`, `Transform`, `Camera`, `Background`, `CompositingMode`, `PolygonMode`, `Mesh`, `Group` and `Sprite3D` (Sprite3D is a simple textured billboard approximation). It is a compatibility subset, not complete JSR-184 conformance.
- MIDP additions include the requested Canvas fullscreen/repaint path, draw-region/RGB/triangle primitives and RGB image readback. Nokia `FullCanvas` / `DirectUtils` / `DirectGraphics` and MMAPI `Manager` / `Player` / `VolumeControl` compatibility shims are minimal; the MMAPI player is intentionally silent and does not play audio.
- RMS `RecordStore` persistence uses origin-scoped `localStorage`; basic `RecordEnumeration` traversal is available. Filtering/comparator semantics, synchronization and full RMS exception behavior are incomplete.
- The interpreter now has explicit handling for the selected `multianewarray`, `tableswitch`, `lookupswitch`, `lcmp`, `fcmpg`/`fcmpl`, `i2f`, `f2i` and `athrow` cases. Java exception-table unwinding and precise JVM slot/verifier behavior remain incomplete.

### Test archive availability

The v0.4.0 build contains the same three JBenchmark archives from the supplied v0.3.0 ZIP. The Bounce Tales and `Asphalt3StreetRules3D.jar` files were not present in the mounted inputs for this build; screenshots and API notes were available, but not the archives. Consequently, their boot/render paths are **not** claimed as verified. The compatibility stubs and immediate-mode M3G bridge are covered by synthetic tests. Add those original JARs through **Add JAR / JAD** to run device-specific validation in your own browser.


### 0.4.0 BETA browser verification

A fresh Chromium 144 run (headed under Xvfb with SwiftShader WebGL 1.0) after the 0.4.0 changes observed:

- All three included JBenchmark JARs loaded in the app library; no failed network requests remained in the completed runtime pass.
- **JBenchmark 1.1.1:** booted and reached the guest Canvas paint path (100 MIDlet frames in the observed 3.5-second window).
- **JBenchmark 2.1.1:** booted, accepted the Start softkey, and reached the GameCanvas path (7 frames / 7 flushes in the observed post-Start window).
- **JBenchmark 3D 3.1.0:** booted, accepted Start, loaded `teapot.m3g`, and rendered live M3G output (1,116 frames / 560 flushes during the observed run; renderer status reported one draw call / 992 triangles for the current mesh frame).
- The in-page JaBAI Iyot self-test passed the four real M3G assets plus the new immediate-mode triangle path. The four scene tests produced **38 draw calls, 3,252 triangles and 15 WebGL texture uploads**; the immediate-mode test independently passed.
- Browser diagnostics recorded **0 console errors, 0 console warnings, 0 page errors and 0 failed requests**. In particular, the earlier “there is no texture bound to the unit 0” warning did not recur.

This is a runtime smoke test, not a full benchmark certification: timed benchmark scores/results remain unverified. Bounce Tales and `Asphalt3StreetRules3D.jar` were not included in the provided archive, so neither game could be booted in this sandbox. GameCanvas repaint routing is covered by the synthetic back-buffer test; Asphalt-oriented M3G APIs/opcodes are covered by synthetic compatibility checks only.


## 0.4.1 BETA frame and string regression fixes

This patch is based on the 0.4.0 BETA source and addresses two live-browser issues found while testing the bundled JBenchmark applications:

- **Frame staging:** MIDP drawing now targets an application-owned offscreen 2D frame surface. The visible browser canvas is updated only when the completed display frame is committed. Canvas frame-start no longer clears the visible screen before guest drawing finishes. The Iyot WebGL context uses `preserveDrawingBuffer: false`; completed rendering is copied synchronously into its application-owned target before the browser compositor presents the full frame.
- **GameCanvas target routing:** the `Graphics` supplied to `Canvas.paint(Graphics)` is marked as the display target, including when the Canvas is a GameCanvas subclass. Only `GameCanvas.getGraphics()` marks Graphics as the persistent private off-screen buffer. This prevents subclass paint code from drawing into a hidden buffer that is never flushed.
- **Java String conversion:** String API dispatch now checks only explicitly implemented method names, avoiding accidental resolution of JavaScript's inherited `Object.prototype.valueOf`. This fixes the actual JBenchmark `String.valueOf(long)` FPS formatting path.
- **Frame completion:** completed Form/custom-item and Canvas frame paths explicitly commit the staging surface through the frame presentation hook.

### 0.4.1 regression verification

- `npm test` passes, including the `String.valueOf(long)` regression, native/primitive String unwrapping, GameCanvas `paint(Graphics)` versus `getGraphics()` target routing, the JBenchmark archive/runtime smoke tests and the M3G parser/API bridge checks.
- Chromium headless smoke test: JBenchmark 1 rendered **329 frames / 0 flushes** in the observed interval, the 240×320 device canvas was active, and there were **0 console errors, 0 console warnings, 0 page errors and 0 failed requests**. The screenshot showed `Fps: 204.8` and the JBenchmark title, with no leaked `java/lang/Object@0` text. This is a short runtime observation, not a benchmark score.
- JBenchmark 2 booted to its welcome Form; pressing its Start softkey rendered **17 frames / 17 GameCanvas flushes** in the observed short run, with a visible Form and no page/runtime errors. This does not certify its full timed benchmark stages.
- The headed Chromium / SwiftShader WebGL 1.0 test loaded the actual JBenchmark 3D MIDlet, invoked its Start command, loaded `teapot.m3g`, and rendered live output (the observed run reported **975 frames / 489 flushes**); the renderer reported one draw call / 992 triangles for the active teapot mesh. This does not establish complete M3G conformance or a timed benchmark result.

The original three bundled JBenchmark JARs remain the only actual benchmark archives included. Bounce Tales and `Asphalt3StreetRules3D.jar` still require their original JAR files for real application boot/render verification. TubOL has synthetic Nokia API coverage, but its Bounce Tales compatibility is not game-verified.

## 0.4.2 BETA — TubOL Engine and Nokia OEM compatibility

- Add a separate `src/core/tubol-engine.js` manufacturer API bridge, initially targeting Nokia UI API 1.1 and the legacy Nokia Sound API.
- Implement Nokia DirectGraphics image manipulation, alpha color, triangle/polygon drawing, documented byte/short/int pixel formats, and pixel readback.
- Add DirectUtils mutable image helpers and `FullCanvas.paint(DirectGraphics)` callback routing.
- Add DeviceControl vibration/backlight/flash compatibility hooks; browser hardware restrictions are explicitly surfaced rather than hidden.
- Add basic Nokia tone playback through Web Audio; OTA ringtone payload and WAV/sample decoding remain unsupported.
- Add focused TubOL adapter tests and include them in `npm test`.
- Change project licensing metadata and SPDX headers to MIT, matching the root `LICENSE`.

### 0.4.2 BETA browser smoke verification

A Chromium 144 headless run against the local project server observed:

- The JaBAI page returned **HTTP 200**, displayed all three bundled JBenchmark MIDlets, and recorded **0 console errors, 0 console warnings, 0 page errors and 0 failed requests**.
- **JBenchmark 1.1.1** reached its running Canvas screen (629 observed frames / 0 GameCanvas flushes in the short smoke window).
- **JBenchmark 2.1.1** accepted the Start softkey and rendered its Form screen (13 observed frames / 13 flushes).
- **JBenchmark 3D 3.1.0** reached the MIDlet running state and parsed `teapot.m3g` (10 M3G objects), but the current headless Chromium container could not create a WebGL context. The Iyot backend stopped with “WebGL is unavailable”; this run does **not** count as a successful 3D render.
- The Chromium managed URL block was temporarily adjusted only to permit this local test origin. Playwright aborted requests to every non-local origin, and the original managed-policy file was restored with its pre-test SHA-256 unchanged. Browser web-security/CORS protections were not disabled.

The Node.js regression suite (`npm test`) passes, including the 16 Nokia image-manipulation combinations, DirectGraphics pixel conversion/readback, DirectUtils image creation, FullCanvas callback dispatch, DeviceControl hooks, Nokia Sound state transitions and existing benchmark/runtime regressions. These synthetic OEM tests do not replace a boot test of Bounce Tales; its original JAR is not included in the supplied archive.
