import { useCallback, useEffect, useState } from 'react'
import { Delete, Lock } from 'lucide-react'
import { pinLength, setPinUnlocked, verifyPin } from '../auth/pin'
import { Mascot } from './ui'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const

export function PinLock({
  userId,
  nickname,
  onUnlock,
  onLogout,
}: {
  userId: number
  nickname: string
  onUnlock: () => void
  onLogout: () => void
}) {
  const expectedLen = pinLength(userId)
  const [digits, setDigits] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(false)

  const check = useCallback(
    async (code: string) => {
      setChecking(true)
      const ok = await verifyPin(userId, code)
      setChecking(false)
      if (ok) {
        setPinUnlocked(userId, true)
        onUnlock()
      } else {
        setError('รหัส PIN ไม่ถูกต้อง ลองใหม่อีกครั้ง')
        setDigits('')
      }
    },
    [userId, onUnlock],
  )

  const press = useCallback(
    (k: string) => {
      if (checking) return
      setError('')
      if (k === 'del') {
        setDigits((d) => d.slice(0, -1))
        return
      }
      if (!/^\d$/.test(k)) return
      setDigits((prev) => {
        if (prev.length >= expectedLen) return prev
        const next = prev + k
        if (next.length === expectedLen) void check(next)
        return next
      })
    },
    [checking, expectedLen, check],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [press])

  return (
    <div className="fixed inset-0 z-[70] flex min-h-dvh flex-col items-center justify-center bg-app-canvas px-6 text-choco">
      <div className="flex w-full max-w-[360px] flex-col items-center rounded-[30px] border border-line/75 bg-card p-6 shadow-[0_24px_64px_rgba(74,37,17,0.12)]">
        <span className="relative">
          <Mascot size={68} />
          <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full bg-choco text-coin shadow">
            <Lock size={14} aria-hidden />
          </span>
        </span>
        <h1 className="mt-3 font-head text-[22px] font-bold text-brand">ปลดล็อก Nubtung</h1>
        <p className="mt-0.5 text-sm text-muted">กรอกรหัส PIN {expectedLen} หลักของ {nickname}</p>

        <div className="mt-5 flex items-center gap-3" aria-label={`กรอกแล้ว ${digits.length} จาก ${expectedLen} หลัก`}>
          {Array.from({ length: expectedLen }, (_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full border-2 transition-all ${
                i < digits.length ? 'scale-110 border-choco bg-choco' : 'border-line bg-cream'
              }`}
            />
          ))}
        </div>

        <p role="alert" className="mt-3 min-h-[20px] text-center text-xs font-medium text-expense">
          {error}
        </p>

        <div className="mt-3 grid w-full grid-cols-3 gap-2.5" aria-label="แป้นรหัส PIN">
          {KEYS.map((k, idx) =>
            k === '' ? (
              <span key={idx} aria-hidden />
            ) : (
              <button
                key={k}
                type="button"
                disabled={checking}
                aria-label={k === 'del' ? 'ลบ' : k}
                onClick={() => press(k)}
                className="flex h-14 cursor-pointer items-center justify-center rounded-2xl bg-cream font-head text-[22px] font-semibold transition hover:bg-sand/80 active:scale-95 disabled:opacity-50"
              >
                {k === 'del' ? <Delete size={22} aria-hidden /> : k}
              </button>
            ),
          )}
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-4 min-h-[40px] text-xs font-medium text-muted hover:text-rust hover:underline"
        >
          ลืมรหัส PIN? ออกจากระบบ
        </button>
      </div>
    </div>
  )
}
