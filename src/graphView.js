// The sums behind the graph: which part of the plane to show, where the grid
// lines go, and how to turn a function into a line without joining up its breaks.

const finite = Number.isFinite

/** 1, 2 or 5 times a power of ten, close to `rough`. */
export function niceStep(rough) {
  const p = 10 ** Math.floor(Math.log10(rough))
  const m = rough / p
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p
}

export function ticks(lo, hi, step) {
  const out = []
  for (let k = Math.ceil(lo / step - 1e-9); k * step <= hi + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)))
  return out
}

/** A number written for people: rounded, with a proper minus sign. */
export function show(n, digits = 5) {
  if (!finite(n)) return 'no value'
  if (Math.abs(n) < 1e-10) return '0'
  const a = Math.abs(n)
  const s = a >= 1e6 || a < 1e-4 ? n.toExponential(2).replace(/e\+?(-?\d+)/, (_, e) => ` × 10^${e}`) : String(Number(n.toPrecision(digits)))
  return s.replace(/-/g, '−')
}

/** The part of the graph worth looking at first. */
export function firstView(g) {
  let x0 = -6
  let x1 = 6
  let focus = null
  if (g.degrees) [x0, x1] = [-360, 360]
  if (g.shade) {
    let [a, b] = g.shade[0] < g.shade[1] ? g.shade : [g.shade[1], g.shade[0]]
    if (!finite(a) && !finite(b)) [a, b] = [-5, 5]
    else if (!finite(a)) a = b - 8
    else if (!finite(b)) b = a + 8
    const pad = (b - a) * 0.45
    ;[x0, x1] = [a - pad, b + pad]
    focus = [a, b]
  } else if (g.near !== undefined) {
    if (finite(g.near)) [x0, x1] = [g.near - 4, g.near + 4]
    else [x0, x1] = g.near > 0 ? [-2, 24] : [-24, 2]
  } else if (g.points?.length) {
    const xs = g.points.map((p) => p.x)
    const [a, b] = [Math.min(...xs), Math.max(...xs)]
    const pad = Math.max((b - a) * 0.8, g.degrees ? 180 : 2.5)
    ;[x0, x1] = [a - pad, b + pad]
  }

  // Height: the middle 84% of the values, so one steep end doesn't flatten the rest.
  const ys = []
  const [s0, s1] = focus ?? [x0, x1]
  for (const c of g.curves) {
    if (c.second && focus) continue
    for (let i = 0; i <= 240; i++) {
      const y = c.f(s0 + ((s1 - s0) * i) / 240)
      if (finite(y)) ys.push(y)
    }
  }
  ys.sort((p, q) => p - q)
  const trim = focus ? 0.02 : 0.08
  let y0 = ys.length ? ys[Math.floor((ys.length - 1) * trim)] : -5
  let y1 = ys.length ? ys[Math.ceil((ys.length - 1) * (1 - trim))] : 5
  for (const p of g.points ?? []) [y0, y1] = [Math.min(y0, p.y), Math.max(y1, p.y)]
  if (finite(g.level)) [y0, y1] = [Math.min(y0, g.level), Math.max(y1, g.level)]
  ;[y0, y1] = [Math.min(y0, 0), Math.max(y1, 0)]
  if (y1 - y0 < 1e-9) [y0, y1] = [-1, 1]
  const pad = (y1 - y0) * 0.18
  return { x0, x1, y0: y0 - pad, y1: y1 + pad }
}

/** Where the marker starts: somewhere interesting that has a value. */
export function firstMark(g, view) {
  const f = g.curves[0].f
  const inside = (t) => t > view.x0 && t < view.x1 && finite(f(t))
  const wide = view.x1 - view.x0
  const options = []
  if (g.shade) options.push(finite(g.shade[1]) ? g.shade[1] : finite(g.shade[0]) ? g.shade[0] + 1 : 1)
  if (finite(g.near)) options.push(g.near + 1, g.near - 1)
  options.push(1, 2, view.x0 + wide * 0.65, view.x0 + wide * 0.35, view.x0 + wide * 0.5)
  return options.find(inside) ?? 1
}

/**
 * The curve as pieces of [x, y] points in pixels. It is cut wherever the function
 * jumps or has no value, and each piece is followed right up to its end.
 */
export function trace(f, view, w, h) {
  const px = (x) => ((x - view.x0) / (view.x1 - view.x0)) * w
  const py = (y) => Math.max(-4 * h, Math.min(5 * h, ((view.y1 - y) / (view.y1 - view.y0)) * h))
  const pieces = []
  let run = []
  const cut = () => {
    if (run.length > 1) pieces.push(run)
    run = []
  }
  const n = Math.max(80, Math.round(w / 1.5))
  let a = null
  for (let i = -1; i <= n + 1; i++) {
    const x = view.x0 + ((view.x1 - view.x0) * i) / n
    const b = { x, y: f(x) }
    if (a) {
      const [p, q] = [finite(a.y), finite(b.y)]
      if (p !== q) {
        // Close in on the edge of where the function exists
        let [ok, no] = p ? [a, b] : [b, a]
        for (let k = 0; k < 30; k++) {
          const m = (ok.x + no.x) / 2
          const y = f(m)
          if (finite(y)) ok = { x: m, y }
          else no = { x: m, y }
        }
        if (p) {
          run.push([px(ok.x), py(ok.y)])
          cut()
        } else {
          cut()
          run.push([px(ok.x), py(ok.y)])
        }
      } else if (p && Math.abs(py(a.y) - py(b.y)) > 14) {
        let [l, r] = [a, b]
        for (let k = 0; k < 24; k++) {
          const m = (l.x + r.x) / 2
          const y = f(m)
          if (!finite(y)) break
          if (Math.abs(y - l.y) > Math.abs(y - r.y)) r = { x: m, y }
          else l = { x: m, y }
        }
        // Still far apart however close we look: a real jump
        if (Math.abs(py(l.y) - py(r.y)) > 10) {
          run.push([px(l.x), py(l.y)])
          cut()
          run.push([px(r.x), py(r.y)])
        }
      }
    }
    if (finite(b.y)) run.push([px(b.x), py(b.y)])
    a = b
  }
  cut()
  return pieces
}

/** Area under f from a to x, by Simpson's rule. */
export function area(f, a, x) {
  const n = 400
  const h = (x - a) / n
  if (h === 0) return 0
  let s = 0
  for (let i = 0; i <= n; i++) {
    let y = f(a + i * h)
    if (!finite(y) && (i === 0 || i === n)) y = f(a + (i === 0 ? 1e-9 : n - 1e-9) * h)
    if (!finite(y) || Math.abs(y) > 1e7) return NaN
    s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * y
  }
  return (s * h) / 3
}
