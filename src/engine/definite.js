// Definite integrals: choose a method, explain it, and check it against the measured area.
// An end point is { n: number, x: exact expression or null }.
import * as S from './sym.js'
import * as R from './ratfun.js'
import { solve } from './antiderivative.js'
import { area, runaway, snap, trouble, zeros } from './area.js'
import { known } from './famous.js'
import { fmt } from './common.js'

const { tex, add, sub, mul, div, pow, neg, fn, num, has, key, isNum, ZERO, ONE, TWO, HALF, PI, E } = S
const step = (title, why, ...lines) => ({ title, why, tex: lines })
const finite = Number.isFinite
const sq = (x) => pow(x, TWO)
const termsOf = (x) => (x.k === '+' ? x.a : [x])
const factorsOf = (x) => (x.k === '*' ? x.a : [x])
const safe = (f) => {
  try {
    return f()
  } catch {
    return null
  }
}

export const endTex = (p) => (p.n === Infinity ? '\\infty' : p.n === -Infinity ? '-\\infty' : p.x ? tex(p.x) : fmt(Number(p.n.toPrecision(7))))
const Int = (f, v, A, B) => `\\int_{${endTex(A)}}^{${endTex(B)}} ${f.k === '+' ? `\\left(${tex(f)}\\right)` : isNum(f, 1) ? '1' : tex(f)}\\,d${v}`
const shown = (r) => (r.tex ? r.tex : r.exact ? tex(r.exact) : `\\approx ${fmt(Number(r.value.toPrecision(10)))}`)
const equals = (r) => (shown(r).startsWith('\\approx') ? ` ${shown(r)}` : ` = ${shown(r)}`)
const point = (x) => ({ n: S.evaluate(x), x })
const plain = (p) => (p.x && S.isInt(p.x) ? `${p.x.n}` : p.x ? readable(p.x) : fmt(Number(p.n.toPrecision(6))))
function readable(x) {
  const [c, r] = S.coef(x)
  if (S.same(r, PI)) return `${c.n === 1 ? '' : c.n === -1 ? '−' : c.n}π${c.d === 1 ? '' : `/${c.d}`}`
  if (x.k === 'n') return `${x.n}/${x.d}`.replace('-', '−')
  return Number(S.evaluate(x).toPrecision(6)).toString()
}

// ───────────── Values at the ends ─────────────

/** Where F settles near a point (side is 1 from above, −1 from below) or far out. */
function approach(F, v, at, side) {
  const g = (x) => S.evaluate(F, { [v]: x })
  const lists = finite(at) ? [[4, 6, 8, 10].map((k) => at + side * 10 ** -k)] : [[2, 4, 6, 8].map((k) => Math.sign(at) * 10 ** k), [8, 20, 60, 180].map((k) => Math.sign(at) * k)]
  for (const xs of lists) {
    const ys = xs.map(g)
    if (ys.some(Number.isNaN)) continue
    const [p, q, r] = ys.slice(-3)
    if (Math.abs(r - q) < 1e-4 * Math.max(1, Math.abs(r)) && Math.abs(r - q) <= Math.abs(q - p) + 1e-9) return r
    // Dying away slowly, like 1/√x
    if (Math.abs(r) < 0.35 * Math.abs(q) && Math.abs(q) < 0.35 * Math.abs(p) && Math.abs(r) < 0.02) return 0
    if (Math.abs(r) > Math.abs(q)) return Math.sign(r) * Infinity
  }
  return NaN
}

/** ln(ab) → ln a + ln b, ln aⁿ → n ln a */
const openLogs = (x) => S.rewrite(x, (y) => {
  if (y.k !== 'f' || y.name !== 'log') return undefined
  const a = openLogs(y.a.k === 'f' && y.a.name === 'abs' ? y.a.a : y.a)
  const bars = (p) => (y.a.k === 'f' && y.a.name === 'abs' && has(p, 'x') ? fn('abs', p) : p)
  if (a.k === '*') return add(...a.a.map((p) => openLogs(fn('log', p.k === 'n' && p.n < 0 ? neg(p) : bars(p)))))
  if (a.k === '^' && a.e.k === 'n') return mul(a.e, fn('log', bars(a.b)))
  return undefined
})

/** Far out, ln(eˣ + 1) behaves like x and ln(2x + 1) like ln 2 + ln x. */
function farLogs(F, v, way) {
  const big = (t) => Math.abs(S.evaluate(t, { [v]: way * 60 })) / Math.max(1e-300, Math.abs(S.evaluate(t, { [v]: way * 30 })))
  const lead = (x) => {
    if (x.k === 'f' && x.name === 'abs') return lead(x.a)
    if (x.k === '^' && x.e.k === 'n' && x.b.k === '+') return pow(lead(x.b), x.e)
    if (x.k === '*') return mul(...x.a.map(lead))
    if (x.k !== '+') return x
    const ts = x.a.map(lead)
    const rates = ts.map(big)
    const most = Math.max(...rates)
    return add(...ts.filter((_, i) => rates[i] > most * (1 - 1e-6)))
  }
  const root = (x) => (x.k === '^' && x.b.k === '^' ? pow(x.b.b, mul(x.b.e, x.e)) : x)
  return S.rewrite(F, (x) => {
    if (x.k !== 'f' || x.name !== 'log' || !has(x.a, v)) return undefined
    let m = S.rewrite(lead(x.a), (y) => (y.k === '^' ? root(pow(y.b, y.e)) : undefined))
    if (S.evaluate(m, { [v]: way * 40 }) < 0) m = neg(m)
    return add(...factorsOf(m).map((p) => {
      if (p.k === '^' && key(p.b) === 'e') return p.e
      if (p.k === '^' && p.e.k === 'n') return mul(p.e, fn('log', fn('abs', p.b)))
      return fn('log', has(p, v) ? fn('abs', p) : p)
    }))
  })
}

/** tan(π/2) is a huge number to a computer, not a value. */
const wild = (x) => (x.k === 'f' && !(Math.abs(S.evaluate(x)) < 1e12)) || S.kids(x).some(wild)

/** Pair each limit value with an exact form when one can be found. */
function limitAt(F, v, end, side) {
  let near = approach(F, v, end.n, side)
  if (finite(end.n) && end.x) {
    const exact = safe(() => S.subst(F, v, end.x))
    const y = exact && !wild(exact) ? S.evaluate(exact) : NaN
    if (finite(y) && (!finite(near) || Math.abs(y - near) < 2e-3 * Math.max(1, Math.abs(y)))) return { exact: best(exact), value: y }
  }
  if (finite(end.n) && !end.x) {
    const y = S.evaluate(F, { [v]: end.n })
    if (finite(y)) return { exact: null, value: y }
  }
  const ENDS = { atan: mul(HALF, PI), Si: mul(HALF, PI), erf: ONE, FresnelS: HALF, FresnelC: HALF, tanh: ONE }
  const settled = S.rewrite(F, (x) => {
    // 1/ln x does reach 0, though far too slowly to see in the numbers.
    if (x.k === '^' && x.e.k === 'n' && x.e.n < 0 && x.b.k === 'f' && x.b.name === 'log' && Math.abs(approach(x.b, v, end.n, side)) === Infinity) return ZERO
    if (x.k !== 'f' || !ENDS[x.name]) return undefined
    const y = approach(x.a, v, end.n, side)
    return Math.abs(y) === Infinity ? mul(num(Math.sign(y)), ENDS[x.name]) : undefined
  })
  if (!has(settled, v) && !finite(near)) near = S.evaluate(settled)
  if (!finite(near)) return { exact: null, value: near, limit: true }
  const tries = [() => settled, () => S.expand(settled)]
  // Fractions of a tangent that runs away: only the highest powers matter.
  tries.push(() => {
    const T = S.sym('_T')
    let seen = false
    const inT = S.expand(S.rewrite(settled, (x) => {
      if (x.k !== 'f' || x.name !== 'tan' || Math.abs(approach(x, v, end.n, side)) !== Infinity) return undefined
      seen = true
      return T
    }))
    if (!seen) return settled
    const [moving, still] = [termsOf(inT).filter((t) => has(t, '_T')), termsOf(inT).filter((t) => !has(t, '_T'))]
    const r = R.read(add(ZERO, ...moving), '_T')
    if (!r || r.p.length > r.q.length) return settled
    const k = r.p.length === r.q.length ? S.nDiv(r.p.at(-1), r.q.at(-1)) : ZERO
    return add(k, ...still)
  })
  if (!finite(end.n)) tries.push(() => S.expand(farLogs(openLogs(settled), v, Math.sign(end.n))))
  else tries.push(() => {
    // Gather the terms with the same log: (1 − x) ln(1 − x) → 0 even though the log itself runs away.
    const open = S.expand(openLogs(settled))
    const logs = new Map()
    const rest = []
    for (const t of termsOf(open)) {
      const l = factorsOf(t).find((p) => p.k === 'f' && p.name === 'log' && Math.abs(approach(p, v, end.n, side)) === Infinity)
      if (!l) rest.push(t)
      else logs.set(key(l), { l, c: add(logs.get(key(l))?.c ?? ZERO, div(t, l)) })
    }
    for (const { l, c } of logs.values()) if (Math.abs(S.evaluate(S.subst(c, v, end.x))) > 1e-12) rest.push(mul(c, l))
    return add(ZERO, ...rest)
  })
  for (const make of tries) {
    const exact = safe(() => {
      const kept = termsOf(make()).filter((t) => !has(t, v) || !(Math.abs(approach(t, v, end.n, side)) < 1e-3))
      let e = add(ZERO, ...kept)
      if (has(e, v)) e = finite(end.n) ? S.subst(e, v, end.x) : null
      return e && !wild(e) && finite(S.evaluate(e)) && Math.abs(S.evaluate(e) - near) < 1e-2 * Math.max(1, Math.abs(near)) ? best(e) : null
    })
    if (exact) return { exact, value: S.evaluate(exact), limit: true }
  }
  return { exact: null, value: near, limit: true }
}

/** p + q√d as fractions, for numbers built from one square root. */
function surd(x) {
  let d = null
  const times = (a, b) => [S.nAdd(S.nMul(a[0], b[0]), S.nMul(d ?? ZERO, S.nMul(a[1], b[1]))), S.nAdd(S.nMul(a[0], b[1]), S.nMul(a[1], b[0]))]
  const go = (y) => {
    if (y.k === 'n') return [y, ZERO]
    if (y.k === '+') return y.a.map(go).reduce((a, b) => [S.nAdd(a[0], b[0]), S.nAdd(a[1], b[1])])
    if (y.k === '*') return y.a.map(go).reduce(times)
    if (y.k === '^' && y.b.k === 'n' && key(y.e) === '1/2') {
      if (d && !S.same(d, y.b)) throw new S.Unsupported('two roots')
      d = y.b
      return [ZERO, ONE]
    }
    if (y.k === '^' && S.isInt(y.e) && Math.abs(y.e.n) < 9) {
      const b = go(y.b)
      let r = [ONE, ZERO]
      for (let i = 0; i < Math.abs(y.e.n); i++) r = times(r, b)
      if (y.e.n > 0) return r
      const n = times(r, [r[0], S.nMul(num(-1), r[1])])[0]
      return [S.nDiv(r[0], n), S.nDiv(S.nMul(num(-1), r[1]), n)]
    }
    throw new S.Unsupported('not a surd')
  }
  const [p, q] = go(x)
  return { p, q, d }
}

/** Logs of numbers with a square root, gathered into one: ln((√3+1)/(√3−1)) → ln(2 + √3). */
function gatherLogs(x) {
  const open = S.expand(x)
  const logs = []
  const rest = []
  for (const t of termsOf(open)) {
    const l = factorsOf(t).find((p) => p.k === 'f' && p.name === 'log')
    if (l) logs.push({ c: div(t, l), u: l.a })
    else rest.push(t)
  }
  if (!logs.some((l) => /\^\(1\/2\)/.test(key(l.u)))) return x
  const c = logs[0].c
  const ks = logs.map((l) => div(l.c, c))
  if (!ks.every((k) => S.isInt(k) && Math.abs(k.n) < 5)) return x
  let w = surd(mul(...logs.map((l, i) => pow(l.u, ks[i]))))
  if (!w.d) return add(...rest, mul(c, fn('log', w.p)))
  let front = c
  const value = () => S.nVal(w.p) + S.nVal(w.q) * Math.sqrt(S.nVal(w.d))
  if (value() < 1) {
    front = neg(front)
    w = { ...surd(pow(add(w.p, mul(w.q, S.sqrt(w.d))), num(-1))), d: w.d }
  }
  // A perfect square inside: 7 + 4√3 = (2 + √3)²
  const [y, z] = [Math.sqrt(value()), Math.sqrt(Math.max(0, S.nVal(w.p) - S.nVal(w.q) * Math.sqrt(S.nVal(w.d))))]
  const [a, b] = [snap((y + z) / 2, 40), snap((y - z) / 2 / Math.sqrt(S.nVal(w.d)), 40)]
  if (a?.k === 'n' && b?.k === 'n') {
    w = { p: a, q: b, d: w.d }
    front = mul(TWO, front)
  }
  const out = add(...rest, mul(front, fn('log', add(w.p, mul(w.q, S.sqrt(w.d))))))
  return Math.abs(S.evaluate(out) - S.evaluate(x)) < 1e-10 ? out : x
}

/** ln 4 → 2 ln 2, ln √3 → ½ ln 3, so that equal logs can meet and cancel. */
const primeLogs = (x) => S.rewrite(x, (y) => {
  if (y.k !== 'f' || y.name !== 'log') return undefined
  const open = (a) => {
    if (a.k === '^' && a.e.k === 'n') return mul(a.e, open(a.b))
    if (a.k === '*') return add(...a.a.map(open))
    if (a.k !== 'n' || a.n < 1) return fn('log', a)
    const parts = []
    for (const [m, sign] of [[a.n, 1], [a.d, -1]]) {
      let n = m
      for (let p = 2; p * p <= n && p < 1000; p++) for (; n % p === 0; n /= p) parts.push(mul(num(sign), fn('log', num(p))))
      if (n > 1) parts.push(mul(num(sign), fn('log', num(n))))
    }
    return add(ZERO, ...parts)
  }
  return open(y.a)
})

/** √6·√2 → 2√3 */
const joinRoots = (x) => S.rewrite(x, (y) => {
  if (y.k !== '*') return undefined
  const isRoot = (p) => p.k === '^' && p.b.k === 'n' && key(p.e) === '1/2'
  const roots = y.a.filter(isRoot)
  return roots.length < 2 ? undefined : mul(S.sqrt(mul(...roots.map((p) => p.b))), ...y.a.filter((p) => !isRoot(p)))
})

const noHyperbolics = (x) => S.rewrite(x, (y) => {
  if (y.k !== 'f' || !['sinh', 'cosh'].includes(y.name)) return undefined
  return div((y.name === 'sinh' ? sub : add)(pow(E, y.a), pow(E, neg(y.a))), TWO)
})

/** An exact value in its shortest form. */
export function best(x) {
  const flat = (y) => joinRoots(S.expand(joinRoots(primeLogs(y))))
  // ln √3 always reads better as ½ ln 3.
  if (/log\[\(\d+\)\^/.test(key(x))) x = safe(() => S.tidy(primeLogs(x))) ?? x
  const forms = [x, safe(() => S.tidy(x)), safe(() => gatherLogs(x)), safe(() => S.tidy(gatherLogs(x))), safe(() => flat(x)), safe(() => S.tidy(flat(x))), safe(() => {
    const { p, q, d } = surd(x)
    return d ? add(p, mul(q, S.sqrt(d))) : p
  }), safe(() => S.expand(noHyperbolics(x))), safe(() => S.rewrite(noHyperbolics(x), (y) => (y.k === '+' ? S.expand(y) : undefined)))].filter((y) => y && Math.abs(S.evaluate(y) - S.evaluate(x)) <= 1e-9 * Math.max(1, Math.abs(S.evaluate(x))))
  return forms.reduce((p, q) => (tex(q).length < tex(p).length ? q : p))
}

// ───────────── The usual way: antiderivative, then limits ─────────────

function byAntiderivative(f, v, A, B, time) {
  const found = solve(f, v, time)
  if (!found) return null
  const inside = [0.13, 0.37, 0.61, 0.89].map((k) => (finite(A.n) && finite(B.n) ? A.n + k * (B.n - A.n) : finite(A.n) ? A.n + 3 * k : finite(B.n) ? B.n - 3 * k : 4 * k - 2))
  if ((found.where ?? []).some((w) => inside.some((x) => !(S.evaluate(w, { [v]: x }) > 0)))) return null
  const steps = found.steps.slice()
  let F = found.F
  const neat = S.tidy(F)
  if (tex(neat).length < tex(F).length) {
    F = neat
    steps.push(step('Tidy up', 'Take out what the terms have in common.', `F(${v}) = ${tex(F)}`))
  }
  // F may jump even where f is smooth: arctan(tan(x/2)) does at π.
  const jumps = []
  for (const p of trouble(F, v, A.n, B.n)) {
    let [l, r] = [limitAt(F, v, p, -1), limitAt(F, v, p, 1)]
    if (!l.exact) l = limitAt(found.F, v, p, -1)
    if (!r.exact) r = limitAt(found.F, v, p, 1)
    if (!finite(l.value) || !finite(r.value)) return null
    if (Math.abs(l.value - r.value) > 1e-6 * Math.max(1, Math.abs(l.value))) jumps.push({ p, l, r })
  }
  const top = limitAt(F, v, B, -1)
  const bottom = limitAt(F, v, A, 1)
  if (!finite(top.value) || !finite(bottom.value)) return null
  const pieces = []
  let from = { end: A, at: bottom }
  for (const { p, l, r } of jumps) {
    pieces.push([from, { end: p, at: l }])
    from = { end: p, at: r }
  }
  pieces.push([from, { end: B, at: top }])
  const parts = pieces.map(([p, q]) => ({ exact: p.at.exact && q.at.exact ? best(sub(q.at.exact, p.at.exact)) : null, value: q.at.value - p.at.value }))
  const exact = parts.every((p) => p.exact) ? best(add(ZERO, ...parts.map((p) => p.exact))) : null
  const value = exact ? S.evaluate(exact) : parts.reduce((s, p) => s + p.value, 0)

  const name = (end, side, e) => (e.limit ? `\\lim_{${v} \\to ${endTex(end)}${finite(end.n) ? `^{${side < 0 ? '-' : '+'}}` : ''}} F(${v})` : `F\\left(${endTex(end)}\\right)`)
  if (jumps.length) {
    steps.push(step('Watch for a jump', `The function is smooth, but this F jumps at ${jumps.slice(0, 4).map((j) => `${v} = ${plain(j.p)}`).join(' and ')}. Work out each piece on its own, using the value F gets close to on that side.`, `F(${v}) = ${tex(F)}`))
    steps.push(step('Put in the limits, piece by piece', 'Top minus bottom for each piece.', ...pieces.slice(0, 6).map(([p, q], i) => `\\left[F(${v})\\right]_{${endTex(p.end)}}^{${endTex(q.end)}}${q.at.exact && p.at.exact ? ` = ${S.texIn(q.at.exact)} - ${S.texIn(p.at.exact)}` : ''}${equals(parts[i])}`)))
    steps.push(step('Add the pieces up', 'The whole area is the sum of the pieces.', shown({ exact, value })))
  } else {
    steps.push(step('Put in the limits', top.limit || bottom.limit ? 'Work out F at the top limit, then at the bottom one. Where F can’t be evaluated directly, use the value it gets close to.' : 'Work out F at the top limit, then at the bottom limit.', `F(${v}) = ${tex(F)}`, `${name(B, -1, top)}${equals(top)}`, `${name(A, 1, bottom)}${equals(bottom)}`))
    if (exact) {
      const working = `${S.texIn(top.exact)} - ${S.texIn(bottom.exact)}`
      steps.push(step('Subtract', 'Top limit minus bottom limit.', working === tex(exact) ? working : `${working} = ${tex(exact)}`))
    }
  }
  return { exact, value, steps, usual: true }
}

// ───────────── Symmetry ─────────────

const TESTS = [0.071, 0.183, 0.294, 0.377, 0.452]
const near = (p, q, size) => Math.abs(p - q) < 1e-9 * Math.max(1e-3, size, Math.abs(p), Math.abs(q))

/** Distances from a and from b at which to compare the two halves. */
function mirror(A, B) {
  if (finite(A.n) && finite(B.n)) return { at: TESTS.map((k) => [A.n + k * (B.n - A.n), B.n - k * (B.n - A.n)]), sum: A.x && B.x ? S.tidy(add(A.x, B.x)) : null }
  if (!finite(A.n) && !finite(B.n)) return { at: [0.3, 0.8, 1.4, 2.3, 3.1].map((t) => [t, -t]), sum: ZERO }
  return null
}

function cancels(f, v, A, B, measured) {
  const g = (x) => S.evaluate(f, { [v]: x })
  // A function that is tiny at the test points would seem to match anything.
  const spots = finite(A.n) && finite(B.n) ? [0.03, 0.11, 0.24, 0.37, 0.66, 0.79, 0.93].map((k) => A.n + k * (B.n - A.n)) : [0.2, 0.5, 1.1, 1.9, -0.4]
  if (!(Math.abs(measured) < 1e-8 * Math.max(...spots.map((x) => Math.abs(g(x)) || 0)))) return null
  const m = mirror(A, B)
  if (m && m.at.every(([p, q]) => finite(g(p)) && near(g(p), -g(q), 0))) {
    const mid = m.sum && S.tidy(mul(HALF, m.sum))
    return step('Look for symmetry', `The graph on one side of ${mid && !isNum(mid, 0) ? `${v} = ${plain(point(mid))}` : 'the middle'} is the same as on the other side but upside down. Every bit of area above the axis is matched by one below, so they cancel.`, mid && isNum(mid, 0) ? `f(-${v}) = -f(${v})` : mid ? `f\\left(${tex(S.tidy(m.sum))} - ${v}\\right) = -f(${v})` : '')
  }
  if (finite(A.n) && finite(B.n)) {
    const h = (B.n - A.n) / 2
    if (TESTS.every((k) => near(g(A.n + k * h), -g(A.n + k * h + h), 0) && finite(g(A.n + k * h)))) {
      return step('Compare the two halves', 'Moving along by half the range changes only the sign. So the second half cancels the first.', `f\\left(${v} + ${tex(S.tidy(mul(HALF, sub(B.x ?? ZERO, A.x ?? ZERO))))}\\right) = -f(${v})`)
    }
  }
  if ((A.n === 0 && B.n === Infinity) || (finite(B.n) && A.n > 0 && Math.abs(A.n * B.n - 1) < 1e-12)) {
    if ([1.13, 1.37, 1.71, 2.2].every((x) => finite(g(x)) && near(g(1 / x) / x ** 2, -g(x), 0) && Math.abs(g(x)) > 1e-12)) {
      return step('Turn it inside out', `Swap ${v} for 1/${v}. The limits change places and the integral comes back as minus itself. Only 0 is equal to minus itself.`, `I = \\int f(${v})\\,d${v} = \\int f\\!\\left(\\tfrac1${v}\\right)\\frac{d${v}}{${v}^2} = -I`)
    }
  }
  return null
}

/** A number that is a fraction times something familiar. */
function familiar(y, digits = 1e-11) {
  if (Math.abs(y) < 1e-12) return ZERO
  const list = [ONE, PI, fn('log', TWO), sq(PI), S.sqrt(PI), S.sqrt(TWO), S.sqrt(num(3)), E, div(ONE, E), fn('log', num(3)), mul(PI, fn('log', TWO)), mul(PI, S.sqrt(TWO)), mul(PI, S.sqrt(num(3))), S.CATALAN, S.EULER, pow(PI, num(3)), pow(PI, num(4)), fn('zeta', num(3)), sq(fn('log', TWO)), S.sqrt(num(5)), mul(PI, S.sqrt(num(5))), S.sqrt(mul(TWO, PI))]
  for (const c of list) {
    const r = y / S.evaluate(c)
    for (let d = 1; d <= 60; d++) {
      const n = Math.round(r * d)
      if (n && Math.abs(n) < 2000 && Math.abs(r * d - n) < digits * Math.max(1, Math.abs(n))) return mul(num(n, d), c)
    }
  }
  return null
}

/** I = ∫f(x) = ∫f(a + b − x): when the two add up to something simple, so does 2I. */
function kings(f, v, A, B, deeper, whole = false) {
  const m = mirror(A, B)
  if (!m || !m.sum) return null
  const at = (x, t) => S.evaluate(x, { [v]: t })
  const even = []
  const rest = []
  for (const x of whole ? [f] : factorsOf(f)) (m.at.every(([p, q]) => near(at(x, p), at(x, q), 0)) ? even : rest).push(x)
  if (!rest.length || (whole && even.length)) return null
  const g = mul(...rest)
  const sums = m.at.map(([p, q]) => at(g, p) + at(g, q))
  if (!sums.every((y) => finite(y) && near(y, sums[0], 0))) return null
  const back = safe(() => S.tidy(add(g, S.subst(g, v, sub(m.sum, S.sym(v))))))
  const c = !back || has(back, v) ? familiar(sums[0], 1e-9) : back
  if (!c) return null
  const other = isNum(m.sum, 0) ? `-${v}` : `${tex(m.sum)} - ${v}`
  const E1 = mul(...even)
  const first = step('Use the mirror trick', `Swapping ${v} for ${isNum(m.sum, 0) ? `−${v}` : `(the sum of the limits) − ${v}`} doesn’t change the area. Add the two versions together: ${even.length ? 'the part that changes adds up to a constant.' : 'they add up to a constant.'}`, `g(${v}) = ${tex(g)}`, `g(${v}) + g\\left(${other}\\right) = ${tex(c)}`)
  if (!even.length) {
    if (!finite(A.n) || !A.x || !B.x) return null
    const exact = S.tidy(mul(HALF, c, sub(B.x, A.x)))
    return { exact, value: S.evaluate(exact), steps: [first, step('Halve it', 'Twice the integral is the constant times the width.', `2I = ${tex(c)}\\left(${tex(B.x)} - ${S.texIn(A.x)}\\right)`, `I = ${tex(exact)}`)] }
  }
  const r = deeper(E1, A, B)
  if (!r?.exact) return null
  const exact = S.tidy(mul(HALF, c, r.exact))
  return { exact, value: S.evaluate(exact), steps: [first, step('Rewrite the integral', 'The other part is the same both ways, so half the constant comes outside.', `${Int(f, v, A, B)} = ${S.texIn(S.tidy(mul(HALF, c)))}${Int(E1, v, A, B)}`), ...r.steps, step('Multiply by the constant', 'Bring back the number outside.', `${S.texIn(S.tidy(mul(HALF, c)))} \\cdot ${S.texIn(r.exact)} = ${tex(exact)}`)] }
}

/** On [0, π/2], swapping x for π/2 − x swaps sine and cosine. */
function swapWaves(f, v, A, B, deeper) {
  if (A.n !== 0 || Math.abs(B.n - Math.PI / 2) > 1e-12 || !/(sin|cos|tan|sec|csc|cot)\[/.test(key(f))) return null
  const plainTrig = S.rewrite(f, (x) => (x.k === 'f' && ['tan', 'sec', 'csc', 'cot'].includes(x.name) ? { tan: div(fn('sin', x.a), fn('cos', x.a)), sec: div(ONE, fn('cos', x.a)), csc: div(ONE, fn('sin', x.a)), cot: div(fn('cos', x.a), fn('sin', x.a)) }[x.name] : undefined))
  let ok = true
  const other = S.rewrite(plainTrig, (x) => {
    if (x.k === 's' && x.name === v) ok = false
    if (x.k !== 'f' || !['sin', 'cos'].includes(x.name)) return undefined
    if (!S.same(x.a, S.sym(v))) ok = false
    return fn(x.name === 'sin' ? 'cos' : 'sin', S.sym(v))
  })
  if (!ok || S.agree(other, f, v)) return null
  const clean = (x) => S.rewrite(x, (y) => (y.k === '^' && y.b.k === '+' ? pow(S.together(y.b), y.e) : undefined))
  const both = S.tidy(S.together(add(clean(plainTrig), clean(other))))
  if (S.size(both) > S.size(plainTrig) + 8) return null
  const r = deeper(both, A, B)
  if (!r?.exact) return null
  const exact = S.tidy(mul(HALF, r.exact))
  return { exact, value: S.evaluate(exact), steps: [step('Use the mirror trick', `Swapping ${v} for π/2 − ${v} swaps sine and cosine but keeps the area. Add the two versions.`, `2I = ${Int(both, v, A, B)}`), ...r.steps, step('Halve it', 'That was twice the integral.', `I = ${tex(exact)}`)] }
}

// ───────────── Splitting up ─────────────

function splitCorners(f, v, A, B, deeper) {
  const bars = new Map()
  const visit = (x) => {
    if (x.k === 'f' && x.name === 'abs' && has(x.a, v)) bars.set(key(x), x.a)
    S.kids(x).forEach(visit)
  }
  visit(f)
  if (!bars.size) return null
  const cuts = []
  for (const g of bars.values()) {
    for (const p of zeros((t) => S.evaluate(g, { [v]: t }), Math.max(A.n, -60), Math.min(B.n, 60))) if (!cuts.some((c) => Math.abs(c.n - p.n) < 1e-9)) cuts.push(p)
  }
  if (cuts.length > 12) return null
  cuts.sort((p, q) => p.n - q.n)
  const ends = [A, ...cuts, B]
  const steps = [step('Split it where the sign changes', cuts.length ? `The absolute value has a corner at ${cuts.map((c) => `${v} = ${plain(c)}`).join(', ')}. Between the corners the bars can be dropped, with a minus sign where the inside is negative.` : 'What is inside the bars never changes sign here, so the bars can be dropped.')]
  const parts = []
  for (let i = 0; i + 1 < ends.length; i++) {
    const [a, b] = [ends[i], ends[i + 1]]
    const mid = finite(a.n) && finite(b.n) ? (a.n + b.n) / 2 : finite(a.n) ? a.n + 1 : b.n - 1
    const g = S.rewrite(f, (x) => (x.k === 'f' && x.name === 'abs' && has(x.a, v) ? (S.evaluate(x.a, { [v]: mid }) < 0 ? neg(x.a) : x.a) : undefined))
    const r = deeper(S.tidy(g), a, b)
    if (!r) return null
    parts.push({ g: S.tidy(g), a, b, r })
  }
  // Show the working of the first piece in full; the others go the same way.
  steps.push(...parts[0].r.steps)
  if (parts.length > 1) steps.push(step('Do the same for each piece', 'The other pieces work the same way.', ...parts.map(({ g, a, b, r }) => `${Int(g, v, a, b)}${equals(r)}`)))
  const exact = parts.every((p) => p.r.exact) ? best(add(ZERO, ...parts.map((p) => p.r.exact))) : null
  const value = exact ? S.evaluate(exact) : parts.reduce((s, p) => s + p.r.value, 0)
  if (parts.length > 1) steps.push(step('Add the pieces up', 'The whole area is the sum of the pieces.', shown({ exact, value })))
  return { exact, value, steps }
}

/** √(1 − cos x) = √2·|sin(x/2)| and √(u²) = |u| */
function evenRoots(f, v, A, B, deeper) {
  let line = null
  const g = S.rewrite(f, (x) => {
    if (x.k !== '^' || x.e.k !== 'n' || x.e.d !== 2 || !has(x.b, v)) return undefined
    if (x.b.k === '^' && S.isInt(x.b.e) && x.b.e.n % 2 === 0) {
      line = `${tex(x)} = ${tex(pow(fn('abs', x.b.b), mul(x.b.e, x.e)))}`
      return pow(fn('abs', x.b.b), mul(x.b.e, x.e))
    }
    if (x.b.k !== '+' || x.b.a.length !== 2) return undefined
    const c = x.b.a.find((t) => t.k === 'n')
    const w = x.b.a.find((t) => t !== c)
    const [k, r] = S.coef(w)
    if (!c || r.k !== 'f' || r.name !== 'cos' || Math.abs(S.nVal(k)) !== S.nVal(c)) return undefined
    const wave = fn(k.n > 0 ? 'cos' : 'sin', S.expand(mul(HALF, r.a)))
    line = `${tex(x.b)} = ${tex(mul(TWO, c, sq(wave)))}`
    return mul(pow(mul(TWO, c), x.e), pow(fn('abs', wave), mul(TWO, x.e)))
  })
  if (!line) return null
  const r = deeper(g, A, B)
  return r && { ...r, steps: [step('Simplify the root', 'What is under the root is a perfect square. The root of a square is an absolute value, because a root is never negative.', line, `${Int(f, v, A, B)} = ${Int(g, v, A, B)}`), ...r.steps] }
}

/** Many repeats of the same wave: do one and multiply. */
function repeats(f, v, A, B, deeper) {
  if (!finite(A.n) || !finite(B.n) || !A.x || !B.x) return null
  const slopes = []
  let bad = false
  const visit = (x) => {
    if (x.k === 'f' && ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(x.name) && has(x.a, v)) {
      const k = S.diff(x.a, v)
      if (k.k === 'n') slopes.push(k)
      else bad = true
    } else if (x.k === 's' && x.name === v) bad = true
    else S.kids(x).forEach(visit)
  }
  visit(f)
  if (bad || !slopes.length) return null
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  const g = num(slopes.reduce((s, k) => gcd(s, Math.abs(k.n)), 0), slopes.reduce((s, k) => (s * k.d) / gcd(s, k.d), 1))
  let T = div(mul(TWO, PI), g)
  const at = (t) => S.evaluate(f, { [v]: t })
  const half = mul(HALF, T)
  if ([0.13, 0.31, 0.57, 0.83].every((k) => near(at(k * S.evaluate(T)), at(k * S.evaluate(T) + S.evaluate(half)), 0))) T = half
  const n = S.tidy(div(sub(B.x, A.x), T))
  if (!S.isInt(n) || n.n < 4) return null
  const r = deeper(f, { n: 0, x: ZERO }, point(T))
  if (!r?.exact) return null
  const exact = S.tidy(mul(n, r.exact))
  return { exact, value: S.evaluate(exact), steps: [step('Count the repeats', `The function repeats every ${readable(T)}, so the range holds ${n.n.toLocaleString('en')} identical copies. Work out one copy.`, `${Int(f, v, A, B)} = ${n.n}${Int(f, v, { n: 0, x: ZERO }, point(T))}`), ...r.steps, step('Multiply by the number of copies', 'Every copy has the same area.', `${n.n} \\cdot ${S.texIn(r.exact)} = ${tex(exact)}`)] }
}

/** 1/(1 + x²) dx is the derivative of arctan, so let x = tan t. */
function throughTangent(f, v, A, B, deeper) {
  const w = factorsOf(f).find((x) => x.k === '^' && isNum(x.e, -1) && S.same(x.b, add(sq(S.sym(v)), ONE)))
  if (!w || (finite(A.n) && !A.x) || (finite(B.n) && !B.x)) return null
  const t = v === 't' ? 'u' : 't'
  const T = S.sym(t)
  const g = S.rewrite(div(f, w), (x) => {
    if (x.k === '+' && S.same(x, add(sq(S.sym(v)), ONE))) return pow(fn('cos', T), num(-2))
    return x.k === 's' && x.name === v ? fn('tan', T) : undefined
  })
  const logs = S.rewrite(g, (x) => (x.k === 'f' && x.name === 'log' && x.a.k === '^' && x.a.e.k === 'n' ? mul(x.a.e, fn('log', x.a.b)) : undefined))
  const end = (p) => point(finite(p.n) ? fn('atan', p.x) : mul(num(Math.sign(p.n), 2), PI))
  const [a, b] = [end(A), end(B)]
  const r = deeper(logs, a, b, t)
  if (!r?.exact) return null
  return { ...r, steps: [step(`Substitute ${v} = tan ${t}`, `1/(1 + ${v}²) is exactly what d${t} needs, and the limits become angles.`, `${v} = \\tan ${t} \\qquad d${t} = \\frac{d${v}}{1+${v}^2}`, `${Int(f, v, A, B)} = ${Int(logs, t, a, b)}`), ...r.steps] }
}

// ───────────── Choosing ─────────────

function work(f, v, A, B, depth, time) {
  const measured = area(f, v, A, B)
  const ok = (r) => r && (Number.isNaN(measured) ? !!r.exact || !!r.tex : Math.abs(r.value - measured) < 2e-7 * Math.abs(measured) + 1e-11)
  if (measured === Infinity) return { diverges: true }
  const deeper = depth > 2 ? () => null : (g, a, b, w = v) => {
    const r = work(g, w, a, b, depth + 1, Math.min(time, 1500))
    return r?.diverges ? null : r
  }

  if (!has(f, v) && A.x && B.x) {
    const exact = S.tidy(mul(f, sub(B.x, A.x)))
    return { exact, value: S.evaluate(exact), steps: [step('Multiply by the width', 'The function is constant, so the area is a rectangle.', `${S.texIn(f)}\\left(${tex(B.x)} - ${S.texIn(A.x)}\\right) = ${tex(exact)}`)] }
  }
  if (Math.abs(measured) < 1e-3 || Number.isNaN(measured)) {
    const zero = safe(() => cancels(f, v, A, B, measured))
    if (zero && !Number.isNaN(measured)) return { exact: ZERO, value: 0, steps: [zero] }
  }

  const plans = [
    () => evenRoots(f, v, A, B, deeper),
    () => repeats(f, v, A, B, deeper),
    () => splitCorners(f, v, A, B, deeper),
  ]
  const hit = safe(() => known(f, v, A, B))
  const famous = () => {
    if (!hit) return null
    const exact = hit.exact ? best(hit.exact) : null
    const r = { exact, tex: hit.tex, value: exact ? S.evaluate(exact) : hit.value }
    return { ...r, steps: [step(hit.title, hit.why, ...hit.lines), step('Put in the numbers', 'Use the formula with the values from this question.', `${Int(f, v, A, B)} = ${shown(r)}`)] }
  }
  if (hit && !hit.soft) plans.push(famous)
  const usual = () => byAntiderivative(f, v, A, B, time)
  const tricks = [
    () => kings(f, v, A, B, deeper),
    () => throughTangent(f, v, A, B, deeper),
    () => swapWaves(f, v, A, B, deeper),
  ]
  // Cheap tricks that settle the question at once go before the long search.
  plans.push(() => kings(f, v, A, B, deeper, true))
  if (/log\[/.test(key(f))) plans.push(() => throughTangent(f, v, A, B, deeper))
  plans.push(usual)
  if (hit?.soft) plans.push(famous)
  plans.push(...tricks)

  let spare = null
  for (const plan of plans) {
    const r = safe(plan)
    if (!ok(r)) continue
    if (r.tex || (r.exact && !S.usesNamed(r.exact))) return r
    // An answer with a named function or only a decimal: see if something better turns up.
    if (!spare || (!spare.exact && r.exact)) spare = r
  }
  if (spare) return spare
  if (!finite(measured)) return null
  const guess = familiar(measured)
  const steps = [
    step('No simple antiderivative', 'None of the methods here gives a formula for this one, so measure the area instead.'),
    step('Measure the area', 'Cut the area into thin strips, with extra care near any difficult points, and add them up. Using more strips doesn’t change the digits shown.', `${Int(f, v, A, B)} \\approx ${fmt(Number(measured.toPrecision(10)))}`),
  ]
  if (guess && !isNum(guess)) steps.push(step('Does it look familiar?', 'The decimal matches this expression to at least 10 digits. That is strong evidence, but it isn’t a proof.', `${tex(guess)} \\approx ${fmt(Number(S.evaluate(guess).toPrecision(10)))}`))
  return { exact: null, value: measured, steps }
}

/** The whole job. Returns { exact, tex, value, steps } or { diverges, steps } or null. */
export function definite(f, v, A, B) {
  if (A.n > B.n) {
    const r = definite(f, v, B, A)
    if (!r || r.diverges) return r
    const exact = r.exact && S.tidy(neg(r.exact))
    return { exact, tex: r.tex && `-${r.tex}`, value: -r.value, steps: [step('Swap the limits', 'The bottom limit is the larger one. Swapping the limits changes the sign.', `${Int(f, v, A, B)} = -${Int(f, v, B, A)}`), ...r.steps, step('Put the sign back', 'Remember the minus from swapping the limits.', shown({ exact, tex: r.tex && `-${r.tex}`, value: -r.value }))] }
  }
  const r = work(f, v, A, B, 0, 2500)
  if (!r?.diverges) return r
  const p = runaway(f, v, A, B)
  const far = p && !finite(p.n)
  const between = p && p !== A && p !== B
  return {
    diverges: true,
    steps: [step('Look for trouble', !p ? 'The area keeps growing without limit.' : far ? `Far out, the function doesn’t shrink fast enough. The area keeps growing without limit, so it never settles on a number.` : `The function shoots off to infinity at ${v} = ${plain(p)}${between ? ', which is between the limits' : ''}, and it does so too fast. The area there grows without limit, so it never settles on a number.`, ...(p && finite(p.n) ? [`f(${v}) = ${tex(f)}`] : []))],
  }
}

export const endpoint = (n, src) => ({ n, x: finite(n) ? safe(() => S.fromText(src)) ?? snap(n) : null })
