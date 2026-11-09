// เตรียมไฟล์ OCR ให้เสิร์ฟจากแอปเอง (ไม่พึ่ง CDN ตอนใช้งาน)
// 1) ดาวน์โหลดไฟล์ภาษา tha/eng (.traineddata.gz) ไป public/tessdata
// 2) คัดลอก worker และ core (wasm) ของ tesseract.js จาก node_modules ไป public/tesseract
// รันอัตโนมัติก่อน dev/build (ข้ามไฟล์ที่มีอยู่แล้ว)
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const LANGS = ['tha', 'eng']
const DATA_URL = (lang) => `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`

mkdirSync('public/tessdata', { recursive: true })
for (const lang of LANGS) {
  const out = `public/tessdata/${lang}.traineddata.gz`
  if (existsSync(out) && statSync(out).size > 100_000) continue
  process.stdout.write(`ดาวน์โหลด ${lang}.traineddata.gz … `)
  const res = await fetch(DATA_URL(lang))
  if (!res.ok) throw new Error(`ดาวน์โหลด ${lang} ไม่สำเร็จ: HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  if (buf[0] !== 0x1f || buf[1] !== 0x8b) throw new Error(`${lang}: ไฟล์ที่ได้ไม่ใช่ gzip`)
  writeFileSync(out, buf)
  console.log(`${(buf.length / 1e6).toFixed(1)} MB`)
}

mkdirSync('public/tesseract', { recursive: true })
const tjsDist = join(dirname(require.resolve('tesseract.js/package.json')), 'dist')
const coreDir = dirname(require.resolve('tesseract.js-core/package.json'))
copyFileSync(join(tjsDist, 'worker.min.js'), 'public/tesseract/worker.min.js')
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) {
  copyFileSync(join(coreDir, f), join('public/tesseract', f))
}
console.log('ไฟล์ OCR พร้อมใน public/tessdata และ public/tesseract')
