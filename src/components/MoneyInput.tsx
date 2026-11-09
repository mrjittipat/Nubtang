import { useId } from 'react'

/** ช่องกรอกจำนวนเงิน (บาท) เก็บเป็นข้อความ แปลงเป็นสตางค์ด้วย parseBaht ตอนบันทึก */
export function MoneyInput({
  label,
  value,
  onChange,
  placeholder = '0',
  autoFocus,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  autoFocus?: boolean
}) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-head text-[15px] font-medium">
        {label}
      </label>
      <div className="flex h-[52px] items-center rounded-2xl border border-line bg-card px-4 focus-within:border-squirrel">
        <span className="mr-1 font-head text-lg text-muted" aria-hidden>
          ฿
        </span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const v = e.target.value.replace(/[^\d.,]/g, '')
            if (/^[\d,]*(\.\d{0,2})?$/.test(v)) onChange(v)
          }}
          className="h-full min-w-0 flex-1 bg-transparent font-head text-lg outline-none"
        />
      </div>
    </div>
  )
}
