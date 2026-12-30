// A small symbolic algebra core with exact fractions. The step-by-step calculus
// solvers use it so that every line they print is a line a student could write.
//
// Expressions are plain objects:
//   { k: 'n', n, d }        a fraction n/d
//   { k: 's', name }        a letter, or the constants e and pi
//   { k: '+', a: [...] }    a sum
//   { k: '*', a: [...] }    a product
//   { k: '^', b, e }        a power (division is a power of −1, √ is a power of 1/2)
//   { k: 'f', name, a }     a function such as sin
import { math } from './common.js'
import * as named from './special.js'

/** Thrown when an expression is outside what this core can represent. */
export class Unsupported extends Error {}

// ───────────── Fractions ─────────────

const gcd = (a, b) => {
  a = Math.abs(a)
  b = Math.abs(b)
  while (b) [a, b] = [b, a % b]
  return a
}

export function num(n, d = 1) {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d === 0) throw new Unsupported('number too large')
  if (d < 0) [n, d] = [-n, -d]
  const g = gcd(n, d) || 1
  return { k: 'n', n: n / g || 0, d: d / g }
}

export const ZERO = num(0)
export const ONE = num(1)
export const TWO = num(2)
export const HALF = num(1, 2)
export const MINUS = num(-1)

export const nAdd = (a, b) => num(a.n * b.d + b.n * a.d, a.d * b.d)
export const nMul = (a, b) => num(a.n * b.n, a.d * b.d)
export const nDiv = (a, b) => num(a.n * b.d, a.d * b.n)
export const nVal = (a) => a.n / a.d

export const isNum = (x, v) => x.k === 'n' && (v === undefined || (x.n === v && x.d === 1))
export const isInt = (x) => x.k === 'n' && x.d === 1

// ───────────── Building blocks ─────────────

export const sym = (name) => ({ k: 's', name })
export const E = sym('e')
export const PI = sym('pi')
/** Catalan's constant and Euler's constant, under names nobody can type by accident. */
export const CATALAN = sym('_G')
export const EULER = sym('_g')
const CONSTANTS = { e: Math.E, pi: Math.PI, _G: 0.915965594177219, _g: 0.5772156649015329 }

/** A string that is the same for equal expressions, whatever order they were typed in. */
export function key(x) {
  if (x.key) return x.key
  let s
  if (x.k === 'n') s = x.d === 1 ? `${x.n}` : `${x.n}/${x.d}`
  else if (x.k === 's') s = x.name
  else if (x.k === '^') s = `(${key(x.b)})^(${key(x.e)})`
  else if (x.k === 'f') s = `${x.name}[${key(x.a)}]`
  else s = `{${x.a.map(key).sort().join(x.k)}}`
  Object.defineProperty(x, 'key', { value: s, enumerable: false })
  return s
}

export const same = (a, b) => key(a) === key(b)

/** Split a term into its number and everything else: 3x² → [3, x²]. */
export function coef(x) {
  if (x.k === 'n') return [x, ONE]
  if (x.k === '*' && x.a[0].k === 'n') {
    const rest = x.a.slice(1)
    return [x.a[0], rest.length === 1 ? rest[0] : { k: '*', a: rest }]
  }
  return [ONE, x]
}

export function add(...terms) {
  const found = new Map()
  const visit = (t) => {
    if (t.k === '+') return t.a.forEach(visit)
    const [c, r] = coef(t)
    const id = key(r)
    const old = found.get(id)
    found.set(id, { c: old ? nAdd(old.c, c) : c, r })
  }
  terms.forEach(visit)
  const out = []
  for (const { c, r } of found.values()) if (c.n !== 0) out.push(mul(c, r))
  if (!out.length) return ZERO
  if (out.length === 1) return out[0]
  return { k: '+', a: sortTerms(out) }
}

/** Highest power first when the sum is a polynomial; otherwise as written. */
function sortTerms(ts) {
  const degree = (t) => {
    const r = coef(t)[1]
    if (isNum(r)) return 0
    if (r.k === 's' && r.name !== 'e' && r.name !== 'pi') return 1
    if (r.k === '^' && r.b.k === 's' && r.b.name !== 'e' && r.e.k === 'n') return nVal(r.e)
    return null
  }
  const d = ts.map(degree)
  if (d.some((x) => x === null)) {
    // Keep the written order, but let a lone number come last.
    return [...ts.filter((t) => t.k !== 'n'), ...ts.filter((t) => t.k === 'n')]
  }
  return ts.map((t, i) => [t, d[i]]).sort((p, q) => q[1] - p[1]).map((p) => p[0])
}

const RANK = (x) => {
  if (x.k === 'n') return 0
  if (x.k === 's') return x.name === 'pi' ? 1 : x.name === 'e' ? 2 : 4
  if (x.k === '^') {
    if (x.b.k === 'n') return 1.5
    if (x.b.k === 's' && x.b.name === 'e') return 6
    if (x.b.k === 's') return 4
    if (x.b.k === 'f') return 7
    return 5
  }
  if (x.k === 'f') return 7
  return 5
}

export function mul(...factors) {
  let c = ONE
  const found = new Map()
  const visit = (f) => {
    if (f.k === '*') return f.a.forEach(visit)
    if (f.k === 'n') {
      c = nMul(c, f)
      return
    }
    const [b, e] = f.k === '^' ? [f.b, f.e] : [f, ONE]
    const id = key(b)
    const old = found.get(id)
    found.set(id, { b, e: old ? add(old.e, e) : e })
  }
  factors.forEach(visit)
  if (c.n === 0) return ZERO
  const out = []
  let again = false
  for (const { b, e } of found.values()) {
    const p = pow(b, e)
    if (p.k === 'n') c = nMul(c, p)
    else {
      if (p.k === '*') again = true
      out.push(p)
    }
  }
  if (again) return mul(c, ...out)
  if (!out.length) return c
  out.sort((p, q) => RANK(p) - RANK(q))
  if (c.n === 1 && c.d === 1) return out.length === 1 ? out[0] : { k: '*', a: out }
  return { k: '*', a: [c, ...out] }
}

export const neg = (x) => mul(MINUS, x)
export const sub = (a, b) => add(a, neg(b))
export const div = (a, b) => mul(a, pow(b, MINUS))
export const sqrt = (x) => pow(x, HALF)

function intPow(b, n) {
  const p = Math.abs(n)
  const r = num(b.n ** p, b.d ** p)
  return n < 0 ? num(r.d, r.n) : r
}

/** The largest m with m^q dividing n. */
function rootPart(n, q) {
  let m = 1
  for (let p = 2; p ** q <= n && p < 2000; p++) while (n % p ** q === 0) [n, m] = [n / p ** q, m * p]
  return [m, n]
}

export function pow(b, e) {
  if (isNum(e, 0)) return ONE
  if (isNum(e, 1)) return b
  if (isNum(b, 1)) return ONE
  if (isNum(b, 0) && e.k === 'n') {
    if (e.n < 0) throw new Unsupported('division by zero')
    return ZERO
  }
  if (b.k === 'n' && e.k === 'n') {
    if (e.d === 1) return intPow(b, e.n)
    if (b.n > 0) {
      // √12 → 2√3, 8^(2/3) → 4, (1/2)^(1/2) → √2 / 2
      const whole = Math.floor(e.n / e.d)
      const r = e.n - whole * e.d
      const outer = intPow(b, whole)
      const inside = intPow(b, r)
      const [m, rest] = rootPart(inside.n * inside.d ** (e.d - 1), e.d)
      const c = nMul(outer, num(m, inside.d))
      if (rest === 1) return c
      const root = { k: '^', b: num(rest), e: num(1, e.d) }
      return isNum(c, 1) ? root : { k: '*', a: [c, root] }
    }
    // Odd roots of negative numbers are real.
    if (b.n < 0 && e.d % 2 === 1) return mul(num(e.n % 2 ? -1 : 1), pow(num(-b.n, b.d), e))
    return { k: '^', b, e }
  }
  if (b.k === '^') {
    // Safe when the outer power is whole, or the inner base cannot be negative.
    if (isInt(e) || (e.k === 'n' && e.d % 2 === 1 && isInt(b.e)) || (b.b.k === 's' && (b.b.name === 'e' || b.b.name === 'pi')) || (b.b.k === 'n' && b.b.n > 0)) {
      return pow(b.b, mul(b.e, e))
    }
    return { k: '^', b, e }
  }
  if (b.k === '*') {
    // Whole powers and odd roots can be shared out safely; √ cannot.
    if (isInt(e) || (e.k === 'n' && e.d % 2 === 1)) return mul(...b.a.map((f) => pow(f, e)))
    const c = b.a[0]
    if (c.k === 'n' && c.n > 0) return mul(pow(c, e), pow(mul(...b.a.slice(1)), e))
  }
  if (b.k === 's' && b.name === 'e') {
    if (e.k === 'f' && e.name === 'log') return e.a
    if (e.k === '*' && e.a.length === 2 && e.a[0].k === 'n' && e.a[1].k === 'f' && e.a[1].name === 'log') {
      return pow(e.a[1].a, e.a[0])
    }
  }
  return { k: '^', b, e }
}

// Exact sines of k·π/12, for the angles students know by heart.
const SIN12 = () => ({
  0: ZERO, 2: HALF, 3: div(sqrt(TWO), TWO), 4: div(sqrt(num(3)), TWO), 6: ONE,
  1: div(sub(sqrt(num(6)), sqrt(TWO)), num(4)), 5: div(add(sqrt(num(6)), sqrt(TWO)), num(4)), 7: div(add(sqrt(num(6)), sqrt(TWO)), num(4)), 11: div(sub(sqrt(num(6)), sqrt(TWO)), num(4)),
  8: div(sqrt(num(3)), TWO), 9: div(sqrt(TWO), TWO), 10: HALF, 12: ZERO,
})

function exactSin(k) {
  k = ((k % 24) + 24) % 24
  const s = SIN12()[k > 12 ? k - 12 : k]
  return s && (k > 12 ? neg(s) : s)
}

/** If x is a whole multiple of π/12, that multiple. */
function twelfths(x) {
  if (isNum(x, 0)) return 0
  const [c, r] = coef(x)
  if (r.k !== 's' || r.name !== 'pi') return null
  const t = (c.n * 12) / c.d
  return Number.isInteger(t) ? t : null
}

const isNegative = (x) => coef(x)[0].n < 0
const ODD = ['sin', 'tan', 'csc', 'cot', 'asin', 'atan', 'sinh', 'tanh', 'asinh', 'atanh', 'erf', 'erfi', 'Si', 'FresnelS', 'FresnelC']
const EVEN = ['cos', 'sec', 'cosh', 'abs']

export function fn(name, a) {
  if (name === 'sqrt') return pow(a, HALF)
  if (name === 'exp') return pow(E, a)
  if (name === 'log') {
    if (isNum(a, 1)) return ZERO
    if (same(a, E)) return ONE
    if (a.k === '^' && same(a.b, E)) return a.e
    // ln|uⁿ| = n ln|u|
    if (a.k === 'f' && a.name === 'abs' && a.a.k === '^' && isInt(a.a.e)) return mul(a.a.e, fn('log', fn('abs', a.a.b)))
  }
  if (name === 'abs' && a.k === 'n') return num(Math.abs(a.n), a.d)
  if (ODD.includes(name) && (a.k === '*' || a.k === 'n') && isNegative(a)) return neg(fn(name, neg(a)))
  if (EVEN.includes(name) && (a.k === '*' || a.k === 'n') && isNegative(a)) return fn(name, neg(a))

  // sin(arccos u) = √(1 − u²) and so on
  if (a.k === 'f' && ['asin', 'acos', 'atan'].includes(a.name) && ['sin', 'cos', 'tan'].includes(name)) {
    if (a.name === `a${name}`) return a.a
    if (a.name !== 'atan' && name !== 'tan') return pow(sub(ONE, pow(a.a, TWO)), HALF)
  }
  // The sign of a plain number is known.
  if (name === 'abs' && !hasLetters(a)) {
    const y = evaluate(a)
    if (Number.isFinite(y) && Math.abs(y) > 1e-9) return y > 0 ? a : neg(a)
  }

  // tan of π/12 and π/8 and their relatives
  if (name === 'tan' && a.k === '*' && a.a.length === 2 && a.a[1].k === 's' && a.a[1].name === 'pi') {
    const k = (((a.a[0].n * 24) / a.a[0].d) % 24 + 24) % 24
    const known = { 2: sub(TWO, sqrt(num(3))), 3: sub(sqrt(TWO), ONE), 9: add(sqrt(TWO), ONE), 10: add(TWO, sqrt(num(3))) }
    if (known[k]) return known[k]
    if (known[24 - k]) return neg(known[24 - k])
  }

  const t = twelfths(a)
  if (t !== null && ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(name)) {
    const s = exactSin(t)
    const c = exactSin(t + 6)
    if (s && c) {
      const top = { sin: s, cos: c, tan: s, sec: ONE, csc: ONE, cot: c }[name]
      const bottom = { sin: ONE, cos: ONE, tan: c, sec: c, csc: s, cot: s }[name]
      if (!isNum(bottom, 0)) return div(top, bottom)
    }
  }
  if (['asin', 'acos', 'atan'].includes(name) && !hasLetters(a)) {
    const x = evaluate(a)
    const y = { asin: Math.asin, acos: Math.acos, atan: Math.atan }[name](x)
    const k = (y * 24) / Math.PI
    // sin(asin x) must give x back exactly for the angle to be exact.
    if (Math.abs(k - Math.round(k)) < 1e-12) return mul(num(Math.round(k), 24), PI)
  }
  if (['sinh', 'tanh', 'asinh', 'atanh', 'erf', 'erfi', 'Si', 'li', 'FresnelS', 'FresnelC', 'Li2'].includes(name) && isNum(a, 0)) return ZERO
  if (name === 'cosh' && isNum(a, 0)) return ONE
  if (name === 'Li2' && a.k === 'n') {
    if (isNum(a, 1)) return div(pow(PI, TWO), num(6))
    if (isNum(a, -1)) return div(pow(PI, TWO), num(-12))
    if (key(a) === '1/2') return sub(div(pow(PI, TWO), num(12)), div(pow(fn('log', TWO), TWO), TWO))
  }
  return { k: 'f', name, a }
}

// ───────────── Looking inside ─────────────

export const kids = (x) => (x.k === '+' || x.k === '*' ? x.a : x.k === '^' ? [x.b, x.e] : x.k === 'f' ? [x.a] : [])

export const has = (x, v) => (x.k === 's' ? x.name === v : kids(x).some((c) => has(c, v)))

const hasLetters = (x) => (x.k === 's' ? !(x.name in CONSTANTS) : kids(x).some(hasLetters))

/** Every letter used, apart from the constants. */
export const letters = (x) => (x.k === 's' ? (x.name in CONSTANTS ? [] : [x.name]) : kids(x).flatMap(letters))

export const size = (x) => 1 + kids(x).reduce((s, c) => s + size(c), 0)

/** Rebuild an expression after changing its parts; `f` may return a replacement or undefined. */
export function rewrite(x, f) {
  const r = f(x)
  if (r) return r
  if (x.k === '+') return add(...x.a.map((c) => rewrite(c, f)))
  if (x.k === '*') return mul(...x.a.map((c) => rewrite(c, f)))
  if (x.k === '^') return pow(rewrite(x.b, f), rewrite(x.e, f))
  if (x.k === 'f') return fn(x.name, rewrite(x.a, f))
  return x
}

export const subst = (x, v, to) => rewrite(x, (n) => (n.k === 's' && n.name === v ? to : undefined))

const FNS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan,
  sec: (t) => 1 / Math.cos(t), csc: (t) => 1 / Math.sin(t), cot: (t) => 1 / Math.tan(t),
  asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  log: Math.log, log10: Math.log10, abs: Math.abs,
  asinh: Math.asinh, acosh: Math.acosh, atanh: Math.atanh,
  ...named,
}

/** Functions with a name but no everyday formula. */
export const NAMED = Object.keys(named)
export const usesNamed = (x) => (x.k === 'f' && NAMED.includes(x.name)) || kids(x).some(usesNamed)

/** The value of an expression as a number, given values for its letters. */
export function evaluate(x, at = {}) {
  if (x.k === 'n') return x.n / x.d
  if (x.k === 's') return CONSTANTS[x.name] ?? at[x.name] ?? NaN
  if (x.k === '+') return x.a.reduce((s, c) => s + evaluate(c, at), 0)
  if (x.k === '*') return x.a.reduce((s, c) => s * evaluate(c, at), 1)
  if (x.k === 'f') return FNS[x.name](evaluate(x.a, at))
  const b = evaluate(x.b, at)
  // Odd roots of negative numbers are real: (−8)^(1/3) = −2.
  if (b < 0 && x.e.k === 'n' && x.e.d % 2 === 1 && x.e.d > 1) {
    return (x.e.n % 2 ? -1 : 1) * (-b) ** (x.e.n / x.e.d)
  }
  return b ** evaluate(x.e, at)
}

/** Do two expressions in v agree at a spread of points? */
export const agree = (f, g, v, where = []) => compare(f, g, v, where) >= 2

/** True only when f and g are seen to differ at some positive v. */
export const clash = (f, g, v) => compare(f, g, v, [sym(v)]) < 0

/** How many points f and g agree at, or −1 if they differ anywhere. */
function compare(f, g, v, where) {
  let compared = 0
  // Numbers in the hundreds overflow at ordinary points; these only show anything close to 0 or 1.
  const near1 = /\d{3,}/.test(key(f)) ? [0.9993, 1.0004, -1.0003, 0.0004, 0.0011] : []
  // Something like e^(−(x − 2024)²) is only alive near the numbers in it.
  for (const m of [...new Set(`${key(f)} ${key(g)}`.match(/\d{2,5}/g) ?? [])].map(Number).filter((q) => q >= 20 && q < 1e5).slice(0, 6)) near1.push(m - 0.37, m + 0.41)
  // Any other letters (as in ax² + b) are given fixed values.
  const others = Object.fromEntries([...new Set([...letters(f), ...letters(g)])].map((l, i) => [l, 1.3 + 0.7 * i]))
  for (const p of [0.37, 0.81, 1.29, 1.93, 2.47, 3.3, 5.1, -0.53, -1.71, -2.9, 0.17, 1.13, 1.61, ...near1]) {
    if (where.some((w) => !(evaluate(w, { ...others, [v]: p }) > 0))) continue
    const a = evaluate(f, { ...others, [v]: p })
    const b = evaluate(g, { ...others, [v]: p })
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue
    // Two values that have both sunk to 0 say nothing, unless the function really is 0.
    if (a === 0 && b === 0 && !isNum(g, 0)) continue
    compared++
    if (Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))) return -1
  }
  return compared
}

// ───────────── Reading what was typed ─────────────

export function fromText(src) {
  return fromNode(math.parse(src))
}

function fromNode(n) {
  if (n.isParenthesisNode) return fromNode(n.content)
  if (n.isConstantNode) {
    if (typeof n.value !== 'number') throw new Unsupported('constant')
    const s = String(n.value)
    if (/e/i.test(s)) throw new Unsupported('constant')
    const places = (s.split('.')[1] ?? '').length
    return num(Math.round(n.value * 10 ** places), 10 ** places)
  }
  if (n.isSymbolNode) {
    if (['i', 'Infinity', 'NaN'].includes(n.name)) throw new Unsupported(n.name)
    return sym(n.name)
  }
  if (n.isOperatorNode) {
    const a = n.args.map(fromNode)
    switch (n.fn) {
      case 'add': return add(...a)
      case 'subtract': return sub(a[0], a[1])
      case 'multiply': return mul(...a)
      case 'divide': return div(a[0], a[1])
      case 'pow': return pow(a[0], a[1])
      case 'unaryMinus': return neg(a[0])
      case 'unaryPlus': return a[0]
    }
  }
  if (n.isFunctionNode) {
    const name = n.fn.name ?? n.name
    const a = n.args.map(fromNode)
    if (name === 'cbrt') return pow(a[0], num(1, 3))
    if (name === 'sech') return pow(fn('cosh', a[0]), MINUS)
    if (name === 'csch') return pow(fn('sinh', a[0]), MINUS)
    if (name === 'coth') return div(fn('cosh', a[0]), fn('sinh', a[0]))
    if (name === 'log' && a.length === 2) return div(fn('log', a[0]), fn('log', a[1]))
    if (a.length === 1 && (FNS[name] || name === 'sqrt' || name === 'exp')) return fn(name, a[0])
  }
  throw new Unsupported(n.toString())
}

// ───────────── Tidying ─────────────

const factorsOf = (x) => (x.k === '*' ? x.a : [x])
const termsOf = (x) => (x.k === '+' ? x.a : [x])

/** Multiply everything out. */
export function expand(x) {
  if (x.k === '+') return add(...x.a.map(expand))
  if (x.k === 'f') return fn(x.name, expand(x.a))
  if (x.k === '^') {
    const b = expand(x.b)
    if (b.k === '+' && isInt(x.e) && x.e.n > 1 && x.e.n <= 8) {
      let r = ONE
      for (let i = 0; i < x.e.n; i++) r = product(r, b)
      return r
    }
    return pow(b, x.e)
  }
  if (x.k === '*') return x.a.map(expand).reduce(product, ONE)
  return x
}

function product(p, q) {
  const out = []
  for (const s of termsOf(p)) for (const t of termsOf(q)) out.push(mul(s, t))
  return add(...out)
}

/** Take out whatever every term of a sum shares: x²eˣ + 2xeˣ → x eˣ (x + 2). */
export function factorOut(x) {
  if (x.k !== '+') return x
  const maps = x.a.map((t) => {
    const m = new Map()
    for (const f of factorsOf(t)) {
      if (f.k === 'n') continue
      const [b, e] = f.k === '^' ? [f.b, f.e] : [f, ONE]
      m.set(key(b), { b, e })
    }
    return m
  })
  let common = ONE
  for (const [id, { b, e }] of maps[0]) {
    if (!maps.every((m) => m.has(id))) continue
    const es = maps.map((m) => m.get(id).e)
    if (es.every((q) => q.k === 'n')) {
      const least = es.reduce((p, q) => (nVal(q) < nVal(p) ? q : p))
      common = mul(common, pow(b, least))
    } else if (es.every((q) => same(q, e))) common = mul(common, pow(b, e))
  }
  // Whole-number factor shared by every term; fractions come out as one denominator.
  const cs = x.a.map((t) => coef(t)[0])
  const top = cs.reduce((g, c) => gcd(g, c.n), 0)
  const bottom = cs.reduce((l, c) => (l * c.d) / gcd(l, c.d), 1)
  let c = num(top || 1, bottom)
  if (cs.every((q) => q.n < 0)) c = nMul(c, MINUS)
  common = mul(c, common)
  if (isNum(common, 1)) return x
  return mul(common, add(...x.a.map((t) => div(t, common))))
}

/** Split into top and bottom of a fraction. e^(−x) stays on top. */
export function fraction(x) {
  const top = []
  const bottom = []
  for (const f of factorsOf(x)) {
    if (f.k === 'n') {
      top.push(num(f.n))
      bottom.push(num(f.d))
    } else if (f.k === '^' && coef(f.e)[0].n < 0 && f.e.k !== '+' && (!same(f.b, E) || f.e.k === 'n')) bottom.push(pow(f.b, neg(f.e)))
    else top.push(f)
  }
  return [mul(...top), mul(...bottom)]
}

/** Put a sum over one denominator. */
export function together(x) {
  if (x.k !== '+') return x
  const need = new Map()
  let whole = 1
  for (const t of x.a) {
    const [, d] = fraction(t)
    for (const f of factorsOf(d)) {
      if (f.k === 'n') {
        whole = (whole * f.n) / gcd(whole, f.n)
        continue
      }
      const [b, e] = f.k === '^' ? [f.b, f.e] : [f, ONE]
      const old = need.get(key(b))
      if (e.k !== 'n') return x
      if (!old || nVal(old.e) < nVal(e)) need.set(key(b), { b, e })
    }
  }
  const d = mul(num(whole), ...[...need.values()].map(({ b, e }) => pow(b, e)))
  if (isNum(d, 1)) return x
  const top = expand(add(...x.a.map((t) => mul(t, d))))
  return div(factorOut(top), d)
}

/** Among the usual ways of writing an expression, the shortest. */
export function tidy(x) {
  const inner = rewrite(x, (n) => {
    if (n === x || n.k !== '+') return undefined
    return factorOut(expand(n))
  })
  const forms = [x]
  for (const make of [() => inner, () => expand(x), () => factorOut(x), () => factorOut(expand(x)), () => together(x), () => together(inner), () => pythagoras(x)]) {
    try {
      forms.push(make())
    } catch {
      /* that form is not available */
    }
  }
  const cost = (f) => tex(f).replace(/\\left|\\right|\\[a-z]+|[{}\s]/gi, '#').replace(/#+/g, '#').length + size(f)
  return forms.reduce((best, f) => (cost(f) < cost(best) ? f : best))
}

/** sin²u + cos²u → 1 inside a sum. */
function pythagoras(x) {
  if (x.k !== '+') return rewrite(x, (n) => (n !== x && n.k === '+' ? pythagoras(n) : undefined))
  const isSq = (t, name) => {
    const [c, r] = coef(t)
    return r.k === '^' && isNum(r.e, 2) && r.b.k === 'f' && r.b.name === name ? { c, a: r.b.a } : null
  }
  for (const s of x.a) {
    const p = isSq(s, 'sin')
    if (!p) continue
    const mate = x.a.find((t) => {
      const q = isSq(t, 'cos')
      return q && same(q.a, p.a) && same(q.c, p.c)
    })
    if (mate) return add(...x.a.filter((t) => t !== s && t !== mate), p.c)
  }
  return x
}

// ───────────── Differentiation ─────────────

export const OUTER = {
  sin: (u) => fn('cos', u),
  cos: (u) => neg(fn('sin', u)),
  tan: (u) => pow(fn('sec', u), TWO),
  sec: (u) => mul(fn('sec', u), fn('tan', u)),
  csc: (u) => neg(mul(fn('csc', u), fn('cot', u))),
  cot: (u) => neg(pow(fn('csc', u), TWO)),
  asin: (u) => pow(sub(ONE, pow(u, TWO)), num(-1, 2)),
  acos: (u) => neg(pow(sub(ONE, pow(u, TWO)), num(-1, 2))),
  atan: (u) => pow(add(pow(u, TWO), ONE), MINUS),
  sinh: (u) => fn('cosh', u),
  cosh: (u) => fn('sinh', u),
  tanh: (u) => pow(fn('cosh', u), num(-2)),
  asinh: (u) => pow(add(pow(u, TWO), ONE), num(-1, 2)),
  acosh: (u) => pow(sub(pow(u, TWO), ONE), num(-1, 2)),
  atanh: (u) => pow(sub(ONE, pow(u, TWO)), MINUS),
  erf: (u) => mul(TWO, pow(PI, num(-1, 2)), pow(E, neg(pow(u, TWO)))),
  erfi: (u) => mul(TWO, pow(PI, num(-1, 2)), pow(E, pow(u, TWO))),
  Si: (u) => div(fn('sin', u), u),
  Ci: (u) => div(fn('cos', u), u),
  Ei: (u) => div(pow(E, u), u),
  li: (u) => pow(fn('log', u), MINUS),
  FresnelS: (u) => fn('sin', mul(HALF, PI, pow(u, TWO))),
  FresnelC: (u) => fn('cos', mul(HALF, PI, pow(u, TWO))),
  Li2: (u) => neg(div(fn('log', sub(ONE, u)), u)),
  log: (u) => pow(u, MINUS),
  log10: (u) => div(ONE, mul(u, fn('log', num(10)))),
  abs: (u) => div(u, fn('abs', u)),
}

export function diff(x, v) {
  if (!has(x, v)) return ZERO
  if (x.k === 's') return ONE
  if (x.k === '+') return add(...x.a.map((t) => diff(t, v)))
  if (x.k === '*') return add(...x.a.map((f, i) => mul(diff(f, v), ...x.a.filter((_, j) => j !== i))))
  if (x.k === '^') {
    if (!has(x.e, v)) return mul(x.e, pow(x.b, sub(x.e, ONE)), diff(x.b, v))
    if (!has(x.b, v)) return mul(x, fn('log', x.b), diff(x.e, v))
    return mul(x, diff(mul(x.e, fn('log', x.b)), v))
  }
  if (x.name === 'log' && x.a.k === 'f' && x.a.name === 'abs') return div(diff(x.a.a, v), x.a.a)
  return mul(OUTER[x.name](x.a), diff(x.a, v))
}

// ───────────── Polynomials (lists of fractions, constant term first) ─────────────

export function toPoly(x, v) {
  const p = expand(x)
  const out = []
  for (const t of termsOf(p)) {
    const [c, r] = coef(t)
    let d
    if (isNum(r, 1)) d = 0
    else if (r.k === 's' && r.name === v) d = 1
    else if (r.k === '^' && r.b.k === 's' && r.b.name === v && isInt(r.e) && r.e.n > 0) d = r.e.n
    else return null
    out[d] = c
  }
  for (let i = 0; i < out.length; i++) out[i] ??= ZERO
  return trim(out)
}

const trim = (p) => {
  while (p.length && p.at(-1).n === 0) p.pop()
  return p
}
export const deg = (p) => p.length - 1
export const fromPoly = (p, v) => add(ZERO, ...p.map((c, i) => mul(c, pow(sym(v), num(i)))))

export function polyMul(p, q) {
  const out = Array.from({ length: Math.max(0, p.length + q.length - 1) }, () => ZERO)
  p.forEach((a, i) => q.forEach((b, j) => (out[i + j] = nAdd(out[i + j], nMul(a, b)))))
  return trim(out)
}

export function polyDivide(p, q) {
  const rest = p.slice()
  const quotient = []
  while (rest.length >= q.length) {
    const c = nDiv(rest.at(-1), q.at(-1))
    const shift = rest.length - q.length
    quotient[shift] = c
    q.forEach((b, i) => (rest[i + shift] = nAdd(rest[i + shift], nMul(MINUS, nMul(c, b)))))
    rest.pop()
    trim(rest)
  }
  for (let i = 0; i < quotient.length; i++) quotient[i] ??= ZERO
  return [quotient, rest]
}

const divisors = (n) => {
  const out = []
  n = Math.abs(n)
  for (let i = 1; i * i <= n && i < 5000; i++) if (n % i === 0) out.push(i, n / i)
  return [...new Set(out)]
}

/** Factor over the fractions: { lead, factors: [{ p, m }] }. Every p has whole coefficients. */
export function factorPoly(poly) {
  let p = poly.slice()
  const l = p.reduce((m, c) => (m * c.d) / gcd(m, c.d), 1)
  const g = p.reduce((m, c) => gcd(m, (c.n * l) / c.d), 0)
  let lead = num(g, l)
  if (p.at(-1).n < 0) lead = nMul(lead, MINUS)
  p = p.map((c) => nDiv(c, lead))
  const factors = []
  const put = (f) => {
    const id = f.map(key).join()
    const old = factors.find((o) => o.id === id)
    if (old) old.m++
    else factors.push({ id, p: f, m: 1 })
  }
  for (;;) {
    if (deg(p) < 1) break
    if (p[0].n === 0) {
      put([ZERO, ONE])
      p = p.slice(1)
      continue
    }
    if (deg(p) === 1) {
      put(p)
      break
    }
    let root = null
    for (const a of divisors(p[0].n)) {
      for (const b of divisors(p.at(-1).n)) {
        for (const s of [1, -1]) {
          const r = num(s * a, b)
          if (!root && p.reduceRight((acc, c) => nAdd(nMul(acc, r), c), ZERO).n === 0) root = r
        }
      }
    }
    if (!root) {
      const q = deg(p) >= 4 ? quadraticFactor(p) : null
      put(q ?? p)
      if (!q) break
      p = polyDivide(p, q)[0]
      continue
    }
    const f = [num(-root.n), num(root.d)]
    put(f)
    p = polyDivide(p, f)[0]
  }
  return { lead, factors }
}

/** A factor ax² + bx + c with whole coefficients, if there is one. */
function quadraticFactor(p) {
  const at1 = p.reduce((s, c) => s + c.n, 0)
  for (const a of divisors(p.at(-1).n)) {
    for (const c of divisors(p[0].n).flatMap((d) => [d, -d])) {
      for (const d of divisors(at1).flatMap((t) => [t, -t])) {
        const q = [num(c), num(d - a - c), num(a)]
        if (!polyDivide(p, q)[1].length) return q
      }
    }
  }
  return null
}

/** Greatest common divisor, with whole coefficients and no common number. */
export function polyGcd(p, q) {
  const plain = (r) => {
    if (!r.length) return r
    const l = r.reduce((m, c) => (m * c.d) / gcd(m, c.d), 1)
    const g = r.reduce((m, c) => gcd(m, (c.n * l) / c.d), 0)
    return r.map((c) => nMul(c, num(l, r.at(-1).n < 0 ? -g : g)))
  }
  let [a, b] = [plain(p), plain(q)]
  while (b.length) [a, b] = [b, plain(polyDivide(a, b)[1])]
  return a
}

export const factoredNode = ({ lead, factors }, v) => mul(lead, ...factors.map((f) => pow(fromPoly(f.p, v), num(f.m))))

// ───────────── Printing as LaTeX ─────────────

const NAMES = {
  log: '\\ln', log10: '\\log_{10}', asin: '\\arcsin', acos: '\\arccos', atan: '\\arctan',
  sec: '\\sec', csc: '\\csc', cot: '\\cot',
  asinh: '\\operatorname{arsinh}', acosh: '\\operatorname{arcosh}', atanh: '\\operatorname{artanh}',
  Gamma: '\\Gamma', zeta: '\\zeta', FresnelS: 'S', FresnelC: 'C', Li2: '\\operatorname{Li}_2',
  ...Object.fromEntries(['erf', 'erfi', 'Si', 'Ci', 'Ei', 'li'].map((n) => [n, `\\operatorname{${n}}`])),
}

const paren = (t) => `\\left(${t}\\right)`

function letter(name) {
  if (name === 'pi') return '\\pi'
  if (name === '_G') return 'G'
  if (name === '_g') return '\\gamma'
  const m = /^([a-zA-Z])(\d+)$/.exec(name)
  if (m) return `${m[1]}_{${m[2]}}`
  return name.length > 1 ? (name === 'theta' ? '\\theta' : `\\mathrm{${name}}`) : name
}

function fnTex(x, power = '') {
  if (x.name === 'abs') return `\\left|${tex(x.a)}\\right|${power}`
  const head = `${NAMES[x.name] ?? `\\${x.name}`}${power}`
  const a = x.a
  if (a.k === 'f' && a.name === 'abs') return `${head}${tex(a)}`
  const plain = a.k === 's' || x.name.startsWith('log') === false && (a.k === '*' && a.a.length === 2 && isInt(a.a[0]) && a.a[0].n > 0 && a.a[1].k === 's')
  return plain && !NAMED.includes(x.name) ? `${head} ${tex(a)}` : `${head}${paren(tex(a))}`
}

function powTex(b, e) {
  if (e.k === 'n' && e.d > 1 && e.n === 1) return `\\sqrt${e.d === 2 ? '' : `[${e.d}]`}{${tex(b)}}`
  const small = e.k === 'n' && e.d > 1 ? `${e.n}/${e.d}` : tex(e)
  if (b.k === 'f' && b.name !== 'abs' && isInt(e) && e.n > 0) return fnTex(b, `^{${small}}`)
  const simple = b.k === 's' || (b.k === 'n' && b.d === 1 && b.n >= 0)
  return `${simple || (b.k === 'f' && b.name === 'abs') ? tex(b) : paren(tex(b))}^{${small}}`
}

function productTex(fs) {
  if (!fs.length) return '1'
  return fs
    .map((f, i) => {
      let t = tex(f)
      if (f.k === '+' && fs.length > 1) t = paren(t)
      const digit = /^(\\sqrt\{)?\d/.test(t)
      const before = fs[i - 1]
      const afterFn = before && before.k === 'f' && before.name !== 'abs' && !/\)$|\|$/.test(tex(before))
      if (i === 0) return t
      return `${/^\d/.test(t) || (digit && before.k === 'n' && !t.startsWith('\\sqrt')) || (afterFn && f.k !== 'f') ? ' \\cdot ' : ' '}${t}`
    })
    .join('')
}

/** The terms of a sum, starting with a positive one if there is one: 4 − x², not −x² + 4. */
export function ordered(x) {
  const at = Math.max(0, x.a.findIndex((t) => coef(t)[0].n > 0))
  return [x.a[at], ...x.a.filter((_, i) => i !== at)]
}

export function tex(x) {
  if (x.k === 'n') return x.d === 1 ? `${x.n}` : `${x.n < 0 ? '-' : ''}\\frac{${Math.abs(x.n)}}{${x.d}}`
  if (x.k === 's') return letter(x.name)
  if (x.k === '+') {
    return ordered(x)
      .map((t, i) => {
        const s = tex(t)
        if (i === 0) return s
        return s.startsWith('-') ? ` - ${s.slice(1)}` : ` + ${s}`
      })
      .join('')
  }
  if (x.k === 'f') return fnTex(x)
  const c = coef(x)[0]
  if (c.n < 0) return `-${tex(neg(x))}`
  const [top, bottom] = fraction(x)
  if (!isNum(bottom, 1)) {
    const t = factorsOf(top)
    const b = factorsOf(bottom)
    return `\\frac{${t.length === 1 ? tex(t[0]) : productTex(t)}}{${b.length === 1 ? tex(b[0]) : productTex(b)}}`
  }
  if (x.k === '^') return powTex(x.b, x.e)
  return productTex(x.a)
}

/** The same, in brackets when it is a sum or starts with a minus. */
export const texIn = (x) => (x.k === '+' || tex(x).startsWith('-') ? paren(tex(x)) : tex(x))
