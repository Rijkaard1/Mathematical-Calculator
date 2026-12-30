// Finds antiderivatives the way they are taught, recording each step.
// solve(f, v) returns { F, steps, easy } or null when no method here applies.
import * as S from './sym.js'
import * as R from './ratfun.js'
import * as M from './methods.js'

const { tex, texIn, has, key, isNum, num, add, sub, mul, div, pow, neg, fn, sym, ONE, TWO, MINUS, HALF } = S

const step = (title, why, ...lines) => ({ title, why, tex: lines })
export const Int = (f, v) => `\\int ${f.k === '+' ? `\\left(${tex(f)}\\right)` : isNum(f, 1) ? '1' : tex(f)}\\,d${v === 'theta' ? '\\theta' : v}`
const eq = (f, v, r) => `${Int(f, v)} = ${tex(r)}`

const sq = (x) => pow(x, TWO)
const lnAbs = (u, v) => fn('log', positive(u, v) ? u : fn('abs', u))

/** Is this certainly above zero for every v? Then ln needs no absolute value. */
function positive(u, v) {
  if (u.k === 'n') return u.n > 0
  if (u.k === '^' && key(u.b) === 'e') return true
  if (u.k === '^' && u.e.k === 'n' && u.e.d === 1 && u.e.n % 2 === 0) return false
  const p = safe(() => S.toPoly(u, v))
  if (p && S.deg(p) === 2) return S.nVal(p[2]) > 0 && S.nVal(p[1]) ** 2 < 4 * S.nVal(p[0]) * S.nVal(p[2])
  if (u.k === '+') return u.a.every((t) => t.k !== 'f' && (positive(t, v) || (t.k === '^' && isNum(t.e, 2)))) && u.a.some((t) => positive(t, v))
  if (u.k === '*') return u.a.every((t) => positive(t, v))
  return false
}

const safe = (f) => {
  try {
    return f()
  } catch {
    return null
  }
}

/** a·v + b with a ≠ 0 → { a, b } */
function linear(u, v) {
  if (!has(u, v)) return null
  const a = safe(() => S.diff(u, v))
  if (!a || has(a, v)) return null
  const b = S.subst(u, v, num(0))
  return { a, b, plain: u.k === 's' }
}

const constants = (f, v) => {
  const fs = f.k === '*' ? f.a : [f]
  const c = mul(...fs.filter((x) => !has(x, v)))
  return [c, mul(...fs.filter((x) => has(x, v)))]
}

// ───────────── Standard integrals ─────────────

const STANDARD = {
  sin: [(u) => neg(fn('cos', u)), 'The integral of sine is minus cosine.'],
  cos: [(u) => fn('sin', u), 'The integral of cosine is sine.'],
  tan: [(u) => neg(fn('log', fn('abs', fn('cos', u)))), 'Write tan as sin over cos: the top is minus the derivative of the bottom.'],
  cot: [(u) => fn('log', fn('abs', fn('sin', u))), 'Write cot as cos over sin: the top is the derivative of the bottom.'],
  sec: [(u) => fn('log', fn('abs', add(fn('sec', u), fn('tan', u)))), 'This is the standard integral of sec.'],
  csc: [(u) => neg(fn('log', fn('abs', add(fn('csc', u), fn('cot', u))))), 'This is the standard integral of csc.'],
  sinh: [(u) => fn('cosh', u), 'The integral of sinh is cosh.'],
  cosh: [(u) => fn('sinh', u), 'The integral of cosh is sinh.'],
  abs: [(u) => div(mul(u, fn('abs', u)), TWO), 'The integral of |u| is u|u|/2, which works on both sides of 0.'],
  tanh: [(u) => fn('log', fn('cosh', u)), 'This is the standard integral of tanh.'],
}

function standard(f, v) {
  const inside = (l) => (l.plain ? '' : ` The inside is ${l.a.k === 'n' && l.a.d === 1 ? `${l.a.n}${v}` : 'linear'}${isNum(l.b, 0) ? '' : ' plus a constant'}, so also divide by ${l.a.k === 'n' && l.a.d === 1 ? l.a.n : 'its coefficient'}.`)
  const out = (F, why) => ({ F, easy: true, steps: [step('Integrate', why, eq(f, v, F))] })

  if (f.k === 's') return out(div(sq(f), TWO), 'Power rule: add 1 to the power, then divide by the new power.')
  if (f.k === 'f' && STANDARD[f.name]) {
    const l = linear(f.a, v)
    if (l) return out(div(STANDARD[f.name][0](f.a), l.a), STANDARD[f.name][1] + (isNum(l.a, 1) ? '' : inside(l)))
  }
  if (f.k === '^') {
    if (!has(f.e, v)) {
      const l = linear(f.b, v)
      const more = l && !isNum(l.a, 1) ? inside(l) : ''
      if (l && isNum(f.e, -1)) return out(div(lnAbs(f.b, v), l.a), `The power rule fails for power −1. This one gives a natural log.${more}`)
      if (l) {
        const n = add(f.e, ONE)
        return out(div(pow(f.b, n), mul(l.a, n)), `Power rule: add 1 to the power, then divide by the new power.${more}`)
      }
      if (f.b.k === 'f') {
        const m = linear(f.b.a, v)
        const u = f.b.a
        const pick = { 'sec2': fn('tan', u), 'csc2': neg(fn('cot', u)), 'cos-2': fn('tan', u), 'sin-2': neg(fn('cot', u)), 'cosh-2': fn('tanh', u) }[`${f.b.name}${tex(f.e)}`]
        if (m && pick) return out(div(pick, m.a), 'This is the derivative of a standard function, read backwards.' + (isNum(m.a, 1) ? '' : inside(m)))
        if (m && f.b.name === 'sinh' && isNum(f.e, -2)) return out(neg(div(div(fn('cosh', u), fn('sinh', u)), m.a)), 'This is the derivative of coth with its sign changed.')
        if (m && f.b.name === 'cosh' && isNum(f.e, -1)) return out(div(mul(TWO, fn('atan', pow(S.E, u))), m.a), 'This is the standard integral of sech.')
        if (m && f.b.name === 'sinh' && isNum(f.e, -1)) return out(div(fn('log', fn('abs', fn('tanh', mul(HALF, u)))), m.a), 'This is the standard integral of csch.')
        const flip = { cos: 'sec', sin: 'csc' }[f.b.name]
        if (m && isNum(f.e, -1) && flip) return out(div(STANDARD[flip][0](u), m.a), `1 over ${f.b.name} is ${flip}, which has a standard integral.`)
      }
      const p = safe(() => S.toPoly(f.b, v))
      if (p && S.deg(p) === 2 && p[1].n === 0) {
        const [c, , a] = p
        if (isNum(f.e, -1) && S.nVal(a) * S.nVal(c) > 0) {
          const s = S.nVal(a) < 0 ? MINUS : ONE
          const [A, C] = [mul(s, a), mul(s, c)]
          const F = mul(s, div(fn('atan', mul(sym(v), S.sqrt(div(A, C)))), S.sqrt(mul(A, C))))
          return out(F, 'A square plus a constant on the bottom gives arctan.')
        }
        if (key(f.e) === '-1/2' && a.n < 0 && c.n > 0) {
          const A = neg(a)
          return out(div(fn('asin', mul(sym(v), S.sqrt(div(A, c)))), S.sqrt(A)), 'One over the root of a constant minus a square gives arcsine.')
        }
        if (key(f.e) === '-1/2' && isNum(a, 1)) {
          const inside = add(sym(v), S.sqrt(f.b))
          return out(fn('log', c.n > 0 ? inside : fn('abs', inside)), 'This is a standard integral from the formula sheet.')
        }
      }
    } else if (!has(f.b, v)) {
      const l = linear(f.e, v)
      const isE = key(f.b) === 'e'
      if (l) return out(div(f, mul(l.a, fn('log', f.b))), (isE ? 'The exponential function is its own integral.' : 'Divide by the log of the base.') + (isNum(l.a, 1) ? '' : inside(l)))
    }
  }
  if (f.k === '*' && f.a.length === 2 && f.a.every((x) => x.k === 'f') && S.same(f.a[0].a, f.a[1].a)) {
    const l = linear(f.a[0].a, v)
    const names = f.a.map((x) => x.name).sort().join()
    if (l && names === 'sec,tan') return out(div(fn('sec', f.a[0].a), l.a), 'This is the derivative of sec, read backwards.')
    if (l && names === 'cot,csc') return out(neg(div(fn('csc', f.a[0].a), l.a)), 'This is the derivative of csc with its sign changed.')
  }
  return null
}

// ───────────── The search ─────────────

/**
 * Find ∫ f dv. The everyday methods are tried first, on f and on simpler ways of
 * writing it; only then answers that need a named function such as erf.
 * `where` lists parts that the answer takes to be positive.
 */
export function solve(f, v, time = 8000) {
  const stop = performance.now() + time
  const ways = [{ f, where: [] }, ...(safe(() => M.forms(f, v)) ?? [])]
  // Short answers win; an answer that assumes something is positive has to be clearly shorter.
  const cost = (r) => S.size(r.F) + (r.where?.length ? 6 : 0) + r.steps.length / 4
  for (const special of [false, true]) {
    let best = null
    const offer = (r, way) => {
      if (!r || !S.agree(S.diff(r.F, v), f, v, way.where)) return
      const F = safe(() => M.neaten(r.F, v))
      const steps = way.f === f ? r.steps.slice() : [step(way.title, way.why, `${tex(f)} = ${tex(way.f)}`), ...r.steps]
      let out = { ...r, steps, where: way.where }
      if (F && !S.same(F, r.F) && S.size(F) <= S.size(r.F) + 2 && S.agree(S.diff(F, v), f, v, way.where)) {
        steps.push(step('Tidy up', 'Write it as simply as possible. Any spare number is covered by the + C.', tex(F)))
        out = { ...out, F, easy: false }
      }
      if (!best || cost(out) < cost(best)) best = out
    }
    // Look for short solutions first, then for longer ones if there is nothing neat.
    for (const [max, left] of [[3, 500], [6, 1000], [16, 2500]]) {
      const fresh = () => ({ depth: 0, max, budget: { left }, failed: new Map(), parts: 0, path: [], stop, special, reverse: { left: 5 } })
      for (const way of ways) {
        if (performance.now() > stop) return best
        offer(attempt(way.f, v, fresh()), way)
        if (best && cost(best) < 12) return best
      }
      if (best && cost(best) > 24) {
        for (const rule of [M.reverse, M.trigFraction, M.tangent, M.rootOfVariable]) offer(safe(() => rule(f, v, fresh(), attempt)), ways[0])
      }
      if (best && cost(best) < 45) return best
    }
    if (best) return best
  }
  return null
}

function attempt(f, v, c) {
  if (c.depth > c.max || c.budget.left-- < 0 || performance.now() > c.stop) return null
  const id = `${v}|${key(f)}`
  // Not worth another look unless there is now more room to search than last time.
  if (c.failed.has(id) && c.failed.get(id) <= c.depth) return null
  if (c.path.includes(id)) return null // going round in circles
  const next = { ...c, depth: c.depth + 1, path: [...c.path, id] }
  for (const rule of RULES) {
    const r = safe(() => rule(f, v, next, attempt, replace))
    // A method that slips up is skipped, so that the next one gets its chance.
    if (r && !safe(() => S.clash(S.diff(r.F, v), f, v))) return r
  }
  c.failed.set(id, c.depth)
  return null
}

function special(f, v, c) {
  return c.special ? (M.namedFunction(f, v) ?? M.lowerPower(f, v, c, attempt) ?? M.bellPower(f, v, c, attempt) ?? M.squaredWave(f, v, c, attempt)) : null
}

function splitTanh(f, v, c) {
  if (f.k !== '^' || f.b.k !== 'f' || f.b.name !== 'tanh' || !S.isInt(f.e) || f.e.n < 2) return null
  const lower = pow(f.b, num(f.e.n - 2))
  return identity(f, sub(lower, mul(lower, pow(fn('cosh', f.b.a), num(-2)))), v, c, 'Use tanh² = 1 − 1/cosh²', '1/cosh² is useful because it is the derivative of tanh.')
}

/** Fractions inside fractions, or a common factor on top and bottom. */
function simplifyFraction(f, v, c) {
  const r = R.read(f, v)
  if (!r) return null
  const g = R.node(r, v)
  if (S.same(g, f)) return null
  return identity(f, g, v, c, 'Simplify the fraction', 'Write it as one fraction and cancel anything the top and bottom share.')
}

const RULES = [constant, (f, v) => standard(f, v), special, constantOut, splitSum, substituteBracket, multiplyOutPowers, trigPowers, trigProducts, M.secantPowers, M.matchingAngles, rational, M.quadraticPower, (f, v, c) => substituteInner(f, v, c), rootOfSquares, M.sinMinusCos, M.trigFraction,
  M.rootOfQuadratic, byParts, substituteLinear, squareOverRoot, repeatedSquare, M.rationalise, M.wholeRoot, M.rootOfVariable, M.tangent,
  splitTanh, multiplyOut, M.reverse, M.hyperbolic, simplifyFraction]

function constant(f, v) {
  if (has(f, v)) return null
  const F = mul(f, sym(v))
  return { F, easy: true, steps: [step('Integrate', `The integral of a constant is the constant times ${v}.`, eq(f, v, F))] }
}

function constantOut(f, v, c) {
  const [k, g] = constants(f, v)
  if (isNum(k, 1)) return null
  const r = attempt(g, v, c)
  if (!r) return null
  const F = scale(k, r.F)
  if (r.easy) {
    return { F, easy: true, steps: [step('Integrate', r.steps[0].why, `${eq(f, v, F)}`)] }
  }
  return {
    F,
    steps: [
      step('Take the constant outside', 'A constant that multiplies can wait outside the integral.', `${Int(f, v)} = ${isNum(k, -1) ? '-' : texIn(k)} ${Int(g, v)}`),
      ...r.steps,
      step('Bring the constant back', 'Multiply everything by the constant you took outside.', eq(f, v, F)),
    ],
  }
}

/** k·F, spreading k over a sum so the answer has no needless brackets. */
const scale = (k, F) => (F.k === '+' ? add(...F.a.map((t) => mul(k, t))) : mul(k, F))

function splitSum(f, v, c) {
  if (f.k !== '+') return null
  const rs = []
  const terms = S.ordered(f)
  for (const t of terms) {
    const r = attempt(t, v, c)
    if (!r) return null
    rs.push(r)
  }
  const F = add(...rs.map((r) => r.F))
  const easy = terms.filter((_, i) => rs[i].easy)
  const steps = [step('Split it up', 'The integral of a sum is the sum of the integrals, so take the terms one at a time.',
    `${Int(f, v)} = ${terms.map((t, i) => {
      const minus = S.coef(t)[0].n < 0
      return `${minus ? '- ' : i ? '+ ' : ''}${Int(minus ? neg(t) : t, v)}`
    }).join(' ')}`)]
  if (easy.length) {
    const whys = [...new Set(rs.filter((r) => r.easy).map((r) => r.steps[0].why))]
    steps.push(step(easy.length === rs.length ? 'Integrate each term' : 'Do the easy terms', whys.slice(0, 2).join(' '), ...terms.map((t, i) => rs[i].easy && eq(t, v, rs[i].F)).filter(Boolean)))
  }
  rs.forEach((r) => !r.easy && steps.push(...r.steps))
  steps.push(step('Add the pieces up', 'Put the results back together.', eq(f, v, F)))
  return { F, steps }
}

// ───────────── Substitution ─────────────

function candidates(f, v) {
  const out = new Map()
  const visit = (x) => {
    if (!has(x, v)) return
    if (x.k !== 's' && x !== f) out.set(key(x), x)
    if (x.k === 'f' || x.k === '^') out.set(key(x), x)
    S.kids(x).forEach(visit)
  }
  visit(f)
  for (const x of [...out.values()]) {
    if (x.k !== '^') continue
    if (key(x.b) === 'e' && !has(S.div(x.e, sym(v)), v)) out.set(key(pow(x.b, sym(v))), pow(x.b, sym(v)))
    if (x.b.k === 's' && x.e.k === 'n' && x.e.d === 2 && x.e.n > 0) {
      // √x·g(x³): u = x^(3/2)
      for (const n of [3, 5]) if (x.e.n === n - 2) out.set(`half${n}`, pow(x.b, num(n, 2)))
    }
    if (x.b.k === 's' && x.e.k === 'n' && x.e.d === 2) out.set(key(S.sqrt(x.b)), S.sqrt(x.b))
    if (x.b.k === 's' && S.isInt(x.e) && x.e.n >= 4 && x.e.n <= 60) {
      for (let d = 2; d < x.e.n; d++) if (x.e.n % d === 0) out.set(key(pow(x.b, num(d))), pow(x.b, num(d)))
    }
  }
  // A power of sin, ln … is no use as u: the function itself does the same job.
  return [...out.values()].filter((u) => u.k !== '*' && !linear(u, v) && !(u.k === '^' && u.b.k === 'f'))
}

/** Rewrite q in terms of U = u(v); null if some v is left over. */
function replace(q, u, v, U) {
  const same = (x) => {
    // e^(A + B) = e^A · e^B, and either part may involve u
    if (x.k === '^' && key(x.b) === 'e' && x.e.k === '+' && u.k === '^' && key(u.b) === 'e' && !S.same(x, u)) {
      const inside = replace(x.e, u, v, U)
      if (inside && !has(inside, v)) return pow(S.E, inside)
      const [cu, ru] = S.coef(u.e)
      let k = num(0)
      const others = x.e.a.filter((t) => {
        const [ct, rt] = S.coef(t)
        if (!S.same(rt, ru) || S.nDiv(ct, cu).d !== 1) return true
        k = S.nAdd(k, S.nDiv(ct, cu))
        return false
      })
      if (k.n) return mul(pow(U, k), pow(S.E, S.rewrite(add(...others), same)))
    }
    if (key(x) === key(u)) return U
    // vⁿ from u = v^(m/2)
    if (u.k === '^' && u.b.k === 's' && u.e.k === 'n' && u.e.n > 1 && u.e.d === 2 && x.k === '^' && S.same(x.b, u.b) && x.e.k === 'n' && S.nDiv(x.e, u.e).d === 1) return pow(U, S.nDiv(x.e, u.e))
    if (u.k === '^' && u.e.k === 'n' && u.e.n === 1 && key(x) === key(u.b)) return pow(U, num(u.e.d)) // x = (√x)²
    if (u.k === '^' && x.k === '^' && S.same(x.b, u.b)) {
      const [ce, re] = S.coef(x.e)
      const [cu, ru] = S.coef(u.e)
      const n = S.nDiv(ce, cu)
      // √(x²) is |x|, not x, so only whole powers are safe when the base can be negative.
      const safePower = n.d === 1 || cu.d > 1 || key(u.b) === 'e' || u.b.k === 'n'
      if (S.same(re, ru) && safePower) return pow(U, n)
    }
    return undefined
  }
  let r = S.rewrite(q, same)
  if (!has(r, v)) return r
  // u = ln v, so v = eᵘ
  if (u.k === 'f' && u.name === 'log' && u.a.k === 's') return S.subst(r, v, pow(S.E, U))
  // u = a·vⁿ + b, so vⁿ = (u − b) / a
  if (u.k === '+' && u.a.length === 2) {
    const b = u.a.find((t) => !has(t, v))
    const [a, p] = S.coef(u.a.find((t) => has(t, v)))
    if (b && (p.k === '^' || p.k === 's')) {
      const back = div(sub(U, b), a)
      const base = p.k === '^' ? p : { b: p, e: ONE }
      r = S.rewrite(r, (x) => {
        const [xb, xe] = x.k === '^' ? [x.b, x.e] : [x, ONE]
        if (!S.same(xb, base.b) || xe.k !== 'n' || base.e.k !== 'n') return undefined
        const n = S.nDiv(xe, base.e)
        return n.d === 1 ? pow(back, n) : undefined
      })
      if (!has(r, v)) return r
    }
  }
  return null
}

const freshLetter = (f, v) => ['u', 't', 's', 'z', 'p', 'q'].find((n) => n !== v && !has(f, n))

function trySubstitution(f, u, v, c, why) {
  const name = freshLetter(f, v)
  const U = sym(name)
  const du = S.diff(u, v)
  const flat = (x) => (x.k === '*' ? mul(...x.a.map(S.factorOut)) : S.factorOut(x))
  const q = mul(flat(f), pow(flat(du), MINUS))
  let g = replace(q, u, v, U)
  if (!g && /sin|cos|tan|sec|csc|cot/.test(key(q))) {
    const partly = S.rewrite(q, (x) => (S.same(x, u) ? U : undefined))
    g = replace(M.toSinCos(partly), M.toSinCos(u), v, U)
  }
  if (!g || S.size(g) > S.size(f) + 6) return null
  const r = attempt(g, name, c)
  if (!r) return null
  const back = S.subst(r.F, name, u)
  // ln|u| does not need its bars once u is known to be positive.
  const F = S.rewrite(back, (x) => (x.k === 'f' && x.name === 'log' && x.a.k === 'f' && x.a.name === 'abs' && positive(x.a.a, v) ? fn('log', x.a.a) : undefined))
  return {
    F,
    steps: [
      step('Substitute', why, `${name} = ${tex(u)}`, `d${name} = ${isNum(du, 1) ? '' : texIn(S.tidy(du))}\\,d${v}`),
      step(`Rewrite it with ${name}`, `Swap every ${v} for ${name}. The integral should now look simpler.`, `${Int(f, v)} = ${Int(g, name)}`),
      ...r.steps,
      step(`Change back to ${v}`, `Put ${tex(u).length < 12 ? 'the original expression' : 'the full expression'} back in place of ${name}.`, eq(f, v, F)),
    ],
  }
}

/** First only sums (the bottom of a fraction, the inside of a root); the rest come later. */
function substituteBracket(f, v, c) {
  const [t, b] = S.fraction(f)
  const isRational = S.toPoly(t, v) && S.toPoly(b, v)
  return substituteInner(f, v, c, isRational ? (u) => u.k === '+' : undefined)
}

function substituteInner(f, v, c, only = () => true) {
  const list = candidates(f, v).filter(only).sort((a, b) => S.size(b) - S.size(a))
  for (const u of list) {
    const r = safe(() => trySubstitution(f, u, v, c, 'Part of this function is the derivative of another part (give or take a constant). That is the sign to substitute.'))
    if (r) return r
  }
  return null
}

function substituteLinear(f, v, c) {
  const seen = new Map()
  const visit = (x) => {
    if (x.k === '^' && x.e.k === 'n' && x.b.k === '+' && linear(x.b, v)) seen.set(key(x.b), x.b)
    S.kids(x).forEach(visit)
  }
  visit(f)
  for (const u of seen.values()) {
    const r = safe(() => {
      const name = freshLetter(f, v)
      const g0 = replace(div(f, S.diff(u, v)), u, v, sym(name))
      if (!g0) return null
      const g = S.expand(g0)
      const inner = attempt(g, name, c)
      if (!inner) return null
      const F = S.subst(inner.F, name, u)
      const l = linear(u, v)
      return {
        F,
        steps: [
          step('Substitute', `Let ${name} be the awkward bracket. Then ${v} can be written with ${name} too.`, `${name} = ${tex(u)} \\qquad ${v} = ${tex(S.expand(div(sub(sym(name), l.b), l.a)))}`, `d${name} = ${isNum(l.a, 1) ? '' : tex(l.a)}\\,d${v}`),
          step(`Rewrite it with ${name}`, 'Swap everything over, then multiply out.', `${Int(f, v)} = ${Int(g, name)}`),
          ...inner.steps,
          step(`Change back to ${v}`, `Put the original bracket back in place of ${name}.`, eq(f, v, F)),
        ],
      }
    })
    if (r) return r
  }
  return null
}

// ───────────── Multiplying out ─────────────

function expandRule(f, v, c, test) {
  const g = S.expand(f)
  if (S.same(g, f) || g.k !== '+' || g.a.length > 9 || !test(g)) return null
  const r = attempt(g, v, c)
  if (!r) return null
  return { F: r.F, steps: [step('Multiply it out first', 'Separate terms are easier to integrate than a product.', `${tex(f)} = ${tex(g)}`), ...r.steps] }
}

function multiplyOutPowers(f, v, c) {
  return expandRule(f, v, c, (g) => g.a.every((t) => {
    const r = constants(t, v)[1]
    return isNum(r, 1) || r.k === 's' || (r.k === '^' && r.b.k === 's' && r.b.name === v && r.e.k === 'n')
  }))
}

function multiplyOut(f, v, c) {
  return expandRule(f, v, c, () => true)
}

// ───────────── Trigonometric powers ─────────────

function trigPowers(f, v, c) {
  const fs = f.k === '*' ? f.a : [f]
  const p = {}
  let u = null
  for (const x of fs) {
    const [b, e] = x.k === '^' ? [x.b, x.e] : [x, ONE]
    if (b.k !== 'f' || !['sin', 'cos', 'tan', 'sec'].includes(b.name) || e.k !== 'n') return null
    if (u && !S.same(u, b.a)) return null
    u = b.a
    p[b.name] = e
  }
  const l = linear(u, v)
  if (!l) return null
  const sin = fn('sin', u)
  const cos = fn('cos', u)
  const whole = (e) => e && e.d === 1 && e.n > 0

  if (p.tan || p.sec) {
    if (p.sin || p.cos) return null
    const tan = fn('tan', u)
    const sec = fn('sec', u)
    // tanⁿ: swap one tan² for sec² − 1
    if (!p.sec && whole(p.tan) && p.tan.n >= 2) {
      const lower = pow(tan, num(p.tan.n - 2))
      const g = add(mul(lower, sq(sec)), neg(lower))
      return identity(f, g, v, c, 'Use tan² = sec² − 1', 'sec² is useful because it is the derivative of tan.', `\\tan^{2} ${texIn(u)} = \\sec^{2} ${texIn(u)} - 1`)
    }
    // even power of sec: keep one sec², turn the rest into tan
    if (whole(p.sec) && p.sec.n % 2 === 0 && p.sec.n >= 4) {
      const g = mul(pow(tan, p.tan ?? num(0)), pow(add(sq(tan), ONE), num(p.sec.n / 2 - 1)), sq(sec))
      return identity(f, g, v, c, 'Use sec² = 1 + tan²', 'Keep one sec² back, because it is the derivative of tan.', `\\sec^{2} ${texIn(u)} = 1 + \\tan^{2} ${texIn(u)}`)
    }
    if (!p.tan && whole(p.sec) && p.sec.n === 3) {
      const F = div(add(mul(sec, tan), fn('log', fn('abs', add(sec, tan)))), mul(TWO, l.a))
      return {
        F,
        steps: [
          step('Use parts on sec³', 'Split it as sec times sec², since sec² is easy to integrate.', `\\int \\sec^{3} t\\,dt = \\sec t \\tan t - \\int \\sec t \\tan^{2} t\\,dt`),
          step('Use tan² = sec² − 1', 'The integral you started with comes back on the right.', `\\int \\sec^{3} t\\,dt = \\sec t \\tan t - \\int \\sec^{3} t\\,dt + \\int \\sec t\\,dt`),
          step('Collect the two copies', 'Add the sec³ integral to both sides, then halve.', eq(f, v, F)),
        ],
      }
    }
    return null
  }

  const m = p.sin ?? num(0)
  const n = p.cos ?? num(0)
  // An odd power: save one factor for the substitution
  for (const [odd, other, saved, kept, sign] of [[m, n, sin, cos, MINUS], [n, m, cos, sin, ONE]]) {
    if (!whole(odd) || odd.n % 2 === 0 || (odd.n === 1 && isNum(other, 0))) continue
    const name = freshLetter(f, v)
    const U = sym(name)
    const body = S.expand(mul(sign, div(ONE, l.a), pow(sub(ONE, sq(U)), num((odd.n - 1) / 2)), pow(U, other)))
    const r = attempt(body, name, c)
    if (!r) continue
    const F = S.subst(r.F, name, kept)
    const word = saved.name
    return {
      F,
      steps: [
        ...(odd.n > 1 ? [step(`Save one ${word}`, `The power of ${word} is odd. Keep one back and change the others using sin² + cos² = 1.`, `${tex(f)} = ${tex(mul(pow(kept, other), pow({ k: '+', a: [ONE, neg(sq(kept))] }, num((odd.n - 1) / 2))))} \\cdot ${tex(saved)}`)] : []),
        step('Substitute', `The ${word} you kept is what you need for d${name}.`, `${name} = ${tex(kept)} \\qquad d${name} = ${tex(S.diff(kept, v))}\\,d${v}`),
        step(`Rewrite it with ${name}`, 'Now it is only powers.', `${Int(f, v)} = ${Int(body, name)}`),
        ...r.steps,
        step(`Change back to ${v}`, `Put ${kept.name} back in place of ${name}.`, eq(f, v, F)),
      ],
    }
  }
  // Both even: half-angle formulas
  if (m.d === 1 && n.d === 1 && m.n >= 0 && n.n >= 0 && m.n + n.n >= 2) {
    const dbl = fn('cos', S.expand(mul(TWO, u)))
    const s2 = div(sub(ONE, dbl), TWO)
    const c2 = div(add(ONE, dbl), TWO)
    const g = S.expand(mul(pow(s2, num(m.n / 2)), pow(c2, num(n.n / 2))))
    const lines = []
    if (m.n) lines.push(`${tex(sq(sin))} = \\frac{1 - ${tex(dbl)}}{2}`)
    if (n.n) lines.push(`${tex(sq(cos))} = \\frac{1 + ${tex(dbl)}}{2}`)
    return identity(f, g, v, c, 'Use the half-angle formula', 'Even powers of sine and cosine can’t be integrated directly. These identities lower the power.', ...lines)
  }
  return null
}

function identity(f, g, v, c, title, why, ...lines) {
  const r = attempt(g, v, c) ?? attempt(S.expand(g), v, c)
  if (!r) return null
  return { F: r.F, steps: [step(title, why, ...lines, `${Int(f, v)} = ${Int(g, v)}`), ...r.steps] }
}

/** sin(ax)·cos(bx) and friends, with different angles. */
function trigProducts(f, v, c) {
  if (f.k !== '*' || !f.a.every((x) => x.k === 'f' && ['sin', 'cos'].includes(x.name) && linear(x.a, v))) return null
  const pair = [f.a[0], f.a.find((x) => !S.same(x.a, f.a[0].a))]
  if (!pair[1]) return null
  const others = f.a.filter((x) => !pair.includes(x))
  const [p, q] = pair[0].name === 'sin' ? pair : [pair[1], pair[0]]
  const minus = S.expand(sub(p.a, q.a))
  const plus = S.expand(add(p.a, q.a))
  let g
  if (p.name === 'sin' && q.name === 'cos') g = add(mul(HALF, fn('sin', plus)), mul(HALF, fn('sin', minus)))
  else if (p.name === 'sin') g = add(mul(HALF, fn('cos', minus)), mul(num(-1, 2), fn('cos', plus)))
  else g = add(mul(HALF, fn('cos', minus)), mul(HALF, fn('cos', plus)))
  g = S.expand(mul(g, ...others))
  return identity(f, g, v, c, 'Turn the product into a sum', 'The product-to-sum formulas replace two multiplied waves with two separate ones.', `${tex(f)} = ${tex(g)}`)
}

// ───────────── Fractions of polynomials ─────────────

function rational(f, v, c) {
  const [T, B] = S.fraction(f)
  if (!has(B, v)) return null
  const P = S.toPoly(T, v)
  const Q = S.toPoly(B, v)
  if (!P || !Q || !P.length || S.deg(Q) > 8) return null

  if (S.deg(P) >= S.deg(Q)) {
    const [q, r] = S.polyDivide(P, Q)
    const rest = r.length ? div(S.fromPoly(r, v), B) : num(0)
    const g = add(S.fromPoly(q, v), rest)
    const a = attempt(g, v, c)
    if (!a) return null
    return { F: a.F, steps: [step('Divide first', 'The top is not of lower degree than the bottom, so do polynomial long division.', `${tex(f)} = ${tex(g)}`), ...a.steps] }
  }

  const { lead, factors } = S.factorPoly(Q)
  if (factors.some((x) => S.deg(x.p) > 2 && !(S.deg(x.p) === 4 && x.m === 1))) return null
  if (factors.length === 1 && S.deg(factors[0].p) === 4) return M.quartic(f, v)
  if (factors.length === 1 && S.deg(factors[0].p) === 1 && factors[0].m === 1) return null

  if (factors.length === 1 && S.deg(factors[0].p) === 2) {
    if (factors[0].m > 1) {
      const g = div(S.fromPoly(P, v), S.factoredNode({ lead, factors }, v))
      return S.same(g, f) ? null : identity(f, g, v, c, 'Factor the bottom', 'It is a perfect power.', `${tex(f)} = ${tex(g)}`)
    }
    return quadraticBottom(f, P, Q, v, c)
  }
  const shared = S.polyGcd(P, Q)
  if (shared.length > 1) {
    const g = div(S.fromPoly(S.polyDivide(P, shared)[0], v), S.fromPoly(S.polyDivide(Q, shared)[0], v))
    return identity(f, g, v, c, 'Cancel the common factor', 'The top and bottom share a factor.', `${tex(f)} = ${tex(g)}`)
  }
  if (factors.length === 1 && S.deg(P) === 0) {
    const g = mul(P[0], pow(lead, MINUS), pow(S.fromPoly(factors[0].p, v), num(-factors[0].m)))
    const a = S.same(g, f) ? null : attempt(g, v, c)
    return a && { F: a.F, steps: [step('Factor the bottom', 'It is a perfect power.', `${tex(f)} = ${tex(g)}`), ...a.steps] }
  }

  // Partial fractions: find the unknown tops by comparing coefficients.
  const N = S.deg(Q)
  const pieces = []
  for (const { p, m } of factors) {
    for (let i = 1; i <= m; i++) for (let j = S.deg(p) - 1; j >= 0; j--) pieces.push({ p, i, j })
  }
  const columns = pieces.map(({ p, i, j }) => {
    let col = [lead]
    for (const o of factors) for (let t = 0; t < o.m - (o.p === p ? i : 0); t++) col = S.polyMul(col, o.p)
    return S.polyMul(col, [...Array(j).fill(num(0)), ONE])
  })
  const values = linearSystem(columns, P, N)
  if (!values) return null
  const LETTERS = 'ABCDEFGHJK'
  const slots = []
  pieces.forEach((q, k) => {
    const old = slots.at(-1)
    if (old && old.p === q.p && old.i === q.i) old.parts.push([k, q.j])
    else slots.push({ p: q.p, i: q.i, parts: [[k, q.j]] })
  })
  const bottomTex = (s) => tex(pow(S.fromPoly(s.p, v), num(s.i)))
  const guess = slots.map((s) => `\\frac{${s.parts.map(([k, j]) => `${LETTERS[k]}${j ? (j > 1 ? `${v}^{${j}}` : v) : ''}`).join(' + ')}}{${bottomTex(s)}}`).join(' + ')
  const cleared = slots.map((s) => {
    const others = mul(...factors.map((o) => pow(S.fromPoly(o.p, v), num(o.m - (o.p === s.p ? s.i : 0)))), lead)
    const top = s.parts.map(([k, j]) => `${LETTERS[k]}${j ? (j > 1 ? `${v}^{${j}}` : v) : ''}`).join(' + ')
    return `${s.parts.length > 1 ? `\\left(${top}\\right)` : top}${isNum(others, 1) ? '' : `${texIn(others)}`}`
  }).join(' + ')
  const g = add(...slots.map((s) => div(add(...s.parts.map(([k, j]) => mul(values[k], pow(sym(v), num(j))))), pow(S.fromPoly(s.p, v), num(s.i)))))
  if (S.same(g, f)) return null
  const a = attempt(g, v, c)
  if (!a) return null
  const factored = S.factoredNode({ lead, factors }, v)
  return {
    F: a.F,
    steps: [
      step('Factor the bottom', 'Partial fractions need the bottom written as factors.', `${tex(S.fromPoly(Q, v))} = ${tex(factored)}`),
      step('Set up partial fractions', 'Give each factor its own fraction with an unknown top.', `\\frac{${tex(S.fromPoly(P, v))}}{${tex(factored)}} = ${guess}`),
      step('Find the unknowns', `Multiply through by the bottom, then compare the powers of ${v} on each side.`, `${tex(S.fromPoly(P, v))} = ${cleared}`, values.map((x, k) => `${LETTERS[k]} = ${tex(x)}`).join(',\\quad ')),
      step('Write the simpler fractions', 'Each of these can be integrated on its own.', `${Int(f, v)} = ${Int(g, v)}`),
      ...a.steps,
    ],
  }
}

/** Solve Σ xₖ·columnₖ = p by elimination, in exact fractions. */
function linearSystem(columns, p, n) {
  const M = Array.from({ length: n }, (_, r) => [...columns.map((q) => q[r] ?? num(0)), p[r] ?? num(0)])
  for (let i = 0; i < n; i++) {
    const at = M.findIndex((row, r) => r >= i && row[i].n !== 0)
    if (at < 0) return null
    ;[M[i], M[at]] = [M[at], M[i]]
    const lead = M[i][i]
    M[i] = M[i].map((x) => S.nDiv(x, lead))
    M.forEach((row, r) => {
      if (r === i || row[i].n === 0) return
      const k = row[i]
      M[r] = row.map((x, j) => S.nAdd(x, S.nMul(MINUS, S.nMul(k, M[i][j]))))
    })
  }
  return M.map((row) => row[n])
}

/** (Bx + C) / (ax² + bx + c), where the bottom does not factor. */
function quadraticBottom(f, P, Q, v, c) {
  const [q0, q1, a] = Q
  const x = sym(v)
  const bottom = S.fromPoly(Q, v)
  const steps = []
  const B = P[1] ?? num(0)
  const C = P[0] ?? num(0)
  let F = num(0)
  let left = C
  if (B.n !== 0) {
    if (q1.n === 0) {
      // Two separate standard integrals
      if (C.n === 0) return null
      const g = add(div(mul(B, x), bottom), div(C, bottom))
      const r = attempt(g, v, c)
      return r && { F: r.F, steps: [step('Split the top', 'One part suits substitution, the other gives arctan.', `${tex(f)} = ${tex(g)}`), ...r.steps] }
    }
    const k = S.nDiv(B, S.nMul(TWO, a))
    left = S.nAdd(C, S.nMul(MINUS, S.nMul(k, q1)))
    if (left.n === 0) return null
    const dQ = S.diff(bottom, v)
    steps.push(step('Split the top', 'Make one part a multiple of the derivative of the bottom. That part becomes a log.',
      `${tex(S.fromPoly(P, v))} = ${isNum(k, 1) ? '' : tex(k)}\\left(${tex(dQ)}\\right)${left.n ? ` ${left.n < 0 ? '-' : '+'} ${tex(left.n < 0 ? neg(left) : left)}` : ''}`))
    const part = mul(k, lnAbs(bottom, v))
    F = part
    steps.push(step('Integrate the first part', 'The top is the derivative of the bottom, so the integral is a log.', `${isNum(k, 1) ? '' : tex(k)}\\int \\frac{${tex(dQ)}}{${tex(bottom)}}\\,d${v} = ${tex(part)}`))
  }
  if (left.n !== 0) {
    const h = S.nDiv(q1, S.nMul(TWO, a))
    const r = S.nAdd(S.nDiv(q0, a), S.nMul(MINUS, S.nMul(h, h)))
    const shifted = add(x, h)
    const front = S.nDiv(left, a)
    const square = `${isNum(h, 0) ? '' : `\\left(${tex(shifted)}\\right)^{2}`} ${r.n < 0 ? '-' : '+'} ${tex(r.n < 0 ? neg(r) : r)}`
    let part
    if (r.n > 0) {
      const k = S.sqrt(r)
      const half = h.d === 2 ? TWO : ONE // (2x − 1)/√3 reads better than (x − 1/2)/(√3/2)
      part = mul(front, div(fn('atan', S.mul(S.expand(mul(half, shifted)), pow(mul(half, k), MINUS))), k))
    } else {
      const k = S.sqrt(neg(r))
      part = mul(front, div(fn('log', fn('abs', div(sub(shifted, k), add(shifted, k)))), mul(TWO, k)))
    }
    if (q1.n) steps.push(step('Complete the square', 'Write the bottom as one square and a constant.', `${tex(bottom)} = ${isNum(a, 1) ? square : `${tex(a)}\\left(${square}\\right)`}`))
    steps.push(step(r.n > 0 ? 'Integrate to an arctan' : 'Integrate to a log', r.n > 0 ? 'A square plus a constant on the bottom gives arctan.' : 'A square minus a constant on the bottom is a standard integral that gives a log.', eq(div(left, bottom), v, part)))
    F = add(F, part)
  }
  if (steps.length > 2) steps.push(step('Add the pieces up', 'Put the results back together.', eq(f, v, F)))
  return { F, steps }
}

// ───────────── Integration by parts ─────────────

const INVERSE = ['log', 'log10', 'asin', 'acos', 'atan', 'asinh', 'acosh', 'atanh']

function byParts(f, v, c) {
  if (c.parts > 12) return null
  const fs = f.k === '*' ? f.a : [f]
  const isInverse = (x) => (x.k === 'f' && INVERSE.includes(x.name)) || (x.k === '^' && x.b.k === 'f' && INVERSE.includes(x.b.name) && S.isInt(x.e) && x.e.n > 0)
  const isPoly = (x) => S.toPoly(x, v) !== null
  const isWave = (x) => (x.k === 'f' && ['sin', 'cos', 'sinh', 'cosh'].includes(x.name) && linear(x.a, v)) || (x.k === '^' && !has(x.b, v) && linear(x.e, v)) || (x.k === '^' && x.b.k === 'f' && ['sec', 'csc'].includes(x.b.name) && isNum(x.e, 2))

  const cyclic = cyclicParts(f, fs, v)
  if (cyclic) return cyclic

  let u
  let why
  const inv = fs.find(isInverse)
  if (inv) {
    u = inv
    why = fs.length === 1 ? 'There is only one function, so use 1 as the second part.' : 'You can differentiate a log or an inverse trig function easily but not integrate it, so make it the first part.'
  } else {
    const poly = fs.filter(isPoly)
    if (!poly.length || poly.length === fs.length) return null
    const others = fs.filter((x) => !isPoly(x))
    if (!others.every(isWave) && others.length > 2) return null
    u = mul(...poly)
    if (u.k === '*' || poly.length > 1) u = S.expand(u)
    why = 'This is a product, so use integration by parts. Make the polynomial the first part, because it gets simpler each time you differentiate it.'
  }
  const dv = div(f, inv ? u : mul(...fs.filter(isPoly)))
  const V = attempt(dv, v, c)
  if (!V || (!V.easy && V.steps.length > 6)) return null
  const du = S.tidy(S.diff(u, v))
  const rest0 = mul(V.F, du)
  let rest = S.tidy(rest0)
  if (/tan|sec|csc|cot/.test(key(rest))) {
    const plain = M.toSinCos(rest)
    if (S.size(plain) < S.size(rest)) rest = plain
  }
  if (rest.k === '*' && isPoly(rest)) rest = S.expand(rest)
  if (S.size(rest) > S.size(f) + 14) return null
  // The constant in front of the new integral stays outside.
  const [k, g] = constants(rest, v)
  const r = attempt(g, v, { ...c, parts: c.parts + 1 })
  if (!r) return null
  const uv = V.F.k === '+' ? S.expand(mul(u, V.F)) : mul(u, V.F)
  const F = add(uv, scale(neg(k), r.F))
  // The letters of the formula must differ from the one being integrated.
  const [p, q] = v === 'u' ? ['p', 'q'] : v === 'v' ? ['u', 'w'] : ['u', 'v']
  const lead = `${tex(uv)} ${k.k === 'n' && k.n < 0 ? '+' : '-'} ${(() => {
    const front = k.k === 'n' && k.n < 0 ? neg(k) : k
    return isNum(front, 1) ? '' : texIn(front)
  })()}`
  return {
    F,
    steps: [
      step(c.parts ? 'Use parts again' : 'Pick the two parts', c.parts ? 'There is still a product, so do the same again.' : why,
        `${p} = ${tex(u)} \\qquad d${q} = ${isNum(dv, 1) ? '' : texIn(dv)}\\,d${v}`, `d${p} = ${isNum(du, 1) ? '' : texIn(du)}\\,d${v} \\qquad ${q} = ${tex(V.F)}`),
      step('Use the formula', 'The formula swaps this integral for one that should be easier.',
        ...(c.parts ? [] : [`\\int ${p}\\,d${q} = ${p}${q} - \\int ${q}\\,d${p}`]), `${Int(f, v)} = ${lead}${Int(g, v)}`),
      ...r.steps,
      step('Put it together', 'Swap that result back in. Watch the sign in front: it applies to every term.', eq(f, v, F)),
    ],
  }
}

/** e^(ax)·sin(bx) or e^(ax)·cos(bx): using parts twice brings the integral back. */
function cyclicParts(f, fs, v) {
  if (fs.length !== 2) return null
  const ex = fs.find((x) => x.k === '^' && key(x.b) === 'e' && linear(x.e, v))
  const w = fs.find((x) => x.k === 'f' && ['sin', 'cos'].includes(x.name) && linear(x.a, v))
  if (!ex || !w) return null
  const a = linear(ex.e, v).a
  const b = linear(w.a, v).a
  const other = fn(w.name === 'sin' ? 'cos' : 'sin', w.a)
  const sign = w.name === 'sin' ? MINUS : ONE
  const total = add(sq(a), sq(b))
  const F = div(mul(ex, add(mul(a, w), mul(sign, b, other))), total)
  const r = div(b, a)
  const uv = div(mul(w, ex), a)
  const second = mul(div(b, sq(a)), other, ex)
  const show = (x, first) => {
    const minus = S.coef(x)[0].n < 0
    return `${minus ? '- ' : first ? '' : '+ '}${tex(minus ? neg(x) : x)}`
  }
  const times = (x, body) => {
    const minus = S.coef(x)[0].n < 0
    const p = minus ? neg(x) : x
    return `${minus ? '- ' : '+ '}${isNum(p, 1) ? '' : texIn(p)}${body}`
  }
  return {
    F,
    steps: [
      step('Call the integral I', 'Neither part ever disappears, so plan to use parts twice and watch the integral come back.', `I = ${Int(f, v)}`),
      step('Use parts once', `Let u be the ${w.name === 'sin' ? 'sine' : 'cosine'} and dv the exponential.`, `I = ${show(uv, true)} ${times(mul(sign, r), Int(mul(ex, other), v))}`),
      step('Use parts again', 'Make the same choice of u as before, or you will undo your work.', `I = ${show(uv, true)} ${show(mul(sign, second))} ${times(neg(sq(r)), 'I')}`),
      step('Solve for I', 'I is on both sides, so collect it like any unknown.', `${texIn(add(ONE, sq(r)))}\\,I = ${show(uv, true)} ${show(mul(sign, second))}`, `I = ${tex(F)}`),
    ],
  }
}

// ───────────── √(a² − x²) and relatives ─────────────

function rootOfSquares(f, v) {
  if (f.k !== '^' || key(f.e) !== '1/2') return null
  const p = S.toPoly(f.b, v)
  if (!p || S.deg(p) !== 2 || p[1].n !== 0) return null
  const [c, , a] = p
  const x = sym(v)
  if (a.n < 0 && c.n > 0) {
    const A = neg(a)
    const r = S.sqrt(div(c, A))
    const F = add(div(mul(x, f), TWO), mul(div(c, mul(TWO, S.sqrt(A))), fn('asin', div(x, r))))
    const front = div(c, S.sqrt(A))
    return {
      F,
      steps: [
        step('Substitute with sine', 'The root of a constant minus a square points to a sine, because 1 − sin² = cos².', `${v} = ${isNum(r, 1) ? '' : tex(r)}\\sin\\theta \\qquad d${v} = ${isNum(r, 1) ? '' : tex(r)}\\cos\\theta\\,d\\theta`),
        step('The root disappears', 'Every part turns into cosine.', `${Int(f, v)} = ${isNum(front, 1) ? '' : tex(front)}\\int \\cos^{2}\\theta\\,d\\theta`),
        step('Use the half-angle formula', 'This lowers the power so you can integrate.', `\\int \\cos^{2}\\theta\\,d\\theta = \\int \\frac{1 + \\cos 2\\theta}{2}\\,d\\theta = \\frac{\\theta}{2} + \\frac{\\sin\\theta\\cos\\theta}{2}`),
        step(`Change back to ${v}`, 'Use the substitution to replace θ, sin θ and cos θ.', eq(f, v, F)),
      ],
    }
  }
  if (isNum(a, 1)) {
    const inside = add(x, f)
    const F = add(div(mul(x, f), TWO), mul(div(c, TWO), fn('log', c.n > 0 ? inside : fn('abs', inside))))
    return { F, steps: [step('Use a standard result', 'This comes from a tan or sec substitution and is on most formula sheets.', eq(f, v, F))] }
  }
  return null
}

/** x²/√(ax² + c): write x² using what is under the root. */
function squareOverRoot(f, v, c) {
  if (f.k !== '*' || f.a.length !== 2) return null
  const root = f.a.find((x) => x.k === '^' && key(x.e) === '-1/2')
  const top = f.a.find((x) => x !== root)
  if (!root || !S.same(top, sq(sym(v)))) return null
  const p = S.toPoly(root.b, v)
  if (!p || S.deg(p) !== 2 || p[1].n !== 0) return null
  const g = add(div(S.sqrt(root.b), p[2]), mul(neg(div(p[0], p[2])), root))
  return identity(f, g, v, c, 'Split the top', `Write ${v}² using the expression under the root, so that part of it cancels.`, `${tex(f)} = ${tex(g)}`)
}

/** 1/(x² + c)ⁿ */
function repeatedSquare(f, v, c) {
  if (f.k !== '^' || !S.isInt(f.e) || f.e.n > -2) return null
  const p = S.toPoly(f.b, v)
  if (!p || S.deg(p) !== 2 || p[1].n !== 0 || !isNum(p[2], 1) || p[0].n === 0) return null
  const n = -f.e.n
  const k = mul(num(2 * (n - 1)), p[0])
  const first = div(sym(v), mul(k, pow(f.b, num(n - 1))))
  const g = pow(f.b, num(1 - n))
  const r = attempt(g, v, c)
  if (!r) return null
  const m = div(num(2 * n - 3), k)
  const F = add(first, scale(m, r.F))
  return {
    F,
    steps: [
      step('Use the reduction formula', `It comes from integration by parts and lowers the power of the bottom by one.`, `${Int(f, v)} = ${tex(first)} + ${texIn(m)}${Int(g, v)}`),
      ...r.steps,
      step('Put it together', 'Swap that result back in.', eq(f, v, F)),
    ],
  }
}
