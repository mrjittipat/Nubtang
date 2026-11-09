import { Link } from 'react-router'

export default function Welcome() {
  return (
    <div className="flex flex-1 flex-col items-center px-6 md:px-10 md:py-12 pt-[calc(48px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center">
        <img src="/nubtung-logo.png" alt="Nubtung นับตังค์" width={300} height={300} className="w-[min(78vw,320px)]" />
        <p className="mt-8 max-w-[300px] text-center text-[18px] leading-relaxed text-muted">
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
      <div className="w-full">
        <Link
          to="/register"
          className="flex min-h-[56px] w-full items-center justify-center rounded-[20px] bg-squirrel font-head text-[18px] font-semibold text-choco shadow-[0_10px_24px_rgba(232,134,46,0.3)] active:scale-[0.98]"
        >
          เริ่มนับตังค์กันเลย
        </Link>
        <p className="mt-5 text-center">
          <Link to="/login" className="inline-flex min-h-[44px] items-center font-head font-medium text-choco">
            มีบัญชีแล้ว? เข้าสู่ระบบ
          </Link>
        </p>
      </div>
    </div>
  )
}
