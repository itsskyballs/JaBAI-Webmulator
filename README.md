**TigbasonKaKaronCompany Presents**

# JaBAI Webmulator

An independent J2ME emulator built from scratch for the pogi and the web (`0.5.0 BETA`).

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/itsskyballs/JaBAI-Webmulator/blob/main/LICENSE)
[![Version](https://img.shields.io/badge/version-0.5.0--BETA-blue.svg)](https://github.com/itsskyballs/JaBAI-Webmulator)
[![Engine](https://img.shields.io/badge/engine-TubOL-brightgreen.svg)](https://github.com/itsskyballs/JaBAI-Webmulator)
[![Runtime](https://img.shields.io/badge/runtime-J2ME%20%7C%20Web-orange.svg)](https://github.com/itsskyballs/JaBAI-Webmulator)
[![Zero External Runtime](https://img.shields.io/badge/CheerpJ-none-success.svg)](https://github.com/itsskyballs/JaBAI-Webmulator)

JaBAI Webmulator is an independent browser-based J2MagEyot(HALA BAD NA!) emulation project developed under the JaBAI ecosystem, paired with **Uyab Mobile — Esmeringhoy Mobile Interface (EMI)**.

Built around its own virtual machine, Java ME implementation, graphics system, SoundFont synthesizer, and mobile shell, JaBAI aims to bring classic Java mobile applications and games to modern web browsers.

No CheerpJakol, no external Java-to-JavaScript runtime, built in-house to make it execute directly.

> [!WARNING]
> This is an unfinished, prerelease (`0.5.0 BETA`) version of JaBAI Webmulator, its Mobayot 3D Graphics(**Iyot Graphics Pro Max**), and **Uyab Mobile (EMI)**. I did this to express myself, imong mama blue

# Overview(DILI OVERVIEW SA QUEZON)

JaBAI Webmulator is designed to execute Java ME applications directly in a browser through its own emulation architecture, with an optional **Mobile Shell Mode** (`settings.json` -> `MobileShell`) that boots into **Uyab Mobile (EMI)**.

The project focuses on implementing the necessary Java ME functionality internally rather than depending on an existing third-party emulator engine.

# BAItures

- Custom Java classfile loader.
- In-house bytecode virtual machine with synchronous inner execution (`executeSync`), AOT class/image preloading, basic-block `new Function` JIT compilation, and 2-core Web Worker offloading.
- JAR archive parsing (including `MIDlet-Icon` extraction).
- MIDP/CLDC implementation, `TubOL Engine` Nokia OEM bridge, and IndexedDB RMS persistence.
- Custom 2D rendering primitives, `JaBAI Iyot Graphics Pro Max` WebGL M3G (`JSR-184`) renderer, and `JaBAI Soundtrip` SF2/MIDI audio engine.
- Built-in Nokia T9 predictive & multi-tap text input (`src/core/t9.js`).
- **Uyab Mobile — Esmeringhoy Mobile Interface (`/src/os/`)** with 6s splash + frame-sliced boot intro, EMI-only key beeps, and 10 apps (**Music**, **Videos**, **Camera**, **Gallery**, **Calendar**, **Calculator**, **Settings**, **Games**, **Internet**, **Radio**).
- Mobile-oriented emulation development (`testroom.html` light-green high-contrast studio with **Emulator** and **Debug Settings** popup).
- Runtime and compatibility verification tools.

# Architecture

JaBAI Webmulator is developed using independent internal components.
```
Component| Source
Classfile Loader| "src/core/classfile.js"
Bytecode VM (Sync + JIT/AOT)| "src/core/vm.js"
2-Core Worker Offloader| "src/core/vm-worker.js"
Archive Parser| "src/core/archive.js"
Rendering Primitives| "src/core/rendering-primitives.js"
Iyot Renderer| "src/core/iyot-renderer.js"
M3G Scene Parser| "src/core/m3g.js"
TubOL Nokia OEM Bridge| "src/core/tubol-engine.js"
JaBAI Soundtrip (SF2/MIDI)| "src/core/soundtrip.js"
RMS Storage Manager| "src/core/rms.js"
T9 Input Engine| "src/core/t9.js"
Uyab Mobile OS / EMI Shell| "src/os/main.js"
```
These components form the foundation of the JaBAI emulation environment. Making it lightweight and faster to load on slower networks depending on the webpage contents size.

# Graphics

**JaBAI Iyot Graphics Pro Max**

The JaBAI graphics system is designed to handle rendering operations required by Java ME applications.

M3G / JSR-184

JaBAI also includes Mobile 3D Graphics (M3G), targeting the JSR-184 API with `Graphics3D.bindTarget()` frame clearing and immediate-mode `VertexBuffer`/`IndexBuffer` rendering.

# Benchmarks and Testing

The repository includes benchmark MIDlets, commercial test JARs, and verification resources.

## Included benchmarks & MIDlets

- JBenchmark
- JBenchmark2
- JBenchmark 3D
- Bounce Tales (`BounceTales.jar` — verified playable, `138 vm fps · 60 ui fps`)
- Asphalt 3: Street Rules 3D (`Asphalt3StreetRules3D.jar` — verified 3D racing, `27 vm fps · 52 ui fps`)

# BAIrification

The project includes scripts and checks (`npm test`) for:

- Classfile and JAR verification.
- Runtime verification.
- Rendering verification.
- M3G verification.
- TubOL Nokia OEM verification.
- JaBAI Soundtrip SF2/MIDI verification.
- Compatibility testing.

Benchmark results should be considered dependent on the browser, device, and current implementation. Tested on Blink and [LadyBAIrd](https://github.com/LadybirdBrowser/ladybird)

# Getting Started

1. Open `testroom.html` on the JaBAI Webmulator website / local server.
2. Access **Uyab Mobile (EMI)** or toggle **Mobile Shell: OFF** and open **Debug Settings**.
3. Select an available MIDlet (including **Bounce Tales** or **Asphalt 3**).
4. Start the emulation process.

Actual functionality depends on the current implementation and MIDlet compatibility.

# Project Structure
```
JaBAI-Webmulator/
├── assets/
├── scripts/
├── src/
│   ├── core/
│   │   ├── archive.js
│   │   ├── classfile.js
│   │   ├── iyot-renderer.js
│   │   ├── m3g.js
│   │   ├── rendering-primitives.js
│   │   ├── rms.js
│   │   ├── soundtrip.js
│   │   ├── t9.js
│   │   ├── tubol-engine.js
│   │   ├── vm-worker.js
│   │   └── vm.js
│   ├── os/
│   │   ├── assets/
│   │   ├── bootintro/
│   │   ├── daemon/
│   │   ├── shell/
│   │   ├── bootloader.json
│   │   ├── main.js
│   │   └── microkernel.js
│   └── main.js
├── test-jars/
├── CHANGELOG.md
├── LICENSE
├── README.md
├── settings.json
├── styles.css
├── testroom.html
└── package.json
```

The directory structure may evolve during development.

# ComBAItibility

JaBAI Webmulator is intended for modern web browsers, including desktop and mobile environments.

Compatibility depends on the APIs implemented by the current runtime and the capabilities of the browser.

Not every Java ME application is guaranteed to work.

# Development BAIlosophy

JaBAI Webmulator follows an independent development approach:

- Develop the virtual machine internally.
- Implement Java ME APIs within the project.
- Maintain an independent rendering system.
- Avoid reliance on external emulator runtimes.
- Ako pay gisumbagan ni BAIyot.
- Continuously improve compatibility and performance.

# Project Status

"Active Development", fekyo ninyo (`0.5.0 BETA`)

JaBAI Webmulator is an ongoing project. Features and compatibility may change as development progresses.

# BAIcense

This project is licensed under the MIT License.

See [LICENSE](https://www.google.com/search?q=LICENSE) for the full license text.

Repository

[GitHub - itsskyballs/JaBAI-Webmulator](https://github.com/itsskyballs/JaBAI-Webmulator)

---

JaBAI Webmulator - For the BAIyots of the Java ME emulation.

Made with 💚 by TigbasonKaKaronCompany(Skyballs, that Sky Player)
