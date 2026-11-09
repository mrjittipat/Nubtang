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

function findQr(ctx: OffscreenCanvasRenderingContext2D, w: number, h: number): string | null {
  const img = ctx.getImageData(0, 0, w, h)
  const r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' })
  return r?.data || null
}

self.onmessage = async (e: MessageEvent<PrepRequest>) => {
  const { id, file, maxSide = 1600, thumb = false } = e.data
  try {
    const bmp = await createImageBitmap(file)
    const big = await render(bmp, maxSide)
    // หา QR ที่ขนาดใหญ่ก่อน ถ้าไม่เจอลองขนาดเล็ก (QR ใหญ่เต็มรูปบางทีอ่านง่ายกว่า)
    let qr = findQr(big.ctx, big.w, big.h)
    const small = await render(bmp, 900)
    if (!qr) qr = findQr(small.ctx, small.w, small.h)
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
