/** กราฟโดนัทเขียนด้วย SVG เอง */
export function Donut({
  data,
  centerLabel,
  centerValue,
  size = 220,
  thickness = 36,
}: {
  data: { value: number; color: string; label: string }[]
  centerLabel: string
  centerValue: string
  size?: number
  thickness?: number
}) {
  const r = (size - thickness) / 2
  const c = 2 * Math.PI * r
  const total = data.reduce((a, d) => a + d.value, 0)
  let offset = 0
  const desc = data.map((d) => `${d.label} ${total ? Math.round((d.value / total) * 100) : 0}%`).join(', ')
  return (
    <div className="relative mx-auto aspect-square w-[210px] max-w-full md:w-[240px] xl:w-[260px]">
      <svg viewBox={`0 0 ${size} ${size}`} width="100%" height="100%" role="img" aria-label={`${centerLabel} ${centerValue}: ${desc}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#F6E6CF" strokeWidth={thickness} />
        {total > 0 &&
          data.map((d, i) => {
            const len = (d.value / total) * c
            const seg = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={d.color}
                strokeWidth={thickness}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
            )
            offset += len
            return seg
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden>
        <span className="text-[15px] text-muted">{centerLabel}</span>
        <span className="font-head text-[30px] leading-tight font-bold tabular">{centerValue}</span>
      </div>
    </div>
  )
}
