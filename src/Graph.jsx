import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { area, firstMark, firstView, niceStep, show, ticks, trace } from './graphView.js'

const path = (run) => `M${run.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`

/**
 * A graph you can move. Scroll or drag the point to run along the curve and read
 * off x and y; drag the paper to look elsewhere; pinch, Ctrl + scroll or the
 * buttons to zoom.
 */
export default function Graph({ graph }) {
  const box = useRef(null)
  const pointers = useRef(new Map())
  const gesture = useRef(null)
  const clip = useId()
  const [w, setW] = useState(400)
  const h = Math.round(Math.max(270, Math.min(400, w * 0.82)))
  const start = useMemo(() => {
    const view = firstView(graph)
    return { view, x: firstMark(graph, view) }
  }, [graph])
  const [state, setState] = useState(start)
  const [typed, setTyped] = useState(null)
  const [hideSecond, setHideSecond] = useState(false)
  const { view, x } = state
  const main = graph.curves[0].f
  const second = graph.curves.find((c) => c.second)

  useEffect(() => {
    const el = box.current
    const watch = new ResizeObserver(() => setW(Math.round(el.clientWidth)))
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  const sx = (t) => ((t - view.x0) / (view.x1 - view.x0)) * w
  const sy = (t) => ((view.y1 - t) / (view.y1 - view.y0)) * h

  // Move the point, and the paper with it when it reaches the edge.
  const moveTo = useCallback(
    (next, exact = false) =>
      setState((s) => {
        const wide = s.view.x1 - s.view.x0
        const target = typeof next === 'function' ? next(s.x, wide) : next
        const grain = niceStep(wide / 8) / 20
        const nx = exact ? target : Number((Math.round(target / grain) * grain).toPrecision(12))
        const v = { ...s.view }
        const edge = wide * 0.06
        const push = nx < v.x0 + edge ? nx - v.x0 - edge : nx > v.x1 - edge ? nx - v.x1 + edge : 0
        v.x0 += push
        v.x1 += push
        const y = main(nx)
        const tall = v.y1 - v.y0
        if (Number.isFinite(y) && Math.abs(y) < 1e6 * tall) {
          const m = tall * 0.06
          const lift = y < v.y0 + m ? y - v.y0 - m : y > v.y1 - m ? y - v.y1 + m : 0
          v.y0 += lift
          v.y1 += lift
        }
        return { view: v, x: nx }
      }),
    [main, setState],
  )

  const zoom = useCallback((factor, fx = 0.5, fy = 0.5) => {
    setState((s) => {
      const { x0, x1, y0, y1 } = s.view
      const wide = (x1 - x0) * factor
      const tall = (y1 - y0) * factor
      if (wide < 1e-6 || wide > 1e7) return s
      const cx = x0 + (x1 - x0) * fx
      const cy = y1 - (y1 - y0) * fy
      return { ...s, view: { x0: cx - wide * fx, x1: cx + wide * (1 - fx), y0: cy - tall * (1 - fy), y1: cy + tall * fy } }
    })
  }, [setState])

  // The wheel runs the point along the curve; with Ctrl it zooms (a trackpad pinch does too).
  useEffect(() => {
    const el = box.current
    const wheel = (e) => {
      e.preventDefault()
      const unit = e.deltaMode === 1 ? 33 : 1
      const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * unit
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect()
        zoom(Math.exp(Math.max(-60, Math.min(60, d)) * 0.004), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
      } else {
        setTyped(null)
        moveTo((at, wide) => at + (Math.max(-240, Math.min(240, d)) / 100) * (wide / 40))
      }
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [moveTo, zoom])

  const y = main(x)
  const xAt = (e) => {
    const r = box.current.getBoundingClientRect()
    return view.x0 + ((e.clientX - r.left) / r.width) * (view.x1 - view.x0)
  }

  const down = (e) => {
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const r = box.current.getBoundingClientRect()
    const near = Number.isFinite(y) && Math.hypot(e.clientX - r.left - sx(x), e.clientY - r.top - sy(y)) < 26
    gesture.current = { kind: near ? 'point' : 'paper', moved: 0 }
  }
  const move = (e) => {
    const last = pointers.current.get(e.pointerId)
    if (!last) return
    const now = { x: e.clientX, y: e.clientY }
    const all = pointers.current
    if (all.size === 2) {
      const other = [...all].find(([id]) => id !== e.pointerId)[1]
      const before = Math.hypot(last.x - other.x, last.y - other.y)
      const after = Math.hypot(now.x - other.x, now.y - other.y)
      const r = box.current.getBoundingClientRect()
      if (before > 5 && after > 5) zoom(before / after, ((now.x + other.x) / 2 - r.left) / r.width, ((now.y + other.y) / 2 - r.top) / r.height)
      gesture.current.moved = 99
    }
    const [dx, dy] = [(now.x - last.x) / all.size, (now.y - last.y) / all.size]
    all.set(e.pointerId, now)
    gesture.current.moved += Math.abs(dx) + Math.abs(dy)
    if (all.size === 1 && gesture.current.kind === 'point') {
      setTyped(null)
      moveTo(xAt(e))
    } else if (gesture.current.moved > 3) {
      setState((s) => {
        const mx = (dx / w) * (s.view.x1 - s.view.x0)
        const my = (dy / h) * (s.view.y1 - s.view.y0)
        return { ...s, view: { x0: s.view.x0 - mx, x1: s.view.x1 - mx, y0: s.view.y0 + my, y1: s.view.y1 + my } }
      })
    }
  }
  const up = (e) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.delete(e.pointerId)
    // A tap puts the point there.
    if (e.type === 'pointerup' && gesture.current?.kind === 'paper' && gesture.current.moved <= 3) {
      setTyped(null)
      moveTo(xAt(e))
    }
  }

  const keys = (e) => {
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    if (way) {
      e.preventDefault()
      setTyped(null)
      moveTo((at, wide) => at + way * niceStep(wide / 8) * (e.shiftKey ? 1 : 0.1))
    } else if (e.key === '+' || e.key === '=') zoom(0.7)
    else if (e.key === '-') zoom(1.43)
  }

  const lines = useMemo(
    () => graph.curves.map((c) => ({ ...c, d: trace(c.f, view, w, h).map(path).join('') })),
    [graph, view, w, h],
  )

  const stepX = niceStep((view.x1 - view.x0) / Math.max(4, w / 70))
  const stepY = niceStep((view.y1 - view.y0) / Math.max(4, h / 55))
  const xs = ticks(view.x0, view.x1, stepX)
  const ys = ticks(view.y0, view.y1, stepY)
  const axisX = Math.max(0, Math.min(h, sy(0)))
  const axisY = Math.max(0, Math.min(w, sx(0)))
  const labelsBelow = axisX < h - 24
  const labelsLeft = axisY > 44

  // The shaded area, cut off at the edges of what is showing
  const shaded = useMemo(() => {
    if (!graph.shade) return ''
    const lo = Math.max(view.x0, Math.min(...graph.shade))
    const hi = Math.min(view.x1, Math.max(...graph.shade))
    if (hi <= lo) return ''
    const wide = view.x1 - view.x0
    const left = ((lo - view.x0) / wide) * w
    const zero = ((view.y1 - 0) / (view.y1 - view.y0)) * h
    return trace(main, { ...view, x0: lo, x1: hi }, ((hi - lo) / wide) * w, h)
      .map((run) => {
        const most = left + ((hi - lo) / wide) * w
        const pts = run.map(([p, q]) => [Math.max(left, Math.min(most, p + left)), q])
        return `${path(pts)}L${pts.at(-1)[0].toFixed(1)} ${zero.toFixed(1)}L${pts[0][0].toFixed(1)} ${zero.toFixed(1)}Z`
      })
      .join('')
  }, [graph, view, w, h, main])

  // Tangent line at the point
  let slope = NaN
  if (graph.tangent && Number.isFinite(y)) {
    const e = 1e-5 * Math.max(1, Math.abs(x))
    slope = (main(x + e) - main(x - e)) / (2 * e)
  }
  const tangent = Number.isFinite(slope) && [view.x0, view.x1].map((t) => [sx(t), sy(y + slope * (t - x))])

  const v = graph.v
  const from = graph.shade && Number.isFinite(graph.shade[0]) ? graph.shade[0] : null
  const readings = [[graph.degrees ? 'y (angle in degrees)' : 'y', show(y)]]
  if (graph.curves.length > 1 && !hideSecond && second.label !== 'f′') readings.push([second.label, show(second.f(x))])
  if (graph.tangent) readings.push(['slope here', show(Math.abs(slope) < 1e-7 ? 0 : slope)])
  if (from !== null) readings.push([`area from ${show(from)} to ${v}`, show(area(main, from, x), 4)])

  const setFromText = (text) => {
    setTyped(text)
    const n = Number(text.replace(/−/g, '-').replace(',', '.'))
    if (text.trim() !== '' && Number.isFinite(n) && Math.abs(n) < 1e6) moveTo(n, true)
  }
  const slider = Math.max(view.x0, Math.min(view.x1, x))

  return (
    <figure className="graph-card">
      <div
        className="plot"
        ref={box}
        style={{ height: h }}
        tabIndex={0}
        role="application"
        aria-label={`Graph. Use the arrow keys to move the point along the curve. ${v} is ${show(x)}, y is ${show(y)}.`}
        onKeyDown={keys}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <svg width={w} height={h} aria-hidden="true">
          <defs>
            <clipPath id={clip}>
              <rect width={w} height={h} />
            </clipPath>
          </defs>
          <g clipPath={`url(#${clip})`}>
            <g className="grid">
              {ticks(view.x0, view.x1, stepX / 2).map((t) => <path key={`x${t}`} d={`M${sx(t)} 0V${h}`} />)}
              {ticks(view.y0, view.y1, stepY / 2).map((t) => <path key={`y${t}`} d={`M0 ${sy(t)}H${w}`} />)}
            </g>
            {shaded && <path className="area" d={shaded} />}
            <path className="axis" d={`M0 ${axisX}H${w}M${axisY} 0V${h}`} />
            {xs.map((t) => t !== 0 && (
              <text key={t} x={Math.max(14, Math.min(w - 14, sx(t)))} y={labelsBelow ? axisX + 17 : axisX - 7} textAnchor="middle">{show(t)}</text>
            ))}
            {ys.map((t) => t !== 0 && sy(t) > 10 && sy(t) < h - 6 && (
              <text key={t} x={labelsLeft ? axisY - 6 : axisY + 6} y={sy(t) + 4} textAnchor={labelsLeft ? 'end' : 'start'}>{show(t)}</text>
            ))}
            {Number.isFinite(graph.level) && <path className="level" d={`M0 ${sy(graph.level)}H${w}`} />}
            {tangent && <path className="tangent" d={path(tangent)} />}
            {lines.map((c) => !(c.second && hideSecond) && <path key={c.label} className={c.second ? 'curve second' : 'curve'} d={c.d} />)}
            {graph.points?.map((p) => <circle key={p.x} className={p.open ? 'dot open' : 'dot'} cx={sx(p.x)} cy={sy(p.y)} r="5" />)}
            {Number.isFinite(y) && (
              <>
                <path className="guide" d={`M${sx(x)} ${sy(y)}V${axisX}M${sx(x)} ${sy(y)}H${axisY}`} />
                <circle className="mark" cx={sx(x)} cy={sy(y)} r="8" />
              </>
            )}
          </g>
        </svg>
        <div className="zoom" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => zoom(0.7)} aria-label="Zoom in">+</button>
          <button type="button" onClick={() => zoom(1.43)} aria-label="Zoom out">−</button>
        </div>
      </div>

      <input
        className="slide"
        type="range"
        min={view.x0}
        max={view.x1}
        step="any"
        value={slider}
        aria-label={`Move along the curve. ${v} is ${show(x)}`}
        onChange={(e) => {
          setTyped(null)
          moveTo(Number(e.target.value))
        }}
      />

      <dl className="readings">
        <div>
          <dt><label htmlFor={`${clip}x`}>{v}</label></dt>
          <dd><input id={`${clip}x`} inputMode="decimal" autoComplete="off" value={typed ?? show(x, 8)} onChange={(e) => setFromText(e.target.value)} onBlur={() => setTyped(null)} /></dd>
        </div>
        {readings.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <figcaption>
        <span className="for-mouse">Scroll over the graph or drag the red point to read values. Drag the paper to look around.</span>
        <span className="for-touch">Drag the red point or the slider to read values. Drag the paper sideways to look around, and pinch to zoom.</span>
        <span className="graph-tools">
          {second && (
            <label>
              <input type="checkbox" checked={!hideSecond} onChange={(e) => setHideSecond(!e.target.checked)} /> Show {second.label === 'F' ? 'the antiderivative F' : second.label === 'right side' ? 'the right side' : `the derivative ${second.label}`}
            </label>
          )}
          <button type="button" className="plain" onClick={() => { setTyped(null); setState(start) }}>Reset graph</button>
        </span>
      </figcaption>
    </figure>
  )
}
