// สร้างไฟล์รูปจาก brand/nubtung-logo.png: โลโก้เต็ม, ไอคอนวงกลม และไอคอน PWA
import sharp from 'sharp'
import { copyFileSync, mkdirSync } from 'node:fs'

const SRC = 'brand/nubtung-logo.png'
mkdirSync('public', { recursive: true })
copyFileSync(SRC, 'public/nubtung-logo.png')

// วงกลมกระรอกในโลโก้ 720x720 (ไม่เอาตัวหนังสือ)
const cx = 360, cy = 262, r = 258
const size = r * 2
const circle = Buffer.from(
  `<svg width="${size}" height="${size}"><circle cx="${r}" cy="${r}" r="${r}" fill="#fff"/></svg>`,
)
const crop = await sharp(SRC)
  .extract({ left: cx - r, top: cy - r, width: size, height: size })
  .toBuffer()
const mark = await sharp(crop)
  .composite([{ input: circle, blend: 'dest-in' }])
  .png()
  .toBuffer()
await sharp(mark).resize(256, 256).toFile('public/nubtung-mark.png')

// ไอคอน PWA: พื้นครีมทึบ
const bg = { r: 255, g: 251, b: 242, alpha: 1 }
async function onBg(out, canvas, inner) {
  const m = await sharp(mark).resize(inner, inner).toBuffer()
  await sharp({ create: { width: canvas, height: canvas, channels: 4, background: bg } })
    .composite([{ input: m, gravity: 'center' }])
    .png()
    .toFile(out)
}
await onBg('public/pwa-192.png', 192, 180)
await onBg('public/pwa-512.png', 512, 480)
await onBg('public/pwa-maskable-512.png', 512, 380) // safe zone 80%
await onBg('public/apple-touch-icon.png', 180, 164)
console.log('สร้างไอคอนเรียบร้อย')
