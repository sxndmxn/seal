# Build seal.html, one file that works offline.
build:
    blood build seal.root -o seal.wasm --emit cdylib --target wasm32-unknown-unknown --opt 3
    node -e 'const f=require("fs");f.writeFileSync("seal.html",f.readFileSync("page.html","utf8").replace("@WASM@",()=>f.readFileSync("seal.wasm","base64")).replace("// @GPU@",()=>f.readFileSync("gpu.js","utf8")))'

test:
    blood check
    blood test
    blood lint

# Compare the two renderers on a machine with graphics acceleration.
test-gpu: build
    node tools/check-gpu.mjs

# Render frames of one word to PNG files.
frames word out size="1400":
    node tools/frames.mjs seal.wasm {{word}} {{out}} {{size}} 160000 12 60 400

# Open the seal in its own window. The Firefox AppArmor profile cannot read ~/code.
open word="blood": build
    setsid -f chromium --app="file://{{justfile_directory()}}/seal.html#{{word}}" >/dev/null 2>&1
