// Fractions of polynomials in one letter, always kept in lowest terms, and
// expressions A + B·w where w² is such a fraction (w stands for a sine, a cosine …).
import * as S from './sym.js'

const { ZERO, ONE, MINUS } = S
const LIMIT = 60

export function make(p, q = [ONE]) {
  if (!q.length) throw new S.Unsupported('division by zero')
  if (!p.length) return { p: [], q: [ONE] }
  if (p.length > LIMIT || q.length > LIMIT) throw new S.Unsupported('degree')
  const g = S.polyGcd(p, q)
  if (g.length > 1) [p, q] = [S.polyDivide(p, g)[0], S.polyDivide(q, g)[0]]
  const lead = S.nDiv(ONE, q.at(-1))
  return { p: p.map((c) => S.nMul(c, lead)), q: q.map((c) => S.nMul(c, lead)) }
}

const plus = (a, b) => {
  const n = Math.max(a.length, b.length)
  const out = Array.from({ length: n }, (_, i) => S.nAdd(a[i] ?? ZERO, b[i] ?? ZERO))
  while (out.length && out.at(-1).n === 0) out.pop()
  return out
}

export const zero = make([])
export const one = make([ONE])
export const letter = make([ZERO, ONE])
export const add = (a, b) => make(plus(S.polyMul(a.p, b.q), S.polyMul(b.p, a.q)), S.polyMul(a.q, b.q))
export const mul = (a, b) => make(S.polyMul(a.p, b.p), S.polyMul(a.q, b.q))
export const inv = (a) => make(a.q, a.p)
export const constant = (c) => make(c.n ? [c] : [])
export const isZero = (a) => !a.p.length
export const degree = (a) => a.p.length + a.q.length

/** Back to an ordinary expression in v, with whole coefficients on top and bottom. */
export function node(a, v) {
  if (isZero(a)) return ZERO
  const l1 = S.factorPoly(a.p).lead
  const l2 = S.factorPoly(a.q).lead
  const c = S.nDiv(l1, l2)
  const top = a.p.map((x) => S.nDiv(x, l1))
  const bottom = a.q.map((x) => S.nDiv(x, l2))
  return S.mul(c, S.fromPoly(top, v), S.pow(S.fromPoly(bottom, v), MINUS))
}

/** Read x as A + B·w. `read` gives the pair for the building blocks it knows. */
export function pair(x, square, read) {
  const go = (y) => {
    const known = read(y)
    if (known) return known
    if (y.k === 'n') return [constant(y), zero]
    if (y.k === '+') return y.a.map(go).reduce(([a, b], [c, d]) => [add(a, c), add(b, d)])
    if (y.k === '*') return y.a.map(go).reduce(times)
    if (y.k === '^' && S.isInt(y.e) && Math.abs(y.e.n) <= 24) {
      const b = go(y.b)
      let r = [one, zero]
      for (let i = 0; i < Math.abs(y.e.n); i++) r = times(r, b)
      return y.e.n < 0 ? invert(r) : r
    }
    throw new S.Unsupported('not rational')
  }
  const times = ([a, b], [c, d]) => [add(mul(a, c), mul(square, mul(b, d))), add(mul(a, d), mul(b, c))]
  const invert = ([a, b]) => {
    if (isZero(b)) return [inv(a), zero]
    const n = inv(add(mul(a, a), mul(constant(MINUS), mul(square, mul(b, b)))))
    return [mul(a, n), mul(constant(MINUS), mul(b, n))]
  }
  return go(x)
}

/** x as a single fraction in v, or null. */
export function read(x, v) {
  try {
    return pair(x, zero, (y) => (y.k === 's' && y.name === v ? [letter, zero] : null))[0]
  } catch {
    return null
  }
}
