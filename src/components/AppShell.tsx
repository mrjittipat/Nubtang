import { Suspense, type ReactNode } from 'react'
import { Outlet } from 'react-router'
import { HandCoins, ScanLine, Wallet } from 'lucide-react'
import BottomNav from './BottomNav'
import Sidebar from './Sidebar'
import { WoodlandAuthBackdrop, WoodlandCanvasDecor } from './WoodlandDecor'

/**
 * กรอบหน้าทั่วไป (ใช้กับหน้าโหลด)
 */
export function Frame({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className={`flex min-h-dvh w-full flex-col overflow-x-clip ${dark ? 'bg-night text-white' : 'bg-cream text-choco'}`}>{children}</div>
  )
}

/**
 * กรอบหน้าเข้าสู่ระบบ/สมัคร
 * - มือถือ: เต็มจอ
 * - แท็บเล็ต: การ์ดกลางจอบนพื้น sand
 * - คอม (≥1024px): แบ่งสองฝั่ง ซ้ายเป็นแบรนด์ ขวาเป็นฟอร์ม (ปิดได้ด้วย aside={false})
 */
export function AuthFrame({ children, aside = true }: { children: ReactNode; aside?: boolean }) {
  return (
    <div className={`min-h-dvh w-full overflow-x-clip bg-cream text-choco ${aside ? 'lg:grid lg:h-dvh lg:grid-cols-2 lg:overflow-hidden' : ''}`}>
      {aside && (
        <aside className="relative hidden flex-col items-center justify-center overflow-hidden border-r border-line/80 bg-app-canvas p-6 text-center lg:flex xl:p-10">
          <WoodlandAuthBackdrop />
          <div className="relative z-10 flex flex-col items-center">
            <img src="/nubtung-logo.png" alt="Nubtung นับตังค์" className="w-[clamp(160px,25dvh,290px)] drop-shadow-[0_14px_28px_rgba(74,37,17,0.12)]" />
            <p className="mt-[clamp(12px,2dvh,22px)] max-w-[420px] font-head text-[clamp(16px,2.2dvh,21px)] leading-relaxed font-medium text-choco/80">
              จดรายรับรายจ่ายง่าย ๆ แค่ 3 วินาที
              <br />
              <span className="font-sans text-[0.88em] font-normal text-muted">ให้น้องกระรอกช่วยนับทุกบาท</span>
            </p>
            <ul className="mt-[clamp(14px,2.4dvh,26px)] grid w-full max-w-[400px] gap-2 text-left xl:gap-2.5">
              {[
                { Icon: HandCoins, t: 'จดด่วนแค่พิมพ์ "ข้าวมันไก่ 50"' },
                { Icon: ScanLine, t: 'สแกนสลิปแล้วกรอกยอดให้อัตโนมัติ' },
                { Icon: Wallet, t: 'ข้อมูลเก็บในเครื่องคุณเท่านั้น' },
              ].map(({ Icon, t }) => (
                <li
                  key={t}
                  className="flex items-center gap-3 rounded-2xl border border-line/80 bg-card/85 px-3.5 py-2.5 shadow-[0_4px_16px_rgba(74,37,17,0.04)] backdrop-blur-sm xl:px-4 xl:py-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-squirrel-soft to-coin-soft text-rust xl:h-10 xl:w-10">
                    <Icon size={19} aria-hidden />
                  </span>
                  <span className="font-head text-[15px] font-medium text-choco xl:text-[16px]">{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
      <div className="relative flex min-h-dvh flex-col md:items-center md:justify-center md:bg-app-canvas md:p-5 lg:h-dvh lg:min-h-0 lg:overflow-y-auto">
        {!aside && <WoodlandAuthBackdrop />}
        <div className="relative z-10 flex w-full flex-1 flex-col overflow-hidden bg-cream md:max-w-[460px] md:flex-none md:rounded-[30px] md:border md:border-[#E7D6BA] md:bg-card/95 md:shadow-[0_24px_64px_rgba(74,37,17,0.14)] md:backdrop-blur-sm">
          {children}
        </div>
      </div>
    </div>
  )
}

const Fallback = (
  <div className="flex justify-center pt-24" role="status">
    <img src="/nubtung-mark.png" alt="กำลังโหลด" className="h-16 w-16 animate-pulse rounded-full" />
  </div>
)

/**
 * layout ของหน้าที่ล็อกอินแล้ว
 * - มือถือ/แท็บเล็ต: แถบเมนูล่าง (เฉพาะหน้าหลัก 4 แท็บ ถ้า tabs)
 * - คอม (≥1024px): เมนูด้านซ้ายทุกหน้า
 */
export default function AppShell({ tabs = true, dark = false }: { tabs?: boolean; dark?: boolean }) {
  return (
    <div className={`relative min-h-dvh w-full overflow-x-clip ${dark ? 'bg-night text-white' : 'bg-app-canvas text-choco'}`}>
      {!dark && <WoodlandCanvasDecor />}
      <Sidebar />
      <div className="relative z-10 flex min-h-dvh min-w-0 flex-col lg:pl-64">
        <main className={`min-w-0 flex-1 ${tabs ? 'pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-10' : ''}`}>
          <Suspense fallback={Fallback}>
            <Outlet />
          </Suspense>
        </main>
      </div>
      {tabs && <BottomNav />}
    </div>
  )
}

/** กล่องเนื้อหากลางจอ ใช้ในทุกหน้า */
export function Page({ children, className = '', width = 'wide' }: { children: ReactNode; className?: string; width?: 'wide' | 'narrow' | 'medium' }) {
  const max = width === 'narrow' ? 'max-w-[520px]' : width === 'medium' ? 'max-w-[920px]' : 'max-w-[1280px]'
  return <div className={`anim-page-in mx-auto w-full ${max} px-4 md:px-6 lg:px-8 ${className}`}>{children}</div>
}
