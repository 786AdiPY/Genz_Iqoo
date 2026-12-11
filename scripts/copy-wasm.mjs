// Mobile build: bundle the sign reader's wasm so it works offline.
import { cpSync, mkdirSync } from 'node:fs'

const out = 'dist/wasm'
mkdirSync(`${out}/ort`, { recursive: true })
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) cpSync(`node_modules/onnxruntime-web/dist/${f}`, `${out}/ort/${f}`)
cpSync('node_modules/@mediapipe/tasks-vision/wasm', `${out}/mediapipe`, { recursive: true })
console.log('copied sign reader wasm into', out)
