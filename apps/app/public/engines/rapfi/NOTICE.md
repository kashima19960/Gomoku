# Rapfi WebAssembly Engine Assets

The files in this directory (`rapfi-single.js`, `rapfi-single.wasm`, `rapfi-multi.js`, `rapfi-multi.wasm`, `rapfi.data`) are precompiled WebAssembly builds of the open-source **Rapfi** Gomoku/Renju AI engine.

- Upstream Engine Repository: <https://github.com/dotb1ue/rapfi>
- WebAssembly Distribution Source: <https://gomocalc.com/build/fallback/>
- License: **GNU General Public License v3.0 (GPL-3.0)**

These binaries are redistributed unmodified under the terms of the GNU GPL-3.0 license (see the repository root `LICENSE` file). `rapfi.worker.js` is a thin Web Worker wrapper maintained by this repository to host the Rapfi WASM instance off the main UI thread.
