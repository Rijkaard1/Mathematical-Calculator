// Integration methods for harder problems. Each takes (f, v, c, attempt), where
// attempt(g, w, c) solves a smaller integral, and returns { F, steps } or null.
import * as S from './sym.js'
import * as R from './ratfun.js'

const { tex, texIn, has, key, isNum, num, add, sub, mul, div, pow, neg, fn, sym, ONE, TWO, MINUS, HALF, ZERO, PI, E } = S

const step = (title, why, ...lines) => ({ title, why, tex: lines })
const letterTex = (v) => ({ theta: '\\theta' })[v] ?? v
export const Int = (f, v) => `\\int ${f.k === '+' ? `\\left(${tex(f)}\\right)` : isNum(f, 1) ? '1' : tex(f)}\\,d${letterTex(v)}`
const eq = (f, v, r) => `${Int(f, v)} = ${tex(r)}`
const sq = (x) => pow(x, TWO)
const lnAbs = (x) => fn('log', fn('abs', x))
const sign = (x) => Math.sign(S.evaluate(x))
const fresh = (f, v) => ['u', 't', 's', 'z', 'p', 'q'].find((n) => n !== v && !has(f, n))
const TRIG = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot']

/** Everything in terms of sine and cosine. */
export const toSinCos = (x) => S.rewrite(x, (y) => {
  if (y.k !== 'f' || !['tan', 'sec', 'csc', 'cot'].includes(y.name)) return undefined
  const a = toSinCos(y.a)
  const [s, c] = [fn('sin', a), fn('cos', a)]
  return { tan: div(s, c), sec: div(ONE, c), csc: div(ONE, s), cot: div(c, s) }[y.name]
})

// ───────────── Fractions of sines and cosines ─────────────

/** The common angle g and the whole multiples of it that appear, or null. */
function angles(f, v) {
  const found = []
  let bad = false
  const visit = (x) => {
    if (x.k === 'f' && TRIG.includes(x.name) && has(x.a, v)) found.push(x.a)
    else if (x.k === 's' && x.name === v) bad = true
    else S.kids(x).forEach(visit)
  }
  visit(f)
  if (bad || !found.length) return null
  const cs = found.map((a) => {
    const [k, r] = S.coef(a)
    return r.k === 's' && r.name === v ? k : null
  })
  if (cs.includes(null)) return null
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  const n = cs.reduce((g, k) => gcd(g, Math.abs(k.n)), 0)
  const d = cs.reduce((l, k) => (l * k.d) / gcd(l, k.d), 1)
  const g = num(n, d)
  return cs.every((k) => S.nDiv(k, g).d === 1 && Math.abs(S.nDiv(k, g).n) <= 8) ? g : null
}

/** sin(kg) and cos(kg) from pairs for sin g and cos g. */
function multiple(k, s, c, times, plus, minus) {
  let [sk, ck] = [s, c]
  for (let i = 1; i < k; i++) [sk, ck] = [plus(times(sk, c), times(ck, s)), minus(times(ck, c), times(sk, s))]
  return [sk, ck]
}

/** f as A + B·w, given sin g and cos g as pairs over the letter u. */
function trigPair(f, v, g, s, c, square) {
  const times = ([a, b], [p, q]) => [R.add(R.mul(a, p), R.mul(square, R.mul(b, q))), R.add(R.mul(a, q), R.mul(b, p))]
  const plus = ([a, b], [p, q]) => [R.add(a, p), R.add(b, q)]
  const minus = (x, [p, q]) => plus(x, [R.mul(R.constant(MINUS), p), R.mul(R.constant(MINUS), q)])
  return R.pair(toSinCos(f), square, (y) => {
    if (y.k !== 'f' || !['sin', 'cos'].includes(y.name)) return null
    const k = S.nDiv(S.coef(y.a)[0], g).n
    return multiple(k, s, c, times, plus, minus)[y.name === 'sin' ? 0 : 1]
  })
}

const oneMinusU2 = R.make([ONE, ZERO, MINUS])
const onePlusU2 = R.make([ONE, ZERO, ONE])

export function trigFraction(f, v, c, attempt) {
  const g = angles(f, v)
  if (!g) return null
  const x = mul(g, sym(v))
  const u = fresh(f, v)
  const u1 = R.letter
  const none = R.zero
  const options = []
  const consider = (make) => {
    try {
      const o = make()
      if (o) options.push(o)
    } catch {
      /* not a fraction of sines and cosines */
    }
  }
  consider(() => {
    const [a, b] = trigPair(f, v, g, [none, R.one], [u1, none], oneMinusU2) // u = cos
    return R.isZero(a) && { g: R.mul(R.constant(MINUS), b), of: 'cos', why: 'Every term has an odd power of sine, so one sine can go into du.' }
  })
  consider(() => {
    const [a, b] = trigPair(f, v, g, [u1, none], [none, R.one], oneMinusU2) // u = sin
    return R.isZero(a) && { g: b, of: 'sin', why: 'Every term has an odd power of cosine, so one cosine can go into du.' }
  })
  consider(() => {
    const [a, b] = trigPair(f, v, g, [none, u1], [none, R.one], R.inv(onePlusU2)) // u = tan, w = cos
    return R.isZero(b) && { g: R.mul(a, R.inv(onePlusU2)), of: 'tan', why: 'Sine and cosine only appear in even combinations, so everything can be written with tan.' }
  })
  if (!options.length) {
    consider(() => {
      const d = R.inv(onePlusU2)
      const s = R.mul(R.make([ZERO, TWO]), d)
      const [a] = trigPair(f, v, g, [s, none], [R.mul(oneMinusU2, d), none], none)
      return { g: R.mul(a, R.mul(R.constant(TWO), d)), of: 'half', why: 'Letting u be tan of half the angle turns any fraction of sines and cosines into an ordinary fraction.' }
    })
  }
  options.sort((p, q) => R.degree(p.g) - R.degree(q.g))
  for (const o of options) {
    const body = mul(div(ONE, g), R.node(o.g, u))
    const r = attempt(body, u, c)
    if (!r) continue
    const half = mul(HALF, x)
    const back = o.of === 'half' ? fn('tan', half) : fn(o.of, x)
    const F = S.subst(r.F, u, back)
    const lines = o.of === 'half'
      ? [`u = ${tex(back)} \\qquad d${v} = \\frac{2\\,du}{${isNum(g, 1) ? '' : `${tex(g)}\\left(`}1 + u^{2}${isNum(g, 1) ? '' : '\\right)'}}`, `${tex(fn('sin', x))} = \\frac{2u}{1 + u^{2}} \\qquad ${tex(fn('cos', x))} = \\frac{1 - u^{2}}{1 + u^{2}}`]
      : [`u = ${tex(back)} \\qquad du = ${tex(S.diff(back, v))}\\,d${v}`]
    return {
      F,
      steps: [
        step(o.of === 'half' ? 'Use the half-angle substitution' : `Substitute u = ${o.of}`, o.why, ...lines.map((l) => l.replace(/\bu\b/g, u))),
        step(`Rewrite it with ${u}`, 'Now it is an ordinary fraction.', `${Int(f, v)} = ${Int(body, u)}`),
        ...r.steps,
        step(`Change back to ${v}`, `Put ${o.of === 'half' ? 'the tangent' : o.of} back in place of ${u}.`, eq(f, v, F)),
      ],
    }
  }
  return null
}

/** (cos x + sin x)·R(sin x cos x): let u be sin x − cos x, because u² = 1 − 2 sin x cos x. */
export function sinMinusCos(f, v, c, attempt) {
  const x = sym(v)
  const [s, k] = [fn('sin', x), fn('cos', x)]
  for (const [u, du, way] of [[sub(s, k), add(k, s), ONE], [add(s, k), sub(k, s), MINUS]]) {
    const q = S.tidy(div(S.factorOut(toSinCos(f)), du))
    const name = fresh(f, v)
    const product = mul(way, HALF, sub(ONE, sq(sym(name)))) // sin x cos x
    const g = S.rewrite(q, (y) => {
      if (y.k !== '*' || !y.a.some((p) => S.same(p, s)) || !y.a.some((p) => S.same(p, k))) return undefined
      return mul(product, ...y.a.filter((p) => !S.same(p, s) && !S.same(p, k)))
    })
    if (has(g, v)) continue
    const r = attempt(S.tidy(g), name, c)
    if (!r) continue
    const F = S.subst(r.F, name, u)
    return { F, steps: [step(`Substitute ${name} = ${way === ONE ? 'sin − cos' : 'sin + cos'}`, 'Its derivative is on top, and squaring it gives the product sin x cos x.', `${name} = ${tex(u)} \\qquad d${name} = \\left(${tex(du)}\\right)d${v}`, `${tex(mul(s, k))} = ${tex(product)}`), step(`Rewrite it with ${name}`, 'No trig is left.', `${Int(f, v)} = ${Int(S.tidy(g), name)}`), ...r.steps, step(`Change back to ${v}`, `Put the trig back in place of ${name}.`, eq(f, v, F))] }
  }
  return null
}

/** u = tan x when roots or huge powers are involved: every sine and cosine becomes a power of u and 1 + u². */
export function tangent(f, v, c, attempt) {
  const g = angles(f, v)
  if (!g) return null
  const u = fresh(f, v)
  const U = sym(u)
  const square = add(sq(U), ONE)
  const cos = pow(square, num(-1, 2))
  let ok = true
  const merge = (x) => S.rewrite(x, (y) => {
    if (y.k === 'f' && has(y, v)) {
      if (!['sin', 'cos'].includes(y.name) || !S.same(y.a, mul(g, sym(v)))) ok = false
      return y.name === 'sin' ? mul(U, cos) : cos
    }
    return undefined
  })
  const body = mul(shareRoots(merge(shareRoots(toSinCos(f)))), pow(square, MINUS), div(ONE, g))
  if (!ok || has(body, v)) return null
  let clean = true
  const visit = (x) => {
    if (x.k === '^' && x.b.k === '+' && !S.isInt(x.e)) clean = false
    S.kids(x).forEach(visit)
  }
  visit(body)
  if (!clean) return null
  const r = attempt(body, u, c)
  if (!r) return null
  const back = fn('tan', mul(g, sym(v)))
  const F = S.subst(r.F, u, back)
  return {
    F,
    steps: [
      step('Substitute u = tan', 'Sine is tan times cosine, and cos² is 1 over 1 + tan². So everything can be written with tan.', `${u} = ${tex(back)} \\qquad d${v} = \\frac{d${u}}{${isNum(g, 1) ? '' : `${tex(g)}\\left(`}1 + ${u}^{2}${isNum(g, 1) ? '' : '\\right)'}}`),
      step(`Rewrite it with ${u}`, 'All the trig has gone.', `${Int(f, v)} = ${Int(body, u)}`),
      ...r.steps,
      step(`Change back to ${v}`, `Put tan back in place of ${u}.`, eq(f, v, F)),
    ],
  }
}

/** √(ab) → √a·√b, as when every part is positive. */
const shareRoots = (x) => S.rewrite(x, (y) => {
  if (y.k === '^' && y.b.k === '^') return pow(shareRoots(y.b.b), mul(y.b.e, y.e))
  if (y.k !== '^' || y.b.k !== '*') return undefined
  return mul(...y.b.a.map((p) => rootOf(shareRoots(p), y.e)))
})
const rootOf = (b, e) => (b.k === '^' ? pow(b.b, mul(b.e, e)) : pow(b, e))

/** Powers of sec and tan (or csc and cot) that need sec as the substitution, or a reduction formula. */
export function secantPowers(f, v, c, attempt) {
  const fs = f.k === '*' ? f.a : [f]
  const p = {}
  let u = null
  for (const x of fs) {
    const [b, e] = x.k === '^' ? [x.b, x.e] : [x, ONE]
    if (b.k !== 'f' || !['sec', 'tan', 'csc', 'cot'].includes(b.name) || !S.isInt(e) || e.n < 1 || (u && !S.same(u, b.a))) return null
    u = b.a
    p[b.name] = e.n
  }
  const [A, B] = p.sec || p.tan ? ['sec', 'tan'] : ['csc', 'cot']
  if (Object.keys(p).some((n) => n !== A && n !== B)) return null
  const [n, m] = [p[A] ?? 0, p[B] ?? 0]
  const slope = S.diff(u, v)
  if (has(slope, v) || !n) return null
  const [a, b] = [fn(A, u), fn(B, u)]
  const way = A === 'sec' ? ONE : MINUS
  if (m % 2 === 1) {
    const w = fresh(f, v)
    const W = sym(w)
    const body = S.expand(mul(div(way, slope), pow(W, num(n - 1)), pow(sub(sq(W), ONE), num((m - 1) / 2))))
    const r = attempt(body, w, c)
    if (!r) return null
    const F = S.subst(r.F, w, a)
    return {
      F,
      steps: [
        step(`Substitute ${w} = ${A}`, `The power of ${B} is odd. Keep one ${A} and one ${B} back for d${w}, and change the rest with ${B}² = ${A}² − 1.`, `${w} = ${tex(a)} \\qquad d${w} = ${tex(S.diff(a, v))}\\,d${v}`),
        step(`Rewrite it with ${w}`, 'Now it is only powers.', `${Int(f, v)} = ${Int(body, w)}`),
        ...r.steps,
        step(`Change back to ${v}`, `Put ${A} back in place of ${w}.`, eq(f, v, F)),
      ],
    }
  }
  if (m > 0) {
    const g = S.expand(mul(pow(a, num(n)), pow(sub(sq(a), ONE), num(m / 2))))
    const r = attempt(g, v, c)
    return r && { F: r.F, steps: [step(`Use ${B}² = ${A}² − 1`, `This leaves only powers of ${A}.`, `${Int(f, v)} = ${Int(g, v)}`), ...r.steps] }
  }
  if (n >= 3) {
    const g = pow(a, num(n - 2))
    const r = attempt(g, v, c)
    if (!r) return null
    const k = num(n - 2, n - 1)
    const first = div(mul(way, pow(a, num(n - 2)), b), mul(num(n - 1), slope))
    const F = add(first, ...(r.F.k === '+' ? r.F.a : [r.F]).map((t) => mul(k, t)))
    return {
      F,
      steps: [
        step('Use the reduction formula', `Integration by parts, with ${A}² as the second part, lowers the power by 2.`, `${Int(f, v)} = ${tex(first)} + ${tex(k)}${Int(g, v)}`),
        ...r.steps,
        step('Put it together', 'Swap that result back in.', eq(f, v, F)),
      ],
    }
  }
  return null
}

/** sin(kx)·sinᵐx with k = m + 2, and the cosine version: the product rule in disguise. */
export function matchingAngles(f, v) {
  if (f.k !== '*' || f.a.length !== 2) return null
  for (const [p, q] of [f.a, [f.a[1], f.a[0]]]) {
    const w = q.k === '^' ? q.b : q
    const m = q.k === '^' ? q.e : ONE
    if (p.k !== 'f' || w.k !== 'f' || !S.isInt(m) || m.n < 1 || !S.same(w.a, sym(v))) continue
    if (!['sin', 'cos'].includes(p.name) || !['sin', 'cos'].includes(w.name)) continue
    if (!S.same(p.a, mul(num(m.n + 2), sym(v)))) continue
    const n = num(m.n + 1)
    // d/dx[wⁿ·t(nx)] = n·wᵐ·(w′·t(nx) + w·t′(nx)/n)
    const [t, front] = w.name === 'sin' ? [p.name, ONE] : [p.name === 'sin' ? 'cos' : 'sin', p.name === 'sin' ? MINUS : ONE]
    const F = mul(front, div(ONE, n), pow(w, n), fn(t, mul(n, sym(v))))
    if (!S.agree(S.diff(F, v), f, v)) continue
    return { F, steps: [step('Split the angle', `Write ${m.n + 2}${v} as ${m.n + 1}${v} + ${v} and use the angle sum formula. The two pieces are exactly what the product rule leaves behind.`, `\\frac{d}{d${v}}\\left[${tex(mul(pow(w, n), fn(t, mul(n, sym(v)))))}\\right] = ${tex(mul(front, n, f))}`), step('Read it backwards', `Divide by ${m.n + 1}.`, eq(f, v, F))] }
  }
  return null
}

// ───────────── Hyperbolic functions ─────────────

export function hyperbolic(f, v, c, attempt) {
  let found = false
  const g = S.expand(S.rewrite(f, (x) => {
    if (x.k !== 'f' || !['sinh', 'cosh', 'tanh'].includes(x.name) || !has(x, v)) return undefined
    found = true
    const [p, m] = [pow(E, x.a), pow(E, neg(x.a))]
    const [s, h] = [div(sub(p, m), TWO), div(add(p, m), TWO)]
    return { sinh: s, cosh: h, tanh: div(s, h) }[x.name]
  }))
  if (!found) return null
  const r = attempt(g, v, c)
  return r && { F: r.F, steps: [step('Write it with exponentials', 'sinh and cosh are half the difference and half the sum of eˣ and e⁻ˣ.', `${Int(f, v)} = ${Int(g, v)}`), ...r.steps] }
}

// ───────────── Roots ─────────────

/** u = v^(1/n), which clears several different roots of v at once. */
export function rootOfVariable(f, v, c, attempt) {
  const g = S.rewrite(f, (x) => (x.k === '^' && x.b.k === '+' && x.e.k === 'n' && x.e.d > 1 ? spread(S.factorOut(x.b), x.e) : undefined))
  let n = 1
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  const visit = (x) => {
    if (x.k === '^' && x.b.k === 's' && x.b.name === v && x.e.k === 'n') n = (n * x.e.d) / gcd(n, x.e.d)
    S.kids(x).forEach(visit)
  }
  visit(g)
  if (n < 2 || n > 30) return null
  const u = fresh(f, v)
  const U = sym(u)
  const swap = (x) => {
    if (x.k === 's') return x.name === v ? pow(U, num(n)) : x
    if (x.k === '^' && x.b.k === 's' && x.b.name === v && x.e.k === 'n') return pow(U, S.nMul(x.e, num(n)))
    if (x.k === '^') return pow(swap(x.b), swap(x.e))
    if (x.k === 'f') return fn(x.name, swap(x.a))
    if (x.k === '+') return add(...x.a.map(swap))
    if (x.k === '*') return mul(...x.a.map(swap))
    return x
  }
  const body = mul(swap(g), num(n), pow(U, num(n - 1)))
  const r = attempt(body, u, c)
  if (!r) return null
  const root = pow(sym(v), num(1, n))
  const F = S.rewrite(r.F, (x) => {
    if (x.k === '^' && x.b.k === 's' && x.b.name === u && x.e.k === 'n') return pow(sym(v), S.nMul(x.e, num(1, n)))
    return x.k === 's' && x.name === u ? root : undefined
  })
  return {
    F,
    steps: [
      step('Clear the roots', `Choose a root of ${v} that turns every other root into a whole power.`, `${u} = ${tex(root)} \\qquad ${v} = ${u}^{${n}} \\qquad d${v} = ${n}${n === 2 ? u : `${u}^{${n - 1}}`}\\,d${u}`),
      step(`Rewrite it with ${u}`, 'The roots have gone, or there is only one left.', `${Int(f, v)} = ${Int(body, u)}`),
      ...r.steps,
      step(`Change back to ${v}`, `Put the root of ${v} back in place of ${u}.`, eq(f, v, F)),
    ],
  }
}

const spread = (b, e) => (b.k === '*' ? mul(...b.a.map((p) => rootOf(p, e))) : pow(b, e))

/** Let u be the whole root: √(eˣ − 1), √(1 + √x) … */
export function wholeRoot(f, v, c, attempt, replace) {
  const roots = new Map()
  const visit = (x) => {
    if (x.k === '^' && x.b.k === '+' && x.e.k === 'n' && x.e.d > 1 && has(x.b, v)) roots.set(key(x.b), { g: x.b, q: x.e.d })
    S.kids(x).forEach(visit)
  }
  visit(f)
  for (const { g, q } of roots.values()) {
    const moving = g.a.filter((t) => has(t, v))
    if (moving.length !== 1) continue
    const [a, h] = S.coef(moving[0])
    const b = sub(g, moving[0])
    const [u, H] = [fresh(f, v), '_h']
    const U = sym(u)
    const slope = S.diff(g, v)
    const whole = mul(f, num(q), pow(U, num(q - 1)), pow(slope, MINUS))
    const cleared = S.rewrite(whole, (x) => (x.k === '^' && S.same(x.b, g) && x.e.k === 'n' ? pow(U, S.nMul(x.e, num(q))) : undefined))
    const inH = replace(cleared, h, v, sym(H))
    if (!inH) continue
    const body = S.tidy(S.subst(inH, H, div(sub(pow(U, num(q)), b), a)))
    const r = attempt(body, u, c)
    if (!r) continue
    const root = pow(g, num(1, q))
    const F = S.subst(r.F, u, root)
    return {
      F,
      steps: [
        step('Let u be the whole root', 'Then the root disappears, and what is inside it is a plain power.', `${u} = ${tex(root)} \\qquad ${tex(moving[0])} = ${tex(sub(pow(U, num(q)), b))}`, `${q === 1 ? '' : q}${u}${q === 2 ? '' : `^{${q - 1}}`}\\,d${u} = ${tex(slope)}\\,d${v}`),
        step(`Rewrite it with ${u}`, `Swap every ${v} for ${u}.`, `${Int(f, v)} = ${Int(body, u)}`),
        ...r.steps,
        step(`Change back to ${v}`, `Put the root back in place of ${u}.`, eq(f, v, F)),
      ],
    }
  }
  return null
}

/** 1/(√A + √B): multiply by √A − √B. */
export function rationalise(f, v, c, attempt) {
  const fs = f.k === '*' ? f.a : [f]
  const bad = fs.find((x) => x.k === '^' && isNum(x.e, -1) && x.b.k === '+' && x.b.a.length === 2 && x.b.a.some((t) => S.coef(t)[1].k === '^' && S.coef(t)[1].e.d === 2 && has(t, v)))
  if (!bad) return null
  const [p, q] = bad.b.a
  const bottom = S.expand(sub(sq(p), sq(q)))
  if (isNum(bottom, 0)) return null
  const flip = sub(p, q)
  const rest = div(f, bad)
  const g = add(...[p, neg(q)].map((t) => mul(rest, t, pow(S.factorOut(bottom), MINUS))))
  const r = attempt(g, v, c)
  return r && { F: r.F, steps: [step('Multiply by the conjugate', 'The same two parts with the opposite sign clear the roots from the bottom.', `\\left(${tex(bad.b)}\\right)\\left(${tex(flip)}\\right) = ${tex(bottom)}`, `${Int(f, v)} = ${Int(g, v)}`), ...r.steps] }
}

/** Solve Σ xₖ·columnₖ = p for lists of fractions; spare unknowns are set to 0. */
function matchCoefficients(columns, p) {
  const n = Math.max(p.length, ...columns.map((q) => q.length))
  const M = Array.from({ length: n }, (_, r) => [...columns.map((q) => q[r] ?? ZERO), p[r] ?? ZERO])
  const at = []
  let row = 0
  for (let i = 0; i < columns.length && row < n; i++) {
    const r = M.findIndex((m, k) => k >= row && m[i].n !== 0)
    if (r < 0) continue
    ;[M[row], M[r]] = [M[r], M[row]]
    const lead = M[row][i]
    M[row] = M[row].map((x) => S.nDiv(x, lead))
    M.forEach((m, k) => {
      if (k === row || m[i].n === 0) return
      const by = m[i]
      M[k] = m.map((x, j) => S.nAdd(x, S.nMul(MINUS, S.nMul(by, M[row][j]))))
    })
    at[i] = row++
  }
  if (M.slice(row).some((m) => m.at(-1).n !== 0)) return null
  return columns.map((_, i) => (at[i] === undefined ? ZERO : M[at[i]].at(-1)))
}

const derive = (p) => p.slice(1).map((c, i) => S.nMul(c, num(i + 1)))
const at = (p, x) => p.reduceRight((acc, c) => S.nAdd(S.nMul(acc, x), c), ZERO)
const power = (p, n) => Array.from({ length: n }).reduce((acc) => S.polyMul(acc, p), [ONE])
const plus = (a, b) => S.toPoly(add(S.fromPoly(a, 'x'), S.fromPoly(b, 'x')), 'x')
const times = (p, k) => p.map((c) => S.nMul(c, num(k)))

/** Anything rational in v together with the root of one quadratic. */
export function rootOfQuadratic(f, v) {
  // Gather f = top/bottom · 1/√Q
  let rat = R.one
  let Q = null
  const lines = []
  const take = (b, e) => {
    if (e.k === 'n' && e.d === 1) {
      const r = R.read(pow(b, e), v)
      if (!r) return false
      rat = R.mul(rat, r)
      return true
    }
    if (e.k !== 'n' || e.d !== 2) return false
    if (b.k === '*') return b.a.every((p) => take(p.k === '^' ? p.b : p, p.k === '^' ? mul(p.e, e) : e))
    const q = S.toPoly(b, v)
    if (!q || S.deg(q) < 1 || S.deg(q) > 2) return false
    // b^(e) = b^(e + 1/2) / √b
    const whole = S.nAdd(e, HALF).n
    const r = R.read(pow(b, num(whole)), v)
    rat = R.mul(rat, r)
    lines.push(q)
    return true
  }
  for (const x of f.k === '*' ? f.a : [f]) if (!(x.k === '^' ? take(x.b, x.e) : take(x, ONE))) return null
  if (lines.length === 1 && S.deg(lines[0]) === 2) Q = lines[0]
  else if (lines.length === 2 && lines.every((q) => S.deg(q) === 1)) Q = S.polyMul(lines[0], lines[1])
  else return null
  const [q0, q1, q2] = Q
  const disc = S.nAdd(S.nMul(q1, q1), S.nMul(num(-4), S.nMul(q2, q0)))
  if (disc.n === 0) return null

  const N = rat.p
  let D = rat.q
  const factors = D.length > 1 ? S.factorPoly(D).factors : []
  const half = times(derive(Q), 1).map((c) => S.nMul(c, HALF))
  const root = pow(S.fromPoly(Q, v), HALF)
  const x = sym(v)
  // Columns: d/dv of each trial piece, multiplied by D₂·√Q with D₂ = Q·D·∏p
  const over = factors.reduce((acc, { p }) => S.polyMul(acc, p), S.polyMul(Q, D))
  const trials = []
  const addTrial = (node, top, bottom) => {
    const [t, rest] = S.polyDivide(S.polyMul(top, over), bottom)
    if (!rest.length) trials.push({ node, column: t })
  }
  // (S/B)·√Q has derivative [ (S′B − SB′)Q/B² + S·Q′/(2B) ] / √Q
  const trial = (top, B) => addTrial(
    mul(S.fromPoly(top, v), pow(S.fromPoly(B, v), MINUS), root),
    plus(S.polyMul(plus(S.polyMul(derive(top), B), times(S.polyMul(top, derive(B)), -1)), Q), S.polyMul(S.polyMul(top, half), B)),
    S.polyMul(B, B),
  )
  const xs = (j) => [...Array(j).fill(ZERO), ONE]
  const grow = Math.max(0, S.deg(N) - S.deg(D))
  const plain = baseRoot(Q, v)
  const same = (p) => S.deg(p) === 2 && S.polyDivide(p, Q)[1].length === 0
  trials.push({ node: plain, column: over, base: true })
  for (const { p } of factors) {
    if (S.deg(p) > 2 || (S.deg(p) === 2 && !same(p))) return null
    if (S.deg(p) === 1) {
      const r = S.nDiv(S.nMul(MINUS, p[0]), p[1])
      if (at(Q, r).n !== 0) addTrial(poleRoot(Q, r, v), [ONE], [num(-r.n, r.d), ONE])
    }
  }
  for (let j = 0; j < Math.max(1, grow); j++) trial(xs(j), [ONE])
  for (const { p, m } of factors) {
    for (let i = 1; i <= m; i++) for (let j = 0; j < S.deg(p); j++) trial(xs(j), power(p, i))
  }
  const want = S.polyMul(N, S.polyDivide(over, D)[0])
  const values = matchCoefficients(trials.map((t) => t.column), want)
  if (!values) return null
  const loose = add(ZERO, ...trials.map((t, i) => (/log|asin|atan/.test(key(t.node)) ? ZERO : mul(values[i], t.node))))
  let algebraic = S.factorOut(loose)
  const front = R.read(add(ZERO, ...termsOf(loose).map((t) => div(t, root))), v)
  if (front && !R.isZero(front)) {
    // √Q over Q is 1/√Q
    const [q, r] = S.polyDivide(front.q, Q)
    algebraic = r.length || front.q.length < Q.length ? mul(R.node(front, v), root) : div(R.node(R.make(front.p, q), v), root)
  }
  const others = trials.map((t, i) => (/log|asin|atan/.test(key(t.node)) ? mul(values[i], t.node) : ZERO))
  const F = add(algebraic, ...others)
  const steps = []
  const line = tex(S.fromPoly(Q, v))
  const h = S.nDiv(q1, S.nMul(TWO, q2))
  if (q1.n) steps.push(step('Complete the square', 'This shows which standard root integral is hiding inside.', `${line} = ${isNum(q2, 1) ? '' : isNum(q2, -1) ? '-' : tex(q2)}\\left(${tex(add(x, h))}\\right)^{2} ${S.nVal(S.nDiv(disc, S.nMul(num(-4), q2))) < 0 ? '-' : '+'} ${tex(num(Math.abs(S.nDiv(disc, S.nMul(num(-4), q2)).n), S.nDiv(disc, S.nMul(num(-4), q2)).d))}`))
  const usesRoot = !isNum(algebraic, 0)
  const rest = others.filter((t) => !isNum(t, 0))
  if (usesRoot) steps.push(step('Try an answer with the same root', 'Integrals like this always give the root times a fraction, plus standard root integrals. Differentiate that guess and match it with the question to find the numbers.', `\\frac{d}{d${v}}\\left[${tex(algebraic)}\\right] ${rest.length ? '\\text{ gives all but the standard part}' : `= ${tex(f)}`}`))
  if (rest.length) steps.push(step('Add the standard root integrals', rest.some((t) => /asin/.test(key(t))) ? 'A constant minus a square under the root gives arcsine.' : 'These come from the formula sheet (or from a sec or tan substitution).', ...rest.map((t) => tex(t))))
  steps.push(step('Put it together', 'Add the parts.', eq(f, v, F)))
  return { F, steps }
}

/** ∫ dv/√(av² + bv + c) */
function baseRoot([c, b, a], v) {
  const x = sym(v)
  const line = add(mul(TWO, a, x), b)
  if (S.nVal(a) > 0) {
    const k = S.sqrt(a)
    const inside = b.n === 0 ? add(mul(k, x), pow(S.fromPoly([c, b, a], v), HALF)) : add(line, mul(TWO, k, pow(S.fromPoly([c, b, a], v), HALF)))
    return div(lnAbs(inside), k)
  }
  const disc = S.nAdd(S.nMul(b, b), S.nMul(num(-4), S.nMul(a, c)))
  return div(fn('asin', S.expand(div(neg(line), S.sqrt(disc)))), S.sqrt(neg(a)))
}

/** ∫ dv/((v − r)√Q) */
function poleRoot(Q, r, v) {
  const q = at(Q, r)
  const slope = at(derive(Q), r)
  const line = S.expand(add(mul(TWO, q), mul(slope, sub(sym(v), r))))
  const root = pow(S.fromPoly(Q, v), HALF)
  if (S.nVal(q) < 0) {
    const k = S.sqrt(neg(q))
    return div(fn('atan', S.factorOut(mul(S.factorOut(line), pow(mul(TWO, k, root), MINUS)))), k)
  }
  const k = S.sqrt(q)
  return neg(div(lnAbs(div(add(line, mul(TWO, k, root)), sub(sym(v), r))), k))
}

// ───────────── A quartic on the bottom that only factors with roots ─────────────

export function quartic(f, v) {
  const r = R.read(f, v)
  if (!r || S.deg(r.q) !== 4 || S.deg(r.p) > 3) return null
  const [q0, b1, c, b] = r.q
  let D
  let A
  let B
  if (b.n === 0 && b1.n === 0) {
    if (r.p.every((t, i) => i % 2 === 1 || t.n === 0)) return null // u = v² is easier
    const root = S.sqrt(num(Math.abs(q0.n), q0.d))
    if (S.nVal(q0) > 0 && root.k === 'n') {
      // v⁴ + pv² + r² = (v² + r)² − (2r − p)v²
      const k = [root, neg(root)].find((t) => S.nVal(t) * 2 > S.nVal(c))
      if (!k) return null
      D = S.nAdd(S.nMul(TWO, k), S.nMul(MINUS, c))
      A = [ZERO, ONE]
      B = [k, ZERO]
    } else {
      D = S.nAdd(S.nMul(c, c), S.nMul(num(-4), q0))
      if (D.n <= 0) return null
      A = [ZERO, ZERO]
      B = [S.nMul(c, HALF), HALF]
    }
  } else if (isNum(q0, 1) && S.same(b, b1)) {
    D = S.nAdd(S.nMul(b, b), S.nMul(num(-4), S.nAdd(c, num(-2))))
    if (D.n <= 0) return null
    A = [S.nMul(b, HALF), HALF]
    B = [ONE, ZERO]
  } else return null

  // Numbers a + b√D
  const plus2 = (p, q) => [S.nAdd(p[0], q[0]), S.nAdd(p[1], q[1])]
  const times2 = (p, q) => [S.nAdd(S.nMul(p[0], q[0]), S.nMul(D, S.nMul(p[1], q[1]))), S.nAdd(S.nMul(p[0], q[1]), S.nMul(p[1], q[0]))]
  const minus2 = (p) => p.map((t) => S.nMul(MINUS, t))
  const flip = (p) => [p[0], S.nMul(MINUS, p[1])]
  const inverse = (p) => {
    const n = times2(p, flip(p))[0]
    return flip(p).map((t) => S.nDiv(t, n))
  }
  const show = (p) => add(p[0], mul(p[1], S.sqrt(D)))
  const parts = [[A, B], [flip(A), flip(B)]].map(([al, be]) => {
    // top mod (v² + αv + β), divided by the other factor
    let rem = r.p.map((t) => [t, ZERO])
    while (rem.length > 2) {
      const lead = rem.pop()
      const n = rem.length
      rem[n - 1] = plus2(rem[n - 1], minus2(times2(lead, al)))
      rem[n - 2] = plus2(rem[n - 2], minus2(times2(lead, be)))
    }
    const [r0, r1] = [rem[0] ?? [ZERO, ZERO], rem[1] ?? [ZERO, ZERO]]
    const [s1, s0] = [plus2(flip(al), minus2(al)), plus2(flip(be), minus2(be))]
    const norm = plus2(plus2(times2(s0, s0), minus2(times2(al, times2(s0, s1)))), times2(be, times2(s1, s1)))
    const k = inverse(norm)
    const [i1, i0] = [times2(minus2(s1), k), times2(plus2(s0, minus2(times2(al, s1))), k)]
    const sqr = times2(r1, i1)
    return {
      al, be,
      m: plus2(plus2(times2(r1, i0), times2(r0, i1)), minus2(times2(sqr, al))),
      n: plus2(times2(r0, i0), minus2(times2(sqr, be))),
    }
  })
  const x = sym(v)
  const pieces = parts.map(({ al, be, m, n }) => {
    const q = add(sq(x), mul(show(al), x), show(be))
    const e = plus2(plus2(be, be), plus2(plus2(be, be), minus2(times2(al, al)))) // 4β − α²
    const rest = plus2(n, minus2(times2(times2(m, al), [HALF, ZERO])))
    const log = mul(show(m), HALF, sign(show(e)) > 0 ? fn('log', q) : lnAbs(q))
    let other = ZERO
    if (rest.some((t) => t.n)) {
      const line = add(mul(TWO, x), show(al))
      if (sign(show(e)) > 0) {
        const k = S.sqrt(S.factorOut(show(e)))
        const inside = [mul(line, pow(k, MINUS)), S.expand(mul(line, pow(k, MINUS)))].sort((p, q) => S.size(p) - S.size(q))[0]
        other = mul(TWO, show(rest), pow(k, MINUS), fn('atan', inside))
      } else {
        const k = S.sqrt(S.factorOut(neg(show(e))))
        other = mul(show(rest), pow(k, MINUS), lnAbs(div(sub(line, k), add(line, k))))
      }
    }
    return { q, top: add(mul(show(m), x), show(n)), F: add(log, ...(isNum(other, 0) ? [] : [other])) }
  })
  const F = add(...pieces.map((p) => p.F))
  return {
    F,
    steps: [
      step('Factor the bottom with roots', 'It has no factors with ordinary fractions, but it does split into two quadratics if you allow a root.', `${tex(S.fromPoly(r.q, v))} = \\left(${tex(pieces[0].q)}\\right)\\left(${tex(pieces[1].q)}\\right)`),
      step('Set up partial fractions', 'Each quadratic gets its own fraction. Compare powers to find the tops.', `${tex(f)} = ${pieces.map((p) => `\\frac{${tex(p.top)}}{${tex(p.q)}}`).join(' + ')}`),
      step('Integrate each one', 'Split each top into a multiple of the derivative of the bottom, which gives a log, and a constant, which gives an arctan (or another log).', ...pieces.map((p) => `\\int \\frac{${tex(p.top)}}{${tex(p.q)}}\\,d${v} = ${tex(p.F)}`)),
      step('Add the pieces up', 'Put the results back together.', eq(f, v, F)),
    ],
  }
}

/** (Bv + C)/(av² + bv + c)ⁿ with n > 1 */
export function quadraticPower(f, v, c, attempt) {
  const fs = f.k === '*' ? f.a : [f]
  const q = fs.find((x) => x.k === '^' && S.isInt(x.e) && x.e.n < -1 && x.b.k === '+')
  if (!q) return null
  const Q = S.toPoly(q.b, v)
  const P = S.toPoly(div(f, q), v)
  if (!Q || !P || S.deg(Q) !== 2 || S.deg(P) > 1 || !P.length) return null
  const [c0, b, a] = Q
  const n = -q.e.n
  const B = P[1] ?? ZERO
  const k = S.nDiv(B, S.nMul(TWO, a))
  const left = S.nAdd(P[0], S.nMul(MINUS, S.nMul(k, b)))
  const first = mul(k, div(pow(q.b, num(1 - n)), num(1 - n)))
  const steps = []
  if (B.n && left.n) steps.push(step('Split the top', 'Make one part a multiple of the derivative of the bottom. The power rule deals with that part.', `${tex(S.fromPoly(P, v))} = ${texIn(k)}\\left(${tex(S.diff(q.b, v))}\\right) + ${texIn(left)}`))
  if (B.n && left.n) steps.push(step('Integrate the first part', 'Power rule, read through the chain rule.', tex(first)))
  if (!left.n) return null
  // ∫ 1/Qⁿ = (2av + b)/((n−1)E Qⁿ⁻¹) + 2a(2n−3)/((n−1)E) ∫ 1/Qⁿ⁻¹, with E = 4ac − b²
  const e = S.nAdd(S.nMul(num(4), S.nMul(a, c0)), S.nMul(MINUS, S.nMul(b, b)))
  if (!e.n) return null
  const m = S.nMul(num(n - 1), e)
  const g = pow(q.b, num(1 - n))
  const r = attempt(g, v, c)
  if (!r) return null
  const second = mul(left, S.factorOut(S.diff(q.b, v)), pow(mul(m, g === q.b ? ONE : pow(q.b, num(n - 1))), MINUS))
  const w = mul(left, div(S.nMul(num(2 * (2 * n - 3)), a), m))
  const F = add(first, second, ...(r.F.k === '+' ? r.F.a : [r.F]).map((t) => mul(w, t)))
  steps.push(step('Use the reduction formula', 'It comes from integration by parts and lowers the power of the bottom by one.', `${Int(mul(left, q), v)} = ${tex(second)} + ${texIn(w)}${Int(g, v)}`))
  steps.push(...r.steps, step('Put it together', 'Add the parts.', eq(f, v, F)))
  return { F, steps }
}

// ───────────── Working backwards from the product and quotient rules ─────────────

/**
 * Split a term into powers of basic pieces: Map key → { a, e } with number exponents.
 * eᴬ⁺ᴮ is eᴬ·eᴮ, and f^g is e^(g ln f).
 */
function pieces(t, v) {
  const m = new Map()
  let c = 1
  const put = (a, e) => {
    const id = key(a)
    const old = m.get(id)
    const sum = old ? S.nAdd(old.e, e) : e
    if (sum.n === 0) m.delete(id)
    else m.set(id, { a, e: sum })
  }
  const visit = (x) => {
    if (x.k === '*') return x.a.forEach(visit)
    if (!has(x, v)) {
      c *= S.evaluate(x)
      return
    }
    if (x.k !== '^') return put(x, ONE)
    if (has(x.e, v)) {
      const up = key(x.b) === 'e' ? S.expand(x.e) : S.expand(mul(x.e, fn('log', x.b)))
      for (const w of up.k === '+' ? up.a : [up]) {
        const [k, r] = S.coef(w)
        if (!has(r, v)) c *= Math.exp(S.evaluate(w))
        else put(pow(E, r), k)
      }
      return
    }
    for (const e of x.e.k === '+' ? x.e.a : [x.e]) {
      if (e.k === 'n') put(x.b, e)
      else put({ k: '^', b: x.b, e }, ONE)
    }
  }
  visit(t)
  return { c, m }
}

const joined = (m) => [...m.values()].map(({ a, e }) => `${key(a)}~${key(e)}`).sort().join('|')
const toNode = (m) => mul(...[...m.values()].map(({ a, e }) => pow(a, e)))
function combine(p, q, way = ONE) {
  const m = new Map(p)
  for (const [id, { a, e }] of q) {
    const old = m.get(id)
    const sum = S.nAdd(old ? old.e : ZERO, S.nMul(way, e))
    if (sum.n === 0) m.delete(id)
    else m.set(id, { a, e: sum })
  }
  return m
}

const termsOf = (x) => (x.k === '+' ? x.a : [x])
/** Open up sums on top, but leave bottoms, roots and exponents alone. */
function openUp(x) {
  if (x.k === '+') return add(...x.a.map(openUp))
  if (x.k !== '*') return x.k === '^' && x.b.k === '+' && S.isInt(x.e) && x.e.n > 0 && x.e.n <= 6 ? S.expand(x) : x
  return x.a.map(openUp).reduce((p, q) => add(...termsOf(p).flatMap((s) => termsOf(q).map((t) => mul(s, t)))), ONE)
}

export function reverse(f, v, c) {
  if (c.depth > 1 && c.reverse.left-- <= 0) return null
  const g = openUp(factorBottoms(toSinCos(f)))
  const seen = new Map()
  const queue = []
  const logs = new Map()
  const atoms = new Map()
  const noteAtoms = (m) => {
    for (const { a } of m.values()) {
      if (atoms.has(key(a))) continue
      const d = openUp(factorBottoms(toSinCos(S.diff(a, v))))
      atoms.set(key(a), { a, d: termsOf(d).map((t) => pieces(t, v).m) })
      if (a.k !== '^' && !(a.k === 'f' && ['asin', 'atan', 'sinh', 'asinh', 'atanh'].includes(a.name))) logs.set(key(a), a)
      const inside = arctanInside(a, v)
      if (inside) logs.set(`atan ${key(inside)}`, fn('atan', inside))
    }
  }
  const offer = (m, level) => {
    const id = joined(m)
    if (seen.has(id) || seen.size > 90 || m.size > 7) return
    seen.set(id, m)
    queue.push({ m, level })
  }
  const from = (m, level) => {
    noteAtoms(m)
    for (const { a } of [{ a: sym(v) }, ...m.values(), ...atoms.values()]) {
      const known = atoms.get(key(a)) ?? { a, d: [new Map()] }
      for (const t of known.d) {
        const next = combine(combine(m, new Map([[key(a), { a, e: ONE }]])), t, MINUS)
        offer(next, level)
        // A bottom such as (v⁴ + 1)^(3/4) loses a whole power when differentiated.
        for (const w of m.values()) if (w.a.k === '+' && w.e.n < 0) offer(combine(next, new Map([[key(w.a), { a: w.a, e: ONE }]])), level)
      }
    }
  }
  const wanted = termsOf(g).slice(0, 14).map((t) => pieces(t, v).m)
  const given = new Set(wanted.map(joined))
  wanted.forEach((m) => noteAtoms(m))
  wanted.forEach((m) => from(m, 1))
  for (let i = 0; i < queue.length && i < 24; i++) {
    const { m, level } = queue[i]
    if (level > 2) break
    const d = openUp(factorBottoms(toSinCos(S.diff(toNode(m), v))))
    for (const t of termsOf(d).slice(0, 10)) {
      const p = pieces(t, v).m
      if (!given.has(joined(p))) {
        given.add(joined(p))
        from(p, level + 1)
      }
    }
  }
  offer(new Map([[v, { a: sym(v), e: ONE }]]), 9)
  const trials = [...seen.values()].map(toNode).filter((x) => has(x, v))
  const logTrials = [...logs.values()].map((a) => (a.k === 'f' && a.name === 'atan' ? a : lnAbs(a)))
  if (!logs.has(v)) logTrials.push(lnAbs(sym(v)))
  const bySize = (p, q) => S.size(p) - S.size(q)
  // Logs and arctans alone often do it, and with fewer pieces the fit is sharper.
  const F = fit(f, [...logTrials, sym(v)].sort(bySize), v) ?? fit(f, [...logTrials, ...trials].sort(bySize), v)
  if (!F || !S.agree(S.diff(F, v), f, v)) return null
  const terms = termsOf(F)
  const isLog = terms.length === 1 && S.coef(F)[1].k === 'f' && S.coef(F)[1].name === 'log'
  return {
    F,
    steps: [
      isLog
        ? step('Spot the derivative on top', 'The top is the derivative of the bottom (up to a number). That always integrates to a log.', `\\int \\frac{g'}{g}\\,d${v} = \\ln\\left|g\\right|`)
        : step('Work backwards', 'These pieces are what the product, quotient and chain rules leave behind. So build a trial answer from the same pieces, differentiate it, and choose the numbers that make it match.', `F(${v}) = ${tex(F)}`),
      step('Check that it fits', 'Its derivative is exactly the function in the question.', `\\frac{d}{d${v}}\\left[${tex(F)}\\right] = ${tex(f)}`),
    ],
  }
}

/** Take common factors out of every sum that is under a power or on the bottom. */
const factorBottoms = (x) => S.rewrite(x, (y) => {
  if (y.k !== '^' || y.b.k !== '+' || y.e.k !== 'n') return undefined
  const b = S.factorOut(y.b)
  return b.k === '*' ? spread(b, y.e) : undefined
})

/** 1 + g² on the bottom suggests arctan g; a root r suggests arctan(r/v). */
function arctanInside(a, v) {
  if (a.k !== '+') return null
  const k = a.a.find((t) => t.k === 'n')
  if (k && k.n > 0) {
    const rest = S.factorOut(sub(a, k))
    let ok = true
    const root = mul(...(rest.k === '*' ? rest.a : [rest]).map((x) => {
      if (x.k === 'n') return x.n > 0 ? S.sqrt(x) : ((ok = false), x)
      if (x.k === '^' && x.e.k === 'n' && S.nDiv(x.e, TWO).d === 1) return pow(x.b, S.nDiv(x.e, TWO))
      if (x.k === '^' && key(x.b) === 'e') return pow(E, mul(HALF, x.e))
      const p = S.toPoly(x, v)
      const fac = p && S.factorPoly(p)
      if (fac && isNum(fac.lead, 1) && fac.factors.every((q) => q.m % 2 === 0)) return mul(...fac.factors.map((q) => pow(S.fromPoly(q.p, v), num(q.m / 2))))
      ok = false
      return x
    }))
    if (ok) return div(root, S.sqrt(k))
  }
  // x² + bx + 1 is palindromic: try √(that / x)
  const p = S.toPoly(a, v)
  if (p && S.deg(p) === 2 && isNum(p[0], 1) && isNum(p[2], 1)) return mul(pow(a, HALF), pow(sym(v), num(-1, 2)))
  return null
}

/** The simplest combination of trial functions whose derivative is f, with fraction coefficients. */
function fit(f, trials, v) {
  let big = 0
  const visit = (x) => {
    if (x.k === '^' && x.e.k === 'n') big = Math.max(big, Math.abs(S.nVal(x.e)))
    S.kids(x).forEach(visit)
  }
  visit(f)
  const ds = trials.map((t) => S.diff(t, v))
  const rows = []
  const want = Math.min(trials.length + 12, 100)
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 700 && rows.length < want; i++) {
    const x = big > 30 ? 1 + ((random() - 0.5) * 6) / big : i % 3 ? 0.15 + 3 * random() : -3 + 9 * random()
    const y = S.evaluate(f, { [v]: x })
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) continue
    const row = ds.map((d) => S.evaluate(d, { [v]: x }))
    const w = 1 / Math.max(1e-3, Math.abs(y))
    rows.push([...row.map((t) => t * w), y * w])
  }
  if (rows.length < 12) return null
  const n = rows.length
  // Gram–Schmidt, taking the simplest functions first and stopping as soon as f is matched
  const basis = []
  let rest = rows.map((r) => r.at(-1))
  const size = Math.hypot(...rest)
  for (let j = 0; j < trials.length && basis.length < n - 6; j++) {
    let q = rows.map((r) => r[j])
    const norm = Math.hypot(...q)
    if (!Number.isFinite(norm) || norm < 1e-12) continue
    q = q.map((t) => t / norm)
    const r = []
    for (let pass = 0; pass < 2; pass++) {
      basis.forEach((b, i) => {
        const d = b.q.reduce((s, t, k) => s + t * q[k], 0)
        r[i] = (r[i] ?? 0) + d
        q = q.map((t, k) => t - d * b.q[k])
      })
    }
    const left = Math.hypot(...q)
    if (left < 1e-8) continue
    q = q.map((t) => t / left)
    const y = q.reduce((s, t, k) => s + t * rest[k], 0)
    rest = rest.map((t, k) => t - y * q[k])
    basis.push({ j, q, r, left, norm, y })
    if (Math.hypot(...rest) < 1e-9 * size) {
      const cs = []
      for (let i = basis.length - 1; i >= 0; i--) {
        let t = basis[i].y
        for (let k = i + 1; k < basis.length; k++) t -= (basis[k].r[i] ?? 0) * cs[k]
        cs[i] = t / basis[i].left
      }
      const out = []
      for (let i = 0; i < basis.length; i++) {
        const a = rational(cs[i] / basis[i].norm)
        if (!a) return null
        if (a.n) out.push(mul(a, trials[basis[i].j]))
      }
      return add(ZERO, ...out)
    }
  }
  return null
}

function rational(x) {
  if (Math.abs(x) < 1e-7) return ZERO
  for (let d = 1; d <= 5000; d++) {
    const n = Math.round(x * d)
    if (n && Math.abs(x * d - n) < 1e-7 * Math.max(1, Math.abs(n)) * Math.min(1, 40 / d)) return num(n, d)
  }
  return null
}

// ───────────── Neater answers ─────────────

/** The same antiderivative, up to a constant, in the form a person would write. */
export function neaten(F, v) {
  const once = (x) => S.rewrite(x, (y) => {
    if (y.k === 'f') {
      const a = once(y.a)
      // arctan(tan u) is u, give or take a constant
      if (y.name === 'atan' && a.k === 'f' && a.name === 'tan' && !has(S.diff(a.a, v), v)) return a.a
      if (y.name === 'log' && a.k === '*' && !has(a, v)) return add(...a.a.map((p) => fn('log', p)))
      if (y.name === 'log' && a.k === '^' && a.b.k === 'f' && a.b.name === 'sec') return mul(a.e, lnAbs(a.b))
      if (y.name === 'Ei' && a.k === 'f' && a.name === 'log') return fn('li', a.a)
      return fn(y.name, a)
    }
    if (y.k === '+') {
      const t = y.a.map(once)
      const square = t.find((p) => p.k === '^' && isNum(p.e, 2) && p.b.k === 'f' && p.b.name === 'tan')
      if (square && t.length === 2 && t.some((p) => isNum(p, 1))) return sq(fn('sec', square.b.a))
      return add(...t)
    }
    if (y.k !== '^') return undefined
    const [b, e] = [once(y.b), once(y.e)]
    if (b.k === 'f' && b.name === 'sec' && e.k === 'n' && e.n < 0) return pow(fn('cos', b.a), neg(e))
    if (b.k === '^' && b.b.k === 'f' && b.b.name === 'sec' && e.k === 'n' && e.n < 0 && S.isInt(e)) return pow(fn('cos', b.b.a), neg(mul(b.e, e)))
    // (√x)ᵖ = x^(p/2), since √x is never negative
    if (b.k === '^' && b.b.k === 's' && b.e.k === 'n' && b.e.d % 2 === 0) return pow(b.b, mul(b.e, e))
    if (key(b) === 'e' && /log/.test(key(e))) {
      const up = S.expand(e)
      return mul(...termsOf(up).map((t) => {
        const fs = t.k === '*' ? t.a : [t]
        const l = fs.find((p) => p.k === 'f' && p.name === 'log' && p.a.k !== '*')
        return l && has(l, v) ? pow(l.a.k === 'f' && l.a.name === 'abs' ? l.a.a : l.a, div(t, l)) : pow(E, t)
      }))
    }
    return pow(b, e)
  })
  const G = once(F)
  // Loose numbers belong to + C
  const terms = termsOf(G).flatMap((t) => (t.k === '*' && t.a.length === 2 && t.a[0].k === 'n' && t.a[1].k === '+' && t.a[1].a.some((p) => p.k === 'n') ? termsOf(S.expand(t)) : [t]))
  return add(ZERO, ...terms.filter((t) => has(t, v)))
}

// ───────────── Simplifying before starting ─────────────

/** A sum of sines and cosines as one product: csc x − sin x → cos²x / sin x. */
function trigSum(x, v) {
  const g = angles(x, v)
  if (!g) return null
  const a = mul(g, sym(v))
  for (const [own, other] of [['sin', 'cos'], ['cos', 'sin']]) {
    const r = safe(() => {
      const pairs = own === 'sin' ? [[R.letter, R.zero], [R.zero, R.one]] : [[R.zero, R.one], [R.letter, R.zero]]
      const [p, q] = trigPair(x, v, g, ...pairs, oneMinusU2)
      if (!R.isZero(q) || R.isZero(p)) return null
      const build = (poly) => {
        const { lead, factors } = S.factorPoly(poly)
        const m = (s) => factors.find((k) => S.same(S.fromPoly(k.p, 'u'), add(sym('u'), num(s))))?.m ?? 0
        const both = Math.min(m(1), m(-1))
        return mul(lead, pow(MINUS, num(both)), pow(fn(other, a), num(2 * both)), ...factors.map((k) => {
          const isOne = [1, -1].some((s) => S.same(S.fromPoly(k.p, 'u'), add(sym('u'), num(s))))
          return pow(S.subst(S.fromPoly(k.p, 'u'), 'u', fn(own, a)), num(k.m - (isOne ? both : 0)))
        }))
      }
      return div(build(p.p), build(p.q))
    })
    if (r && r.k !== '+') return r
  }
  return null
}

const safe = (f) => {
  try {
    return f()
  } catch {
    return null
  }
}

/** Other ways of writing f that may be easier: [{ f, title, why, where }]. */
export function forms(f, v) {
  const out = []
  const seen = new Set([key(f)])
  const offer = (g, title, why, where = []) => {
    if (g && !seen.has(key(g))) {
      seen.add(key(g))
      out.push({ f: g, title, why, where })
    }
  }
  // Is it really a constant?
  const ys = [0.31, 0.77, 1.21, 1.47, 2.2, 2.9, 4.3].map((t) => S.evaluate(f, { [v]: t })).filter(Number.isFinite)
  if (ys.length >= 3 && ys.every((y) => Math.abs(y - ys[0]) < 1e-9 * Math.max(1, Math.abs(ys[0])))) {
    const c = [ONE, E, PI, S.sqrt(TWO), S.sqrt(num(3))].map((k) => [k, rational(ys[0] / S.evaluate(k))]).find(([, q]) => q && q.d <= 60)
    if (c) offer(mul(c[1], c[0]), 'Simplify first', 'It looks complicated, but the identities cancel everything out. The function has the same value everywhere.')
  }
  // sin(A + B) with something unusual inside
  offer(safe(() => S.expand(S.rewrite(f, (x) => {
    if (x.k !== 'f' || !['sin', 'cos'].includes(x.name) || x.a.k !== '+') return undefined
    const [a, b] = [x.a.a[0], add(...x.a.a.slice(1))]
    const [sa, ca, sb, cb] = [fn('sin', a), fn('cos', a), fn('sin', b), fn('cos', b)]
    return x.name === 'sin' ? add(mul(sa, cb), mul(ca, sb)) : sub(mul(ca, cb), mul(sa, sb))
  }))), 'Use the angle sum formulas', 'Opening up the sum inside lets parts cancel.')
  // Double angles next to something that isn't a plain sine or cosine
  offer(safe(() => S.rewrite(f, (x) => {
    if (x.k !== 'f' || !['sin', 'cos'].includes(x.name) || x.a.k !== '*' || !S.same(x.a, mul(TWO, sym(v)))) return undefined
    const [s, k] = [fn('sin', sym(v)), fn('cos', sym(v))]
    return x.name === 'sin' ? mul(TWO, s, k) : sub(sq(k), sq(s))
  })), 'Use the double angle formula', 'This puts every angle in terms of the same variable.')
  // Logs of products and powers; f^g as an exponential
  const openLogs = (x) => S.rewrite(x, (y) => {
    if (y.k === 'f' && y.name === 'log') {
      const a = openLogs(y.a)
      if (a.k === '*') return add(...a.a.map((p) => openLogs(fn('log', p))))
      if (a.k === '^') return mul(a.e, openLogs(fn('log', a.b)))
    }
    if (y.k === '^' && has(y.e, v)) {
      const e = openLogs(y.e)
      const b = openLogs(y.b)
      return key(b) === 'e' ? pow(b, S.expand(e)) : pow(E, S.expand(mul(e, openLogs(fn('log', b)))))
    }
    return undefined
  })
  offer(safe(() => S.expand(openLogs(f))), 'Use the log rules', 'Split the logs of products, and write powers as exponentials.')
  // Trig sums inside roots, then even roots
  const where = []
  const positive = (x) => S.rewrite(x, (y) => {
    if (y.k === 'f' && y.name === 'abs') {
      where.push(positive(y.a))
      return positive(y.a)
    }
    if (y.k !== '^' || y.e.k !== 'n' || y.e.d === 1) return undefined
    let b = positive(y.b)
    if (b.k === '+') b = trigSum(b, v) ?? b
    return mul(...(b.k === '*' ? b.a : [b]).map((p) => {
      if (p.k === '^' && p.e.k === 'n') {
        if (p.e.n % 2 === 0) where.push(p.b)
        return pow(p.b, S.nMul(p.e, y.e))
      }
      return pow(p, y.e)
    }))
  })
  const g = safe(() => positive(f))
  if (g) {
    const unique = [...new Map(where.filter((w) => has(w, v)).map((w) => [key(w), w])).values()]
    offer(g, 'Simplify the root', unique.length ? `Use sin² + cos² = 1 under the root, then take the root. This assumes ${unique.map((w) => plain(w)).join(' and ')} is positive.` : 'Use the identities under the root, then take the root.', unique)
    if (/sin|cos/.test(key(g))) offer(safe(() => toSinCos(g)), 'Simplify the root', 'Write everything with sine and cosine.', unique)
  }
  // Numbers xⁿ inside a fraction such as (x²⁰²⁴ − 1)/(x⁵⁰⁶ − 1)
  offer(safe(() => geometric(f, v)), 'Divide first', 'Think of the smaller power as one letter. Then this is ordinary polynomial division.')
  return out
}

const plain = (x) => (x.k === 'f' ? `${x.name} ${x.a.k === 's' ? x.a.name : '(…)'}` : x.k === 's' ? x.name : 'the part that was squared')

function geometric(f, v) {
  let g = 0
  const gcd = (a, b) => (b ? gcd(b, a % b) : a)
  const visit = (x) => {
    if (x.k === '^' && x.b.k === 's' && x.b.name === v && S.isInt(x.e)) g = gcd(g, Math.abs(x.e.n))
    else if (x.k === 's' && x.name === v) g = 1
    else S.kids(x).forEach(visit)
  }
  visit(f)
  if (g < 2) return null
  const r = R.read(S.rewrite(f, (x) => (x.k === '^' && x.b.k === 's' && x.b.name === v ? pow(sym('u'), num(x.e.n / g)) : undefined)), 'u')
  return r && S.deg(r.q) === 0 ? S.subst(S.fromPoly(r.p, 'u'), 'u', pow(sym(v), num(g))) : null
}

// ───────────── Answers that need a named function ─────────────

const ABOUT = {
  erf: 'No everyday function has this derivative, so mathematicians gave the answer a name: erf, the error function used in statistics.',
  erfi: 'No everyday function has this derivative. The answer uses erfi, a close relative of the error function.',
  Si: 'No everyday function has this derivative, so the answer has its own name: Si, the sine integral.',
  Ci: 'No everyday function has this derivative, so the answer has its own name: Ci, the cosine integral.',
  Ei: 'No everyday function has this derivative, so the answer has its own name: Ei, the exponential integral.',
  li: 'No everyday function has this derivative, so the answer has its own name: li, the logarithmic integral used to count primes.',
  Fresnel: 'No everyday function has this derivative. S and C are the Fresnel integrals, first used to describe light.',
  Li2: 'No everyday function has this derivative. The answer uses Li₂, the dilogarithm.',
}
const DEFINED = {
  erf: '\\operatorname{erf}(z) = \\frac{2}{\\sqrt{\\pi}}\\int_0^z e^{-t^2}\\,dt', erfi: '\\operatorname{erfi}(z) = \\frac{2}{\\sqrt{\\pi}}\\int_0^z e^{t^2}\\,dt',
  Si: '\\operatorname{Si}(z) = \\int_0^z \\frac{\\sin t}{t}\\,dt', Ci: '\\operatorname{Ci}(z) = -\\int_z^{\\infty} \\frac{\\cos t}{t}\\,dt',
  Ei: '\\operatorname{Ei}(z) = \\int_{-\\infty}^z \\frac{e^t}{t}\\,dt', li: '\\operatorname{li}(z) = \\int_0^z \\frac{dt}{\\ln t}',
  Fresnel: 'S(z) = \\int_0^z \\sin\\frac{\\pi t^2}{2}\\,dt \\qquad C(z) = \\int_0^z \\cos\\frac{\\pi t^2}{2}\\,dt',
  Li2: '\\operatorname{Li}_2(z) = -\\int_0^z \\frac{\\ln(1-t)}{t}\\,dt',
}

export function namedFunction(f, v) {
  const x = sym(v)
  const out = (F, name) => ({ F, named: true, steps: [step('Use a named function', ABOUT[name], DEFINED[name], eq(f, v, F))] })
  if (f.k === '^' && key(f.b) === 'e') {
    const p = S.toPoly(f.e, v)
    if (p && S.deg(p) === 2) {
      const [c, b, a] = p
      const s = S.nVal(a) < 0
      const k = S.sqrt(s ? neg(a) : a)
      const F = mul(S.sqrt(PI), div(ONE, mul(TWO, k)), pow(E, sub(c, div(sq(b), mul(num(4), a)))), fn(s ? 'erf' : 'erfi', S.expand(add(mul(k, x), mul(s ? MINUS : ONE, div(b, mul(TWO, k)))))))
      return out(F, s ? 'erf' : 'erfi')
    }
  }
  if (f.k === 'f' && ['sin', 'cos'].includes(f.name)) {
    const p = S.toPoly(f.a, v)
    if (p && S.deg(p) === 2 && !p[1].n && !p[0].n && p[2].n > 0) {
      return out(mul(S.sqrt(PI), S.sqrt(div(ONE, mul(TWO, p[2]))), fn(f.name === 'sin' ? 'FresnelS' : 'FresnelC', mul(S.sqrt(mul(TWO, p[2])), pow(PI, num(-1, 2)), x))), 'Fresnel')
    }
  }
  if (f.k === '^' && isNum(f.e, -1) && f.b.k === 'f' && f.b.name === 'log' && S.same(f.b.a, x)) return out(fn('li', x), 'li')
  if (f.k !== '*' || f.a.length !== 2) return null
  // g(v)/v
  const over = f.a.find((y) => y.k === '^' && isNum(y.e, -1))
  if (!over) return null
  const g = f.a.find((y) => y !== over)
  if (S.same(over.b, x)) {
    const slope = (a) => {
      const [k, r] = S.coef(a)
      return S.same(r, x) ? k : null
    }
    if (g.k === 'f' && ['sin', 'cos'].includes(g.name) && slope(g.a)) return out(fn(g.name === 'sin' ? 'Si' : 'Ci', g.a), g.name === 'sin' ? 'Si' : 'Ci')
    if (g.k === '^' && key(g.b) === 'e' && slope(g.e)) return out(fn('Ei', g.e), 'Ei')
    if (g.k === 'f' && g.name === 'log') {
      const inside = g.a.k === 'f' && g.a.name === 'abs' ? g.a.a : g.a
      const p = S.toPoly(inside, v)
      if (p && S.deg(p) === 1 && isNum(p[0], 1)) return out(neg(fn('Li2', mul(neg(p[1]), x))), 'Li2')
    }
  }
  // vⁿ / ln v
  if (over.b.k === 'f' && over.b.name === 'log' && S.same(over.b.a, x)) {
    const n = g.k === 's' ? ONE : g.k === '^' && S.same(g.b, x) && g.e.k === 'n' ? g.e : null
    if (n && !isNum(n, -1)) return out(fn('Ei', mul(add(n, ONE), fn('log', x))), 'Ei')
  }
  return null
}

/** sin(v)/vⁿ and eᵛ/vⁿ: parts lowers the power until Si, Ci or Ei is left. */
export function lowerPower(f, v, c, attempt) {
  if (f.k !== '*') return null
  const down = f.a.find((y) => y.k === '^' && y.b.k === 's' && y.b.name === v && S.isInt(y.e) && y.e.n < -1)
  if (!down) return null
  const g = div(f, down)
  const inside = g.k === 'f' && ['sin', 'cos'].includes(g.name) ? g.a : g.k === '^' && key(g.b) === 'e' ? g.e : null
  if (!inside || has(S.diff(inside, v), v)) return null
  const n = add(down.e, ONE)
  const V = div(pow(sym(v), n), n)
  const rest = neg(mul(V, S.diff(g, v)))
  const r = attempt(rest, v, c)
  if (!r) return null
  const F = add(mul(g, V), r.F)
  return { F, steps: [step('Lower the power with parts', 'Integrate the power and differentiate the other part.', `${Int(f, v)} = ${tex(mul(g, V))} + ${Int(rest, v)}`), ...r.steps, step('Put it together', 'Add the parts.', eq(f, v, F))] }
}

/** vⁿ·e^(av²), and the same with sin or cos: parts, keeping one v with the exponential. */
export function bellPower(f, v, c, attempt) {
  if (f.k !== '*' || f.a.length !== 2) return null
  const p = f.a.find((y) => y.k === '^' && y.b.k === 's' && y.b.name === v && S.isInt(y.e) && y.e.n >= 2)
  if (!p) return null
  const g = div(f, p)
  const inside = g.k === '^' && key(g.b) === 'e' ? g.e : g.k === 'f' && ['sin', 'cos'].includes(g.name) ? g.a : null
  const q = inside && S.toPoly(inside, v)
  if (!q || S.deg(q) !== 2 || q[1].n) return null
  const u = pow(sym(v), num(p.e.n - 1))
  const k = div(ONE, mul(TWO, q[2]))
  const V = mul(k, g.k === '^' ? g : g.name === 'sin' ? neg(fn('cos', g.a)) : fn('sin', g.a))
  const rest = neg(mul(V, S.diff(u, v)))
  const r = attempt(rest, v, c)
  if (!r) return null
  const F = add(mul(u, V), r.F)
  return { F, steps: [step('Split off one factor', `Keep one ${v} with the second part, because then it can be integrated by substitution. Use parts on the rest.`, `u = ${tex(u)} \\qquad dv = ${tex(mul(sym(v), g))}\\,d${v}`, `${Int(f, v)} = ${tex(mul(u, V))} + ${Int(rest, v)}`), ...r.steps, step('Put it together', 'Add the parts.', eq(f, v, F))] }
}

/** sin² or cos² multiplied by something else: lower the power, then split. */
export function squaredWave(f, v, c, attempt) {
  if (f.k !== '*') return null
  const w = f.a.find((y) => y.k === '^' && isNum(y.e, 2) && y.b.k === 'f' && ['sin', 'cos'].includes(y.b.name))
  if (!w) return null
  const wave = fn('cos', S.expand(mul(TWO, w.b.a)))
  const g = S.expand(mul(div(f, w), HALF, w.b.name === 'sin' ? sub(ONE, wave) : add(ONE, wave)))
  const r = attempt(g, v, c)
  return r && { F: r.F, steps: [step('Use the half-angle formula', 'This replaces the square with a single cosine.', `${tex(w)} = \\frac{1 ${w.b.name === 'sin' ? '-' : '+'} ${tex(wave)}}{2}`, `${Int(f, v)} = ${Int(g, v)}`), ...r.steps] }
}
