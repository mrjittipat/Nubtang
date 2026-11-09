import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Fingerprint } from 'lucide-react'
import { AuthError, useAuth } from '../auth/AuthContext'
import { BackButton, Button, Field, Mascot, PasswordField } from '../components/ui'
import { useToast } from '../components/Toast'

export function SocialButtons({ caption }: { caption: string }) {
  const toast = useToast()
  const demo = () => toast.show('ยังไม่เปิดใช้ในเดโม')
  return (
    <>
      <div className="my-5 flex items-center gap-3 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        {caption}
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={demo}>
          Google
        </Button>
        <Button variant="outline" onClick={demo}>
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
    <div className="flex flex-1 flex-col px-6 md:px-10 md:py-8 pt-[calc(12px+env(safe-area-inset-top))] pb-[calc(20px+env(safe-area-inset-bottom))]">
      <div>
        <BackButton to="/welcome" />
      </div>
      <div className="mt-2 flex flex-col items-center text-center">
        <Mascot size={112} />
        <h1 className="mt-4 font-head text-[28px] font-bold text-brand">ยินดีต้อนรับกลับ!</h1>
        <p className="mt-1 text-muted">น้องกระรอกเก็บตังค์ของคุณไว้ครบทุกบาท</p>
      </div>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-col gap-4">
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
          <p role="alert" className="rounded-xl bg-expense-soft px-3 py-2 text-[15px] text-expense">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy} className="mt-1">
          {busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}
        </Button>
        <Button variant="outline" onClick={() => toast.show('ยังไม่เปิดใช้ในเดโม')}>
          <Fingerprint size={20} aria-hidden /> เข้าด้วยสแกนลายนิ้วมือ / ใบหน้า
        </Button>
      </form>
      <SocialButtons caption="หรือเข้าสู่ระบบด้วย" />
      <p className="mt-auto pt-8 text-center text-muted">
        ยังไม่มีบัญชี?{' '}
        <Link to="/register" className="inline-flex min-h-[44px] items-center font-head font-semibold text-rust">
          สมัครสมาชิก
        </Link>
      </p>
    </div>
  )
}
