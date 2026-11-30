/** กราฟโดนัทเขียนด้วย SVG เอง พร้อมเอฟเฟกต์ไฮไลต์เมื่อชี้ */
export function Donut({
  data,
  centerLabel,
  centerValue,
  centerSub,
  activeIndex = null,
  onHover,
  size = 220,
  thickness = 34,
}: {
  data: { value: number; color: string; label: string }[]
  centerLabel: string
  centerValue: string
  centerSub?: string
  activeIndex?: number | null
  onHover?: (index: number | null) => void
  size?: number
  thickness?: number
}) {
  const r = (size - thickness - 12) / 2
  const c = 2 * Math.PI * r
  const total = data.reduce((a, d) => a + d.value, 0)
  const desc = data.map((d) => `${d.label} ${total ? Math.round((d.value / total) * 100) : 0}%`).join(', ')
  const segments = data.reduce<{ len: number; offset: number; color: string }[]>((acc, d) => {
    const prev = acc[acc.length - 1]
    const offset = prev ? prev.offset + prev.len : 0
    const len = total > 0 ? (d.value / total) * c : 0
    acc.push({ len, offset, color: d.color })
    return acc
  }, [])

  return (
    <div className="relative mx-auto aspect-square w-[210px] max-w-full md:w-[240px] xl:w-[260px]">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width="100%"
        height="100%"
        role="img"
        aria-label={`${centerLabel} ${centerValue}: ${desc}`}
        onMouseLeave={() => onHover?.(null)}
      >
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F6E6CF" strokeWidth={thickness} />
        {total > 0 &&
          segments.map((s, i) => {
            const isActive = activeIndex === i
            const dimmed = activeIndex != null && !isActive
            return (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={isActive ? thickness + 7 : thickness}
                strokeDasharray={`${s.len} ${c - s.len}`}
                strokeDashoffset={-s.offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                onMouseEnter={() => onHover?.(i)}
                className="cursor-pointer transition-all duration-200"
                style={{ opacity: dimmed ? 0.42 : 1 }}
              />
            )
          })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center" aria-hidden>
        <span className="max-w-[120px] truncate text-[13px] font-medium text-muted">{centerLabel}</span>
        <span className="font-head text-[26px] leading-tight font-bold tabular sm:text-[28px]">{centerValue}</span>
        {centerSub && <span className="mt-0.5 rounded-full bg-sand px-2 py-0.5 font-head text-[11px] font-semibold text-choco">{centerSub}</span>}
      </div>
    </div>
  )
}
