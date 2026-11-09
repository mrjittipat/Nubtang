/// <reference lib="webworker" />
/**
 * Web Worker เตรียมรูปสลิป: ย่อรูป (ด้านยาว ≤ 1600px) หา QR ด้วย jsQR
 * และทำรูปย่อสำหรับ OCR แบบเร็วกับ thumbnail
 * (ตัว OCR เองรันใน Web Worker ของ tesseract.js)
 */
import jsQR from 'jsqr'

export interface PrepRequest {
  id: number
  file: Blob
  maxSide?: number
  /** ทำ thumbnail ด้วยไหม */
  thumb?: boolean
}

export interface PrepResult {
  id: number
  ok: boolean
  error?: string
  qr: string | null
  /** รูปย่อ ≤1600px สำหรับ OCR เต็ม */
  ocr?: Blob
  /** รูปย่อ ≤900px สำหรับคัดแยกแบบเร็ว */
  small?: Blob
  thumb?: Blob
  width?: number
  height?: number
}

function scaled(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * s)), h: Math.max(1, Math.round(h * s)) }
}

async function render(bmp: ImageBitmap, max: number) {
  const { w, h } = scaled(bmp.width, bmp.height, max)
  const c = new OffscreenCanvas(w, h)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(bmp, 0, 0, w, h)
  return { c, ctx, w, h }
}

interface QrHit {
  data: string
  /** กรอบของ QR (พิกัดบน canvas ที่ใช้หา) */
  box: { x0: number; y0: number; x1: number; y1: number }
}

function findQr(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): QrHit | null {
  const img = ctx.getImageData(0, 0, w, h)
  const r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' })
  if (!r?.data) return null
  const pts = [r.location.topLeftCorner, r.location.topRightCorner, r.location.bottomLeftCorner, r.location.bottomRightCorner]
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return { data: r.data, box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } }
}

/**
 * รูปสำหรับ OCR: ขยาย/ย่อให้ความกว้างอยู่ราว 1200–1700px (ตัวหนังสือในสลิปบนจอมือถือเล็ก ย่อมากจะอ่านผิด)
 * จำกัดความสูงไม่เกิน 4200px
 */
async function renderForOcr(bmp: ImageBitmap) {
  let s = bmp.width < 1200 ? Math.min(2, 1200 / bmp.width) : bmp.width > 1700 ? 1700 / bmp.width : 1
  if (bmp.height * s > 4200) s = 4200 / bmp.height
  const w = Math.max(1, Math.round(bmp.width * s))
  const h = Math.max(1, Math.round(bmp.height * s))
  const c = new OffscreenCanvas(w, h)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bmp, 0, 0, w, h)
  return { c, ctx, w, h }
}

/** ระบายทับ QR ด้วยสีพื้น: ลาย QR ทำให้ OCR สร้างบรรทัดขยะแทรกระหว่างป้าย "จำนวน" กับยอดเงิน */
function maskBox(ctx: OffscreenCanvasRenderingContext2D, box: QrHit['box'], scale: number) {
  const pad = (box.x1 - box.x0) * 0.18
  const x0 = Math.max(0, (box.x0 - pad) * scale)
  const y0 = Math.max(0, (box.y0 - pad) * scale)
  const x1 = (box.x1 + pad) * scale
  const y1 = (box.y1 + pad * 1.6) * scale // เผื่อข้อความ "สแกนเพื่อตรวจสอบ" ใต้ QR
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
}

/** แปลงเป็นขาวดำและยืดคอนทราสต์ (ตัดหัวท้าย 1%) ช่วยตัวหนังสือสีเทาอ่อนบนพื้นไล่สี */
function enhance(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) {
    const g = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000
    d[i] = g
    hist[g | 0]++
  }
  const total = w * h
  let lo = 0
  let hi = 255
  for (let acc = 0; lo < 255 && (acc += hist[lo]) < total * 0.01; lo++);
  for (let acc = 0; hi > 0 && (acc += hist[hi]) < total * 0.01; hi--);
  const range = Math.max(1, hi - lo)
  // พื้นมืด (dark mode) → กลับสีให้เป็นตัวดำพื้นขาว
  let sum = 0
  for (let i = 0; i < d.length; i += 4) sum += d[i]
  const invert = sum / total < 110
  for (let i = 0; i < d.length; i += 4) {
    let v = ((d[i] - lo) * 255) / range
    v = v < 0 ? 0 : v > 255 ? 255 : v
    if (invert) v = 255 - v
    d[i] = d[i + 1] = d[i + 2] = v
  }
  ctx.putImageData(img, 0, 0)
}

self.onmessage = async (e: MessageEvent<PrepRequest>) => {
  const { id, file, thumb = false } = e.data
  try {
    const bmp = await createImageBitmap(file)
    const big = await renderForOcr(bmp)
    // หา QR บนรูปใหญ่ก่อน ถ้าไม่เจอลองรูปเล็ก
    let hit = findQr(big.ctx, big.w, big.h)
    let hitScale = 1
    const small = await render(bmp, 900)
    if (!hit) {
      hit = findQr(small.ctx, small.w, small.h)
      hitScale = big.w / small.w
    }
    if (hit) {
      maskBox(big.ctx, hit.box, hitScale)
      maskBox(small.ctx, hit.box, hitScale === 1 ? small.w / big.w : 1)
    }
    enhance(big.ctx, big.w, big.h)
    enhance(small.ctx, small.w, small.h)
    const qr = hit?.data ?? null
    const res: PrepResult = {
      id,
      ok: true,
      qr,
      ocr: await big.c.convertToBlob({ type: 'image/jpeg', quality: 0.9 }),
      small: await small.c.convertToBlob({ type: 'image/jpeg', quality: 0.85 }),
      width: bmp.width,
      height: bmp.height,
    }
    if (thumb) {
      const t = await render(bmp, 240)
      res.thumb = await t.c.convertToBlob({ type: 'image/jpeg', quality: 0.75 })
    }
    bmp.close()
    ;(self as unknown as Worker).postMessage(res)
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ id, ok: false, qr: null, error: String(err) } satisfies PrepResult)
  }
}
