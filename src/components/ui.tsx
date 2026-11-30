import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ChevronLeft, Eye, EyeOff, X } from 'lucide-react'

type BtnVariant = 'primary' | 'dark' | 'secondary' | 'outline' | 'coin' | 'danger'

const BTN: Record<BtnVariant, string> = {
  primary: 'bg-gradient-to-b from-[#EE923A] to-[#E37E24] text-choco shadow-[0_8px_20px_rgba(232,134,46,0.3)] hover:brightness-[1.03]',
  dark: 'bg-gradient-to-b from-[#542B14] to-[#411F0D] text-coin shadow-[0_8px_20px_rgba(74,37,17,0.2)] hover:brightness-110',
  secondary: 'bg-sand text-choco hover:bg-[#EFE0C5]',
  outline: 'border border-line bg-card text-choco shadow-[0_2px_8px_rgba(74,37,17,0.04)] hover:bg-sand/50',
  coin: 'bg-coin text-choco shadow-[0_6px_16px_rgba(245,197,24,0.3)] hover:brightness-[0.98]',
  danger: 'bg-expense text-white shadow-[0_6px_16px_rgba(192,57,43,0.25)] hover:brightness-105',
}

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...rest
}: { variant?: BtnVariant } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-[18px] px-5 font-head text-[16px] font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none ${BTN[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  children,
  className = '',
  ...rest
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-2xl border border-line/70 bg-card text-choco shadow-[0_2px_8px_rgba(74,37,17,0.04)] transition hover:bg-sand/60 active:scale-95 ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function BackButton({ to, label = 'ย้อนกลับ', icon = 'back' }: { to?: string; label?: string; icon?: 'back' | 'close' }) {
  const nav = useNavigate()
  return (
    <IconButton
      label={label}
      onClick={() => {
        if (to) nav(to)
        else if (window.history.length > 1) nav(-1)
        else nav('/')
      }}
    >
      {icon === 'close' ? <X size={22} /> : <ChevronLeft size={24} />}
    </IconButton>
  )
}

/** หัวหน้าแบบมีปุ่มย้อนกลับ ชื่อหน้าอยู่กลาง */
export function TopBar({ title, left, right, width = 'wide' }: { title: string; left?: ReactNode; right?: ReactNode; width?: 'wide' | 'narrow' | 'medium' }) {
  const max = width === 'narrow' ? 'max-w-[520px]' : width === 'medium' ? 'max-w-[860px]' : 'max-w-[1180px]'
  return (
    <header className={`mx-auto flex w-full ${max} items-center justify-between gap-2 px-4 pt-[calc(12px+env(safe-area-inset-top))] pb-2 md:px-6 lg:px-8 lg:pt-8`}>
      <div className="w-12">{left ?? <BackButton />}</div>
      <h1 className="truncate font-head text-xl font-semibold">{title}</h1>
      <div className="flex w-12 justify-end">{right}</div>
    </header>
  )
}

export function Field({
  label,
  error,
  right,
  className = '',
  ...rest
}: { label: string; error?: string; right?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={className}>
      <div className="mb-2 flex items-end justify-between">
        <label htmlFor={id} className="font-head text-[15px] font-medium">
          {label}
        </label>
        {right}
      </div>
      <input
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-err' : undefined}
        className={`h-[50px] w-full rounded-2xl border bg-card px-4 text-base outline-none transition placeholder:text-[#86694F] focus:border-squirrel focus:ring-4 focus:ring-squirrel/15 ${
          error ? 'border-expense' : 'border-line'
        }`}
        {...rest}
      />
      {error && (
        <p id={id + '-err'} className="mt-1 text-sm text-expense">
          {error}
        </p>
      )}
    </div>
  )
}

export function PasswordField(props: Omit<Parameters<typeof Field>[0], 'type'> & { after?: ReactNode }) {
  const [show, setShow] = useState(false)
  const id = useId()
  const { label, error, right, after, ...rest } = props
  return (
    <div>
      <div className="mb-2 flex items-end justify-between">
        <label htmlFor={id} className="font-head text-[15px] font-medium">
          {label}
        </label>
        {right}
      </div>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          aria-invalid={!!error}
          className={`h-[50px] w-full rounded-2xl border bg-card pr-14 pl-4 text-base outline-none transition placeholder:text-[#86694F] focus:border-squirrel focus:ring-4 focus:ring-squirrel/15 ${
            error ? 'border-expense' : 'border-line'
          }`}
          {...rest}
        />
        <button
          type="button"
          aria-label={show ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
          aria-pressed={show}
          onClick={() => setShow((s) => !s)}
          className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-muted"
        >
          {show ? <EyeOff size={22} /> : <Eye size={22} />}
        </button>
      </div>
      {after}
      {error && <p className="mt-1 text-sm text-expense">{error}</p>}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className = '',
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  label: string
  className?: string
}) {
  return (
    <div role="tablist" aria-label={label} className={`flex rounded-[18px] border border-line/60 bg-sand/85 p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-[14px] px-2 font-head text-[14px] font-medium whitespace-nowrap transition-all sm:text-[15px] ${
              active ? 'bg-choco text-white shadow-[0_4px_12px_rgba(74,37,17,0.2)]' : 'text-choco/80 hover:text-choco'
            }`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

export function ProgressBar({ value, color = '#4A2511', track = '#F6E6CF', height = 8, label }: { value: number; color?: string; track?: string; height?: number; label?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="w-full overflow-hidden rounded-full"
      style={{ background: track, height }}
    >
      <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, background: color }} />
    </div>
  )
}

/** Bottom sheet */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  // เก็บ onClose ไว้ใน ref: ผู้เรียกมักส่งฟังก์ชันใหม่ทุกครั้งที่ render
  // ถ้าใส่เป็น dependency ของ effect จะโฟกัสกล่องใหม่ทุกครั้งที่พิมพ์ ทำให้คีย์บอร์ดมือถือปิดเอง
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // โฟกัสกล่องเฉพาะตอนเปิด และเฉพาะเมื่อยังไม่มีช่องกรอกในกล่องที่ถูกโฟกัสอยู่
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <button type="button" aria-label="ปิด" className="absolute inset-0 bg-night/45 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="anim-sheet relative max-h-[90dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] border border-line/60 bg-cream px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))] text-choco shadow-[0_24px_64px_rgba(42,22,8,0.24)] outline-none md:max-w-[520px] md:rounded-[28px] md:px-6 md:pt-5 md:pb-6"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line md:hidden" aria-hidden />
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-head text-xl font-semibold">{title}</h2>
          <IconButton label="ปิด" onClick={onClose} className="h-11 w-11 bg-sand">
            <X size={20} />
          </IconButton>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Mascot({ size = 48, className = '' }: { size?: number; className?: string }) {
  return (
    <img
      src="/nubtung-mark.png"
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded-full ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-8 text-center">
      <Mascot size={96} />
      <p className="mt-3 font-head text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 text-[15px] text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[24px] border border-[#E7D6BA]/85 bg-card/95 shadow-[0_6px_24px_rgba(74,37,17,0.06),inset_0_1px_0_rgba(255,255,255,0.8)] backdrop-blur-[2px] ${className}`}
    >
      {children}
    </div>
  )
}

/** select ที่หน้าตาเข้าธีม */
export function SelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string | number
  onChange: (v: string) => void
  children: ReactNode
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-head text-[15px] font-medium">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[50px] w-full rounded-2xl border border-line bg-card px-4 text-base outline-none transition focus:border-squirrel focus:ring-4 focus:ring-squirrel/15"
      >
        {children}
      </select>
    </div>
  )
}
