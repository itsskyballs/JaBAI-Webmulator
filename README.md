# JaBAI Webmulator

An independent J2ME emulator built from scratch for the web without external Java-to-JS runtimes like CheerpJ.

## Features

- **Standalone Execution:** Custom Java classfile loader (`src/core/classfile.js`), bytecode VM (`src/core/vm.js`), and JAR archive parser (`src/core/archive.js`).
- **2D & 3D Graphics:** Built-in 2D rendering primitives (`src/core/rendering-primitives.js`, `src/core/iyot-renderer.js`) and Mobile 3D Graphics (`M3G` / JSR-184) support (`src/core/m3g.js`).
- **Bundled Test Suite:** Includes `JBenchmark`, `JBenchmark2`, and `JBenchmark 3D` in `test-jars/` alongside verification scripts in `scripts/`.

## Project Structure

- `index.html` / `styles.css` / `src/main.js` — Web frontend and emulator UI
- `src/core/` — Core VM, JAR loader, 2D renderer, and M3G engine
- `scripts/` — Compatibility, JAR, M3G, rendering, and runtime verification scripts
- `test-jars/` — JBenchmark test MIDlets

## Running Locally

Serve the repository root with any static HTTP server (required for ES modules and fetching `.jar` files), then open `index.html` in your browser:

```bash
npx serve .
```

## License

Licensed under the [MIT License](LICENSE).
