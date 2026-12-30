// Areas as numbers, to about 10 digits: ends that blow up, infinite ranges and
// endless waves are all handled, and an area that never settles is reported.
import * as S from './sym.js'

const finite = Number.isFinite
const isWave = (f) => /(^|[^a-z])(sin|cos)\[/.test(S.key(f))

/** A plain fraction, or a fraction of π, that equals x to within rounding. */
export function snap(x, most = 400) {
  if (Math.abs(x) < 1e-11) return S.ZERO
  for (let d = 1; d <= most; d++) {
    const n = Math.round(x * d)
    if (n && Math.abs(x * d - n) < 1e-10 * Math.max(1, Math.abs(n))) return S.num(n, d)
  }
  const k = x / Math.PI
  for (let d = 1; d <= 48; d++) {
    const n = Math.round(k * d)
    if (n && Math.abs(k * d - n) < 1e-10 * Math.max(1, Math.abs(n))) return S.mul(S.num(n, d), S.PI)
  }
  return null
}

/** Points strictly between a and b where g is 0 (crossing or just touching). */
export function zeros(g, a, b, n = 1500) {
  const out = []
  const put = (x) => {
    const e = snap(x)
    const y = e ? S.evaluate(e) : x
    if (y > a + 1e-9 && y < b - 1e-9 && !out.some((o) => Math.abs(o.n - y) < 1e-8 * Math.max(1, Math.abs(y)))) out.push({ n: y, x: e })
  }
  const h = (b - a) / n
  const ys = Array.from({ length: n + 1 }, (_, i) => g(a + i * h))
  for (let i = 0; i <= n; i++) {
    if (ys[i] === 0) put(a + i * h)
    if (i < n && ys[i] * ys[i + 1] < 0) {
      let [l, r] = [a + i * h, a + (i + 1) * h]
      const [jl, jr] = [Math.abs(ys[i]), Math.abs(ys[i + 1])]
      for (let k = 0; k < 80; k++) {
        const m = (l + r) / 2
        if (g(m) * ys[i] > 0) l = m
        else r = m
      }
      // A jump from −∞ to ∞ is not a zero.
      if (Math.abs(g((l + r) / 2 + 1e-9)) <= Math.max(jl, jr)) put((l + r) / 2)
    }
    if (i > 0 && i < n && Math.abs(ys[i]) <= Math.abs(ys[i - 1]) && Math.abs(ys[i]) <= Math.abs(ys[i + 1]) && ys[i - 1] * ys[i + 1] > 0) {
      let [l, r] = [a + (i - 1) * h, a + (i + 1) * h]
      for (let k = 0; k < 90; k++) {
        const [p, q] = [l + (r - l) / 3, r - (r - l) / 3]
        if (Math.abs(g(p)) < Math.abs(g(q))) r = q
        else l = p
      }
      const m = (l + r) / 2
      const e = snap(Number(m.toPrecision(7)))
      const at = e ? S.evaluate(e) : m
      if (Math.abs(g(at)) < 1e-9 * Math.max(1, Math.abs(ys[i - 1]))) put(at)
    }
  }
  return out.sort((p, q) => p.n - q.n)
}

/** Where f may blow up, jump or have a corner between a and b. */
export function trouble(f, v, a, b) {
  const lo = Math.max(a, -60)
  const hi = Math.min(b, 60)
  const gs = new Map()
  const note = (x) => S.has(x, v) && gs.set(S.key(x), x)
  const visit = (x) => {
    if (x.k === '^' && x.e.k === 'n' && (x.e.n < 0 || x.e.d > 1)) note(x.b)
    if (x.k === '^' && S.has(x.e, v)) note(x.b)
    if (x.k === 'f') {
      if (['log', 'abs', 'log10'].includes(x.name)) note(x.a)
      if (['tan', 'sec'].includes(x.name)) note(S.fn('cos', x.a))
      if (['cot', 'csc'].includes(x.name)) note(S.fn('sin', x.a))
    }
    S.kids(x).forEach(visit)
  }
  visit(f)
  const out = []
  for (const g of gs.values()) {
    for (const p of zeros((t) => S.evaluate(g, { [v]: t }), lo, hi)) {
      if (!out.some((o) => Math.abs(o.n - p.n) < 1e-8 * Math.max(1, Math.abs(p.n)))) out.push(p)
    }
  }
  return out.sort((p, q) => p.n - q.n)
}

/** f measured from an end point: t ↦ f(end ± t), without losing digits when t is tiny. */
function from(f, v, end, way) {
  if (end.x) {
    try {
      const t = S.mul(S.num(way), S.sym('_t'))
      const g = S.rewrite(f, (x) => (x.k === 's' && x.name === v ? S.add(end.x, t) : undefined))
      const e = S.rewrite(g, (x) => (x.k === '+' ? S.expand(x) : undefined))
      const [p, q] = [S.evaluate(e, { _t: 0.013 }), S.evaluate(f, { [v]: end.n + way * 0.013 })]
      if (Math.abs(p - q) < 1e-7 * Math.max(1, Math.abs(q))) return (s) => S.evaluate(e, { _t: s })
    } catch {
      /* use the plain way */
    }
  }
  return (s) => S.evaluate(f, { [v]: end.n + way * s })
}

/** Where the area runs away: an end, a point between them, or null. */
export function runaway(f, v, A, B) {
  for (const p of [A, ...trouble(f, v, A.n, B.n), B]) {
    if (!finite(p.n)) {
      if (!isWave(f) && growth(from(f, v, { n: 0, x: S.ZERO }, Math.sign(p.n)), true) > -1.0001) return p
      continue
    }
    for (const way of [1, -1]) {
      if ((p === A && way < 0) || (p === B && way > 0)) continue
      const g = from(f, v, p, way)
      if (growth(g, false) < -0.9999 && Math.abs(g(1e-9)) > 1e3) return p
    }
  }
  return null
}

/** The power p in f ~ tᵖ as t → 0 (or t → ∞ with big = true). */
function growth(g, big) {
  const at = big ? [1e4, 1e6, 1e8] : [1e-5, 1e-7, 1e-9]
  const ys = at.map((t) => Math.abs(g(t)))
  if (ys.some((y) => Number.isNaN(y))) return NaN
  if (ys[2] === 0) return big ? -Infinity : Infinity
  if (ys[2] === Infinity) return big ? Infinity : -Infinity
  return Math.log(ys[2] / ys[1]) / Math.log(at[2] / at[1])
}

/**
 * Borderline cases such as 1/(x ln²x): on a log scale u = |ln t| they behave like a
 * plain power of u, so sum up to u = 600 and add the rest of that power.
 */
function borderline(g, way, L) {
  const h = (u) => g(Math.exp(way * u)) * Math.exp(way * u)
  const p = Math.log(Math.abs(h(600) / h(300))) / Math.log(2)
  if (!finite(p)) return h(600) === 0 ? sweep(h, way * Math.log(L)) : NaN
  if (p > -1.02) return Infinity
  return sweep(h, way * Math.log(L)) + (h(600) * 600) / (-p - 1)
}
function sweep(h, start) {
  let s = 0
  let a = start
  while (a < 600) {
    const b = Math.min(600, a + Math.max(0.5, Math.abs(a) * 0.15))
    s += gauss(h, a, b, 6)
    a = b
  }
  return s
}

/** Tanh–sinh rule on a finite piece, measuring from whichever end is nearer. */
function piece(f, v, A, B, halved = false) {
  const L = B.n - A.n
  const [fa, fb] = [from(f, v, A, 1), from(f, v, B, -1)]
  const rates = [fa, fb].map((g) => (Math.abs(g(1e-9)) > 1e3 ? growth(g, false) : 0))
  // Exactly 1/t counts too; 1/(t ln²t) is close to it but not the same.
  if (rates.some((p) => p < -1.12 || Math.abs(p + 1) < 2e-4)) return Infinity
  const edge = rates.findIndex((p) => p < -0.8)
  if (edge >= 0) {
    if (!halved) {
      const m = { n: (A.n + B.n) / 2, x: A.x && B.x ? S.mul(S.HALF, S.add(A.x, B.x)) : null }
      return piece(f, v, A, m, true) + piece(f, v, m, B, true)
    }
    return borderline([fa, fb][edge], -1, L)
  }
  // Tame at both ends: Gauss's rule never goes close enough to an end for rounding to matter.
  const tame = [fa, fb].map((g) => Math.abs(g(1e-4) - g(1e-5)) < 2e-3 * Math.max(1, Math.abs(g(1e-4))))
  if (tame[0] !== tame[1] && !halved) {
    const m = { n: (A.n + B.n) / 2, x: A.x && B.x ? S.mul(S.HALF, S.add(A.x, B.x)) : null }
    return piece(f, v, A, m, true) + piece(f, v, m, B, true)
  }
  if (tame[0] && tame[1]) {
    const g = (s) => (s < L / 2 ? fa(s) : fb(L - s))
    let before = NaN
    for (const n of [40, 160, 640, 2560]) {
      const s = gauss(g, 0, L, n)
      if (Math.abs(s - before) < 1e-11 * Math.max(1e-3, Math.abs(s))) return s
      before = s
    }
  }
  let last = NaN
  for (const h of [1 / 16, 1 / 32, 1 / 64]) {
    let s = 0
    for (let k = -Math.round(4.6 / h); k <= 4.6 / h; k++) {
      const u = k * h
      const q = Math.PI * Math.sinh(Math.abs(u))
      const near = L / (1 + Math.exp(q)) // distance to the nearer end
      if (near < 1e-290) continue
      const y = u < 0 ? fa(near) : fb(near)
      if (!finite(y)) continue
      s += y * near * (1 - near / L) * Math.PI * Math.cosh(u)
    }
    const total = s * h
    if (Math.abs(total - last) < 1e-11 * Math.max(1e-3, Math.abs(total))) return total
    if (h < 0.02 && !(Math.abs(total - last) < 1e-6 * Math.max(1, Math.abs(total)))) return NaN
    last = total
  }
  return last
}

/** From a finite point out to infinity. `way` is 1 for +∞ and −1 for −∞. */
function tail(f, v, A, way) {
  const g = from(f, v, A, way)
  const start = Math.abs(g(1e-9)) > 1e3 ? growth(g, false) : 0
  if (start < -0.8 || (!isWave(f) && growth(g, true) > -1.25 && growth(g, true) < -0.8)) {
    const m = { n: A.n + way, x: A.x ? S.add(A.x, S.num(way)) : null }
    const near = way > 0 ? piece(f, v, A, m) : piece(f, v, m, A)
    if (!finite(near)) return near
    if (start < -0.8) return near + tail(f, v, m, way)
    return near + borderline(g, 1, 1)
  }
  // Does it keep changing sign or wobbling far out?
  let turns = 0
  let last = null
  for (let i = 0; i < 400; i++) {
    const y = g(200 + i * 0.37)
    if (finite(y) && y !== 0 && Math.abs(y) > 1e-200) {
      if (last !== null && Math.sign(y) !== last) turns++
      last = Math.sign(y)
    }
  }
  const waves = turns > 5 || isWave(f)
  if (waves) return wavy(f, v, g, way)
  if (growth(g, true) > -1.0001) return Infinity
  let before = NaN
  for (const h of [1 / 16, 1 / 32, 1 / 64]) {
    let s = 0
    for (let k = -Math.round(5.2 / h); k <= 5.2 / h; k++) {
      const u = k * h
      const t = Math.exp((Math.PI / 2) * Math.sinh(u))
      if (t === 0 || !finite(t)) continue
      const y = g(t)
      if (finite(y)) s += y * t * (Math.PI / 2) * Math.cosh(u)
    }
    const total = s * h
    if (Math.abs(total - before) < 1e-12 * Math.max(1e-3, Math.abs(total))) return total
    before = total
  }
  return before
}

const NODES = [[0.1488743389816312, 0.2955242247147529], [0.4333953941292472, 0.2692667193099963], [0.6794095682990244, 0.219086362515982], [0.8650633666889845, 0.1494513491505806], [0.9739065285171717, 0.0666713443086881]]
function gauss(g, a, b, n = 1) {
  let s = 0
  const h = (b - a) / n / 2
  for (let i = 0; i < n; i++) {
    const m = a + (2 * i + 1) * h
    for (const [x, w] of NODES) s += w * (g(m - x * h) + g(m + x * h))
  }
  return s * h
}

/** A wave that dies away slowly: add it up a piece at a time, then speed up the convergence. */
function wavy(f, v, g, way) {
  // Common period of the plain sines and cosines, if there is one
  const ks = []
  let plain = true
  const visit = (x) => {
    if (x.k === 'f' && ['sin', 'cos'].includes(x.name) && S.has(x.a, v)) {
      const slope = S.diff(x.a, v)
      if (S.has(slope, v)) plain = false
      else ks.push(Math.abs(S.evaluate(slope)))
    }
    S.kids(x).forEach(visit)
  }
  visit(f)
  const start = 1e-3
  const head = gentle(g, 0, start)
  void way
  if (plain && ks.length) {
    const low = Math.min(...ks)
    const k = [1, 2, 3, 4, 5, 6].map((d) => low / d).find((q) => ks.every((t) => Math.abs(t / q - Math.round(t / q)) < 1e-9)) ?? low
    const T = (2 * Math.PI) / k
    const fast = Math.ceil(Math.max(...ks) / k)
    // Partial sums after 8, 16, 32 … whole periods differ from the total by powers of 1/n
    const sums = []
    let s = head + gauss(g, start, T, 40 * fast)
    let done = 1
    for (const n of [8, 16, 32, 64, 128, 256, 512]) {
      s += gauss(g, done * T, n * T, (n - done) * 2 * fast)
      done = n
      sums.push(s)
    }
    const ends = [512, 1024].map((n) => Math.abs(g(n * T + 0.3 * T)))
    if (ends[1] > 0.9 * ends[0] && ends[1] > 1e-9) return NaN
    let row = sums
    for (let p = 1; row.length > 1; p++) row = row.slice(1).map((y, i) => (2 ** p * y - row[i]) / (2 ** p - 1))
    // A slower decay (1/√x) doesn't fit whole powers of 1/n; use zero-to-zero sums instead.
    const check = (sums.at(-1) - sums.at(-2)) / (sums.at(-2) - sums.at(-3))
    if (!finite(check) || Math.abs(sums.at(-1) - sums.at(-2)) < 1e-11 || Math.abs(check - 0.5) < 0.06 || Math.abs(check) < 0.3) return row[0]
  }
  // Between one zero and the next the areas alternate, which averaging sums very well.
  const parts = []
  let a = start
  let y = g(a)
  let x = a
  let step = 0.05
  while (parts.length < 90 && x < 1e4) {
    const n = x + step
    const z = g(n)
    if (y * z < 0) {
      let [l, r] = [x, n]
      for (let k = 0; k < 60; k++) {
        const m = (l + r) / 2
        if (g(m) * y > 0) l = m
        else r = m
      }
      parts.push(gauss(g, a, r, a === start ? 60 : 3))
      step = Math.max(1e-4, (r - a) / 12)
      a = r
      x = r + step * 1e-3
      y = g(x)
    } else {
      x = n
      y = z
    }
  }
  if (parts.length < 30) return NaN
  let sums = []
  parts.reduce((s, p) => (sums.push(s + p), s + p), head)
  sums = sums.slice(-56)
  while (sums.length > 1) sums = sums.slice(1).map((p, i) => (p + sums[i]) / 2)
  return sums[0]
}

function gentle(g, a, b) {
  let s = 0
  const h = 1 / 32
  for (let k = -140; k <= 140; k++) {
    const u = k * h
    const near = (b - a) / (1 + Math.exp(Math.PI * Math.sinh(Math.abs(u))))
    const y = g(u < 0 ? a + near : b - near)
    if (near > 1e-290 && finite(y)) s += y * near * (1 - near / (b - a)) * Math.PI * Math.cosh(u)
  }
  return s * h
}

/**
 * The area under f from A to B, where each end is { n: number, x: exact or null }.
 * Infinity means that it diverges; NaN means that no reliable value was found.
 */
export function area(f, v, A, B) {
  if (A.n > B.n) return -area(f, v, B, A)
  const g = (t) => S.evaluate(f, { [v]: t })
  if (!isWave(f)) for (const p of [A, B]) if (!finite(p.n) && growth(from(f, v, { n: 0, x: S.ZERO }, Math.sign(p.n)), true) > -0.8) return Infinity
  const cuts = trouble(f, v, A.n, B.n)
  if ((!finite(A.n) || !finite(B.n)) && isWave(f)) {
    if (!cuts.length && !finite(A.n) && !finite(B.n)) cuts.push({ n: 0, x: S.ZERO })
  } else if (!finite(A.n) || !finite(B.n)) {
    // Make sure a narrow hump far from 0 isn't missed.
    let best = { y: 0, t: null }
    for (let t = Math.max(A.n, -5000); t <= Math.min(B.n, 5000); t += 0.5) {
      const y = Math.abs(g(t))
      if (finite(y) && y > best.y) best = { y, t }
    }
    if (best.t !== null && best.t > A.n && best.t < B.n && Math.abs(best.t) > 20 && !cuts.some((c) => Math.abs(c.n - best.t) < 1)) cuts.push({ n: best.t, x: snap(best.t) })
    if (!cuts.length && !finite(A.n) && !finite(B.n)) cuts.push({ n: 0, x: S.ZERO })
    cuts.sort((p, q) => p.n - q.n)
  }
  const ends = [A, ...cuts, B]
  let total = 0
  for (let i = 0; i + 1 < ends.length; i++) {
    const [a, b] = [ends[i], ends[i + 1]]
    if (finite(a.n) && finite(b.n)) {
      for (const k of [0.23, 0.51, 0.83]) if (!finite(g(a.n + k * (b.n - a.n)))) return NaN
    }
    const part = !finite(a.n) ? tail(f, v, b, -1) : !finite(b.n) ? tail(f, v, a, 1) : piece(f, v, a, b)
    if (!finite(part)) return part
    total += part
  }
  return total
}
