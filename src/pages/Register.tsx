import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Check, RefreshCw, ShieldCheck } from 'lucide-react'
import { AuthError, useAuth } from '../auth/AuthContext'
import { OtpError, requestEmailOtp, verifyEmailOtp } from '../auth/otp'
import { isValidEmail, passwordStrength } from '../auth/validate'
import { BackButton, Button, Field, Mascot, PasswordField, Sheet } from '../components/ui'
import { ensureUserDefaults, seedDemoData } from '../db/seed'
import { runAutoCharges } from '../db/repo'
import { useToast } from '../components/Toast'

function formatClock(sec: number): string {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export default function Register() {
  const { register, hasAccount } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState('')
  const [emailTouched, setEmailTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [newUserId, setNewUserId] = useState<number | null>(null)

  // สถานะยืนยันอีเมลด้วย OTP ก่อนสร้างบัญชี
  const [otpOpen, setOtpOpen] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpBusy, setOtpBusy] = useState(false)
  const [otpMode, setOtpMode] = useState<'email' | 'demo'>('email')
  const [demoCode, setDemoCode] = useState<string | undefined>()
  const [expiresLeft, setExpiresLeft] = useState(0)
  const [cooldownLeft, setCooldownLeft] = useState(0)

  const strength = passwordStrength(password)
  const emailError = emailTouched && email && !isValidEmail(email) ? 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@email.com' : undefined

  useEffect(() => {
    if (!otpOpen) return
    const timer = window.setInterval(() => {
      setExpiresLeft((v) => (v > 0 ? v - 1 : 0))
      setCooldownLeft((v) => (v > 0 ? v - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [otpOpen])

  async function sendRegisterOtp(cleanEmail: string) {
    const res = await requestEmailOtp(cleanEmail, 'register')
    setOtpMode(res.mode)
    setDemoCode(res.demoCode)
    setExpiresLeft(res.expiresIn)
    setCooldownLeft(res.cooldown)
    setOtpCode('')
    setOtpError('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const cleanEmail = email.trim().toLowerCase()
    if (!nickname.trim()) {
      setError('กรุณาใส่ชื่อเล่น')
      return
    }
    if (!isValidEmail(cleanEmail)) {
      setError('รูปแบบอีเมลไม่ถูกต้อง')
      return
    }
    if (password.length < 8) {
      setError('รหัสผ่านต้องมีอย่างน้อย 8 ตัว')
      return
    }

    setBusy(true)
    try {
      if (await hasAccount(cleanEmail)) {
        setError('อีเมลนี้มีบัญชีอยู่แล้ว')
        return
      }
      await sendRegisterOtp(cleanEmail)
      setEmail(cleanEmail)
      setOtpOpen(true)
    } catch (err) {
      if (err instanceof OtpError) {
        setError(err.message)
        if (err.retryAfter) setCooldownLeft(err.retryAfter)
      } else {
        setError('ส่งรหัส OTP ไม่สำเร็จ ลองใหม่อีกครั้ง')
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleResendOtp() {
    setOtpError('')
    setOtpBusy(true)
    try {
      await sendRegisterOtp(email.trim().toLowerCase())
      toast.show('ส่งรหัส OTP ใหม่ไปที่อีเมลแล้ว')
    } catch (err) {
      if (err instanceof OtpError) {
        setOtpError(err.message)
        if (err.retryAfter) setCooldownLeft(err.retryAfter)
      } else {
        setOtpError('ส่งรหัส OTP ใหม่ไม่สำเร็จ')
      }
    } finally {
      setOtpBusy(false)
    }
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault()
    const cleanCode = otpCode.replace(/\D/g, '')
    if (cleanCode.length !== 6) {
      setOtpError('กรุณากรอกรหัส OTP 6 หลักให้ครบ')
      return
    }
    setOtpError('')
    setOtpBusy(true)
    try {
      const cleanEmail = email.trim().toLowerCase()
      await verifyEmailOtp(cleanEmail, cleanCode, 'register')
      const u = await register(nickname, cleanEmail, password)
      setOtpOpen(false)
      setNewUserId(u.id!)
      toast.show('ยืนยันอีเมลสำเร็จ! สร้างบัญชีเรียบร้อยแล้ว')
    } catch (err) {
      if (err instanceof OtpError || err instanceof AuthError) {
        setOtpError(err.message)
      } else {
        setOtpError('ยืนยันอีเมลไม่สำเร็จ ลองใหม่อีกครั้ง')
      }
    } finally {
      setOtpBusy(false)
    }
  }

  async function finish(withDemo: boolean) {
    if (newUserId == null) return
    setBusy(true)
    try {
      if (withDemo) {
        await seedDemoData(newUserId)
        await runAutoCharges(newUserId)
      } else await ensureUserDefaults(newUserId)
      toast.show(withDemo ? 'ใส่ข้อมูลตัวอย่างให้แล้ว ลองเล่นดูได้เลย' : 'พร้อมเริ่มนับตังค์แล้ว!')
      nav('/', { replace: true })
    } catch {
      toast.show('บันทึกข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง', { tone: 'error' })
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col px-5 pt-[calc(10px+env(safe-area-inset-top))] pb-[calc(14px+env(safe-area-inset-bottom))] md:px-8 md:py-5">
      <div className="flex items-center gap-3">
        <BackButton to="/welcome" />
        <Mascot size={48} className="lg:hidden" />
        <div className="min-w-0">
          <h1 className="font-head text-[24px] leading-tight font-bold text-brand">สร้างบัญชีใหม่</h1>
          <p className="text-sm text-muted">เริ่มนับตังค์ไปพร้อมน้องกระรอก</p>
        </div>
      </div>
      <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-3">
        <div className="grid gap-3 lg:grid-cols-2">
          <Field label="ชื่อเล่น" autoComplete="nickname" placeholder="ให้น้องกระรอกเรียกคุณว่า..." value={nickname} onChange={(e) => setNickname(e.target.value)} />
          <Field
            label="อีเมล"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setEmailTouched(true)}
            error={emailError}
          />
        </div>
        <PasswordField
          label="ตั้งรหัสผ่าน"
          autoComplete="new-password"
          placeholder="ลองพิมพ์ดูได้เลย"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          after={
            <div className="mt-1.5">
              <div className="grid grid-cols-4 gap-1.5" aria-hidden>
                {[1, 2, 3, 4].map((i) => (
                  <span key={i} className="h-1.5 rounded-full transition-colors" style={{ background: strength.score >= i ? strength.color : '#F0DEC6' }} />
                ))}
              </div>
              <p className="mt-1 text-xs text-muted" aria-live="polite">
                {strength.label && <span className="font-semibold" style={{ color: strength.score === 3 ? '#8a6d00' : strength.color }}>{strength.label} · </span>}
                {strength.hint}
              </p>
            </div>
          }
        />
        <label className="flex cursor-pointer items-start gap-3 py-0.5">
          <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center">
            <input type="checkbox" className="peer absolute inset-0 cursor-pointer opacity-0" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-rust ${
                agree ? 'border-choco bg-choco text-coin' : 'border-[#C9A882] bg-card'
              }`}
            >
              {agree && <Check size={18} strokeWidth={3} aria-hidden />}
            </span>
          </span>
          <span className="text-[14px] leading-snug">
            ยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว
            <span className="block text-xs text-muted">ข้อมูลการเงินของคุณเก็บไว้ในเครื่องนี้เท่านั้น และไม่ถูกขายต่อ</span>
          </span>
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
            {error}
          </p>
        )}
        <Button type="submit" disabled={!agree || busy} variant={agree ? 'primary' : 'secondary'} className="min-h-[48px]">
          {busy ? 'กำลังส่งรหัส OTP ยืนยันอีเมล…' : 'สมัครสมาชิก'}
        </Button>
      </form>
      <p className="mt-auto pt-3 text-center text-sm text-muted">
        มีบัญชีแล้ว?{' '}
        <Link to="/login" className="inline-flex min-h-[44px] items-center font-head font-semibold text-rust">
          เข้าสู่ระบบ
        </Link>
      </p>

      <Sheet open={otpOpen} onClose={() => !otpBusy && setOtpOpen(false)} title="ยืนยันอีเมลด้วย OTP">
        <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3 rounded-2xl border border-line/70 bg-card p-3.5 text-sm">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-income" />
            <div className="min-w-0">
              <p className="font-head font-semibold text-choco">
                {otpMode === 'email' ? 'ส่งรหัส OTP 6 หลักไปที่อีเมลแล้ว' : 'โหมดทดสอบ OTP (ยังไม่ตั้งค่า Gmail)'}
              </p>
              <p className="mt-0.5 truncate text-muted">{email}</p>
              <p className="mt-1 text-xs text-muted">
                {expiresLeft > 0
                  ? `กรุณากรอกรหัสภายใน ${formatClock(expiresLeft)} นาที เพื่อยืนยันว่าเป็นอีเมลของคุณจริง`
                  : 'รหัสหมดอายุแล้ว กดส่งรหัสใหม่ด้านล่าง'}
              </p>
            </div>
          </div>

          {otpMode === 'demo' && demoCode && (
            <div className="rounded-2xl border border-squirrel/40 bg-coin/20 px-4 py-3 text-center">
              <p className="text-xs text-muted">รหัส OTP สำหรับทดสอบ (ตั้งค่าไฟล์ .env เพื่อส่งเข้า Gmail จริง)</p>
              <p className="mt-1 font-head text-2xl font-bold tracking-[0.35em] text-choco">{demoCode}</p>
            </div>
          )}

          <div>
            <label htmlFor="reg-otp-input" className="mb-2 block font-head text-[15px] font-medium">
              รหัส OTP 6 หลัก
            </label>
            <input
              id="reg-otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="h-[56px] w-full rounded-2xl border border-line bg-card px-4 text-center font-head text-2xl font-bold tracking-[0.4em] text-choco outline-none transition placeholder:tracking-[0.3em] placeholder:text-line focus:border-squirrel focus:ring-4 focus:ring-squirrel/15"
            />
          </div>

          {otpError && (
            <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
              {otpError}
            </p>
          )}

          <Button type="submit" disabled={otpBusy || otpCode.length !== 6} className="min-h-[48px]">
            {otpBusy ? 'กำลังยืนยันและสร้างบัญชี…' : 'ยืนยันรหัส OTP และสร้างบัญชี'}
          </Button>

          <div className="flex items-center justify-between gap-2 pt-1 text-sm">
            <button
              type="button"
              disabled={otpBusy}
              onClick={() => setOtpOpen(false)}
              className="cursor-pointer font-head font-medium text-muted hover:text-choco"
            >
              แก้ไขอีเมล
            </button>
            <button
              type="button"
              disabled={otpBusy || cooldownLeft > 0}
              onClick={handleResendOtp}
              className="inline-flex cursor-pointer items-center gap-1.5 font-head font-semibold text-rust disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={14} />
              <span>{cooldownLeft > 0 ? `ส่งใหม่ได้ใน ${cooldownLeft} วิ` : 'ส่งรหัส OTP ใหม่'}</span>
            </button>
          </div>
        </form>
      </Sheet>

      <Sheet open={newUserId != null} onClose={() => finish(false)} title="ใส่ข้อมูลตัวอย่างไหม?">
        <div className="flex items-center gap-3">
          <Mascot size={64} />
          <p className="text-[15px] text-muted">
            น้องกระรอกเตรียมกระเป๋า 4 ใบ รายการย้อนหลัง 30 วัน งบ กระปุก และรายการผ่อนไว้ให้ลองเล่น ลบทีหลังได้ที่หน้า "ฉัน"
          </p>
        </div>
        <div className="mt-5 grid gap-3">
          <Button disabled={busy} onClick={() => finish(true)}>
            ใส่ข้อมูลตัวอย่าง
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => finish(false)}>
            เริ่มจากศูนย์
          </Button>
        </div>
      </Sheet>
    </div>
  )
}
