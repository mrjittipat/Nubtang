import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronsUp, Sparkles } from 'lucide-react'
import { AuthError, useAuth } from '../auth/AuthContext'
import { BackButton, Button, Field, Mascot, PasswordField } from '../components/ui'
import { useToast } from '../components/Toast'
import { triggerCoinBurst } from '../lib/celebrate'

const PULL_THRESHOLD = 92
const MAX_PULL = 132

export function SocialButtons({ caption }: { caption: string }) {
  const toast = useToast()
  const demo = () => toast.show('ยังไม่เปิดใช้ในเดโม')
  return (
    <>
      <div className="my-3 flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        {caption}
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="min-h-[46px]" onClick={demo}>
          Google
        </Button>
        <Button variant="outline" className="min-h-[46px]" onClick={demo}>
          LINE
        </Button>
      </div>
    </>
  )
}

export default function Login() {
  const { login } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // ลูกเล่นดึงเหรียญจากน้องกระรอกขึ้นเพื่อเปิดหน้าเข้าสู่ระบบ
  const [unlocked, setUnlocked] = useState(false)
  const [launching, setLaunching] = useState(false)
  const [pullY, setPullY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startYRef = useRef<number | null>(null)

  const progress = Math.min(1, pullY / PULL_THRESHOLD)
  const ready = pullY >= PULL_THRESHOLD

  function completeUnlock() {
    if (launching || unlocked) return
    setLaunching(true)
    setPullY(MAX_PULL + 28)
    triggerCoinBurst('normal')
    window.setTimeout(() => {
      setUnlocked(true)
    }, 280)
  }

  function onCoinDown(e: PointerEvent<HTMLDivElement>) {
    if (launching || unlocked) return
    e.currentTarget.setPointerCapture(e.pointerId)
    startYRef.current = e.clientY
    setDragging(true)
  }

  function onCoinMove(e: PointerEvent<HTMLDivElement>) {
    if (startYRef.current == null || launching) return
    const raw = Math.max(0, startYRef.current - e.clientY)
    // แรงต้านนุ่ม ๆ เมื่อดึงเกินระยะปลดล็อก
    const clamped = raw <= MAX_PULL ? raw : MAX_PULL + (raw - MAX_PULL) * 0.25
    setPullY(clamped)
  }

  function onCoinUp() {
    if (startYRef.current == null) return
    startYRef.current = null
    setDragging(false)
    if (pullY >= PULL_THRESHOLD) completeUnlock()
    else setPullY(0)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await login(email, password)
      nav('/', { replace: true })
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'เกิดข้อผิดพลาด ลองใหม่อีกครั้ง')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col px-5 pt-[calc(10px+env(safe-area-inset-top))] pb-[calc(14px+env(safe-area-inset-bottom))] md:px-8 md:py-6">
      <div className="flex items-center gap-3">
        <BackButton to="/welcome" />
        {unlocked && (
          <div className="hidden min-w-0 lg:block">
            <h1 className="font-head text-[24px] leading-tight font-bold text-brand">ยินดีต้อนรับกลับ!</h1>
            <p className="text-sm text-muted">น้องกระรอกเก็บตังค์ของคุณไว้ครบทุกบาท</p>
          </div>
        )}
      </div>

      {!unlocked ? (
        <div className="flex flex-1 flex-col items-center justify-center py-4 text-center select-none">
          {/* ช่องรับเหรียญด้านบน */}
          <div
            className={`relative flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-dashed transition-all duration-200 ${
              ready
                ? 'scale-110 border-squirrel bg-coin-soft shadow-[0_0_28px_rgba(245,197,24,0.55)]'
                : 'border-line bg-cream/80'
            }`}
            style={{ transform: `scale(${1 + progress * 0.14})` }}
          >
            {ready ? (
              <Sparkles size={26} className="text-rust" aria-hidden />
            ) : (
              <ChevronsUp size={24} className="animate-bounce text-squirrel" aria-hidden />
            )}
          </div>

          <p className={`mt-2.5 font-head text-[15px] font-semibold transition-colors ${ready ? 'text-rust' : 'text-muted'}`}>
            {launching ? 'เปิดหน้าเข้าสู่ระบบ…' : ready ? 'ปล่อยเหรียญได้เลย!' : 'ดึงเหรียญจากน้องกระรอกขึ้นด้านบน'}
          </p>

          {/* เส้นรางดึงเหรียญ */}
          <div className="relative my-3 h-14 w-1.5 overflow-hidden rounded-full bg-sand" aria-hidden>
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
              <Mascot size={156} className="drop-shadow-[0_12px_24px_rgba(74,37,17,0.14)]" />
            </div>

            {/* เหรียญบาทสีทองที่ผู้ใช้จับดึงขึ้น */}
            <div
              role="slider"
              tabIndex={0}
              aria-label="ดึงเหรียญจากกระรอกขึ้นเพื่อเข้าสู่ระบบ"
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
                  completeUnlock()
                }
              }}
              style={{
                transform: `translate3d(0, ${-pullY}px, 0) scale(${launching ? 1.25 : 1 + progress * 0.16}) rotate(${progress * 16}deg)`,
                opacity: launching ? 0 : 1,
                transition: dragging
                  ? 'none'
                  : launching
                    ? 'transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease-out'
                    : 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
              className={`absolute bottom-[18px] z-20 flex h-16 w-16 cursor-grab touch-none items-center justify-center rounded-full active:cursor-grabbing ${
                !dragging && !launching ? 'anim-coin-float' : ''
              }`}
            >
              <span
                className="flex h-16 w-16 items-center justify-center rounded-full shadow-[0_8px_22px_rgba(201,138,0,0.45)] ring-4 ring-coin/40"
                style={{
                  boxShadow: ready ? '0 0 32px rgba(245,197,24,0.85)' : '0 8px 22px rgba(201,138,0,0.45)',
                }}
              >
                <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
                  <defs>
                    <linearGradient id="nubtung-coin-g" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#FFE169" />
                      <stop offset="55%" stopColor="#F5C518" />
                      <stop offset="100%" stopColor="#D99B00" />
                    </linearGradient>
                  </defs>
                  <circle cx="32" cy="32" r="30" fill="url(#nubtung-coin-g)" stroke="#B87A00" strokeWidth="3" />
                  <circle cx="32" cy="32" r="23" fill="none" stroke="#FFF6C4" strokeWidth="2" strokeDasharray="4 3" />
                  <text x="32" y="42" textAnchor="middle" fill="#4A2511" fontSize="30" fontWeight="700" fontFamily="Kanit, sans-serif">
                    ฿
                  </text>
                </svg>
              </span>
            </div>
          </div>

          <h1 className="mt-5 font-head text-[24px] font-bold text-brand">ยินดีต้อนรับกลับ!</h1>
          <p className="mt-1 text-sm text-muted">จับเหรียญบนมือน้องกระรอกแล้วลากขึ้นด้านบน</p>

          <button
            type="button"
            onClick={completeUnlock}
            className="mt-4 min-h-[40px] cursor-pointer rounded-full px-4 text-xs font-medium text-muted underline decoration-line underline-offset-4 transition hover:text-rust"
          >
            หรือแตะที่นี่เพื่อเปิดฟอร์มเข้าสู่ระบบ
          </button>
        </div>
      ) : (
        <div className="anim-login-reveal flex flex-1 flex-col">
          <div className="mt-2 flex flex-col items-center text-center lg:hidden">
            <Mascot size={76} />
            <h1 className="mt-2 font-head text-[24px] font-bold text-brand">ยินดีต้อนรับกลับ!</h1>
            <p className="mt-0.5 text-sm text-muted">น้องกระรอกเก็บตังค์ของคุณไว้ครบทุกบาท</p>
          </div>
          <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-3">
            <Field
              label="อีเมล"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="name@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <PasswordField
              label="รหัสผ่าน"
              autoComplete="current-password"
              placeholder="อย่างน้อย 8 ตัวอักษร"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              right={
                <button
                  type="button"
                  className="min-h-[32px] font-head text-[15px] font-medium text-rust"
                  onClick={() => toast.show('เดโมนี้ยังรีเซ็ตรหัสผ่านไม่ได้ ลองสมัครบัญชีใหม่นะ')}
                >
                  ลืมรหัสผ่าน?
                </button>
              }
            />
            {error && (
              <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy} className="mt-0.5 min-h-[48px]">
              {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
            </Button>
          </form>
          <p className="mt-auto pt-3 text-center text-sm text-muted">
            ยังไม่มีบัญชี?{' '}
            <Link to="/register" className="inline-flex min-h-[44px] items-center font-head font-semibold text-rust">
              สมัครสมาชิก
            </Link>
          </p>
        </div>
      )}
    </div>
  )
}
