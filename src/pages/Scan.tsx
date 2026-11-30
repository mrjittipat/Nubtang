import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Camera, CircleCheck, Image as ImageIcon, Images, TriangleAlert } from 'lucide-react'
import { useUserId } from '../auth/AuthContext'
import { useCategories, useWallets } from '../db/hooks'
import { addTransaction, findSlipRef } from '../db/repo'
import { scanSlip, type SlipScan } from '../lib/slipPipeline'
import { SlipEditor, draftFromScan, draftToTx, type SlipDraft } from '../components/SlipEditor'
import { BackButton, Button, Sheet } from '../components/ui'
import { useToast } from '../components/Toast'
import { thaiDate } from '../lib/date'

type Phase = 'idle' | 'reading' | 'done' | 'error'

function Corners() {
  const c = 'absolute h-12 w-12 border-coin'
  return (
    <>
      <span className={`${c} top-0 left-0 rounded-tl-[18px] border-t-[5px] border-l-[5px]`} />
      <span className={`${c} top-0 right-0 rounded-tr-[18px] border-t-[5px] border-r-[5px]`} />
      <span className={`${c} bottom-0 left-0 rounded-bl-[18px] border-b-[5px] border-l-[5px]`} />
      <span className={`${c} right-0 bottom-0 rounded-br-[18px] border-r-[5px] border-b-[5px]`} />
    </>
  )
}

export default function Scan() {
  const uid = useUserId()
  const nav = useNavigate()
  const toast = useToast()
  const cats = useCategories()
  const wallets = useWallets()
  const cameraRef = useRef<HTMLInputElement>(null)
  const pickRef = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [progress, setProgress] = useState(0)
  const [scan, setScan] = useState<SlipScan | null>(null)
  const [draft, setDraft] = useState<SlipDraft | null>(null)
  const [duplicate, setDuplicate] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview])

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPreview(URL.createObjectURL(file))
    setPhase('reading')
    setProgress(0)
    setScan(null)
    setDraft(null)
    setDuplicate(null)
    setError('')
    try {
      const s = await scanSlip(file, setProgress)
      setScan(s)
      const d = draftFromScan(s, cats, wallets, file.lastModified || Date.now())
      setDraft(d)
      if (d.slipRef) {
        const dup = await findSlipRef(uid, d.slipRef)
        if (dup) setDuplicate(thaiDate(dup.date))
      }
      setPhase('done')
    } catch (err) {
      console.error(err)
      setError('อ่านรูปไม่สำเร็จ ลองถ่ายใหม่ให้เห็นสลิปชัด ๆ หรือเช็กว่าโหลดไฟล์ OCR ครบ')
      setPhase('error')
    }
  }

  function reset() {
    setPhase('idle')
    setScan(null)
    setDraft(null)
    setPreview(null)
    setDuplicate(null)
  }

  async function save() {
    if (!draft) return
    const tx = draftToTx(draft, uid)
    if (!tx) {
      toast.show('ใส่จำนวนเงินและเลือกกระเป๋าก่อนนะ', { tone: 'error' })
      return
    }
    if (tx.slipRef && (await findSlipRef(uid, tx.slipRef))) {
      toast.show('สลิปนี้บันทึกไปแล้ว', { tone: 'error' })
      return
    }
    await addTransaction(tx)
    toast.show('บันทึกรายการจากสลิปแล้ว')
    nav('/')
  }

  const badge =
    phase === 'reading'
      ? `กำลังอ่านสลิป… ${Math.round(progress * 100)}%`
      : phase === 'done'
        ? scan?.isSlip
          ? 'อ่านสลิปได้แล้ว'
          : 'ไม่แน่ใจว่าเป็นสลิป ตรวจข้อมูลก่อนนะ'
        : phase === 'error'
          ? 'อ่านไม่สำเร็จ'
          : 'วางสลิปให้อยู่ในกรอบ'

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col lg:max-w-[880px] lg:justify-center lg:px-8 lg:py-8">
      <header className="flex items-center justify-between px-4 pt-[calc(12px+env(safe-area-inset-top))] lg:hidden">
        <BackButton icon="close" label="ปิดหน้าสแกน" />
        <h1 className="font-head text-xl font-semibold text-white">สแกนสลิป</h1>
        <div className="w-12" />
      </header>

      <div className="flex flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-2 lg:items-center lg:gap-10">
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-4 sm:px-8 sm:py-6 lg:p-0">
          <div className="relative aspect-[3/4] max-h-[46dvh] w-full max-w-[300px] lg:max-h-[58dvh] lg:max-w-[320px]">
            <Corners />
            <div className="absolute inset-4 flex items-center justify-center overflow-hidden rounded-xl">
              {preview ? (
                <img src={preview} alt="รูปสลิปที่เลือก" className="max-h-full max-w-full rounded-lg object-contain" />
              ) : (
                <p className="px-4 text-center text-[15px] text-white/70">ถ่ายรูปหรือเลือกรูปสลิปโอนเงิน น้องกระรอกจะอ่านยอดให้</p>
              )}
            </div>
            <span
              role="status"
              className={`absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 font-head text-[14px] font-semibold whitespace-nowrap ${
                phase === 'error' ? 'bg-expense text-white' : 'bg-coin text-choco'
              }`}
            >
              {badge}
            </span>
          </div>
          {phase === 'reading' && (
            <div className="mt-8 h-2 w-full max-w-[300px] overflow-hidden rounded-full bg-white/15" aria-hidden>
              <div className="h-full rounded-full bg-coin transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          )}
          {phase === 'error' && <p className="mt-8 max-w-[300px] text-center text-[15px] text-white/85">{error}</p>}
        </div>

        <div className="rounded-t-[28px] bg-cream px-4 pt-4 pb-[calc(16px+env(safe-area-inset-bottom))] text-choco md:mb-8 md:rounded-[28px] md:px-6 md:pb-6 lg:mb-0 lg:border lg:border-line/70 lg:bg-card lg:p-7 lg:shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
          <div className="mb-5 hidden lg:block">
            <h1 className="font-head text-[26px] font-bold text-brand">สแกนสลิป</h1>
            <p className="mt-1 text-sm text-muted">เลือกรูปสลิปโอนเงิน 1 รูป หรือหลายรูปพร้อมกัน น้องกระรอกจะอ่านยอดและหมวดหมู่ให้อัตโนมัติ</p>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-[18px] bg-sand p-1 lg:grid-cols-1 lg:gap-2 lg:bg-transparent lg:p-0">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex min-h-[52px] flex-col items-center justify-center rounded-[14px] bg-choco font-head text-[15px] font-medium text-white transition hover:brightness-110 lg:flex-row lg:gap-2.5 lg:rounded-2xl lg:text-[16px]"
            >
              <Camera size={18} aria-hidden /> ถ่ายรูป
            </button>
            <button
              type="button"
              onClick={() => pickRef.current?.click()}
              className="flex min-h-[52px] flex-col items-center justify-center rounded-[14px] font-head text-[15px] font-medium transition lg:flex-row lg:gap-2.5 lg:rounded-2xl lg:bg-squirrel lg:font-semibold lg:text-choco lg:hover:brightness-95 lg:text-[16px]"
            >
              <ImageIcon size={18} aria-hidden /> เลือก 1 รูป
            </button>
            <Link
              to="/scan/multi"
              className="flex min-h-[52px] flex-col items-center justify-center rounded-[14px] font-head text-[15px] font-medium transition lg:flex-row lg:gap-2.5 lg:rounded-2xl lg:border lg:border-line lg:bg-card lg:hover:bg-sand/50 lg:text-[16px]"
            >
              <span className="flex items-center gap-1">
                <Images size={18} aria-hidden />
                <span className="rounded-full bg-coin px-1.5 text-[11px] lg:hidden">ใหม่</span>
              </span>
              <span className="flex items-center gap-1.5">
                หลายใบ
                <span className="hidden rounded-full bg-coin px-2 py-0.5 text-[11px] lg:inline">ใหม่</span>
              </span>
            </Link>
          </div>
          <p className="mt-3 text-center text-[13px] text-muted lg:mt-4">อ่านรูปบนเครื่องคุณ ไม่มีการอัปโหลด</p>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} aria-label="ถ่ายรูปสลิป" />
          <input ref={pickRef} type="file" accept="image/*" className="hidden" onChange={onFile} aria-label="เลือกรูปสลิป" />
        </div>
      </div>

      <Sheet open={phase === 'done' && draft != null} onClose={reset} title={scan?.isSlip ? 'อ่านสลิปได้แล้ว' : 'ตรวจข้อมูลก่อนบันทึก'}>
        {draft && (
          <>
            {duplicate && (
              <p role="alert" className="mb-3 flex items-center gap-2 rounded-2xl bg-expense-soft px-4 py-3 text-[15px] font-medium text-expense">
                <TriangleAlert size={20} aria-hidden /> สลิปนี้บันทึกไปแล้ว (เมื่อ {duplicate})
              </p>
            )}
            {!duplicate && scan?.qr && (
              <p className="mb-3 flex items-center gap-2 text-[14px] text-income">
                <CircleCheck size={18} aria-hidden /> เจอ QR บนสลิป ใช้กันบันทึกซ้ำให้แล้ว
              </p>
            )}
            <SlipEditor draft={draft} onChange={setDraft} cats={cats} wallets={wallets} sure={scan?.amountSure} />
            <div className="mt-4 grid grid-cols-[2fr_3fr] gap-3">
              <Button variant="secondary" onClick={reset}>
                สแกนใหม่
              </Button>
              <Button variant="dark" onClick={save} disabled={!!duplicate}>
                {duplicate ? 'บันทึกไปแล้ว' : 'บันทึกรายการ'}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </div>
  )
}
