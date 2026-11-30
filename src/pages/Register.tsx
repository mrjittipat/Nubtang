import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Check } from 'lucide-react'
import { AuthError, useAuth } from '../auth/AuthContext'
import { isValidEmail, passwordStrength } from '../auth/validate'
import { BackButton, Button, Field, Mascot, PasswordField, Sheet } from '../components/ui'
import { SocialButtons } from './Login'
import { ensureUserDefaults, seedDemoData } from '../db/seed'
import { runAutoCharges } from '../db/repo'
import { useToast } from '../components/Toast'

export default function Register() {
  const { register } = useAuth()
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

  const strength = passwordStrength(password)
  const emailError = emailTouched && email && !isValidEmail(email) ? 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@email.com' : undefined

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const u = await register(nickname, email, password)
      setNewUserId(u.id!)
    } catch (err) {
      setError(err instanceof AuthError ? err.message : 'สมัครไม่สำเร็จ ลองใหม่อีกครั้ง')
    } finally {
      setBusy(false)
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
          {busy ? 'กำลังสมัคร…' : 'สมัครสมาชิก'}
        </Button>
      </form>
      <SocialButtons caption="หรือสมัครด้วย" />
      <p className="mt-auto pt-2 text-center text-sm text-muted">
        มีบัญชีแล้ว?{' '}
        <Link to="/login" className="inline-flex min-h-[44px] items-center font-head font-semibold text-rust">
          เข้าสู่ระบบ
        </Link>
      </p>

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
