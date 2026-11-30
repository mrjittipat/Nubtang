import { useRef, useState, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronsUp, Sparkles } from 'lucide-react'
import { Mascot } from '../components/ui'
import { WoodlandAuthBackdrop } from '../components/WoodlandDecor'
import { triggerCoinBurst } from '../lib/celebrate'

const DEFAULT_TARGET_DIST = 198

export default function Welcome() {
  const nav = useNavigate()
  const targetRef = useRef<HTMLDivElement>(null)
  const coinBaseRef = useRef<HTMLDivElement>(null)
  const targetDistRef = useRef(DEFAULT_TARGET_DIST)
  const startYRef = useRef<number | null>(null)

  const [pullY, setPullY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [phase, setPhase] = useState<'idle' | 'snapping' | 'warping'>('idle')
  const [warpOrigin, setWarpOrigin] = useState<{ x: number; y: number } | null>(null)

  function measureDistance(): { dist: number; targetX: number; targetY: number } {
    const tRect = targetRef.current?.getBoundingClientRect()
    const cRect = coinBaseRef.current?.getBoundingClientRect()
    if (!tRect || !cRect) {
      return { dist: DEFAULT_TARGET_DIST, targetX: window.innerWidth / 2, targetY: window.innerHeight * 0.25 }
    }
    const targetX = tRect.left + tRect.width / 2
    const targetY = tRect.top + tRect.height / 2
    const coinY = cRect.top + cRect.height / 2
    const dist = Math.max(120, Math.round(coinY - targetY))
    targetDistRef.current = dist
    return { dist, targetX, targetY }
  }

  const threshold = Math.round(targetDistRef.current * 0.68)
  const progress = Math.min(1, pullY / threshold)
  const ready = pullY >= threshold
  const locked = phase !== 'idle'

  function launchToLogin() {
    if (locked) return
    const { dist, targetX, targetY } = measureDistance()
    // ล็อกเหรียญลงตรงกลางวงกลมเป้าพอดี ไม่เลยขอบ
    setPhase('snapping')
    setPullY(dist)
    triggerCoinBurst('normal')
    // รอให้เห็นเหรียญล็อกเข้าเป้าชัด ๆ แล้วค่อยขยายเอฟเฟกต์วาร์ปสีเหลืองทอง
    window.setTimeout(() => {
      setWarpOrigin({ x: targetX, y: targetY })
      setPhase('warping')
    }, 340)
    window.setTimeout(() => {
      nav('/login')
    }, 1050)
  }

  function onCoinDown(e: PointerEvent<HTMLDivElement>) {
    if (locked) return
    measureDistance()
    e.currentTarget.setPointerCapture(e.pointerId)
    startYRef.current = e.clientY
    setDragging(true)
  }

  function onCoinMove(e: PointerEvent<HTMLDivElement>) {
    if (startYRef.current == null || locked) return
    const dist = targetDistRef.current
    const raw = Math.max(0, startYRef.current - e.clientY)
    // ล็อกระยะสูงสุดที่จุดศูนย์กลางวงกลมเป้า ไม่ให้ดึงเลยขึ้นไป
    setPullY(Math.min(dist, raw))
  }

  function onCoinUp() {
    if (startYRef.current == null) return
    startYRef.current = null
    setDragging(false)
    if (pullY >= threshold) launchToLogin()
    else setPullY(0)
  }

  return (
    <div className="relative flex flex-1 flex-col items-center overflow-hidden px-6 pt-[calc(24px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))] md:px-10 md:py-7">
      <WoodlandAuthBackdrop compact />
      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center text-center select-none">
        {/* ช่องรับเหรียญด้านบน (เป้าที่เหรียญจะขึ้นไปลงตรงกลางพอดี) */}
        <div className="relative flex items-center justify-center">
          {locked && (
            <span
              aria-hidden
              className="anim-ring-shockwave pointer-events-none absolute h-20 w-20 rounded-full border-4 border-coin bg-coin/30"
            />
          )}
          <div
            ref={targetRef}
            className={`relative z-10 flex h-18 w-18 items-center justify-center rounded-full border-2 border-dashed transition-all duration-200 ${
              ready || locked
                ? 'border-squirrel bg-coin-soft shadow-[0_0_32px_rgba(245,197,24,0.7)]'
                : 'border-line bg-cream/90'
            }`}
            style={{ transform: `scale(${locked ? 1.12 : 1 + progress * 0.12})` }}
          >
            {ready || locked ? (
              <Sparkles size={24} className="text-rust" aria-hidden />
            ) : (
              <ChevronsUp size={22} className="animate-bounce text-squirrel" aria-hidden />
            )}
          </div>
        </div>

        <p className={`mt-2.5 font-head text-[14px] font-semibold transition-colors ${ready || locked ? 'text-rust' : 'text-muted'}`}>
          {locked ? 'วาร์ปเข้าสู่ระบบ…' : ready ? 'ปล่อยเหรียญเพื่อวาร์ปเข้าสู่ระบบ!' : 'ดึงเหรียญจากกระรอกขึ้นไปที่วงกลมด้านบน'}
        </p>

        {/* เส้นรางดึงเหรียญ */}
        <div className="relative my-2.5 h-12 w-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
          <div
            className="absolute inset-x-0 bottom-0 rounded-full bg-gradient-to-t from-squirrel to-coin"
            style={{
              height: `${locked ? 100 : Math.round(progress * 100)}%`,
              transition: dragging ? 'none' : 'height 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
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

          {/* จุดอ้างอิงตำแหน่งเหรียญเริ่มต้นเพื่อคำนวณระยะขึ้นตรงเป้าเป๊ะ ๆ */}
          <div ref={coinBaseRef} className="pointer-events-none absolute bottom-[18px] h-16 w-16" aria-hidden />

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
              transform: `translate3d(0, ${-pullY}px, 0) scale(${locked ? 1 : 1 + progress * 0.08}) rotate(${locked ? 360 : progress * 20}deg)`,
              transition: dragging
                ? 'none'
                : locked
                  ? 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
            className={`absolute bottom-[18px] z-20 flex h-16 w-16 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing ${
              !dragging && !locked ? 'anim-coin-float' : ''
            }`}
          >
            <span
              className="flex h-16 w-16 items-center justify-center rounded-full ring-4 ring-coin/45"
              style={{
                boxShadow: ready || locked ? '0 0 36px rgba(245,197,24,0.95)' : '0 8px 22px rgba(201,138,0,0.45)',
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

      {/* เอฟเฟกต์วาร์ปสีเหลืองทองขยายจากจุดเป้าหมายเต็มหน้าจอ */}
      {phase === 'warping' && warpOrigin && (
        <div
          aria-hidden
          style={{
            left: warpOrigin.x,
            top: warpOrigin.y,
            width: '260vmax',
            height: '260vmax',
            background:
              'radial-gradient(circle, #FFF8C9 0%, #F5C518 28%, #E8862E 68%, rgba(232,134,46,0.95) 100%)',
          }}
          className="anim-gold-warp pointer-events-none fixed z-[90] rounded-full"
        />
      )}
    </div>
  )
}
