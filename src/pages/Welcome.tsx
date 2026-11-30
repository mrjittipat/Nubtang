import { Link } from 'react-router'
import { Mascot } from '../components/ui'

export default function Welcome() {
  return (
    <div className="flex flex-1 flex-col items-center px-6 pt-[calc(28px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))] md:px-10 md:py-8">
      {/* มือถือ/แท็บเล็ต: แสดงโลโก้และคำอธิบายด้านบน (จอคอมย้ายไปฝั่งซ้ายใน AuthFrame) */}
      <div className="mb-6 flex flex-1 flex-col items-center justify-center lg:hidden">
        <img src="/nubtung-logo.png" alt="Nubtung นับตังค์" width={300} height={300} className="w-[min(64vw,260px)] max-h-[34dvh] object-contain" />
        <p className="mt-5 max-w-[300px] text-center text-[17px] leading-relaxed text-muted">
          จดรายรับรายจ่ายง่าย ๆ แค่ 3 วินาที
          <br />
          ให้น้องกระรอกช่วยนับทุกบาท
        </p>
        <div className="mt-6 flex gap-2" aria-hidden>
          <span className="h-2 w-10 rounded-full bg-squirrel" />
          <span className="h-2 w-2 rounded-full bg-line" />
          <span className="h-2 w-2 rounded-full bg-line" />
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
