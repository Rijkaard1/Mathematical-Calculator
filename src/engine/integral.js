// The Integrals page: antiderivatives with working, then the limits if there are any.
import nerdamer from 'nerdamer'
import {
  normalize, cleanVar, tex as libTex, writtenTex, parse, numericFn, evalNumber, valueOf, fmt,
  sameFunction, unevaluated, libDiff, otherLetters, MathError,
} from './common.js'
import * as S from './sym.js'
import { solve } from './antiderivative.js'

const { tex } = S
const step = (title, why, ...lines) => ({ title, why, tex: lines })

/** The integrand as typed, bracketed when it is a sum. */
function integrandTex(src) {
  const t = writtenTex(src)
  let depth = 0
  for (const ch of src) {
    if (ch === '(') depth++
    else if (ch === ')') depth--
    else if (depth === 0 && /[+-]/.test(ch) && src.trim()[0] !== ch) return /\^\s*-|[*/]\s*-/.test(src) ? t : `\\left(${t}\\right)`
  }
  return t
}

/** The library's antiderivative, kept only if differentiating it gives the integrand back. */
function libraryAnswer(f, v) {
  try {
    const F = nerdamer.integrate(f, v).toString()
    if (/erf|Si|Ci|Ei|Li|fresnel|gamma/.test(F)) return null // not an everyday function
    return unevaluated(F, 'integrate') || !sameFunction(libDiff(F, v), f, v) ? null : F
  } catch {
    return null
  }
}

/** (x² + 1)/2 and x²/2 differ by a constant, so the shorter one will do. */
function dropSpareNumber(F, v) {
  if (F.k !== '+') return F
  let changed = false
  const terms = F.a.map((t) => {
    const p = S.has(t, v) && t.k === '*' && t.a.some((f) => f.k === '+') ? S.toPoly(t, v) : null
    if (!p || p[0].n === 0) return t
    changed = true
    return S.fromPoly([S.ZERO, ...p.slice(1)], v)
  })
  return changed ? S.add(...terms) : F
}

/** Composite Simpson's rule on [a, b]. */
function simpson(f, a, b, n = 2000) {
  const h = (b - a) / n
  let s = f(a) + f(b)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h)
  return (s * h) / 3
}

/** Simpson's rule after a change of variable that flattens the ends, for functions that blow up there. */
function gentle(f, a, b) {
  const m = (a + b) / 2
  const r = (b - a) / 2
  // x = m + r·tanh(π/2·sinh t): double-exponential quadrature
  const h = 1 / 64
  let s = 0
  for (let k = -256; k <= 256; k++) {
    const t = k * h
    const q = (Math.PI / 2) * Math.sinh(t)
    const x = m + r * Math.tanh(q)
    if (x <= a || x >= b) continue
    const y = f(x)
    if (Number.isFinite(y)) s += (y * (Math.PI / 2) * Math.cosh(t)) / Math.cosh(q) ** 2
  }
  return s * r * h
}

/** Where F settles as v runs to a point it cannot be evaluated at. */
function approach(F, v, at, from) {
  const g = (x) => S.evaluate(F, { [v]: x })
  const xs = Number.isFinite(at) ? [4, 6, 8, 10].map((k) => at + from * 10 ** -k) : [2, 4, 6, 8].map((k) => Math.sign(at) * 10 ** k)
  const ys = xs.map(g)
  const [p, q, r] = ys.slice(-3)
  if (ys.some(Number.isNaN)) return NaN
  if (Math.abs(r - q) < 1e-4 * Math.max(1, Math.abs(r)) && Math.abs(r - q) <= Math.abs(q - p) + 1e-9) return r
  return Math.abs(r) > Math.abs(q) ? Math.sign(r) * Infinity : NaN
}

/** An exact limit of F, found term by term; falls back to a decimal. */
function valueAt(F, v, bound, text, from) {
  if (Number.isFinite(bound)) {
    try {
      const exact = S.subst(F, v, S.fromText(text))
      if (Number.isFinite(S.evaluate(exact))) return { exact, value: S.evaluate(exact) }
    } catch {
      /* F is not defined at the end itself: approach it */
    }
  }
  const value = approach(F, v, bound, from)
  if (!Number.isFinite(value)) return { exact: null, value, limit: true }
  // arctan settles at ±π/2, erf at ±1 and so on; terms that die away are dropped.
  const ENDS = { atan: S.mul(S.HALF, S.PI), Si: S.mul(S.HALF, S.PI), erf: S.ONE, FresnelS: S.HALF, FresnelC: S.HALF }
  const settled = S.rewrite(F, (x) => {
    if (x.k !== 'f' || !ENDS[x.name]) return undefined
    const y = approach(x.a, v, bound, from)
    return Math.abs(y) === Infinity ? S.mul(S.num(Math.sign(y)), ENDS[x.name]) : undefined
  })
  const terms = settled.k === '+' ? settled.a : [settled]
  const kept = terms.filter((t) => !S.has(t, v) || !(Math.abs(approach(t, v, bound, from)) < 1e-3))
  let exact = S.add(S.ZERO, ...kept)
  if (S.has(exact, v)) {
    try {
      const there = Number.isFinite(bound) ? S.subst(exact, v, S.fromText(text)) : null
      exact = there && Number.isFinite(S.evaluate(there)) ? there : null
    } catch {
      exact = null
    }
    if (!exact && Math.abs(value) < 1e-6) exact = S.ZERO
  }
  if (exact && Math.abs(S.evaluate(exact) - value) > 1e-2 * Math.max(1, Math.abs(value))) exact = null
  return { exact, value: exact ? S.evaluate(exact) : value, limit: true }
}

export function integral({ expr, var: rawVar, lower, upper }, mode = 'Indefinite') {
  const v = cleanVar(rawVar)
  const src = normalize(expr)
  if (!src) throw new MathError('Type a function first, for example x · e^x.')
  if (src.includes('=')) throw new MathError('Type just the function, without an equals sign.')
  const libF = parse(src).toString()
  let fn = numericFn(src, v)
  const definite = mode === 'Definite'
  const others = otherLetters(src, v)
  if (definite && others.length) throw new MathError(`An area needs numbers, but this has the letter “${others[0]}”. Put a number in its place, or choose Indefinite.`)

  let x = null
  let found = null
  try {
    const read = S.fromText(src)
    x = read
    fn = (t) => S.evaluate(read, { [v]: t })
    found = solve(x, v)
    // An area can't rest on an answer that only holds in places.
    if (definite && found?.where?.length) found = null
    if (found && !S.agree(S.diff(found.F, v), x, v, found.where)) found = null
  } catch {
    /* outside the step-by-step core */
  }
  let steps = found ? found.steps.slice() : []
  let F = found?.F ?? null
  let shown = F && tex(F)

  if (F) {
    const spare = dropSpareNumber(F, v)
    const neat = S.tidy(spare)
    if (!S.same(spare, F) || (tex(neat) !== shown && tex(neat).length < shown.length)) {
      const dropped = !S.same(spare, F)
      F = tex(neat).length < tex(spare).length ? neat : spare
      shown = tex(F)
      steps.push(step('Tidy up', dropped ? 'Multiply out and drop any spare number on its own. The + C at the end covers it.' : 'Take out what the terms have in common.', `${S.has(F, v) ? `F(${v}) = ` : ''}${shown}`))
    }
  } else {
    const L = libraryAnswer(libF, v)
    if (L) {
      shown = libTex(L)
      steps = [step('Look it up', 'This one needs a method beyond the step-by-step rules here, so only the finished antiderivative is shown. It has been checked by differentiating.', `F(${v}) = ${shown}`)]
      try {
        F = S.fromText(L)
      } catch {
        F = null
      }
    }
  }

  const check = () => {
    if (shown) steps.push(step('Check it', 'Differentiate your answer. You should get back the function you started with.', `\\frac{d}{d${v}}\\left[${shown}\\right] = ${x ? tex(x) : writtenTex(src)}`))
  }

  if (!definite) {
    const given = `\\int ${integrandTex(src)}\\,d${v}`
    const curves = [{ f: fn, label: 'f' }]
    if (!shown) {
      return {
        given,
        steps: [step('No formula found', 'The calculator tried every method it knows. Some functions, such as x to the power x, have no formula at all; this may be one of them. You can still find the area between two limits: choose Definite and it will be worked out as a decimal.')],
        result: '\\text{No formula found}',
        graph: others.length ? undefined : { curves, v },
      }
    }
    check()
    steps.push(step('Add the constant', 'Any constant disappears when you differentiate, so the full answer includes + C.', `${shown} + C`))
    if (F) curves.push({ f: (t) => S.evaluate(F, { [v]: t }), label: 'F', second: true })
    const where = (found?.where ?? []).filter((w) => S.has(w, v))
    const note = where.length ? `\\qquad \\text{where } ${where.map((w) => `${tex(w)} > 0`).join(',\\; ')}` : ''
    return { given, steps, result: `${shown} + C ${note}`.trim(), graph: others.length ? undefined : { curves, v } }
  }

  // ───────────── With limits ─────────────
  if (String(lower ?? '').trim() === '' || String(upper ?? '').trim() === '') throw new MathError('Fill in both limits, from and to.')
  const a = evalNumber(lower)
  const b = evalNumber(upper)
  const lo = normalize(lower)
  const hi = normalize(upper)
  const loTex = boundTex(lo)
  const hiTex = boundTex(hi)
  const given = `\\int_{${loTex}}^{${hiTex}} ${integrandTex(src)}\\,d${v}`
  const graph = { curves: [{ f: fn, label: 'f' }], v, shade: [a, b] }
  const finite = Number.isFinite(a) && Number.isFinite(b)
  if (a === b) return { given, steps: [step('Look at the limits', 'Both limits are the same, so there is no width and no area.')], result: '0', graph }

  const forward = b > a ? 1 : -1
  // Look for a point between the limits where the function blows up.
  let hole = null
  const p0 = Number.isFinite(a) ? a : Number.isFinite(b) ? b - forward * 50 : -50
  const p1 = Number.isFinite(b) ? b : Number.isFinite(a) ? a + forward * 50 : 50
  for (let i = 1; i < 4000 && hole === null; i++) {
    const t = p0 + ((p1 - p0) * i) / 4000
    if (!Number.isFinite(fn(t)) && !Number.isFinite(fn(t + 1e-7)) && !Number.isFinite(fn(t - 1e-7))) {
      throw new MathError(`This function has no real value for some ${v} between the limits, so the area can’t be found.`)
    }
    const next = p0 + ((p1 - p0) * (i + 1)) / 4000
    const [y, z] = [fn(t), fn(next)]
    if (!Number.isFinite(y)) hole = t
    else if (i < 3999 && y * z < 0 && Math.min(Math.abs(y), Math.abs(z)) > 50) hole = pole(fn, t, next)
  }
  if (hole !== null && Math.abs(fn(hole + 1e-6)) < 1e4 && Math.abs(fn(hole - 1e-6)) < 1e4) hole = null
  if (hole !== null) {
    const at = Number(hole.toPrecision(6))
    // Does the area near the blow-up settle? Only if F stays finite there.
    const near = F ? [approach(F, v, at, -1), approach(F, v, at, 1)] : [Infinity]
    if (near.some((y) => !Number.isFinite(y))) {
      steps.push(step('Look for trouble between the limits', `The function shoots off to infinity at ${v} = ${fmt(at)}, which is between the limits. The area there never settles on a number.`))
      return { given, steps, result: '\\text{Diverges: there is no finite area}', graph }
    }
  }

  const endsOpen = finite && (!Number.isFinite(fn(a)) || !Number.isFinite(fn(b)))
  const numeric = finite ? (endsOpen || hole !== null ? NaN : simpson(fn, a, b)) : NaN
  const soft = finite && endsOpen ? forward * gentle(fn, Math.min(a, b), Math.max(a, b)) : numeric

  if (F) {
    const top = valueAt(F, v, b, hi, -forward)
    const bottom = valueAt(F, v, a, lo, forward)
    if ([top, bottom].some((e) => Math.abs(e.value) === Infinity)) {
      const [which, end] = Math.abs(top.value) === Infinity ? [top, hiTex] : [bottom, loTex]
      steps.push(step('Put in the limits', 'One end can’t be put in directly, so see what F does as you get close to it.', `\\lim_{${v} \\to ${end}} F(${v}) = ${which.value > 0 ? '' : '-'}\\infty`))
      return { given, steps, result: '\\text{Diverges: there is no finite area}', graph }
    }
    if (Number.isFinite(top.value) && Number.isFinite(bottom.value)) {
      const value = top.value - bottom.value
      const agrees = !Number.isFinite(soft) || Math.abs(value - soft) < 1e-3 * Math.max(1, Math.abs(value))
      if (agrees) {
        const name = (end, e) => (e.limit ? `\\lim_{${v} \\to ${end}} F(${v})` : `F\\left(${end}\\right)`)
        const show = (e) => (e.exact ? tex(S.tidy(e.exact)) : `\\approx ${fmt(e.value)}`)
        steps.push(step('Put in the limits', top.limit || bottom.limit ? 'Work out F at the top limit, then at the bottom one. Where F can’t be evaluated directly, use the value it gets close to.' : 'Work out F at the top limit, then at the bottom limit.',
          `F(${v}) = ${shown}`, `${name(hiTex, top)} ${show(top).startsWith('\\approx') ? '' : '= '}${show(top)}`, `${name(loTex, bottom)} ${show(bottom).startsWith('\\approx') ? '' : '= '}${show(bottom)}`))
        const exact = top.exact && bottom.exact ? S.tidy(S.sub(top.exact, bottom.exact)) : null
        const e = exact && tex(exact)
        const answer = exact ? `${e}${S.isInt(exact) ? '' : ` \\approx ${fmt(value)}`}` : `\\approx ${fmt(value)}`
        const working = exact && `${S.texIn(S.tidy(top.exact))} - ${S.texIn(S.tidy(bottom.exact))}`
        if (exact) steps.push(step('Subtract', 'Top limit minus bottom limit.', working === e ? e : `${working} = ${e}`))
        if (Math.sign(value) < 0 && b > a) steps.push(step('Why it is negative', 'More of the area lies below the axis than above it.'))
        return { given, steps, result: answer, graph }
      }
    }
  }

  // No formula: measure the area instead.
  if (!finite) {
    const w = (t) => fn(t / (1 - t * t)) * ((1 + t * t) / (1 - t * t) ** 2)
    const back = (y) => (y === Infinity ? 1 : y === -Infinity ? -1 : y === 0 ? 0 : (Math.sqrt(1 + 4 * y * y) - 1) / (2 * y))
    const ends = [back(a), back(b)]
    const run = (n) => {
      const g = (t) => {
        const y = Math.abs(t) >= 1 ? 0 : w(t)
        return Number.isFinite(y) ? y : 0
      }
      return simpson(g, ends[0], ends[1], n)
    }
    const [p, q] = [run(4000), run(16000)]
    if (Number.isFinite(q) && Math.abs(p - q) < 1e-6 * Math.max(1, Math.abs(q))) {
      steps.push(step('Measure the area', 'There is no simple antiderivative to use, so the area is added up in thousands of thin strips (Simpson’s rule).'))
      return { given, steps, result: `\\approx ${fmt(Number(q.toPrecision(7)))}`, graph }
    }
    throw new MathError('This integral runs to infinity and no value could be found for it.')
  }
  const area = Number.isFinite(numeric) ? numeric : soft
  if (!Number.isFinite(area)) throw new MathError('The function has no value somewhere between the limits, so the area can’t be found.')
  steps = [
    step('No simple antiderivative', 'No everyday function differentiates to this one, so the usual method can’t be used.'),
    step('Measure the area', 'Cut the area into 2000 thin strips and add them up. This is Simpson’s rule.', `\\int_a^b f\\,d${v} \\approx \\frac{h}{3}\\left[f_0 + 4f_1 + 2f_2 + \\cdots + f_n\\right]`),
  ]
  return { given, steps, result: `\\approx ${fmt(Number(area.toPrecision(9)))}`, graph }
}

/** Close in on a sign change where the function jumps. */
function pole(f, a, b) {
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2
    const y = f(m)
    if (!Number.isFinite(y)) return m
    if (Math.sign(y) === Math.sign(f(a))) a = m
    else b = m
  }
  return (a + b) / 2
}

function boundTex(s) {
  if (/^-?Infinity$/.test(s)) return s.startsWith('-') ? '-\\infty' : '\\infty'
  try {
    return tex(S.fromText(s))
  } catch {
    return Number.isFinite(valueOf(s)) ? libTex(s) : s
  }
}
