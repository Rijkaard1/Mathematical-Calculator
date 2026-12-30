// Definite integrals with well-known values that don't come from an antiderivative.
// known(f, v, A, B) returns { exact | tex, value, title, why, lines } or null.
import * as S from './sym.js'

const { num, add, sub, mul, div, pow, neg, fn, isNum, key, has, ZERO, ONE, TWO, HALF, MINUS, PI, E, CATALAN, EULER } = S
const val = S.nVal
const sq = (x) => pow(x, TWO)
const termsOf = (x) => (x.k === '+' ? x.a : [x])
const factorsOf = (x) => (x.k === '*' ? x.a : [x])

/** Γ(q) for whole numbers and halves; otherwise left as Γ(q). */
export function gamma(q) {
  if (q.d === 1 && q.n > 0) {
    let r = ONE
    for (let i = 2; i < q.n; i++) r = mul(r, num(i))
    return r
  }
  if (q.d === 2) {
    if (q.n < 0) return div(gamma(S.nAdd(q, ONE)), q)
    let r = S.sqrt(PI)
    for (let i = 1; i < q.n; i += 2) r = mul(r, num(i, 2))
    return r
  }
  return val(q) > 1 ? mul(S.nAdd(q, MINUS), gamma(S.nAdd(q, MINUS))) : fn('Gamma', q)
}

/** Γ(p)Γ(q)/Γ(p + q), as simply as possible. */
function beta(p, q) {
  const whole = (x) => x.d === 1
  if (whole(q) && q.n < 60) {
    let r = ONE
    for (let i = 0; i < q.n; i++) r = mul(r, div(i ? num(i) : ONE, S.nAdd(p, num(i))))
    return r
  }
  if (whole(p)) return beta(q, p)
  const t = S.nAdd(p, q)
  if (whole(t)) {
    // Γ(p)Γ(1 − p) = π/sin πp
    let r = div(PI, fn('sin', mul(p, PI)))
    let up = S.nAdd(ONE, S.nMul(MINUS, p))
    for (let i = 1; i < t.n; i++, up = S.nAdd(up, ONE)) r = mul(r, div(up, num(i)))
    return r
  }
  return div(mul(gamma(p), gamma(q)), gamma(t))
}

const ZETA = { 2: () => div(sq(PI), num(6)), 4: () => div(pow(PI, num(4)), num(90)), 6: () => div(pow(PI, num(6)), num(945)) }
const zeta = (n) => (ZETA[n] ? ZETA[n]() : fn('zeta', num(n)))

/** f = c·vˢ·(the rest) */
function split(f, v) {
  let c = ONE
  let s = ZERO
  const rest = []
  for (const x of factorsOf(f)) {
    if (!has(x, v)) c = mul(c, x)
    else if (x.k === 's') s = S.nAdd(s, ONE)
    else if (x.k === '^' && x.b.k === 's' && x.b.name === v && x.e.k === 'n') s = S.nAdd(s, x.e)
    else rest.push(x)
  }
  return { c, s, rest }
}

/** x = k·vᵖ with k free of v → { k, p } */
function monomial(x, v) {
  const { c, s, rest } = split(x, v)
  return rest.length || !s.n ? null : { k: c, p: s }
}

/** x = A + B·vⁿ */
function binomial(x, v) {
  if (x.k !== '+') return null
  const still = x.a.filter((t) => !has(t, v))
  const moving = x.a.filter((t) => has(t, v))
  const m = moving.length === 1 && monomial(moving[0], v)
  return m && still.length ? { a: add(...still), b: m.k, n: m.p } : null
}

const positive = (x) => S.evaluate(x) > 0

/** A product of plain sines and cosines as a sum Σ c·sin(kv) + Σ c·cos(kv) + constant. */
export function waves(x, v) {
  let list = [{ c: ONE, k: ZERO, t: 'cos' }]
  const slope = (a) => {
    const m = monomial(a, v)
    return m && isNum(m.p, 1) && m.k.k === 'n' ? m.k : null
  }
  const one = (y) => {
    if (!has(y, v)) return [{ c: y, k: ZERO, t: 'cos' }]
    if (y.k === '+') {
      const parts = y.a.map(one)
      return parts.includes(null) ? null : parts.flat()
    }
    if (y.k === '*') return y.a.map(one).reduce((p, q) => p && q && times(p, q))
    if (y.k === 'f' && ['sin', 'cos'].includes(y.name)) {
      const k = slope(y.a)
      return k && [{ c: ONE, k, t: y.name }]
    }
    if (y.k === '^' && S.isInt(y.e) && y.e.n > 0 && y.e.n <= 8) {
      const b = one(y.b)
      let r = b && [{ c: ONE, k: ZERO, t: 'cos' }]
      for (let i = 0; r && i < y.e.n; i++) r = times(r, b)
      return r
    }
    return null
  }
  const times = (p, q) => p.flatMap((a) => q.flatMap((b) => {
    const c = mul(a.c, b.c, HALF)
    const [plus, minus] = [S.nAdd(a.k, b.k), S.nAdd(a.k, S.nMul(MINUS, b.k))]
    if (a.t === 'cos' && b.t === 'cos') return [{ c, k: plus, t: 'cos' }, { c, k: minus, t: 'cos' }]
    if (a.t === 'sin' && b.t === 'sin') return [{ c, k: minus, t: 'cos' }, { c: neg(c), k: plus, t: 'cos' }]
    if (a.t === 'sin') return [{ c, k: plus, t: 'sin' }, { c, k: minus, t: 'sin' }]
    return [{ c, k: plus, t: 'sin' }, { c: neg(c), k: minus, t: 'sin' }]
  }))
  const r = one(x)
  if (!r) return null
  // Fold negative angles in, and gather equal ones
  const m = new Map()
  for (const { c, k, t } of times(list, r)) {
    const down = k.n < 0
    const kk = down ? S.nMul(MINUS, k) : k
    if (t === 'sin' && !kk.n) continue
    const id = `${t}${key(kk)}`
    const cc = down && t === 'sin' ? neg(c) : c
    m.set(id, { c: m.has(id) ? add(m.get(id).c, cc) : cc, k: kk, t })
  }
  list = [...m.values()].filter((w) => !isNum(w.c, 0))
  return list
}

const total = (list) => add(ZERO, ...list)
const answer = (exact, title, why, ...lines) => ({ exact, title, why, lines })

// ───────────── From 0 to ∞ ─────────────

function halfLine(f, v) {
  const x = S.sym(v)
  const { c, s, rest } = split(f, v)
  const only = rest.length === 1 ? rest[0] : null
  const expo = (y) => (y.k === '^' && key(y.b) === 'e' ? y.e : null)

  // vˢ e^(−kvᵖ)
  if (only && expo(only)) {
    const m = monomial(expo(only), v)
    if (m && !positive(m.k) && val(m.p) > 0 && val(s) > -1) {
      const q = S.nDiv(S.nAdd(s, ONE), m.p)
      return answer(mul(c, div(gamma(q), mul(m.p, pow(neg(m.k), q)))), 'Use the gamma function', 'A power times a dying exponential is a gamma function. Γ(n) = (n − 1)! for whole numbers, and Γ(½) = √π.', '\\int_0^\\infty x^{s} e^{-kx^{p}}\\,dx = \\frac{1}{p\\,k^{q}}\\,\\Gamma(q), \\quad q = \\frac{s+1}{p}', `s = ${S.tex(s)} \\qquad k = ${S.tex(neg(m.k))} \\qquad p = ${S.tex(m.p)} \\qquad q = ${S.tex(q)}`)
    }
    // e^(−av² − b/v²)
    const ts = termsOf(expo(only)).map((t) => monomial(t, v))
    if (!s.n && ts.length === 2 && ts.every((t) => t && !positive(t.k))) {
      const up = ts.find((t) => isNum(t.p, 2))
      const down = ts.find((t) => isNum(t.p, -2))
      if (up && down) {
        const [a, b] = [neg(up.k), neg(down.k)]
        return answer(mul(c, HALF, S.sqrt(div(PI, a)), pow(E, mul(num(-2), S.sqrt(mul(a, b))))), 'Use Glasser’s trick', 'Complete the square: the exponent is −(√a x − √b/x)² − 2√(ab). The change of variable u = √a x − √b/x leaves a plain bell curve.', '\\int_0^\\infty e^{-ax^2 - b/x^2}\\,dx = \\frac12\\sqrt{\\frac{\\pi}{a}}\\,e^{-2\\sqrt{ab}}')
      }
    }
  }

  // vˢ/(A + Bvⁿ)ʳ
  if (only && only.k === '^' && only.e.k === 'n' && only.e.n < 0) {
    const m = binomial(only.b, v)
    if (m && positive(m.a) && positive(m.b)) {
      const { a, b, n } = val(m.n) > 0 ? m : {}
      const r = S.nMul(MINUS, only.e)
      const q = n && S.nDiv(S.nAdd(s, ONE), n)
      if (n && val(q) > 0 && val(q) < val(r)) {
        return answer(mul(c, div(ONE, n), pow(a, S.nMul(MINUS, r)), pow(div(a, b), q), beta(q, S.nAdd(r, S.nMul(MINUS, q)))), 'Use the beta function', isNum(r, 1) ? 'Substituting t = 1/(1 + xⁿ) turns this into a beta function, and Γ(q)Γ(1 − q) = π/sin(πq) finishes it.' : 'Substituting t = 1/(1 + xⁿ) turns this into a beta function.', isNum(r, 1) ? '\\int_0^\\infty \\frac{x^{s}}{1+x^{n}}\\,dx = \\frac{\\pi}{n\\sin(\\pi q)}, \\quad q = \\frac{s+1}{n}' : '\\int_0^\\infty \\frac{x^{s}}{(1+x^{n})^{r}}\\,dx = \\frac{1}{n}\\,\\frac{\\Gamma(q)\\,\\Gamma(r-q)}{\\Gamma(r)}, \\quad q = \\frac{s+1}{n}', `s = ${S.tex(s)} \\qquad n = ${S.tex(n)}${isNum(r, 1) ? '' : ` \\qquad r = ${S.tex(r)}`} \\qquad q = ${S.tex(q)}`)
      }
    }
    // vˢ/(e^(kv) ∓ 1)
    if (isNum(only.e, -1) && only.b.k === '+' && only.b.a.length === 2 && S.isInt(s) && s.n >= 1) {
      const one = only.b.a.find((t) => isNum(t, 1) || isNum(t, -1))
      const ex = only.b.a.find((t) => t !== one)
      const k = one && expo(ex) && monomial(expo(ex), v)
      if (k && isNum(k.p, 1) && positive(k.k)) {
        const bose = one.n < 0
        const n = s.n + 1
        const z = bose ? zeta(n) : mul(sub(ONE, pow(TWO, num(-s.n))), zeta(n))
        return answer(mul(c, gamma(num(n)), z, pow(k.k, num(-n))), bose ? 'Use the zeta function' : 'Use the zeta function with alternating signs', `Write the fraction as a geometric series in e⁻ˣ and integrate each term. The result is ${s.n === 1 ? '' : 'a factorial times '}the sum 1 ${bose ? '+' : '−'} 1/2ⁿ + 1/3ⁿ ${bose ? '+' : '−'} …, which Euler worked out for even n.`, bose ? '\\int_0^\\infty \\frac{x^{s}}{e^{x}-1}\\,dx = \\Gamma(s+1)\\,\\zeta(s+1)' : '\\int_0^\\infty \\frac{x^{s}}{e^{x}+1}\\,dx = \\left(1-2^{-s}\\right)\\Gamma(s+1)\\,\\zeta(s+1)', `s = ${s.n} \\qquad \\zeta(${n}) = ${S.tex(zeta(n))}`)
      }
    }
  }

  // Frullani: Σ cᵢ g(kᵢv) / v with the constants adding to 0
  const top = S.expand(mul(f, x))
  if (top.k === '+') {
    const parts = top.a.map((t) => {
      const [k, r] = S.coef(t)
      const e = expo(r) && monomial(expo(r), v)
      if (e && isNum(e.p, 1) && !positive(e.k)) return { k, a: neg(e.k), g: 'e' }
      const m = r.k === 'f' && ['cos', 'atan'].includes(r.name) && monomial(r.a, v)
      return m && isNum(m.p, 1) && positive(m.k) ? { k, a: m.k, g: r.name } : null
    })
    if (!parts.includes(null) && parts.every((p) => p.g === parts[0].g) && isNum(total(parts.map((p) => p.k)), 0)) {
      const logs = total(parts.map((p) => mul(p.k, fn('log', p.a))))
      const jump = parts[0].g === 'atan' ? mul(HALF, PI) : MINUS
      return answer(mul(jump, logs), 'Use Frullani’s integral', 'The same function appears at two different speeds, divided by x. Only its values at 0 and ∞ matter.', '\\int_0^\\infty \\frac{g(ax)-g(bx)}{x}\\,dx = \\left(g(\\infty)-g(0)\\right)\\ln\\frac{a}{b}', parts[0].g === 'atan' ? 'g(\\infty) = \\frac{\\pi}{2} \\qquad g(0) = 0' : parts[0].g === 'cos' ? 'g(0) = 1 \\qquad \\text{(the average of cos far out is 0)}' : 'g(\\infty) = 0 \\qquad g(0) = 1')
    }
  }

  // Waves over v or v²
  for (const n of [1, 2]) {
    const w = waves(S.expand(mul(f, pow(x, num(n)))), v)
    if (!w || !w.some((t) => t.k.n)) continue
    if (n === 1 && w.every((t) => t.t === 'sin')) {
      return answer(mul(HALF, PI, total(w.map((t) => t.c))), 'Use the Dirichlet integral', w.length > 1 ? 'Turn the product into separate waves. Each one gives π/2, whatever its speed.' : 'This famous integral is π/2 whatever the speed of the wave.', '\\int_0^\\infty \\frac{\\sin kx}{x}\\,dx = \\frac{\\pi}{2} \\quad (k > 0)', ...(w.length > 1 ? [`${S.tex(mul(f, x))} = ${S.tex(total(w.map((t) => mul(t.c, fn('sin', mul(t.k, x))))))}`] : []))
    }
    if (n === 2 && w.every((t) => t.t === 'cos') && isNum(total(w.map((t) => t.c)), 0)) {
      return answer(mul(num(-1, 2), PI, total(w.map((t) => mul(t.c, t.k)))), 'Use parts, then the Dirichlet integral', 'Write the top with plain cosines. Integration by parts turns each cos(kx)/x² into k sin(kx)/x, which gives kπ/2.', '\\int_0^\\infty \\frac{1-\\cos kx}{x^2}\\,dx = \\frac{\\pi k}{2}', `${S.tex(mul(f, sq(x)))} = ${S.tex(total(w.map((t) => mul(t.c, t.k.n ? fn('cos', mul(t.k, x)) : ONE))))}`)
    }
  }

  // e^(−kv) sin(pv)/v
  const wave = rest.find((y) => y.k === 'f' && ['sin', 'cos'].includes(y.name))
  const others = rest.filter((y) => y !== wave)
  if (wave && rest.length === 2 && expo(others[0])) {
    const m = monomial(expo(others[0]), v)
    const p = monomial(wave.a, v)
    if (m && p && !positive(m.k) && isNum(p.p, 1)) {
      if (isNum(m.p, 1) && isNum(s, -1) && wave.name === 'sin') return answer(mul(c, fn('atan', div(p.k, neg(m.k)))), 'Differentiate under the integral', 'Let the speed of the decay vary and differentiate with respect to it: the 1/x disappears and an ordinary integral is left. Integrate back to get an arctan.', '\\int_0^\\infty e^{-ax}\\,\\frac{\\sin bx}{x}\\,dx = \\arctan\\frac{b}{a}')
      if (isNum(m.p, 2) && !s.n && wave.name === 'cos') return answer(mul(c, HALF, S.sqrt(div(PI, neg(m.k))), pow(E, div(sq(p.k), mul(num(4), m.k)))), 'Differentiate under the integral', 'Call the answer I(b). Differentiating with respect to b and using parts gives I′ = −(b/2a) I, so I is itself a bell curve.', '\\int_0^\\infty e^{-ax^2}\\cos bx\\,dx = \\frac12\\sqrt{\\frac{\\pi}{a}}\\,e^{-b^2/4a}')
    }
  }

  // vˢ sin(kvⁿ)
  if (wave && rest.length === 1) {
    const m = monomial(wave.a, v)
    if (m && positive(m.k) && val(m.p) > 0) {
      const q = S.nDiv(S.nAdd(s, ONE), m.p)
      if (val(q) > 0 && val(q) < 1) return answer(mul(c, div(gamma(q), mul(m.p, pow(m.k, q))), fn(wave.name, mul(HALF, q, PI))), 'Use the gamma function with a wave', 'Rotating the path of integration in the complex plane turns the wave into a dying exponential, which gives a gamma function.', `\\int_0^\\infty x^{s}\\${wave.name}\\left(kx^{n}\\right)dx = \\frac{\\Gamma(q)}{n\\,k^{q}}\\,\\${wave.name}\\frac{\\pi q}{2}, \\quad q = \\frac{s+1}{n}`, `s = ${S.tex(s)} \\qquad n = ${S.tex(m.p)} \\qquad q = ${S.tex(q)}`)
    }
  }

  // Waves over v² + a²
  if (wave && rest.length === 2 && others[0].k === '^' && isNum(others[0].e, -1)) {
    const m = binomial(others[0].b, v)
    const p = monomial(wave.a, v)
    if (m && p && isNum(p.p, 1) && isNum(m.n, 2) && positive(m.a) && positive(m.b)) {
      const a = S.sqrt(div(m.a, m.b))
      const k = div(c, m.b)
      const dying = pow(E, neg(mul(a, p.k)))
      const why = 'This needs contour integration, or solving the differential equation that the integral satisfies as the speed of the wave changes.'
      if (wave.name === 'cos' && !s.n) return answer(mul(k, div(PI, mul(TWO, a)), dying), 'Use Laplace’s integral', why, '\\int_0^\\infty \\frac{\\cos mx}{x^2+a^2}\\,dx = \\frac{\\pi}{2a}\\,e^{-ma}')
      if (wave.name === 'sin' && isNum(s, 1)) return answer(mul(k, HALF, PI, dying), 'Use Laplace’s integral', why, '\\int_0^\\infty \\frac{x\\sin mx}{x^2+a^2}\\,dx = \\frac{\\pi}{2}\\,e^{-ma}')
      if (wave.name === 'sin' && isNum(s, -1)) return answer(mul(k, div(PI, mul(TWO, sq(a))), sub(ONE, dying)), 'Split it, then use Laplace’s integral', 'Partial fractions give a sin(mx)/x part, worth π/2, and a part of Laplace’s kind.', '\\int_0^\\infty \\frac{\\sin mx}{x\\left(x^2+a^2\\right)}\\,dx = \\frac{\\pi}{2a^2}\\left(1-e^{-ma}\\right)')
    }
  }

  // Logs with a dying exponential: derivatives of the gamma function
  const log = rest.find((y) => (y.k === 'f' && y.name === 'log' && S.same(y.a, x)) || (y.k === '^' && isNum(y.e, 2) && y.b.k === 'f' && y.b.name === 'log' && S.same(y.b.a, x)))
  if (log && rest.length === 2) {
    const other = rest.find((y) => y !== log)
    const m = expo(other) && monomial(expo(other), v)
    if (m && !positive(m.k) && val(m.p) > 0 && val(s) > -1) {
      const q = S.nDiv(S.nAdd(s, ONE), m.p)
      if (q.n > 0 && q.d <= 2 && val(q) < 12) {
        let psi = q.d === 1 ? neg(EULER) : sub(neg(EULER), mul(TWO, fn('log', TWO)))
        let more = q.d === 1 ? div(sq(PI), num(6)) : div(sq(PI), TWO)
        for (let t = q.d === 1 ? ONE : HALF; val(t) < val(q); t = S.nAdd(t, ONE)) {
          psi = add(psi, S.nDiv(ONE, t))
          more = sub(more, S.nDiv(ONE, S.nMul(t, t)))
        }
        const shift = sub(psi, fn('log', neg(m.k)))
        const base = div(gamma(q), mul(m.p, pow(neg(m.k), q)))
        const squared = log.k === '^'
        return answer(mul(c, base, pow(m.p, num(squared ? -2 : -1)), squared ? S.expand(add(sq(shift), more)) : shift), 'Differentiate the gamma function', `Differentiating Γ(q) with respect to q brings down a factor ln x${squared ? ' each time, so do it twice' : ''}. Its slope at whole numbers and halves involves Euler’s constant γ ≈ 0.5772.`, `\\int_0^\\infty x^{q-1}e^{-x}\\ln${squared ? '^2' : ''} x\\,dx = \\Gamma${squared ? "''" : "'"}(q)`, "\\Gamma'(1) = -\\gamma \\qquad \\Gamma'\\!\\left(\\tfrac12\\right) = -\\sqrt{\\pi}\\,(\\gamma + 2\\ln 2)")
      }
    }
    const b = other.k === '^' && isNum(other.e, -1) && log.k === 'f' && binomial(other.b, v)
    if (b && !s.n && isNum(b.n, 2) && positive(b.a) && positive(b.b)) {
      return answer(mul(c, div(PI, mul(TWO, S.sqrt(mul(b.a, b.b)))), HALF, fn('log', div(b.a, b.b))), 'Turn it inside out', 'Substitute x → a²/x. The integral comes back with its log reversed, which leaves only the ln a part.', '\\int_0^\\infty \\frac{\\ln x}{x^2+a^2}\\,dx = \\frac{\\pi\\ln a}{2a}')
    }
  }

  // v/cosh(kv)
  if (only && isNum(s, 1) && only.k === '^' && isNum(only.e, -1) && only.b.k === 'f' && only.b.name === 'cosh') {
    const m = monomial(only.b.a, v)
    if (m && isNum(m.p, 1)) return catalan(mul(c, TWO, pow(m.k, num(-2))), 'Write 1/cosh as a series in e⁻ˣ and integrate each term. The sum is twice Catalan’s constant.', '\\int_0^\\infty \\frac{x}{\\cosh x}\\,dx = 2G')
  }
  return null
}

const catalan = (k, why, line) => ({ ...answer(mul(k, CATALAN), 'Use Catalan’s constant', `${why} No simpler form for G is known.`, line, 'G = 1 - \\frac{1}{3^2} + \\frac{1}{5^2} - \\frac{1}{7^2} + \\cdots \\approx 0.9159655942') })

// ───────────── From 0 to 1 ─────────────

function unit(f, v) {
  const x = S.sym(v)
  const { c, s, rest } = split(f, v)
  const only = rest.length === 1 ? rest[0] : null
  const log = fn('log', x)

  // vˢ(A − Bvⁿ)ʳ with A = B
  if (only && only.k === '^' && only.e.k === 'n') {
    const m = binomial(only.b, v)
    if (m && isNum(add(m.a, m.b), 0) && positive(m.a) && val(m.n) > 0 && val(only.e) > -1 && val(s) > -1) {
      const p = S.nDiv(S.nAdd(s, ONE), m.n)
      return { ...answer(mul(c, pow(m.a, only.e), div(ONE, m.n), beta(p, S.nAdd(only.e, ONE))), 'Use the beta function', 'Substituting t = xⁿ gives powers of t and 1 − t, which is a beta function.', '\\int_0^1 x^{s}\\left(1-x^{n}\\right)^{r}dx = \\frac{1}{n}\\,\\frac{\\Gamma(p)\\,\\Gamma(r+1)}{\\Gamma(p+r+1)}, \\quad p = \\frac{s+1}{n}'), soft: true }
    }
  }
  // Σ cᵢ v^(pᵢ) / ln v
  const top = S.expand(mul(f, log))
  if (top.k === '+') {
    const ms = top.a.map((t) => (has(t, v) ? monomial(t, v) : { k: t, p: ZERO }))
    if (!ms.includes(null) && isNum(total(ms.map((m) => m.k)), 0) && ms.every((m) => val(m.p) > -1)) {
      return answer(total(ms.map((m) => mul(m.k, fn('log', S.nAdd(m.p, ONE))))), 'Differentiate under the integral', 'Let the power be a letter p. Differentiating with respect to p brings down ln x, which cancels the one on the bottom and leaves ∫ xᵖ dx = 1/(p + 1). Integrate back to get a log.', '\\int_0^1 \\frac{x^{p}-1}{\\ln x}\\,dx = \\ln(p+1)')
    }
  }
  const inner = only && only.k === 'f' && only.name === 'log' && !s.n ? only.a : null
  if (inner && inner.k === 'f' && inner.name === 'log' && S.agree(inner.a, div(ONE, x), v, [x])) {
    return answer(mul(c, neg(EULER)), 'Substitute, then differentiate the gamma function', 'Let t = ln(1/x), so x = e⁻ᵗ. The integral becomes ∫ e⁻ᵗ ln t dt from 0 to ∞, which is Γ′(1).', "\\int_0^\\infty e^{-t}\\ln t\\,dt = \\Gamma'(1) = -\\gamma")
  }
  const square = div(ONE, add(sq(x), ONE))
  const list = [
    [add(div(ONE, log), div(ONE, sub(ONE, x))), () => answer(EULER, 'Recognise Euler’s constant', 'Substitute x = e⁻ᵗ. This is one of the standard integrals for γ, the gap between the harmonic series and the logarithm.', '\\gamma = \\lim_{n\\to\\infty}\\left(1 + \\frac12 + \\cdots + \\frac1n - \\ln n\\right) \\approx 0.5772156649')],
    [mul(log, fn('log', sub(ONE, x))), () => answer(sub(TWO, div(sq(PI), num(6))), 'Use a series', 'Write ln(1 − x) as −(x + x²/2 + x³/3 + …) and integrate each term with ln x. Partial fractions split the sum into 2 and Euler’s π²/6.', '\\int_0^1 \\ln x\\,\\ln(1-x)\\,dx = \\sum_{n\\ge1}\\frac{1}{n(n+1)^2} = 2 - \\frac{\\pi^2}{6}')],
    [mul(log, square), () => catalan(MINUS, 'Write 1/(1 + x²) as the series 1 − x² + x⁴ − … and integrate each term with ln x.', '\\int_0^1 \\frac{\\ln x}{1+x^2}\\,dx = -G')],
    [div(fn('atan', x), x), () => catalan(ONE, 'Write arctan x as the series x − x³/3 + x⁵/5 − …, divide by x and integrate each term.', '\\int_0^1 \\frac{\\arctan x}{x}\\,dx = G')],
    [div(fn('acos', x), S.sqrt(add(ONE, sq(x)))), () => catalan(ONE, 'This is one of the standard integrals for Catalan’s constant.', '\\int_0^1 \\frac{\\arccos x}{\\sqrt{1+x^2}}\\,dx = G')],
  ]
  return scaled(f, v, list, 0.37)
}

/** Compare f with a list of known functions, allowing a constant multiple. */
function scaled(f, v, list, at) {
  for (const [g, make] of list) {
    const r = S.evaluate(f, { [v]: at }) / S.evaluate(g, { [v]: at })
    if (!Number.isFinite(r) || !r) continue
    let k = null
    for (let d = 1; d <= 24 && !k; d++) if (Math.abs(r * d - Math.round(r * d)) < 1e-10 && Math.round(r * d)) k = num(Math.round(r * d), d)
    if (!k) continue
    const ok = [0.11, 0.23, 0.41, 0.58, 0.71].every((t) => {
      const [p, q] = [S.evaluate(f, { [v]: t }), S.evaluate(mul(k, g), { [v]: t })]
      return Math.abs(p - q) < 1e-9 * Math.max(1, Math.abs(q))
    })
    if (ok) {
      const a = make()
      return { ...a, exact: mul(k, a.exact) }
    }
  }
  return null
}

// ───────────── Quarter, half and full turns ─────────────

function quarter(f, v) {
  const x = S.sym(v)
  const [s, k] = [fn('sin', x), fn('cos', x)]
  const list = [
    [fn('log', s), () => answer(mul(num(-1, 2), PI, fn('log', TWO)), 'Add it to its mirror image', 'Swapping x for π/2 − x changes sin to cos, so twice the integral is ∫ ln(sin x cos x) = ∫ ln(sin 2x) − ln 2. The ln(sin 2x) part is the same integral again, so it cancels.', '2I = \\int_0^{\\pi/2}\\ln\\frac{\\sin 2x}{2}\\,dx = I - \\frac{\\pi}{2}\\ln 2')],
    [fn('log', k), () => answer(mul(num(-1, 2), PI, fn('log', TWO)), 'Use the mirror image', 'Swapping x for π/2 − x turns this into the famous integral of ln(sin x).', '\\int_0^{\\pi/2}\\ln(\\cos x)\\,dx = \\int_0^{\\pi/2}\\ln(\\sin x)\\,dx = -\\frac{\\pi}{2}\\ln 2')],
    [div(x, s), () => catalan(TWO, 'Substituting u = tan(x/2) turns this into the integral of arctan(u)/u from 0 to 1.', '\\int_0^{\\pi/2}\\frac{x}{\\sin x}\\,dx = 2G')],
    [mul(x, div(k, s)), () => answer(mul(HALF, PI, fn('log', TWO)), 'Use parts', 'cot x is the derivative of ln(sin x), so parts leaves −∫ ln(sin x) dx, which is a famous integral.', '\\int_0^{\\pi/2} x\\cot x\\,dx = -\\int_0^{\\pi/2}\\ln(\\sin x)\\,dx = \\frac{\\pi}{2}\\ln 2')],
  ]
  return scaled(f, v, list, 0.37) ?? wallis(f, v, 1)
}

/** sinᵐ cosⁿ over a number of quarter turns. */
function wallis(f, v, turns) {
  let c = ONE
  const p = { sin: ZERO, cos: ZERO }
  for (const y of factorsOf(f)) {
    if (!has(y, v)) {
      c = mul(c, y)
      continue
    }
    const [b, e] = y.k === '^' ? [y.b, y.e] : [y, ONE]
    if (b.k !== 'f' || !(b.name in p) || !S.same(b.a, S.sym(v)) || e.k !== 'n') return null
    p[b.name] = S.nAdd(p[b.name], e)
  }
  const [m, n] = [p.sin, p.cos]
  if (val(m) <= -1 || val(n) <= -1) return null
  if (turns > 1 && ![m, n].every((q) => S.isInt(q) && q.n % 2 === 0)) return null
  const [a, b] = [m, n].map((q) => S.nDiv(S.nAdd(q, ONE), TWO))
  const line = '\\int_0^{\\pi/2}\\sin^{m}x\\,\\cos^{n}x\\,dx = \\frac{\\Gamma\\!\\left(\\frac{m+1}{2}\\right)\\Gamma\\!\\left(\\frac{n+1}{2}\\right)}{2\\,\\Gamma\\!\\left(\\frac{m+n}{2}+1\\right)}'
  const why = `Parts, used over and over, gives Wallis’s formula.${turns > 1 ? ` The powers are even, so every quarter turn has the same area. There are ${turns}.` : ''}`
  try {
    return { ...answer(mul(c, num(turns), HALF, beta(a, b)), 'Use Wallis’s formula', why, line), soft: turns === 1 }
  } catch {
    // Too big to write out: leave it as a binomial coefficient
    if (m.n && n.n) return null
    const N = m.n || n.n
    if (N % 2 || !isNum(c, 1)) return null
    let value = (turns * Math.PI) / 2
    for (let i = 1; i <= N / 2; i++) value *= (2 * i - 1) / (2 * i)
    const two = N - (turns === 4 ? 1 : turns === 2 ? 0 : -1)
    return { tex: `\\frac{\\pi}{2^{${two}}}\\binom{${N}}{${N / 2}}`, value, title: 'Use Wallis’s formula', why, lines: [line] }
  }
}

/** ln(A + B cos v) and v sin v/(A + B cos v) from 0 to π. */
function half(f, v) {
  const x = S.sym(v)
  const { c, s, rest } = split(f, v)
  const linear = (y) => {
    if (y.k !== '+' || y.a.length !== 2) return null
    const a = y.a.find((t) => !has(t, v))
    const w = y.a.find((t) => has(t, v))
    if (!a || !w) return null
    const [b, r] = S.coef(w)
    return S.same(r, fn('cos', x)) && S.evaluate(a) > Math.abs(val(b)) ? { a, b } : null
  }
  const sine = scaled(f, v, [[fn('log', fn('sin', x)), () => answer(mul(num(-1), PI, fn('log', TWO)), 'Use a famous integral', 'The graph is symmetric about π/2, so this is twice the integral from 0 to π/2, which is −(π/2) ln 2.', '\\int_0^{\\pi}\\ln(\\sin x)\\,dx = -\\pi\\ln 2')]], 0.37)
  if (sine) return sine
  const mean = ({ a, b }) => mul(PI, fn('log', S.tidy(div(add(a, S.sqrt(S.expand(sub(sq(a), sq(b))))), TWO))))
  const line = '\\int_0^{\\pi}\\ln(a+b\\cos x)\\,dx = \\pi\\ln\\frac{a+\\sqrt{a^2-b^2}}{2}'
  if (rest.length === 1 && rest[0].k === 'f' && rest[0].name === 'log' && !s.n) {
    const m = linear(rest[0].a)
    if (m) return answer(mul(c, mean(m)), 'Differentiate under the integral', 'Differentiate with respect to a. That leaves ∫ dx/(a + b cos x) = π/√(a² − b²). Integrate back to get a log.', line)
  }
  const bottom = rest.find((y) => y.k === '^' && isNum(y.e, -1) && linear(y.b))
  if (bottom && rest.length === 2 && isNum(s, 1) && rest.some((y) => S.same(y, fn('sin', x)))) {
    const m = linear(bottom.b)
    return answer(mul(c, neg(div(sub(mul(PI, fn('log', S.tidy(sub(m.a, m.b)))), mean(m)), m.b))), 'Use parts', 'sin x over a + b cos x is the derivative of a log, so parts leaves the integral of ln(a + b cos x), which has a known value.', line)
  }
  return wallis(f, v, 2)
}

function full(f, v) {
  const x = S.sym(v)
  const g = mul(pow(E, fn('cos', x)), fn('cos', fn('sin', x)))
  const r = scaled(f, v, [[g, () => answer(mul(TWO, PI), 'Take the average round a circle', 'e^(cos x) cos(sin x) is the real part of e^z on the circle |z| = 1. The average of such a function round a circle is its value at the centre, e⁰ = 1.', '\\frac{1}{2\\pi}\\int_0^{2\\pi} e^{\\cos x}\\cos(\\sin x)\\,dx = 1')]], 0.37)
  return r ?? wallis(f, v, 4)
}

export function known(f, v, A, B) {
  const near = (p, q) => Math.abs(p - q) < 1e-12
  const go = (g) => {
    try {
      return g(f, v)
    } catch {
      return null
    }
  }
  if (near(A.n, 0) && B.n === Infinity) return go(halfLine)
  if (A.n === -Infinity && B.n === Infinity) {
    // Even functions: twice the right-hand half
    const even = [0.3, 0.9, 1.7, 2.6].every((t) => Math.abs(S.evaluate(f, { [v]: t }) - S.evaluate(f, { [v]: -t })) < 1e-10)
    const r = even && go(halfLine)
    return r ? { ...r, exact: mul(TWO, r.exact), why: `The function is the same on both sides of 0, so work out the right half and double it. ${r.why}` } : null
  }
  if (near(A.n, 0) && near(B.n, 1)) return go(unit)
  if (near(A.n, 1) && B.n === Infinity) {
    const x = S.sym(v)
    return go(() => scaled(f, v, [[div(fn('log', x), add(ONE, sq(x))), () => catalan(ONE, 'Substituting x → 1/x turns this into −∫ ln x/(1 + x²) dx from 0 to 1, which can be integrated as a series.', '\\int_1^\\infty \\frac{\\ln x}{1+x^2}\\,dx = G')]], 0.37))
  }
  if (near(A.n, 0) && near(B.n, Math.PI / 4)) {
    const x = S.sym(v)
    return go(() => scaled(f, v, [[fn('log', fn('cot', x)), () => catalan(ONE, 'Substituting u = tan x turns this into −∫ ln u/(1 + u²) du from 0 to 1.', '\\int_0^{\\pi/4}\\ln(\\cot x)\\,dx = G')], [fn('log', fn('tan', x)), () => catalan(MINUS, 'Substituting u = tan x turns this into ∫ ln u/(1 + u²) du from 0 to 1.', '\\int_0^{\\pi/4}\\ln(\\tan x)\\,dx = -G')]], 0.37))
  }
  if (near(A.n, 0) && near(B.n, Math.PI / 2)) return go(quarter)
  if (near(A.n, 0) && near(B.n, Math.PI)) return go(half)
  if (near(A.n, 0) && near(B.n, 2 * Math.PI)) return go(full)
  return null
}
