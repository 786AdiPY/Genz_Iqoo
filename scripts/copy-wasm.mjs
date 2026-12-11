// Mobile build only: put the sign reader's WebAssembly files inside the app, so signs can be read with no internet
// (the web build loads them from a CDN instead, to keep the download small).
import { cpSync, mkdirSync } from 'node:fs'

const out = 'dist/wasm'
mkdirSync(`${out}/ort`, { recursive: true })
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) cpSync(`node_modules/onnxruntime-web/dist/${f}`, `${out}/ort/${f}`)
cpSync('node_modules/@mediapipe/tasks-vision/wasm', `${out}/mediapipe`, { recursive: true })
console.log('copied sign reader wasm into', out)
