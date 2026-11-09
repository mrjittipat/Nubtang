import { Suspense, type ReactNode } from 'react'
import { Outlet } from 'react-router'
import BottomNav from './BottomNav'

/** กรอบแอป: กว้างสุด 480px อยู่กลางจอ พื้นด้านนอกเป็นสี sand */
export function Frame({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-sand">
      <div
        className={`relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col overflow-x-hidden ${
          dark ? 'bg-night text-white' : 'bg-cream text-choco'
        } sm:shadow-[0_0_40px_rgba(74,37,17,0.08)]`}
      >
        {children}
      </div>
    </div>
  )
}

/** layout สำหรับหน้าที่มีแถบเมนูล่าง */
export default function AppShell() {
  return (
    <Frame>
      <main className="flex-1 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <Suspense fallback={<div className="flex justify-center pt-24" role="status"><img src="/nubtung-mark.png" alt="กำลังโหลด" className="h-16 w-16 animate-pulse rounded-full" /></div>}>
          <Outlet />
        </Suspense>
      </main>
      <BottomNav />
    </Frame>
  )
}
