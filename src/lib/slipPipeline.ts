/** ขั้นตอนอ่านสลิป: เตรียมรูปใน Web Worker → QR → OCR (tesseract.js ใน worker ของมันเอง) → แยกข้อมูล → อ่านยอดซ้ำแบบตัวเลขล้วน */
import type { PrepRequest, PrepResult } from '../workers/slip.worker'
import { hasSlipKeyword, normalizeOcr, parseSlipText, pickAmountDetailed, type SlipData } from './slipParser'
import { parseBaht } from './money'
import type { Bbox, Line as TessLine, Worker as TessWorker } from 'tesseract.js'

// ---------- worker เตรียมรูป (สร้างได้หลายตัวสำหรับทำพร้อมกัน) ----------
const prepWorkers: Worker[] = []
let seq = 0
const pending = new Map<number, (r: PrepResult) => void>()

function prepWorker(slot: number): Worker {
  if (!prepWorkers[slot]) {
    const w = new Worker(new URL('../workers/slip.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = (e: MessageEvent<PrepResult>) => {
      pending.get(e.data.id)?.(e.data)
      pending.delete(e.data.id)
    }
    prepWorkers[slot] = w
  }
  return prepWorkers[slot]
}

export function prepareImage(file: Blob, opts: { thumb?: boolean; slot?: number } = {}): Promise<PrepResult> {
  const id = ++seq
  return new Promise((resolve) => {
    pending.set(id, resolve)
    prepWorker(opts.slot ?? 0).postMessage({ id, file, thumb: opts.thumb } satisfies PrepRequest)
  })
}

// ---------- OCR ----------
type Progress = (p: number) => void
const ocrWorkers: Promise<TessWorker>[] = []
const progressCb: (Progress | undefined)[] = []
const TESS_PATHS = {
  workerPath: '/tesseract/worker.min.js',
  corePath: '/tesseract',
  langPath: '/tessdata',
  workerBlobURL: false,
}

function ocrWorker(slot: number): Promise<TessWorker> {
  if (!ocrWorkers[slot]) {
    ocrWorkers[slot] = import('tesseract.js').then(({ createWorker }) =>
      createWorker('tha+eng', 1, {
        ...TESS_PATHS,
        logger: (m: { status: string; progress: number }) => {
          if (m.status === 'recognizing text') progressCb[slot]?.(0.3 + m.progress * 0.7)
          else if (m.status.startsWith('load')) progressCb[slot]?.(Math.min(0.3, m.progress * 0.3))
        },
      }),
    )
    // ถ้าโหลดไม่สำเร็จ ให้ลองใหม่รอบหน้า
    ocrWorkers[slot].catch(() => delete ocrWorkers[slot])
  }
  return ocrWorkers[slot]
}

/** เปิดดูข้อความ OCR ดิบใน console: localStorage.setItem('nubtung.debugOcr', '1') */
function debugOcr(text: string) {
  try {
    if (localStorage.getItem('nubtung.debugOcr') === '1') console.debug('[OCR]', JSON.stringify(text))
  } catch {
    /* ไม่มี localStorage */
  }
}

export interface OcrLine {
  text: string
  bbox: Bbox
  words: { text: string; bbox: Bbox }[]
}

export async function recognize(
  image: Blob,
  onProgress?: Progress,
  slot = 0,
): Promise<{ text: string; confidence: number; lines: OcrLine[] }> {
  const w = await ocrWorker(slot)
  progressCb[slot] = onProgress
  try {
    const { data } = await w.recognize(image, {}, { text: true, blocks: true })
    debugOcr(data.text)
    const lines: OcrLine[] = []
    for (const b of data.blocks ?? [])
      for (const p of b.paragraphs)
        for (const l of p.lines as TessLine[])
          lines.push({ text: l.text, bbox: l.bbox, words: l.words.map((x) => ({ text: x.text, bbox: x.bbox })) })
    return { text: data.text, confidence: data.confidence, lines }
  } finally {
    progressCb[slot] = undefined
  }
}

// ---------- อ่านซ้ำเฉพาะบรรทัดยอดเงิน แบบตัวเลขอย่างเดียว ----------
// ตัวเลขตัวใหญ่หนาในสลิป (เช่น 555.25) โมเดลภาษาไทยมักอ่านเป็น "5 5 5  2 5" ทำให้จุดทศนิยมหรือหลักแรกหาย
let digitWorker: Promise<TessWorker> | null = null
function getDigitWorker(): Promise<TessWorker> {
  if (!digitWorker) {
    digitWorker = import('tesseract.js').then(async ({ createWorker }) => {
      const w = await createWorker('eng', 1, TESS_PATHS)
      await w.setParameters({
        tessedit_char_whitelist: '0123456789.,',
        tessedit_pageseg_mode: '7' as never, // บรรทัดเดียว
      })
      return w
    })
    digitWorker.catch(() => (digitWorker = null))
  }
  return digitWorker
}

/** หากรอบตัวเลขยอดเงินในบรรทัด: เริ่มที่คำแรกที่มีตัวเลข ต่อคำที่ชิดกัน หยุดเมื่อเจอช่องว่างใหญ่ (เช่นลาย QR ด้านขวา) */
function amountBox(line: OcrLine): Bbox | null {
  const h = Math.max(8, line.bbox.y1 - line.bbox.y0)
  const words = [...line.words].sort((a, b) => a.bbox.x0 - b.bbox.x0)
  const first = words.findIndex((w) => /\d/.test(w.text))
  if (first < 0) return null
  const box = { ...words[first].bbox }
  for (let i = first + 1; i < words.length; i++) {
    const w = words[i]
    if (w.bbox.x0 - box.x1 > h * 1.2) break
    if (!/[\d.,]/.test(w.text)) break
    box.x0 = Math.min(box.x0, w.bbox.x0)
    box.y0 = Math.min(box.y0, w.bbox.y0)
    box.x1 = Math.max(box.x1, w.bbox.x1)
    box.y1 = Math.max(box.y1, w.bbox.y1)
  }
  return box
}

async function cropToBlob(image: Blob, box: Bbox): Promise<Blob> {
  const bmp = await createImageBitmap(image)
  const h = box.y1 - box.y0
  const pad = Math.round(h * 0.35)
  const x0 = Math.max(0, box.x0 - pad)
  const y0 = Math.max(0, box.y0 - pad)
  const x1 = Math.min(bmp.width, box.x1 + pad)
  const y1 = Math.min(bmp.height, box.y1 + pad)
  // ตัวเลขเล็กเกินไปให้ขยาย
  const scale = h < 48 ? 48 / Math.max(1, h) : 1
  const w = Math.max(1, Math.round((x1 - x0) * scale))
  const hh = Math.max(1, Math.round((y1 - y0) * scale))
  const c = new OffscreenCanvas(w, hh)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, hh)
  ctx.drawImage(bmp, x0, y0, x1 - x0, y1 - y0, 0, 0, w, hh)
  bmp.close()
  return c.convertToBlob({ type: 'image/png' })
}

/** แปลงผลอ่านตัวเลขล้วนเป็นสตางค์ */
export function parseDigitPass(text: string): { value: number; hasDecimals: boolean } | null {
  const t = text.replace(/\s+/g, '')
  const m = t.match(/\d{1,3}(?:,\d{3})+(?:\.\d{2})?|\d+(?:[.,]\d{2})?/)
  if (!m) return null
  let s = m[0]
  // "555,25" (คอมมาแทนจุดทศนิยม)
  if (/^\d+,\d{2}$/.test(s)) s = s.replace(',', '.')
  const v = parseBaht(s)
  if (v == null || v <= 0) return null
  return { value: v, hasDecimals: /\.\d{2}$/.test(s) }
}

/** รวมผลอ่านรอบแรก (ข้อความเต็ม) กับรอบตัวเลขล้วน */
export function reconcileAmount(
  main: number | null,
  digits: { value: number; hasDecimals: boolean } | null,
): { amount: number | null; sure: boolean } {
  if (!digits) return { amount: main, sure: false }
  if (main == null) return { amount: digits.value, sure: false }
  if (main === digits.value) return { amount: main, sure: true }
  // รอบตัวเลขล้วนมีทศนิยมชัดเจน เชื่อรอบนี้มากกว่า (ตัวเลขใหญ่หนามักอ่านผิดในรอบแรก)
  if (digits.hasDecimals) return { amount: digits.value, sure: false }
  // รอบตัวเลขล้วนไม่มีจุด แต่รอบแรกมี: มักเป็นจุดหาย เช่น 55525 กับ 555.25
  if (main % 100 !== 0 && digits.value === main * 100) return { amount: main, sure: true }
  return { amount: main, sure: false }
}

export interface SlipScan {
  isSlip: boolean
  qr: string | null
  data: SlipData
  confidence: number
  /** อ่านยอดตรงกันทั้งสองรอบ */
  amountSure: boolean
  prep: PrepResult
}

/** OCR เต็มหน้า → แยกข้อมูล → อ่านบรรทัดยอดเงินซ้ำแบบตัวเลขล้วน */
async function readSlip(prep: PrepResult, slot: number, onProgress?: Progress): Promise<SlipScan> {
  const full = await recognize(prep.ocr!, onProgress && ((p) => onProgress(p * 0.9)), slot)
  const data = parseSlipText(full.text)
  let amountSure = false
  try {
    const texts = full.lines.map((l) => normalizeOcr(l.text))
    const det = pickAmountDetailed(texts)
    let idx = det.line
    if (idx < 0 && det.labelLine >= 0) {
      for (let i = det.labelLine; i < Math.min(texts.length, det.labelLine + 7); i++) {
        if ((texts[i].match(/\d/g) ?? []).length >= 2) {
          idx = i
          break
        }
      }
    }
    const box = idx >= 0 ? amountBox(full.lines[idx]) : null
    if (box) {
      const crop = await cropToBlob(prep.ocr!, box)
      const dw = await getDigitWorker()
      const { data: dd } = await dw.recognize(crop)
      debugOcr('[digits] ' + dd.text)
      const r = reconcileAmount(data.amount, parseDigitPass(dd.text))
      data.amount = r.amount
      amountSure = r.sure
    }
  } catch (err) {
    console.warn('อ่านยอดซ้ำไม่สำเร็จ', err)
  }
  onProgress?.(1)
  return { isSlip: !!prep.qr || data.looksLikeSlip, qr: prep.qr, data, confidence: full.confidence, amountSure, prep }
}

/** อ่านสลิป 1 ใบแบบเต็ม */
export async function scanSlip(file: Blob, onProgress?: Progress): Promise<SlipScan> {
  onProgress?.(0.02)
  const prep = await prepareImage(file)
  if (!prep.ok || !prep.ocr) throw new Error(prep.error || 'เปิดรูปไม่ได้')
  onProgress?.(0.08)
  return readSlip(prep, 0, (p) => onProgress?.(0.08 + p * 0.92))
}

/** คัดแยกแบบเร็วสำหรับหลายรูป: เจอ QR = สลิปทันที ไม่เจอค่อย OCR รูปย่อหาคำบ่งชี้ */
export async function classifyImage(
  file: Blob,
  slot: number,
): Promise<{ isSlip: boolean; scan?: SlipScan; thumb?: Blob; error?: string }> {
  const prep = await prepareImage(file, { thumb: true, slot })
  if (!prep.ok || !prep.ocr || !prep.small) return { isSlip: false, error: prep.error }
  if (!prep.qr) {
    const quick = await recognize(prep.small, undefined, slot)
    if (!hasSlipKeyword(quick.text)) return { isSlip: false, thumb: prep.thumb }
  }
  const scan = await readSlip(prep, slot)
  return { isSlip: true, thumb: prep.thumb, scan: { ...scan, isSlip: true } }
}

/** อ่านใหม่แบบเต็มสำหรับรูปที่ผู้ใช้ย้ายมาเป็นสลิปเอง */
export async function forceScan(file: Blob, slot = 0): Promise<SlipScan> {
  const prep = await prepareImage(file, { slot })
  if (!prep.ok || !prep.ocr) throw new Error(prep.error || 'เปิดรูปไม่ได้')
  const scan = await readSlip(prep, slot)
  return { ...scan, isSlip: true }
}

/** อ้างอิงกันบันทึกซ้ำ: ใช้ข้อความ QR ถ้ามี ไม่งั้นใช้ ยอด+เวลา+ผู้รับ */
export function slipRefOf(scan: SlipScan): string | undefined {
  if (scan.qr) return 'qr:' + scan.qr
  const d = scan.data
  if (d.amount && d.date) return `ocr:${d.amount}:${d.date}:${d.recipient}`
  if (d.amount && d.recipient) return `ocr:${d.amount}:${d.recipient}`
  return undefined
}
