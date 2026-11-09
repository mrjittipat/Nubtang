/** ขั้นตอนอ่านสลิป: เตรียมรูปใน Web Worker → QR → OCR (tesseract.js ใน worker ของมันเอง) → แยกข้อมูล */
import type { PrepRequest, PrepResult } from '../workers/slip.worker'
import { hasSlipKeyword, parseSlipText, type SlipData } from './slipParser'
import type { Worker as TessWorker } from 'tesseract.js'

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

function ocrWorker(slot: number): Promise<TessWorker> {
  if (!ocrWorkers[slot]) {
    ocrWorkers[slot] = import('tesseract.js').then(({ createWorker }) =>
      createWorker('tha+eng', 1, {
        workerPath: '/tesseract/worker.min.js',
        corePath: '/tesseract',
        langPath: '/tessdata',
        workerBlobURL: false,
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

export async function recognize(image: Blob, onProgress?: Progress, slot = 0): Promise<{ text: string; confidence: number }> {
  const w = await ocrWorker(slot)
  progressCb[slot] = onProgress
  try {
    const { data } = await w.recognize(image)
    return { text: data.text, confidence: data.confidence }
  } finally {
    progressCb[slot] = undefined
  }
}

export interface SlipScan {
  isSlip: boolean
  qr: string | null
  data: SlipData
  confidence: number
  prep: PrepResult
}

/** อ่านสลิป 1 ใบแบบเต็ม */
export async function scanSlip(file: Blob, onProgress?: Progress): Promise<SlipScan> {
  onProgress?.(0.02)
  const prep = await prepareImage(file)
  if (!prep.ok || !prep.ocr) throw new Error(prep.error || 'เปิดรูปไม่ได้')
  onProgress?.(0.08)
  const { text, confidence } = await recognize(prep.ocr, (p) => onProgress?.(0.08 + p * 0.92))
  const data = parseSlipText(text)
  return { isSlip: !!prep.qr || data.looksLikeSlip, qr: prep.qr, data, confidence, prep }
}

/** คัดแยกแบบเร็วสำหรับหลายรูป: เจอ QR = สลิปทันที ไม่เจอค่อย OCR รูปย่อหาคำบ่งชี้ */
export async function classifyImage(file: Blob, slot: number): Promise<{ isSlip: boolean; scan?: SlipScan; thumb?: Blob; error?: string }> {
  const prep = await prepareImage(file, { thumb: true, slot })
  if (!prep.ok || !prep.ocr || !prep.small) return { isSlip: false, error: prep.error }
  if (!prep.qr) {
    const quick = await recognize(prep.small, undefined, slot)
    if (!hasSlipKeyword(quick.text)) return { isSlip: false, thumb: prep.thumb }
  }
  const full = await recognize(prep.ocr, undefined, slot)
  const data = parseSlipText(full.text)
  return { isSlip: true, thumb: prep.thumb, scan: { isSlip: true, qr: prep.qr, data, confidence: full.confidence, prep } }
}

/** อ่านใหม่แบบเต็มสำหรับรูปที่ผู้ใช้ย้ายมาเป็นสลิปเอง */
export async function forceScan(file: Blob, slot = 0): Promise<SlipScan> {
  const prep = await prepareImage(file, { slot })
  if (!prep.ok || !prep.ocr) throw new Error(prep.error || 'เปิดรูปไม่ได้')
  const full = await recognize(prep.ocr, undefined, slot)
  return { isSlip: true, qr: prep.qr, data: parseSlipText(full.text), confidence: full.confidence, prep }
}

/** อ้างอิงกันบันทึกซ้ำ: ใช้ข้อความ QR ถ้ามี ไม่งั้นใช้ ยอด+เวลา+ผู้รับ */
export function slipRefOf(scan: SlipScan): string | undefined {
  if (scan.qr) return 'qr:' + scan.qr
  const d = scan.data
  if (d.amount && d.date) return `ocr:${d.amount}:${d.date}:${d.recipient}`
  if (d.amount && d.recipient) return `ocr:${d.amount}:${d.recipient}`
  return undefined
}
