import { useState } from 'react'

const DEFAULT_COLORS = [
  '#2563EB', // secondary blue
  '#16A34A', // success green
  '#F59E0B', // warning amber
  '#123B70', // primary navy
  '#0EA5E9', // sky blue
  '#EF4444', // red
  '#8B5CF6', // violet
]

export function PieDonutChart({
  title,
  subtitle,
  data = [],
  centerLabel = 'Total',
  emptyMessage = 'No data available yet.',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const items = data.filter((d) => Number(d.value) > 0)
  const total = items.reduce((acc, d) => acc + Number(d.value), 0)

  const radius = 56
  const circumference = 2 * Math.PI * radius
  let cumulative = 0

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
      <div className="min-w-0">
        <h3 className="text-base font-bold text-primary">{title}</h3>
        {subtitle && <p className="text-xs text-ink-subtle mt-0.5">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="py-10 flex flex-col items-center justify-center text-center">
          <svg width="130" height="130" viewBox="0 0 150 150" aria-label={title}>
            <circle
              cx="75"
              cy="75"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="20"
            />
            <text x="75" y="72" textAnchor="middle" className="fill-primary text-lg font-extrabold">
              0
            </text>
            <text x="75" y="90" textAnchor="middle" className="fill-slate-400 text-[10px] font-semibold">
              {centerLabel}
            </text>
          </svg>
          <p className="text-xs text-ink-muted mt-3 max-w-xs">{emptyMessage}</p>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-center gap-4 mt-5 min-w-0 w-full">
          <div className="relative shrink-0">
            <svg className="w-[132px] h-[132px]" viewBox="0 0 150 150" role="img" aria-label={title}>
              <g transform="rotate(-90 75 75)">
                {items.map((item, idx) => {
                  const val = Number(item.value)
                  const dash = (val / total) * circumference
                  const offset = -cumulative
                  cumulative += dash
                  const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]
                  const isHovered = hoveredIdx === idx

                  return (
                    <circle
                      key={item.label}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={color}
                      strokeWidth={isHovered ? 24 : 20}
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                      className="transition-all duration-150 cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  )
                })}
              </g>
              <text x="75" y="71" textAnchor="middle" className="fill-primary text-xl font-extrabold">
                {hoveredIdx !== null && items[hoveredIdx] ? items[hoveredIdx].value : total}
              </text>
              <text x="75" y="88" textAnchor="middle" className="fill-slate-500 text-[10px] font-semibold">
                {hoveredIdx !== null && items[hoveredIdx]
                  ? `${Math.round((items[hoveredIdx].value / total) * 100)}%`
                  : centerLabel}
              </text>
            </svg>
          </div>

          <ul className="min-w-0 flex-1 basis-[175px] w-full space-y-2">
            {items.map((item, idx) => {
              const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]
              const pct = Math.round((Number(item.value) / total) * 100)
              return (
                <li
                  key={item.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className={`flex items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded-lg transition-colors cursor-default min-w-0 ${
                    hoveredIdx === idx ? 'bg-surface' : ''
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-ink-muted font-medium break-words" title={item.label}>
                      {item.label}
                    </span>
                  </span>
                  <span className="font-bold text-primary shrink-0 whitespace-nowrap">
                    {item.value} <span className="text-ink-subtle font-normal">({pct}%)</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}

export function BarChartCard({
  title,
  subtitle,
  data = [],
  emptyMessage = 'No records to display yet.',
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const maxVal = Math.max(1, ...data.map((d) => Number(d.value) || 0))

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
      <div>
        <h3 className="text-base font-bold text-primary">{title}</h3>
        {subtitle && <p className="text-xs text-ink-subtle mt-0.5">{subtitle}</p>}
      </div>

      {data.length === 0 ? (
        <div className="py-12 text-center text-xs text-ink-muted">{emptyMessage}</div>
      ) : (
        <div className="mt-5">
          <div className="h-44 flex items-end justify-between gap-3 border-b border-slate-200 pb-2 px-1">
            {data.map((item, idx) => {
              const val = Number(item.value) || 0
              const pct = Math.max(val > 0 ? 8 : 2, Math.round((val / maxVal) * 100))
              const color = item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length]
              return (
                <div
                  key={item.label}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full min-w-0"
                >
                  <span
                    className={`text-xs font-extrabold mb-1.5 transition-transform ${
                      hoveredIdx === idx ? 'scale-110 text-secondary' : 'text-primary'
                    }`}
                  >
                    {val}
                  </span>
                  <div className="w-full max-w-[44px] h-32 bg-slate-100 rounded-t-xl flex items-end overflow-hidden">
                    <div
                      className="w-full rounded-t-xl transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: color,
                        opacity: hoveredIdx === null || hoveredIdx === idx ? 1 : 0.7,
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="flex items-start justify-between gap-3 pt-2 px-1">
            {data.map((item) => (
              <span
                key={item.label}
                title={item.label}
                className="flex-1 text-center text-[11px] font-semibold text-ink-muted leading-tight line-clamp-2"
              >
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function LineAreaGraph({
  title,
  subtitle,
  data = [],
  emptyMessage = 'No timeline data yet.',
  strokeColor = '#2563EB',
  unitLabel = '',
}) {
  const width = 360
  const height = 150
  const padX = 24
  const padY = 20

  const maxVal = Math.max(1, ...data.map((d) => Number(d.value) || 0))
  const innerW = width - padX * 2
  const innerH = height - padY * 2

  const points = data.map((d, i) => {
    const x = data.length === 1 ? width / 2 : padX + (i / (data.length - 1)) * innerW
    const y = padY + innerH - ((Number(d.value) || 0) / maxVal) * innerH
    return { x, y, ...d }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(height - padY).toFixed(1)} L ${points[0].x.toFixed(1)} ${(height - padY).toFixed(1)} Z`
      : ''

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-5 sm:p-6 flex flex-col justify-between min-w-0 overflow-hidden">
      <div>
        <h3 className="text-base font-bold text-primary">{title}</h3>
        {subtitle && <p className="text-xs text-ink-subtle mt-0.5">{subtitle}</p>}
      </div>

      {data.length === 0 ? (
        <div className="py-12 text-center text-xs text-ink-muted">{emptyMessage}</div>
      ) : (
        <div className="mt-4">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-40 overflow-visible"
            role="img"
            aria-label={title}
          >
            <defs>
              <linearGradient id={`area-${title.replace(/\W+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {[0.25, 0.5, 0.75, 1].map((g) => {
              const gy = padY + innerH * (1 - g)
              return (
                <line
                  key={g}
                  x1={padX}
                  x2={width - padX}
                  y1={gy}
                  y2={gy}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
              )
            })}

            {areaPath && (
              <path d={areaPath} fill={`url(#area-${title.replace(/\W+/g, '')})`} />
            )}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {points.map((p, idx) => (
              <g key={idx}>
                <circle cx={p.x} cy={p.y} r="4.5" fill="#FFFFFF" stroke={strokeColor} strokeWidth="2.5" />
                <text
                  x={p.x}
                  y={p.y - 10}
                  textAnchor="middle"
                  className="fill-primary text-[10px] font-bold"
                >
                  {p.value}
                  {unitLabel}
                </text>
              </g>
            ))}
          </svg>

          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-ink-subtle px-2 pt-1">
            {data.map((d, idx) => (
              <span key={idx} className="truncate text-center flex-1" title={d.label}>
                {d.label}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
