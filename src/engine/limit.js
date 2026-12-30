// Limits: try the point, name the form, then use the right tool as often as needed.
// Every value is checked by moving in on the point numerically.
import nerdamer from 'nerdamer'
import { normalize, cleanVar, tex as libTex, writtenTex, parse, numericFn, evalNumber, valueOf, fmt, exactWithApprox, unevaluated, otherLetters, MathError } from './common.js'
import * as S from './sym.js'

const { tex } = S
const step = (title, why, ...lines) => ({ title, why, tex: lines })
const NO_LIMIT = '\\text{The limit does not exist}'

/** Approach the point numerically; returns a number, ±Infinity, or NaN (no limit). */
export function numericLimit(fn, a, side) {
  const settled = plateau(fn, a, side)
  if (!Number.isNaN(settled)) return settled
  const xs = []
  if (Number.isFinite(a)) for (let k = 2; k <= 9; k++) xs.push(a + side * 10 ** -k)
  else for (let k = 2; k <= 9; k++) xs.push(Math.sign(a) * 10 ** k)
  const ys = xs.map(fn)
  // Exponentials overflow far out; judge those by the nearer points.
  if (ys.some((y, i) => Number.isNaN(y) && i > 1 && Math.abs(ys[i - 1]) > 1e100)) return Math.sign(ys.findLast((y) => !Number.isNaN(y))) * Infinity
  const tail = ys.slice(-5)
  if (tail.some((y) => Number.isNaN(y))) return NaN
  if (tail.every((y) => y > 0) && (tail.at(-1) === Infinity || (tail.at(-1) > 1e6 && tail.at(-1) > tail[0] * 10))) return Infinity
  if (tail.every((y) => y < 0) && (tail.at(-1) === -Infinity || (tail.at(-1) < -1e6 && tail.at(-1) < tail[0] * 10))) return -Infinity
  // Slow growth such as ln x: every step adds about the same amount.
  const d = tail.slice(1).map((y, i) => y - tail[i])
  if (Math.abs(d[0]) > 0.5 && d.every((q) => Math.abs(q - d[0]) < 0.05 * Math.abs(d[0]))) return Math.sign(d[0]) * Infinity
  return NaN
}

/**
 * The value the function settles on. The first level stretch is used, not the last:
 * very close in, rounding swamps the answer ((x − sin x)/x³ turns to noise below 10⁻⁵).
 */
function plateau(fn, a, side) {
  const ys = []
  for (let k = 2; k <= 18; k++) ys.push(fn(Number.isFinite(a) ? a + side * 10 ** (-k / 2) : Math.sign(a) * 10 ** (k / 2)))
  let best = null
  for (let i = 2; i < ys.length; i++) {
    const [p, q, r] = [ys[i - 2], ys[i - 1], ys[i]]
    const move = Math.max(Math.abs(r - q), Math.abs(q - p))
    if (!Number.isFinite(move)) continue
    const scale = Math.max(1, Math.abs(r))
    // It had nearly settled and is now jumping about: that is rounding error.
    if (best && best.move < 1e-4 && move > 5 * best.move) break
    if (move < 2e-6 * scale) {
      best = { r, move: 0 }
      break
    }
    if (move < 2e-3 * scale && (!best || move < best.move)) best = { r, move }
  }
  if (!best) return NaN
  return Math.abs(best.r) < Math.max(1e-5, 2 * best.move) ? 0 : Number(best.r.toPrecision(7))
}

function symbolicLimit(f, v, a, aStr, side) {
  const where = Number.isFinite(a) ? `, ${side < 0 ? 'left' : 'right'}` : ''
  const point = a === Infinity ? 'Infinity' : a === -Infinity ? '-Infinity' : `(${aStr})`
  try {
    const r = nerdamer(`limit(${f}, ${v}, ${point}${where})`).toString()
    return unevaluated(r, 'limit') || /undefined|NaN/.test(r) ? null : r
  } catch {
    return null
  }
}

const close = (p, q) => p === q || (Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) < 2e-3 * Math.max(1, Math.abs(q)))
const isZero = (y) => Math.abs(y) < 1e-9
const isBig = (y) => Math.abs(y) === Infinity

// ───────────── Working ─────────────

let typedAsFraction = false

/**
 * Work towards the limit of x as v → a. Returns { value, exact, steps } or null.
 * `value` is a number or ±Infinity; `exact` an expression when one is known.
 */
function work(x, v, a, point, side, arrow, depth = 0) {
  if (depth > 6) return null
  const lim = (y) => `\\lim_{${arrow}} ${y.k === '+' ? `\\left(${tex(y)}\\right)` : tex(y)}`
  const near = (y) => numericLimit((t) => S.evaluate(y, { [v]: t }), a, side || 1)
  const finish = (y, title, why) => {
    const e = put(y, v, point)
    return e && { value: S.evaluate(e), exact: e, steps: [step(title, why, `${lim(y)} = ${tex(e)}`)] }
  }

  if (depth > 0) {
    const e = put(x, v, point)
    if (e && close(S.evaluate(e), near(x))) return finish(x, 'Put the value in', 'Nothing goes wrong now, so just substitute.')
  }

  // f^g with something undecided in it: 1^∞, 0^0, ∞^0
  if (x.k === '^' && S.has(x.e, v) && S.has(x.b, v)) {
    const [b, e] = [near(x.b), near(x.e)]
    const form = close(b, 1) && isBig(e) ? '1^{\\infty}' : isZero(b) && isZero(e) ? '0^0' : isBig(b) && isZero(e) ? '\\infty^0' : null
    if (!form) return null
    const ln = S.mul(x.e, S.fn('log', x.b))
    const r = work(ln, v, a, point, side, arrow, depth + 1)
    if (!r) return null
    const exact = r.exact ? S.pow(S.E, r.exact) : null
    const value = Math.exp(r.value)
    return {
      value,
      exact: isBig(r.value) ? (r.value < 0 ? S.ZERO : null) : exact,
      steps: [
        step('Name the form', 'This form has no fixed value, so it needs more work.', form),
        step('Take logs', 'A log brings the power down to the ground.', `y = ${tex(x)}`, `\\ln y = ${tex(ln)}`),
        ...r.steps,
        step('Undo the log', 'ln y goes to that value, so y goes to e to that value.', `y \\to e^{${r.exact ? tex(r.exact) : fmt(r.value)}}${exact && !isBig(r.value) && tex(exact) !== `e^{${tex(r.exact)}}` ? ` = ${tex(exact)}` : ''}`),
      ],
    }
  }

  // ∞ − ∞: put everything over one denominator
  if (x.k === '+') {
    const parts = x.a.map(near)
    if (parts.some((y) => y === Infinity) && parts.some((y) => y === -Infinity)) {
      const one = S.together(x)
      if (one.k !== '+' && !S.same(one, x)) {
        const r = work(one, v, a, point, side, arrow, depth + 1)
        if (r) return { ...r, steps: [step('Name the form', 'Two huge quantities are pulling against each other, so this has no fixed value yet.', '\\infty - \\infty'), step('Make it one fraction', 'Put everything over the same bottom.', `${lim(x)} = ${lim(one)}`), ...r.steps] }
      }
      const c = conjugate(x, v, a, point, side, arrow, depth, lim)
      if (c) return c
    }
  }

  let [top, bottom] = S.fraction(x)
  const steps = []
  // Something bounded times something that vanishes: squeeze
  const wave = top.k === '*' && top.a.find((f) => f.k === 'f' && ['sin', 'cos'].includes(f.name) && Number.isNaN(near(f)))
  if (wave) {
    const rest = S.div(x, wave)
    if (isZero(near(rest))) {
      const size = tex(S.fn('abs', rest))
      return { value: 0, exact: S.ZERO, steps: [
        step('Squeeze it', `${wave.name === 'sin' ? 'Sine' : 'Cosine'} keeps jumping about, but it always stays between −1 and 1. So the whole function is trapped between two simpler ones.`, `-${size} \\le ${tex(x)} \\le ${size}`),
        step('Both ends go to 0', 'The function is caught in the middle, so it has to go to 0 as well.', `\\lim_{${arrow}} ${size} = 0`),
      ] }
    }
  }
  // 0 · ∞: turn the product into a fraction
  if (!S.has(bottom, v) && top.k === '*') {
    const fs = top.a.filter((f) => S.has(f, v))
    const c = S.div(x, S.mul(...fs))
    const zeros = fs.filter((f) => isZero(near(f)))
    const bigs = fs.filter((f) => isBig(near(f)))
    if (zeros.length && bigs.length) {
      const rest = fs.filter((f) => !zeros.includes(f))
      // Logs go on top: they are the ones that differentiating tames.
      const down = rest.some((f) => /log/.test(S.key(f))) || zeros.every((f) => f.k === '^') ? zeros : rest
      const up = fs.filter((f) => !down.includes(f))
      top = S.mul(c, ...up)
      bottom = S.pow(S.mul(...down), S.MINUS)
      if (!typedAsFraction) {
      steps.push(step('Name the form', 'One part shrinks to 0 while the other grows without end, so this has no fixed value yet.', '0 \\cdot \\infty'))
      steps.push(step('Write it as a fraction', 'l’Hôpital’s rule only works on fractions, so move one factor to the bottom.', `${lim(x)} = \\lim_{${arrow}} \\frac{${tex(top)}}{${tex(bottom)}}`))
      }
    }
  }

  if (S.has(bottom, v)) {
    const P = safe(() => S.toPoly(top, v))
    const Q = safe(() => S.toPoly(bottom, v))
    if (P && Q && !steps.length) {
      const r = Number.isFinite(a) ? cancel(P, Q, x, v, point, lim, finish) : highestPower(P, Q, x, v, a, arrow)
      if (r) return r
    }
    const r = hopital(top, bottom, v, a, point, side, arrow, near)
    if (r) return { ...r, steps: [...steps, ...r.steps] }
    if (!steps.length && Number.isFinite(a)) {
      const c = conjugate(x, v, a, point, side, arrow, depth, lim)
      if (c) return c
    }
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

/** Does x contain f^g that turns into 0^0 at the point? Computers call that 1; it is undecided. */
const zeroToZero = (x, v, point) =>
  (x.k === '^' && S.has(x.e, v) && safe(() => S.isNum(S.subst(x.b, v, point), 0))) || S.kids(x).some((c) => zeroToZero(c, v, point))

/** Substitute the point, if that gives an ordinary number. */
function put(x, v, point) {
  // Worked out as written, so that 0 · ln 0 is not mistaken for 0.
  if (!point || zeroToZero(x, v, point) || !Number.isFinite(S.evaluate(x, { [v]: S.evaluate(point) }))) return null
  return safe(() => {
    const e = S.tidy(S.subst(x, v, point))
    return Number.isFinite(S.evaluate(e)) ? e : null
  })
}

/** 0/0 with polynomials: a factor (v − a) cancels. */
function cancel(P, Q, x, v, point, lim, finish) {
  if (!point || point.k !== 'n') return null
  const zero = (p) => p.reduceRight((acc, c) => S.nAdd(S.nMul(acc, point), c), S.ZERO).n === 0
  if (!zero(P) || !zero(Q)) return null
  const root = [S.num(-point.n), S.num(point.d)]
  let [p, q] = [P, Q]
  while (p.length > 1 && q.length > 1 && zero(p) && zero(q)) [p, q] = [S.polyDivide(p, root)[0], S.polyDivide(q, root)[0]]
  const fac = (r) => tex(S.factoredNode(S.factorPoly(r), v))
  const rest = S.div(S.fromPoly(p, v), S.fromPoly(q, v))
  const steps = [
    step('Name the form', 'Top and bottom are both 0 there, which tells you nothing yet.', '\\frac{0}{0}'),
    step('Factor and cancel', `Both parts are 0 at ${v} = ${plain(point)}, so they share a factor. Cancel it.`, `\\frac{${tex(S.fromPoly(P, v))}}{${tex(S.fromPoly(Q, v))}} = \\frac{${fac(P)}}{${fac(Q)}} = ${tex(rest)}`),
  ]
  if (zero(q)) return { value: NaN, exact: null, steps }
  const end = finish(rest, 'Put the value in', 'Nothing goes wrong now, so just substitute.')
  return end && { ...end, steps: [...steps, ...end.steps] }
}

const plain = (n) => (n.d === 1 ? `${n.n}` : `${n.n}/${n.d}`)

/** Polynomials at infinity: only the highest powers matter. */
function highestPower(P, Q, x, v, a, arrow) {
  const [m, n] = [S.deg(P), S.deg(Q)]
  if (m < 1 || n < 1) return null
  const divided = (p) => p.map((c, i) => [c, n - i]).filter(([c]) => c.n).reverse()
    .map(([c, k], i) => {
      const abs = c.n < 0 ? S.neg(c) : c
      const t = k === 0 ? tex(abs) : k < 0 ? `${S.isNum(abs, 1) ? '' : tex(abs)}${v}${k === -1 ? '' : `^{${-k}}`}` : `\\frac{${tex(abs)}}{${v}${k === 1 ? '' : `^{${k}}`}}`
      return `${c.n < 0 ? '-' : i ? '+' : ''} ${t}`
    }).join(' ')
  const lead = S.nDiv(P[m], Q[n])
  const steps = [
    step('Name the form', 'Top and bottom both grow without end.', '\\frac{\\infty}{\\infty}'),
    step('Divide by the highest power', `Divide every term by ${n === 1 ? v : `${v} to the power ${n}`}, the highest power on the bottom.`, `\\lim_{${arrow}} \\frac{${divided(P)}}{${divided(Q)}}`),
  ]
  if (m === n) return { value: S.nVal(lead), exact: lead, steps: [...steps, step('Drop what vanishes', `Every term with ${v} on the bottom shrinks to 0. Only the leading numbers are left.`, tex(lead))] }
  if (m < n) return { value: 0, exact: S.ZERO, steps: [...steps, step('Drop what vanishes', 'The whole top shrinks to 0 while the bottom settles on a number.', '0')] }
  const value = Math.sign(S.nVal(lead)) * (a < 0 && (m - n) % 2 ? -1 : 1) * Infinity
  return { value, exact: null, steps: [...steps, step('See what is left', 'The bottom settles on a number but the top keeps growing.', value > 0 ? '\\infty' : '-\\infty')] }
}

function hopital(top, bottom, v, a, point, side, arrow, near) {
  const steps = []
  const powers = safe(() => S.toPoly(top, v))
  if (powers && S.deg(powers) > 5 && isBig(near(bottom)) && bottom.k === '^' && S.key(bottom.b) === 'e') {
    return { value: 0, exact: S.ZERO, steps: [step('The exponential wins', `Using l’Hôpital’s rule ${S.deg(powers)} times would turn the top into a plain number, while the bottom would still be an exponential. So the fraction shrinks to 0.`, `\\lim_{${arrow}} \\frac{${tex(top)}}{${tex(bottom)}} = 0`)] }
  }
  for (let round = 0; round < 8; round++) {
    const [n, d] = [near(top), near(bottom)]
    const form = isZero(n) && isZero(d) ? '\\frac{0}{0}' : isBig(n) && isBig(d) ? '\\frac{\\infty}{\\infty}' : null
    if (!form) {
      if (!round) return null
      const q = S.tidy(S.div(top, bottom))
      const e = put(q, v, point)
      if (e) return { value: S.evaluate(e), exact: e, steps: [...steps, step('Put the value in', 'The bottom is no longer 0, so just substitute.', `\\lim_{${arrow}} ${tex(q)} = ${tex(e)}`)] }
      const y = near(q)
      if (Number.isNaN(y)) return null
      const exact = isZero(y) ? S.ZERO : recognise(y)
      return {
        value: exact ? S.evaluate(exact) : y,
        exact,
        steps: [...steps, step('Read off the limit', isBig(y) ? 'One part keeps growing and nothing holds it back.' : isZero(y) ? 'The bottom now outgrows the top.' : 'Both parts now settle.', `\\lim_{${arrow}} ${tex(q)} ${exact || isBig(y) ? '=' : '\\approx'} ${exact ? tex(exact) : fmt(y)}`)],
      }
    }
    const dn = S.tidy(S.diff(top, v))
    const dd = S.tidy(S.diff(bottom, v))
    steps.push(step(round ? 'Use l’Hôpital again' : 'Use l’Hôpital’s rule',
      round ? 'It is still undecided, so differentiate top and bottom once more.' : 'Top and bottom race to the same place, so compare how fast they get there: differentiate each one separately.',
      `\\text{form } ${form}`, `\\lim_{${arrow}} \\frac{${tex(top)}}{${tex(bottom)}} = \\lim_{${arrow}} \\frac{${tex(dn)}}{${tex(dd)}}`))
    const [p, q] = S.fraction(S.tidy(S.div(dn, dd)))
    // Simplify only when that really helps; otherwise keep the two derivatives.
    const simpler = S.size(p) + S.size(q) < S.size(dn) + S.size(dd)
    ;[top, bottom] = simpler ? [p, q] : [dn, dd]
    if (simpler && !S.has(bottom, v) && !S.has(top, v)) {
      const e = S.div(top, bottom)
      return { value: S.evaluate(e), exact: e, steps: [...steps, step('Simplify', 'Nothing is left that changes.', tex(e))] }
    }
    if (simpler) steps.at(-1).tex.push(`= \\lim_{${arrow}} ${tex(S.div(top, bottom))}`)
  }
  return null
}

/** (√A − B): multiply by the conjugate over itself. */
function conjugate(x, v, a, point, side, arrow, depth, lim) {
  const [top, bottom] = S.fraction(x)
  const sum = top.k === '+' ? top : null
  if (!sum || sum.a.length < 2 || depth > 1) return null
  const root = sum.a.find((t) => {
    const [, r] = S.coef(t)
    return r.k === '^' && S.key(r.e) === '1/2'
  })
  if (!root) return null
  const rest = S.sub(sum, root)
  const other = S.sub(root, rest)
  const newTop = S.expand(S.sub(S.pow(root, S.TWO), S.pow(rest, S.TWO)))
  const y = S.div(S.factorOut(newTop), S.mul(bottom, other))
  const value = numericLimit((t) => S.evaluate(y, { [v]: t }), a, side || 1)
  if (Number.isNaN(value)) return null
  const e = put(y, v, point)
  const exact = e ?? (isZero(value) ? S.ZERO : isBig(value) ? null : recognise(value))
  return {
    value: exact ? S.evaluate(exact) : value,
    exact,
    steps: [
      step('Multiply by the conjugate', 'A root minus something else clears up when you multiply top and bottom by the same thing with a plus.', `${lim(x)} = ${lim(y)}`),
      step('Read off the limit', Number.isFinite(a) ? 'The part that caused the trouble has cancelled, so put the value in.' : `Divide top and bottom by ${v} and let the small terms vanish.`, exact ? tex(exact) : fmt(value)),
    ],
  }
}

/** A plain fraction close to y, if there is an obvious one. */
function recognise(y) {
  for (let d = 1; d <= 12; d++) {
    const n = Math.round(y * d)
    if (Math.abs(y * d - n) < 1e-5 * Math.max(1, Math.abs(n))) return S.num(n, d)
  }
  return null
}

// ───────────── The Limits page ─────────────

export function limit({ expr, var: rawVar, to }, mode = 'Both sides') {
  const v = cleanVar(rawVar)
  const src = normalize(expr)
  if (!src) throw new MathError('Type a function first, for example sin(x) / x.')
  if (String(to ?? '').trim() === '') throw new MathError(`Say what ${v} gets close to, for example 0 or ∞.`)
  const aStr = normalize(to)
  const a = evalNumber(to)
  const lib = parse(src).toString()
  const others = otherLetters(src, v)
  if (others.length) throw new MathError(`Limits need numbers, but this has the letter “${others[0]}”. Put a number in its place.`)
  let fn = numericFn(src, v)
  let x = null
  let point = null
  try {
    const read = S.fromText(src)
    x = read
    fn = (t) => S.evaluate(read, { [v]: t })
    point = Number.isFinite(a) ? S.fromText(aStr) : null
  } catch {
    /* outside the step-by-step core: numbers only */
  }

  const side = mode === 'From left' ? -1 : mode === 'From right' ? 1 : 0
  const aTex = a === Infinity ? '\\infty' : a === -Infinity ? '-\\infty' : point ? tex(point) : libTex(aStr)
  const arrow = `${v} \\to ${aTex}${side < 0 ? '^{-}' : side > 0 ? '^{+}' : ''}`
  const given = `\\lim_{${arrow}} ${writtenTex(src)}`
  const steps = []
  typedAsFraction = src.includes('/')

  // What the numbers say, from each side that matters
  const L = side <= 0 && Number.isFinite(a) ? numericLimit(fn, a, -1) : null
  const R = side >= 0 || !Number.isFinite(a) ? numericLimit(fn, a, 1) : null
  const seen = L === null ? R : R === null ? L : close(L, R) ? R : NaN
  const graph = { curves: [{ f: fn, label: 'f' }], v, near: a, points: [] }

  // The value at the point itself, straight from what was typed
  const typed = numericFn(src, v)
  if (Number.isFinite(a)) {
    const y = typed(a)
    if (Number.isFinite(y) && close(y, seen) && !(x && point && zeroToZero(x, v, point))) {
      const e = x && put(x, v, point)
      const shown = e && close(S.evaluate(e), y) ? exactText(e) : fmt(y)
      steps.push(step('Try putting the value in', `The function is well behaved at ${v} = ${to}, so the limit is just its value there.`, `f\\left(${aTex}\\right) = ${shown}`))
      graph.points = [{ x: a, y }]
      return { given, steps, result: shown, graph }
    }
    steps.push(step('Try putting the value in', Number.isFinite(y) && !close(y, seen) ? 'The function has a value here, but it is not where the graph is heading. Look at both sides instead.' : `The function has no value at ${v} = ${to}. The limit can still exist, because it only depends on what happens nearby.`))
  }

  const table = nearby(fn, a, side, v)
  if (Number.isNaN(seen)) {
    if (table) steps.push(table)
    const word = (y, s) => (!Number.isNaN(y) ? fmt(y) : Number.isFinite(fn(a + s * 1e-4)) ? '\\text{no single value}' : '\\text{not defined}')
    if (L !== null && R !== null && !(Number.isNaN(L) && Number.isNaN(R))) {
      steps.push(step('Compare the two sides', Number.isNaN(L) || Number.isNaN(R) ? 'Only one side settles on a value. For that one-sided limit, choose “From left” or “From right” above.' : 'The function heads to different places from the left and from the right, so there is no single limit.', `\\lim_{${v} \\to ${aTex}^{-}} f(${v}) = ${word(L, -1)} \\qquad \\lim_{${v} \\to ${aTex}^{+}} f(${v}) = ${word(R, 1)}`))
    } else {
      steps.push(step('See how it behaves', 'The values never settle down, however close you get. The function keeps jumping about or isn’t defined there.'))
    }
    return { given, steps, result: NO_LIMIT, graph }
  }

  // The working, kept only if it agrees with the numbers
  let answer = null
  const r = x && safe(() => work(x, v, a, point, side || (R === null ? -1 : 1), arrow))
  if (r && (close(r.value, seen) || (r.exact === null && Number.isNaN(r.value)))) {
    steps.push(...r.steps)
    if (r.exact) answer = r.exact
  }
  if (table) steps.push(table)
  if (L !== null && R !== null) steps.push(step('Compare the two sides', 'Both sides head to the same place, so the limit exists.', `\\lim_{${v} \\to ${aTex}^{-}} f(${v}) = \\lim_{${v} \\to ${aTex}^{+}} f(${v})`))

  let result
  if (answer) result = exactText(answer)
  else if (isBig(seen)) result = fmt(seen)
  else {
    const s = symbolicLimit(lib, v, a, aStr, side || 1)
    result = s !== null && close(valueOf(s), seen) ? exactWithApprox(s) : recognise(seen) ? tex(recognise(seen)) : `\\approx ${fmt(seen)}`
  }
  const y = answer ? S.evaluate(answer) : seen
  if (Number.isFinite(a) && Number.isFinite(y)) graph.points = [{ x: a, y, open: true }]
  if (!Number.isFinite(a) && Number.isFinite(y)) graph.level = y
  return { given, steps, result, graph }
}

const exactText = (e) => (S.isInt(e) ? tex(e) : `${tex(e)} \\approx ${fmt(S.evaluate(e))}`)

/** A short table of values close to the point. */
function nearby(fn, a, side, v) {
  const at = Number.isFinite(a)
    ? [0.1, 0.01, 0.001].flatMap((h) => (side ? [a + side * h] : [a - h, a + h])).sort((p, q) => p - q)
    : [10, 100, 1000, 10000].map((n) => Math.sign(a) * n)
  const ys = at.map(fn)
  if (ys.filter(Number.isFinite).length < 2) return null
  const show = (n) => (Number.isFinite(n) ? fmt(Number(n.toPrecision(6))) : '\\text{none}')
  const rows = at.map((t, i) => `${fmt(Number(t.toPrecision(8)))} & ${show(ys[i])}`)
  return step('Check with numbers', 'Put in values closer and closer to the point and watch where the results go.', `\\begin{array}{r|l} ${v} & f(${v}) \\\\ \\hline ${rows.join(' \\\\ ')} \\end{array}`)
}
