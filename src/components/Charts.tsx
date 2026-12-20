import { useEffect, useRef, useState } from 'react'

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

function niceMax(v: number) {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

const PAD = { t: 16, r: 12, b: 28, l: 44 }

interface BarProps {
  labels: string[] // short x labels
  titles: string[] // tooltip titles
  values: number[]
  target?: number
  unit: string
  height?: number
  ariaLabel: string
}

/** Single-series bar chart with an optional dashed target line and per-bar hover tooltip. */
export function BarChart({ labels, titles, values, target, unit, height = 200, ariaLabel }: BarProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const max = niceMax(Math.max(...values, target ?? 0) * 1.05)
  const iw = width - PAD.l - PAD.r
  const ih = height - PAD.t - PAD.b
  const slot = iw / values.length
  const bw = Math.max(4, Math.min(28, slot - 6))
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const ticks = [0, max / 2, max]
  const every = Math.ceil(values.length / Math.floor(iw / 44))

  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 8} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
              {Math.round(t).toLocaleString()}
            </text>
          </g>
        ))}
        {values.map((v, i) => {
          const x = PAD.l + slot * i + (slot - bw) / 2
          const h = Math.max(0, (v / max) * ih)
          const r = Math.min(4, bw / 2, h)
          // Rounded top only; bottom stays square on the baseline.
          const top = PAD.t + ih - h
          const d = h <= 0 ? '' : `M${x},${PAD.t + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${PAD.t + ih} Z`
          return (
            <g key={i}>
              <path d={d} className={'bar' + (hover !== null && hover !== i ? ' dim' : '')} />
              {i % every === 0 || i === values.length - 1 ? (
                <text x={x + bw / 2} y={height - 8} className="axis" textAnchor="middle">
                  {labels[i]}
                </text>
              ) : null}
              <rect
                x={PAD.l + slot * i}
                y={PAD.t}
                width={slot}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onTouchStart={() => setHover(i)}
              />
            </g>
          )
        })}
        {target ? (
          <g pointerEvents="none">
            <line x1={PAD.l} x2={width - PAD.r} y1={y(target)} y2={y(target)} className="target" />
            <text x={PAD.l + 4} y={y(target) - 6} className="axis strong halo" textAnchor="start">
              Target {target.toLocaleString()}
            </text>
          </g>
        ) : null}
      </svg>
      {hover !== null && (
        <div
          className="tooltip"
          style={{ left: Math.min(width - 150, Math.max(0, PAD.l + slot * hover + slot / 2 - 70)), top: Math.max(0, y(values[hover]) - 58) }}
        >
          <div className="tt-title">{titles[hover]}</div>
          <div className="tt-row">
            <span className="swatch" /> {Math.round(values[hover]).toLocaleString()} {unit}
            {target ? <span className="muted"> · {values[hover] - target > 0 ? '+' : ''}{Math.round(values[hover] - target)} vs target</span> : null}
          </div>
        </div>
      )}
    </div>
  )
}

interface LineProps {
  titles: string[]
  labels: string[]
  values: (number | null)[] // raw daily values (null = no entry)
  trend: (number | null)[] // smoothed line
  unit: string
  height?: number
  ariaLabel: string
}

/** Raw daily points (muted) + smoothed trend line, with crosshair tooltip. */
export function TrendChart({ titles, labels, values, trend, unit, height = 220, ariaLabel }: LineProps) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)
  const present = [...values, ...trend].filter((v): v is number => v !== null)
  if (present.length === 0) return <div className="empty">No entries in this range yet.</div>
  const lo = Math.min(...present)
  const hi = Math.max(...present)
  const span = Math.max(1, hi - lo)
  const min = Math.floor(lo - span * 0.2)
  const max = Math.ceil(hi + span * 0.2)
  const iw = width - PAD.l - PAD.r
  const ih = height - PAD.t - PAD.b
  const n = values.length
  const x = (i: number) => PAD.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v: number) => PAD.t + ih - ((v - min) / (max - min)) * ih
  const ticks = [min, (min + max) / 2, max]
  const every = Math.ceil(n / Math.floor(iw / 52))

  let path = ''
  trend.forEach((v, i) => {
    if (v === null) return
    path += (path ? ' L' : 'M') + `${x(i)},${y(v)}`
  })
  const lastIdx = trend.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop()

  return (
    <div className="chart" ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const i = Math.round(((e.clientX - r.left - PAD.l) / iw) * (n - 1))
          setHover(Math.min(n - 1, Math.max(0, i)))
        }}
        onTouchMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
          const i = Math.round(((e.touches[0].clientX - r.left - PAD.l) / iw) * (n - 1))
          setHover(Math.min(n - 1, Math.max(0, i)))
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 8} y={y(t)} className="axis" textAnchor="end" dominantBaseline="middle">
              {round1(t)}
            </text>
          </g>
        ))}
        {labels.map((l, i) =>
          i % every === 0 ? (
            <text key={i} x={x(i)} y={height - 8} className="axis" textAnchor="middle">
              {l}
            </text>
          ) : null,
        )}
        {values.map((v, i) => (v === null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={4} className="raw-dot" />))}
        <path d={path} className="trend-line" />
        {lastIdx !== undefined && trend[lastIdx] !== null && (
          <circle cx={x(lastIdx)} cy={y(trend[lastIdx] as number)} r={5} className="trend-end" />
        )}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + ih} className="crosshair" />}
        {hover !== null && trend[hover] !== null && <circle cx={x(hover)} cy={y(trend[hover] as number)} r={5} className="trend-end" />}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: Math.min(width - 160, Math.max(0, x(hover) - 75)), top: 0 }}>
          <div className="tt-title">{titles[hover]}</div>
          <div className="tt-row">
            <span className="dot-swatch" /> Logged: {values[hover] === null ? '—' : `${round1(values[hover] as number)} ${unit}`}
          </div>
          <div className="tt-row">
            <span className="swatch" /> 7-day avg: {trend[hover] === null ? '—' : `${round1(trend[hover] as number)} ${unit}`}
          </div>
        </div>
      )}
      <div className="legend">
        <span><span className="dot-swatch" /> Daily weigh-in</span>
        <span><span className="swatch line" /> 7-day average</span>
      </div>
    </div>
  )
}

const round1 = (v: number) => (Math.round(v * 10) / 10).toString()

/** Horizontal progress meter for a target. Over-target turns the fill to the caution color + label. */
export function Meter({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const pct = target > 0 ? value / target : 0
  const over = pct > 1.05
  return (
    <div className="meter">
      <div className="meter-head">
        <span>{label}</span>
        <span className="meter-val">
          <strong>{Math.round(value)}</strong> / {Math.round(target)} {unit}
          {over && <span className="over-tag"> ▲ over</span>}
        </span>
      </div>
      <div className="meter-track" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={target} aria-label={label}>
        <div className={'meter-fill' + (over ? ' over' : '')} style={{ width: `${Math.min(100, pct * 100)}%` }} />
      </div>
    </div>
  )
}
