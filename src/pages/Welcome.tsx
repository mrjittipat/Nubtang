import { useRef, useState, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronsUp, Sparkles } from 'lucide-react'
import { Mascot } from '../components/ui'
import { triggerCoinBurst } from '../lib/celebrate'

const PULL_THRESHOLD = 88
const MAX_PULL = 124

export default function Welcome() {
  const nav = useNavigate()
  const [pullY, setPullY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [launching, setLaunching] = useState(false)
  const startYRef = useRef<number | null>(null)

  const progress = Math.min(1, pullY / PULL_THRESHOLD)
  const ready = pullY >= PULL_THRESHOLD

  function launchToLogin() {
    if (launching) return
    setLaunching(true)
    setPullY(MAX_PULL + 32)
    triggerCoinBurst('normal')
    window.setTimeout(() => {
      nav('/login')
    }, 320)
  }

  function onCoinDown(e: PointerEvent<HTMLDivElement>) {
    if (launching) return
    e.currentTarget.setPointerCapture(e.pointerId)
    startYRef.current = e.clientY
    setDragging(true)
  }

  function onCoinMove(e: PointerEvent<HTMLDivElement>) {
    if (startYRef.current == null || launching) return
    const raw = Math.max(0, startYRef.current - e.clientY)
    const clamped = raw <= MAX_PULL ? raw : MAX_PULL + (raw - MAX_PULL) * 0.25
    setPullY(clamped)
  }

  function onCoinUp() {
    if (startYRef.current == null) return
    startYRef.current = null
    setDragging(false)
    if (pullY >= PULL_THRESHOLD) launchToLogin()
    else setPullY(0)
  }

  return (
    <div className="flex flex-1 flex-col items-center px-6 pt-[calc(24px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))] md:px-10 md:py-7">
      <div className="flex w-full flex-1 flex-col items-center justify-center text-center select-none">
        {/* ช่องรับเหรียญด้านบน */}
        <div
          className={`flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed transition-all duration-200 ${
            ready
              ? 'border-squirrel bg-coin-soft shadow-[0_0_28px_rgba(245,197,24,0.6)]'
              : 'border-line bg-cream/90'
          }`}
          style={{ transform: `scale(${1 + progress * 0.16})` }}
        >
          {ready ? (
            <Sparkles size={24} className="text-rust" aria-hidden />
          ) : (
            <ChevronsUp size={22} className="animate-bounce text-squirrel" aria-hidden />
          )}
        </div>

        <p className={`mt-2 font-head text-[14px] font-semibold transition-colors ${ready ? 'text-rust' : 'text-muted'}`}>
          {launching ? 'กำลังพาไปหน้าเข้าสู่ระบบ…' : ready ? 'ปล่อยเหรียญเพื่อเข้าสู่ระบบ!' : 'ดึงเหรียญจากกระรอกขึ้นเพื่อเข้าสู่ระบบ'}
        </p>

        {/* เส้นรางดึงเหรียญ */}
        <div className="relative my-2.5 h-12 w-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
          <div
            className="absolute inset-x-0 bottom-0 rounded-full bg-gradient-to-t from-squirrel to-coin"
            style={{
              height: `${Math.round(progress * 100)}%`,
              transition: dragging ? 'none' : 'height 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          />
        </div>

        {/* น้องกระรอกพร้อมเหรียญที่จับดึงขึ้นได้ */}
        <div className="relative flex items-center justify-center">
          <div
            style={{
              transform: `scale(${1 - progress * 0.05})`,
              transition: dragging ? 'none' : 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <Mascot size={160} className="drop-shadow-[0_12px_24px_rgba(74,37,17,0.14)]" />
          </div>

          <div
            role="slider"
            tabIndex={0}
            aria-label="ดึงเหรียญจากกระรอกขึ้นด้านบนเพื่อเข้าสู่ระบบ"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            onPointerDown={onCoinDown}
            onPointerMove={onCoinMove}
            onPointerUp={onCoinUp}
            onPointerCancel={onCoinUp}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp') {
                e.preventDefault()
                launchToLogin()
              }
            }}
            style={{
              transform: `translate3d(0, ${-pullY}px, 0) scale(${launching ? 1.28 : 1 + progress * 0.16}) rotate(${progress * 18}deg)`,
              opacity: launching ? 0 : 1,
              transition: dragging
                ? 'none'
                : launching
                  ? 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease-out'
                  : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
            className={`absolute bottom-[18px] z-20 flex h-16 w-16 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing ${
              !dragging && !launching ? 'anim-coin-float' : ''
            }`}
          >
            <span
              className="flex h-16 w-16 items-center justify-center rounded-full ring-4 ring-coin/40"
              style={{
                boxShadow: ready ? '0 0 34px rgba(245,197,24,0.88)' : '0 8px 22px rgba(201,138,0,0.45)',
              }}
            >
              <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
                <defs>
                  <linearGradient id="welcome-coin-g" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FFE169" />
                    <stop offset="55%" stopColor="#F5C518" />
                    <stop offset="100%" stopColor="#D99B00" />
                  </linearGradient>
                </defs>
                <circle cx="32" cy="32" r="30" fill="url(#welcome-coin-g)" stroke="#B87A00" strokeWidth="3" />
                <circle cx="32" cy="32" r="23" fill="none" stroke="#FFF6C4" strokeWidth="2" strokeDasharray="4 3" />
                <text x="32" y="42" textAnchor="middle" fill="#4A2511" fontSize="30" fontWeight="700" fontFamily="Kanit, sans-serif">
                  ฿
                </text>
              </svg>
            </span>
          </div>
        </div>

        <h1 className="mt-4 font-head text-[28px] leading-none font-bold text-brand">Nubtung</h1>
        <p className="mt-1 font-head text-sm font-medium text-rust">นับตังค์</p>
        <p className="mt-2 max-w-[290px] text-[15px] leading-relaxed text-muted lg:hidden">
          จดรายรับรายจ่ายง่าย ๆ แค่ 3 วินาที
          <br />
          ให้น้องกระรอกช่วยนับทุกบาท
        </p>
      </div>

      <div className="mt-4 w-full">
        <Link
          to="/register"
          className="flex min-h-[54px] w-full items-center justify-center rounded-[20px] bg-gradient-to-b from-[#EE923A] to-[#E37E24] font-head text-[17px] font-semibold whitespace-nowrap text-choco shadow-[0_10px_24px_rgba(232,134,46,0.3)] transition hover:brightness-[1.03] active:scale-[0.98]"
        >
          เริ่มนับตังค์กันเลย
        </Link>
        <p className="mt-3 text-center">
          <button
            type="button"
            onClick={launchToLogin}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center font-head text-sm font-medium text-muted transition hover:text-rust"
          >
            มีบัญชีแล้ว? ดึงเหรียญขึ้น หรือแตะที่นี่
          </button>
        </p>
      </div>
    </div>
  )
}
