import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthError, useAuth } from '../auth/AuthContext'
import { BackButton, Button, Field, Mascot, PasswordField } from '../components/ui'
import { ForgotPasswordSheet } from '../components/ForgotPasswordSheet'
import { useToast } from '../components/Toast'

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
  const [forgotOpen, setForgotOpen] = useState(false)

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
    <div className="anim-login-reveal flex flex-1 flex-col px-5 pt-[calc(10px+env(safe-area-inset-top))] pb-[calc(14px+env(safe-area-inset-bottom))] md:px-8 md:py-5">
      <div className="flex items-center gap-3">
        <BackButton to="/welcome" />
        <div className="hidden min-w-0 lg:block">
          <h1 className="font-head text-[24px] leading-tight font-bold text-brand">ยินดีต้อนรับกลับ!</h1>
          <p className="text-sm text-muted">น้องกระรอกเก็บตังค์ของคุณไว้ครบทุกบาท</p>
        </div>
      </div>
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
              className="min-h-[32px] cursor-pointer font-head text-[15px] font-medium whitespace-nowrap text-rust"
              onClick={() => setForgotOpen(true)}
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
      <ForgotPasswordSheet
        open={forgotOpen}
        initialEmail={email}
        onClose={() => setForgotOpen(false)}
        onSuccess={(resetEmail) => {
          setEmail(resetEmail)
          setPassword('')
          setError('')
          setForgotOpen(false)
          toast.show('รีเซ็ตรหัสผ่านเรียบร้อยแล้ว เข้าสู่ระบบด้วยรหัสใหม่ได้เลย')
        }}
      />
    </div>
  )
}
