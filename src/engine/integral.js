// The Integrals page: antiderivatives with working, then the limits if there are any.
import nerdamer from 'nerdamer'
import {
  normalize, cleanVar, tex as libTex, writtenTex, parse, numericFn, evalNumber, valueOf, fmt,
  sameFunction, unevaluated, libDiff, otherLetters, MathError,
} from './common.js'
import * as S from './sym.js'
import { solve } from './antiderivative.js'
import { definite, endpoint } from './definite.js'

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

/** Composite Simpson's rule on [a, b], for functions the exact algebra can't read. */
function simpson(f, a, b, n = 2000) {
  const h = (b - a) / n
  let s = f(a) + f(b)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h)
  return (s * h) / 3
}

export function integral({ expr, var: rawVar, lower, upper }, mode = 'Indefinite') {
  const v = cleanVar(rawVar)
  const src = normalize(expr)
  if (!src) throw new MathError('Type a function first, for example x · e^x.')
  if (src.includes('=')) throw new MathError('Type just the function, without an equals sign.')
  const libF = parse(src).toString()
  let fn = numericFn(src, v)
  const wantArea = mode === 'Definite'
  const others = otherLetters(src, v)
  if (wantArea && others.length) throw new MathError(`An area needs numbers, but this has the letter “${others[0]}”. Put a number in its place, or choose Indefinite.`)

  let x = null
  let found = null
  try {
    const read = S.fromText(src)
    x = read
    fn = (t) => S.evaluate(read, { [v]: t })
    if (!wantArea) found = solve(x, v)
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
  } else if (!wantArea) {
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

  if (!wantArea) {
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
  if (a === b) return { given, steps: [step('Look at the limits', 'Both limits are the same, so there is no width and no area.')], result: '0', value: 0, graph }

  if (!x) {
    const y = simpson(fn, a, b)
    if (!Number.isFinite(y)) throw new MathError('No area could be found for this function between these limits.')
    return { given, steps: [step('Measure the area', 'This function is outside the step-by-step rules, so the area is added up in 2000 thin strips (Simpson’s rule).')], result: `\\approx ${fmt(Number(y.toPrecision(8)))}`, value: y, graph }
  }
  const r = definite(x, v, endpoint(a, lo), endpoint(b, hi))
  if (!r) throw new MathError(`This function has no real value for some ${v} between the limits, or its area never settles, so no answer could be found.`)
  if (r.diverges) return { given, steps: r.steps, result: '\\text{Diverges: there is no finite area}', value: Infinity, graph }
  steps = r.steps
  if (r.value < 0 && b > a) steps.push(step('Why it is negative', 'More of the area lies below the axis than above it.'))
  const about = `\\approx ${fmt(Number(r.value.toPrecision(10)))}`
  const exact = r.tex ?? (r.exact && tex(r.exact))
  return { given, steps, result: exact ? `${exact}${r.exact && S.isInt(r.exact) ? '' : ` ${about}`}` : about, value: r.value, graph }
}

function boundTex(s) {
  if (/^-?Infinity$/.test(s)) return s.startsWith('-') ? '-\\infty' : '\\infty'
  try {
    return tex(S.fromText(s))
  } catch {
    return Number.isFinite(valueOf(s)) ? libTex(s) : s
  }
}
