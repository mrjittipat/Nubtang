import { useEffect, useState, type FormEvent } from 'react'
import { CheckCircle2, KeyRound, Mail, RefreshCw, ShieldCheck } from 'lucide-react'
import { AuthError, useAuth } from '../auth/AuthContext'
import { OtpError, requestPasswordOtp, verifyPasswordOtp } from '../auth/otp'
import { isValidEmail } from '../auth/validate'
import { Button, Field, PasswordField, Sheet } from './ui'

type Step = 'email' | 'otp' | 'reset'

function formatClock(sec: number): string {
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export function ForgotPasswordSheet({
  open,
  initialEmail,
  onClose,
  onSuccess,
}: {
  open: boolean
  initialEmail: string
  onClose: () => void
  onSuccess: (email: string) => void
}) {
  const { hasAccount, resetPassword } = useAuth()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'email' | 'demo'>('email')
  const [demoCode, setDemoCode] = useState<string | undefined>()
  const [expiresLeft, setExpiresLeft] = useState(0)
  const [cooldownLeft, setCooldownLeft] = useState(0)

  useEffect(() => {
    if (!open) return
    setStep('email')
    setEmail(initialEmail)
    setCode('')
    setNewPass('')
    setConfirmPass('')
    setError('')
    setBusy(false)
    setDemoCode(undefined)
    setExpiresLeft(0)
    setCooldownLeft(0)
  }, [open, initialEmail])

  useEffect(() => {
    if (!open || step !== 'otp') return
    const timer = window.setInterval(() => {
      setExpiresLeft((v) => (v > 0 ? v - 1 : 0))
      setCooldownLeft((v) => (v > 0 ? v - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [open, step])

  async function sendOtp(targetEmail: string) {
    const clean = targetEmail.trim().toLowerCase()
    if (!isValidEmail(clean)) {
      setError('กรุณากรอกรูปแบบอีเมลให้ถูกต้อง')
      return
    }
    setError('')
    setBusy(true)
    try {
      const exists = await hasAccount(clean)
      if (!exists) {
        setError('ไม่พบบัญชีอีเมลนี้ในระบบ ลองตรวจสอบอีเมลหรือสมัครสมาชิกก่อนนะ')
        return
      }
      const res = await requestPasswordOtp(clean)
      setEmail(clean)
      setMode(res.mode)
      setDemoCode(res.demoCode)
      setExpiresLeft(res.expiresIn)
      setCooldownLeft(res.cooldown)
      setCode('')
      setStep('otp')
    } catch (err) {
      if (err instanceof OtpError) {
        setError(err.message)
        if (err.retryAfter) setCooldownLeft(err.retryAfter)
      } else {
        setError('ส่งรหัส OTP ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง')
      }
    } finally {
      setBusy(false)
    }
  }

  async function handleRequestOtp(e: FormEvent) {
    e.preventDefault()
    await sendOtp(email)
  }

  async function handleVerifyOtp(e: FormEvent) {
    e.preventDefault()
    const cleanCode = code.replace(/\D/g, '')
    if (cleanCode.length !== 6) {
      setError('กรุณากรอกรหัส OTP 6 หลักให้ครบ')
      return
    }
    setError('')
    setBusy(true)
    try {
      await verifyPasswordOtp(email, cleanCode)
      setStep('reset')
    } catch (err) {
      setError(err instanceof OtpError ? err.message : 'ตรวจสอบรหัส OTP ไม่สำเร็จ')
    } finally {
      setBusy(false)
    }
  }

  async function handleResetPassword(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (newPass.length < 8) {
      setError('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร')
      return
    }
    if (newPass !== confirmPass) {
      setError('รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน')
      return
    }
    setBusy(true)
    try {
      await resetPassword(email, newPass)
      onSuccess(email)
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'เปลี่ยนรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setBusy(false)
    }
  }

  const steps: { id: Step; label: string }[] = [
    { id: 'email', label: '1. อีเมล' },
    { id: 'otp', label: '2. ยืนยัน OTP' },
    { id: 'reset', label: '3. รหัสใหม่' },
  ]
  const currentIdx = steps.findIndex((s) => s.id === step)

  return (
    <Sheet open={open} onClose={onClose} title="รีเซ็ตรหัสผ่าน">
      <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-sand/75 p-1">
        {steps.map((s, i) => {
          const active = i === currentIdx
          const done = i < currentIdx
          return (
            <div
              key={s.id}
              className={`flex items-center justify-center gap-1 rounded-xl py-2 font-head text-[13px] font-medium whitespace-nowrap transition ${
                active
                  ? 'bg-choco text-white shadow-sm'
                  : done
                    ? 'bg-card text-income'
                    : 'text-muted'
              }`}
            >
              {done && <CheckCircle2 size={14} className="shrink-0" />}
              <span>{s.label}</span>
            </div>
          )
        })}
      </div>

      {step === 'email' && (
        <form onSubmit={handleRequestOtp} noValidate className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3 rounded-2xl border border-line/70 bg-card p-3.5 text-sm text-muted">
            <Mail size={20} className="mt-0.5 shrink-0 text-squirrel" />
            <p className="leading-relaxed">
              กรอกอีเมลที่ใช้สมัครสมาชิก ระบบจะส่งรหัส <strong className="text-choco">OTP 6 หลัก</strong> ไปที่ Gmail ของคุณเพื่อยืนยันตัวตน
            </p>
          </div>
          <Field
            label="อีเมลที่สมัครไว้"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="name@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && (
            <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy} className="mt-1 min-h-[48px]">
            {busy ? 'กำลังส่งรหัส OTP…' : 'ส่งรหัส OTP ไปที่อีเมล'}
          </Button>
        </form>
      )}

      {step === 'otp' && (
        <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3 rounded-2xl border border-line/70 bg-card p-3.5 text-sm">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-income" />
            <div className="min-w-0">
              <p className="font-head font-semibold text-choco">
                {mode === 'email' ? 'ส่งรหัส OTP ไปที่อีเมลแล้ว' : 'โหมดทดสอบ OTP (ยังไม่ตั้งค่า Gmail)'}
              </p>
              <p className="mt-0.5 truncate text-muted">{email}</p>
              <p className="mt-1 text-xs text-muted">
                {expiresLeft > 0
                  ? `รหัสมีอายุอีก ${formatClock(expiresLeft)} นาที`
                  : 'รหัสหมดอายุแล้ว กดส่งรหัสใหม่ด้านล่าง'}
              </p>
            </div>
          </div>

          {mode === 'demo' && demoCode && (
            <div className="rounded-2xl border border-squirrel/40 bg-coin/20 px-4 py-3 text-center">
              <p className="text-xs text-muted">รหัส OTP สำหรับทดสอบ (ตั้งค่าไฟล์ .env เพื่อส่งเข้า Gmail จริง)</p>
              <p className="mt-1 font-head text-2xl font-bold tracking-[0.35em] text-choco">{demoCode}</p>
            </div>
          )}

          <div>
            <label htmlFor="otp-input" className="mb-2 block font-head text-[15px] font-medium">
              รหัส OTP 6 หลัก
            </label>
            <input
              id="otp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="h-[56px] w-full rounded-2xl border border-line bg-card px-4 text-center font-head text-2xl font-bold tracking-[0.4em] text-choco outline-none transition placeholder:tracking-[0.3em] placeholder:text-line focus:border-squirrel focus:ring-4 focus:ring-squirrel/15"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
              {error}
            </p>
          )}

          <Button type="submit" disabled={busy || code.length !== 6} className="min-h-[48px]">
            {busy ? 'กำลังตรวจสอบ…' : 'ยืนยันรหัส OTP'}
          </Button>

          <div className="flex items-center justify-between gap-2 pt-1 text-sm">
            <button
              type="button"
              onClick={() => {
                setError('')
                setStep('email')
              }}
              className="cursor-pointer font-head font-medium text-muted hover:text-choco"
            >
              เปลี่ยนอีเมล
            </button>
            <button
              type="button"
              disabled={busy || cooldownLeft > 0}
              onClick={() => sendOtp(email)}
              className="inline-flex cursor-pointer items-center gap-1.5 font-head font-semibold text-rust disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={14} />
              <span>{cooldownLeft > 0 ? `ส่งใหม่ได้ใน ${cooldownLeft} วิ` : 'ส่งรหัส OTP ใหม่'}</span>
            </button>
          </div>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleResetPassword} noValidate className="flex flex-col gap-3.5">
          <div className="flex items-start gap-3 rounded-2xl border border-income/30 bg-income-soft/60 p-3.5 text-sm text-choco">
            <KeyRound size={20} className="mt-0.5 shrink-0 text-income" />
            <p className="leading-relaxed">
              ยืนยันตัวตนสำเร็จแล้ว! ตั้งรหัสผ่านใหม่สำหรับ <strong className="break-all">{email}</strong>
            </p>
          </div>
          <PasswordField
            label="รหัสผ่านใหม่"
            autoComplete="new-password"
            placeholder="อย่างน้อย 8 ตัวอักษร"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
          />
          <PasswordField
            label="ยืนยันรหัสผ่านใหม่"
            autoComplete="new-password"
            placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
            value={confirmPass}
            onChange={(e) => setConfirmPass(e.target.value)}
          />
          {error && (
            <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[14px] text-expense">
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy} className="mt-1 min-h-[48px]">
            {busy ? 'กำลังบันทึกรหัสใหม่…' : 'บันทึกรหัสผ่านใหม่'}
          </Button>
        </form>
      )}
    </Sheet>
  )
}
