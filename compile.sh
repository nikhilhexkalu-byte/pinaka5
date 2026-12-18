#!/bin/sh
# Use Zig 0.13.0 as a portable C to WASM compiler
set -e
"${ZIG:-zig}" cc pipeline.c -o dist/pipeline.wasm -target wasm32-freestanding -O3 -ffast-math -fno-strict-aliasing -nostdlib -Wl,--no-entry -Wl,--export=texture -Wl,--export=begin -Wl,--export=atmosphere -Wl,--export=reflector -Wl,--export=transform -Wl,--export=raster -Wl,--export=__heap_base -Wl,--export-memory -Wl,--strip-all
