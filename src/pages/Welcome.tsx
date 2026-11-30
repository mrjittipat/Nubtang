import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { PiggyBank, ScanLine, ShieldCheck } from 'lucide-react'
import { Mascot } from '../components/ui'

const SLIDE_COUNT = 3

export default function Welcome() {
  const trackRef = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState(0)

  function onScroll() {
    const el = trackRef.current
    if (!el || el.clientWidth === 0) return
    const idx = Math.max(0, Math.min(SLIDE_COUNT - 1, Math.round(el.scrollLeft / el.clientWidth)))
    setSlide(idx)
  }

  function goTo(idx: number) {
    const el = trackRef.current
    if (!el) return
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' })
    setSlide(idx)
  }

  return (
    <div className="flex flex-1 flex-col items-center px-6 pt-[calc(28px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))] md:px-10 md:py-8">
      {/* มือถือ/แท็บเล็ต: สไลด์แนะนำ 3 หน้า ปัดซ้าย-ขวาได้จริง (จอคอมย้ายไปฝั่งซ้ายใน AuthFrame) */}
      <div className="mb-6 flex w-full flex-1 flex-col items-center justify-center lg:hidden">
        <div
          ref={trackRef}
          onScroll={onScroll}
          aria-label="แนะนำแอป Nubtung"
          className="flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {/* สไลด์ 1: โลโก้และคำโปรย */}
          <div className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-2 text-center">
            <img src="/nubtung-logo.png" alt="Nubtung นับตังค์" width={300} height={300} className="max-h-[34dvh] w-[min(64vw,260px)] object-contain" />
            <p className="mt-5 max-w-[300px] text-[17px] leading-relaxed text-muted">
              จดรายรับรายจ่ายง่าย ๆ แค่ 3 วินาที
              <br />
              ให้น้องกระรอกช่วยนับทุกบาท
            </p>
          </div>

          {/* สไลด์ 2: สแกนสลิปอัตโนมัติ */}
          <div className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-2 text-center">
            <div className="flex h-[min(52vw,200px)] w-[min(52vw,200px)] flex-col items-center justify-center rounded-[40px] bg-gradient-to-br from-squirrel-soft to-coin-soft shadow-[0_14px_32px_rgba(232,134,46,0.16)]">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-choco text-coin shadow-md">
                <ScanLine size={40} aria-hidden />
              </span>
              <span className="mt-3 rounded-full bg-card/90 px-3 py-1 font-head text-xs font-semibold text-rust">OCR ไทย + QR</span>
            </div>
            <h2 className="mt-6 font-head text-[22px] font-bold text-brand">สแกนสลิปอัตโนมัติ</h2>
            <p className="mt-2 max-w-[290px] text-[16px] leading-relaxed text-muted">
              ถ่ายรูปหรือเลือกสลิปหลายใบพร้อมกัน
              <br />
              น้องกระรอกอ่านยอดและแยกหมวดให้ทันที
            </p>
          </div>

          {/* สไลด์ 3: กระปุกออมเงิน & ข้อมูลส่วนตัว */}
          <div className="flex w-full shrink-0 snap-center flex-col items-center justify-center px-2 text-center">
            <div className="flex h-[min(52vw,200px)] w-[min(52vw,200px)] flex-col items-center justify-center rounded-[40px] bg-gradient-to-br from-income-soft to-coin-soft shadow-[0_14px_32px_rgba(47,122,74,0.14)]">
              <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-income text-white shadow-md">
                <PiggyBank size={40} aria-hidden />
              </span>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-card/90 px-3 py-1 font-head text-xs font-semibold text-income">
                <ShieldCheck size={14} aria-hidden /> เก็บข้อมูลในเครื่องเท่านั้น
              </span>
            </div>
            <h2 className="mt-6 font-head text-[22px] font-bold text-brand">คุมงบ &amp; ออมกระปุกง่าย ๆ</h2>
            <p className="mt-2 max-w-[290px] text-[16px] leading-relaxed text-muted">
              คำนวณงบรายวัน ลากเงินเข้ากระปุกได้
              <br />
              และข้อมูลการเงินปลอดภัยอยู่ในเครื่องคุณ
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2" role="tablist" aria-label="เลือกหน้าแนะนำ">
          {[0, 1, 2].map((i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={slide === i}
              aria-label={`หน้าแนะนำที่ ${i + 1}`}
              onClick={() => goTo(i)}
              className="flex h-6 cursor-pointer items-center justify-center px-0.5"
            >
              <span className={`block h-2 rounded-full transition-all duration-200 ${slide === i ? 'w-10 bg-squirrel' : 'w-2 bg-line'}`} />
            </button>
          ))}
        </div>
      </div>

      {/* คอมพิวเตอร์: หัวข้อฝั่งขวาคู่กับตัวเลือกเข้าสู่ระบบ/สมัคร */}
      <div className="mb-8 hidden flex-col items-center text-center lg:flex">
        <Mascot size={80} />
        <h1 className="mt-4 font-head text-[28px] font-bold text-brand">เริ่มต้นใช้งาน</h1>
        <p className="mt-1 text-muted">สร้างบัญชีใหม่หรือเข้าสู่ระบบเพื่อเริ่มนับตังค์</p>
      </div>

      <div className="w-full">
        <Link
          to="/register"
          className="flex min-h-[56px] w-full items-center justify-center rounded-[20px] bg-squirrel font-head text-[18px] font-semibold text-choco shadow-[0_10px_24px_rgba(232,134,46,0.3)] transition hover:brightness-95 active:scale-[0.98]"
        >
          เริ่มนับตังค์กันเลย
        </Link>
        <p className="mt-5 text-center lg:mt-3">
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center justify-center font-head font-medium text-choco transition lg:flex lg:min-h-[54px] lg:w-full lg:rounded-[20px] lg:border lg:border-line lg:bg-card lg:text-[17px] lg:hover:bg-sand/50"
          >
            มีบัญชีแล้ว? เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  )
}
