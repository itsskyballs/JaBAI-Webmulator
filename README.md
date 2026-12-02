# JaBAI Webmulator

An independent J2ME emulator built from scratch for the pogi and the web.

![License](https://img.shields.io/github/license/itsskyballs/JaBAI-Webmulator)
![Last Commit](https://img.shields.io/github/last-commit/itsskyballs/JaBAI-Webmulator)
![Repo Size](https://img.shields.io/github/repo-size/itsskyballs/JaBAI-Webmulator)
![Stars](https://img.shields.io/github/stars/itsskyballs/JaBAI-Webmulator)
![Issues](https://img.shields.io/github/issues/itsskyballs/JaBAI-Webmulator)

JaBAI Webmulator is an independent browser-based J2MagEyot(HALA BAD NA!) emulation project developed under the JaBAI ecosystem.

Built around its own virtual machine, Java ME implementation, graphics system, and runtime, JaBAI aims to bring classic Java mobile applications and games to modern web browsers.

No CheerpJakol, no external Java-to-JavaScript runtime, built in-house to make it execute directly.

> [!WARNING]
> This is a unfinished, prerelease version of JaBAI Webmulator and its Mobayot 3D Graphics(**Iyot Graphics Pro Max**). I did this to express myself, imong mama blue

# Overview(DILI OVERVIEW SA QUEZON)

JaBAI Webmulator is designed to execute Java ME applications directly in a browser through its own emulation architecture.

The project focuses on implementing the necessary Java ME functionality internally rather than depending on an existing third-party emulator engine. 

# BAItures

- Custom Java classfile loader.
- In-house basic bytecode virtual machine.
- JAR archive parsing.
- MIDP/CLDC implementation.
- Custom 2D rendering primitives.
- JaBAI Iyot Graphics Pro Max renderer.
- Mobile-oriented emulation development.
- M3G / JSR-184 graphics implementation.
- Runtime and compatibility verification tools.

# Architecture

JaBAI Webmulator is developed using independent internal components.
```
Component| Source
Classfile Loader| "src/core/classfile.js"
Bytecode VM| "src/core/vm.js"
Archive Parser| "src/core/archive.js"
Rendering Primitives| "src/core/rendering-primitives.js"
Iyot Renderer| "src/core/iyot-renderer.js"
```
These components form the foundation of the JaBAI emulation environment. Making it lightweight and faster to load on slower networks depending on the webpage contents size.

# Graphics

**JaBAI Iyot Graphics Pro Max**

The JaBAI graphics system is designed to handle rendering operations required by Java ME applications.

M3G / JSR-184

JaBAI also includes development work for Mobile 3D Graphics (M3G), targeting the JSR-184 API.

# Benchmarks and Testing

The repository includes benchmark MIDlets and verification resources.

## Included benchmarks

- JBenchmark
- JBenchmark2
- JBenchmark 3D

*These JBenchmark apps worked here as tested. However, Bounce Tales and Asphalt did not work due to missing Java mobile framework*

# BAIrification

The project includes scripts and checks for:

- Classfile and JAR verification.
- Runtime verification.
- Rendering verification.
- M3G verification.
- Compatibility testing.

Benchmark results should be considered dependent on the browser, device, and current implementation. Tested on Blink and [LadyBAIrd](https://github.com/LadybirdBrowser/ladybird)

# Getting Started

1. Open the JaBAI Webmulator website.
2. Access the emulator interface.
3. Select an available MIDlet.
4. Start the emulation process.

Actual functionality depends on the current implementation and MIDlet compatibility.

# Project Structure
```
JaBAI-Webmulator/
├── scripts/
├── src/
│   └── core/
│       ├── classfile.js
│       ├── vm.js
│       ├── archive.js
│       ├── rendering-primitives.js
│       └── iyot-renderer.js
├── test-jars/
├── CHANGELOG.md
├── LICENSE
├── README.md
├── index.html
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

"Active Development", fekyo ninyo

JaBAI Webmulator is an ongoing project. Features and compatibility may change as development progresses.

# BAIcense

This project is licensed under the MIT License.

See [LICENSE](LICENSE) for the full license text.

Repository

[GitHub - itsskyballs/JaBAI-Webmulator](https://github.com/itsskyballs/JaBAI-Webmulator)

---

JaBAI Webmulator - For the BAIyots of the Java ME emulation.

Made with 💚 by TigbasonKaKaronCompany(Skyballs, that Sky Player)
