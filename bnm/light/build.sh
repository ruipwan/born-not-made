#!/bin/sh
# line.c to WebAssembly (zig as the compiler: pip install ziglang)
cd "$(dirname "$0")" && python3 -m ziglang cc -target wasm32-wasi -mexec-model=reactor -O3 -ffast-math -msimd128 -s -Wl,--strip-all -o line.wasm line.c -lm && ls -la line.wasm
