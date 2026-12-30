// Derivatives with full working: every rule is applied all the way down,
// not only to the outside of the function.
import nerdamer from 'nerdamer'
import { normalize, cleanVar, tex as libTex, writtenTex, parse, numericFn, otherLetters, MathError } from './common.js'
import * as S from './sym.js'

const { tex, texIn, has, key, isNum } = S

const D = (x, v) => `\\frac{d}{d${v}}${x.k === 'n' || x.k === 's' ? `\\left(${tex(x)}\\right)` : `\\left[${tex(x)}\\right]`}`
const step = (title, why, ...lines) => ({ title, why, tex: lines })

const FN_WORDS = {
  sin: 'sine', cos: 'cosine', tan: 'tangent', sec: 'secant', csc: 'cosecant', cot: 'cotangent',
  asin: 'arcsine', acos: 'arccosine', atan: 'arctangent', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh',
  log: 'natural log', log10: 'base 10 log', abs: 'absolute value',
}

/** Derivatives a student looks up rather than works out: 3x², 5 sin x, eˣ, a constant. */
function known(x, v) {
  if (!has(x, v)) return true
  const [, r] = S.coef(x)
  if (r.k === 's') return true
  if (r.k === 'f') return r.a.k === 's' && r.name !== 'abs'
  if (r.k === '^') {
    if (r.b.k === 's' && r.b.name === v && !has(r.e, v)) return true
    return !has(r.b, v) && r.e.k === 's'
  }
  if (r.k === '*') {
    const parts = r.a.filter((f) => has(f, v))
    return parts.length === 1 && known(parts[0], v)
  }
  return false
}

function whyKnown(x, v) {
  if (!has(x, v)) return 'A constant never changes, so its derivative is 0.'
  const r = S.coef(x)[1]
  if (r.k === 's') return `The slope of ${v} is 1, so only the number in front is left.`
  if (r.k === 'f') return `This is the standard derivative of ${FN_WORDS[r.name]}.`
  if (r.k === '^' && !has(r.b, v)) return 'An exponential keeps its shape when you differentiate it.'
  return 'Power rule: bring the power down in front, then take 1 off the power.'
}

const quick = (x, v) => `${D(x, v)} = ${tex(S.tidy(S.diff(x, v)))}`

/**
 * Work out dx/dv in full. Returns { d, steps }, where the last step ends with d.
 * `done` remembers pieces already differentiated so they are not worked twice.
 */
export function work(x, v, done = new Map(), name = null) {
  const id = key(x)
  const d = S.tidy(S.diff(x, v))
  if (done.has(id)) return { d, steps: [] }
  done.set(id, true)
  if (known(x, v)) return { d, steps: [step(name ?? 'Differentiate', whyKnown(x, v), quick(x, v))], known: true }

  // Work out a named part, either in one line or with steps of its own.
  const part = (y, label) => {
    const easy = known(y, v) || (y.k === '+' && y.a.every((t) => known(t, v)))
    if (easy) return { line: `${label}' = ${tex(S.tidy(S.diff(y, v)))}`, steps: [] }
    const w = work(y, v, done)
    const steps = w.steps.slice()
    if (steps.length) {
      const [first] = steps
      const title = `Find ${label}′: ${first.title[0].toLowerCase()}${first.title.slice(1)}`
      const shown = first.tex[0].includes('\\frac{d}{d')
      steps[0] = { ...first, title, tex: shown ? first.tex : [`${label}' = ${D(y, v)}`, ...first.tex] }
    }
    return { line: `${label}' = ${tex(w.d)}`, steps }
  }

  // Sums
  if (x.k === '+') {
    const easy = x.a.filter((t) => known(t, v))
    const hard = x.a.filter((t) => !known(t, v))
    const steps = [
      step('Take it term by term', 'The derivative of a sum is the sum of the derivatives, so each term can be done on its own.',
        x.a.map((t, i) => {
          const minus = S.coef(t)[0].n < 0
          return `${minus ? '-' : i ? '+' : ''} ${D(minus ? S.neg(t) : t, v)}`
        }).join(' ')),
    ]
    if (easy.length) {
      steps.push(step(hard.length ? 'Do the easy terms' : 'Differentiate each term',
        easy.some((t) => S.coef(t)[1].k === '^') ? 'Power rule: bring the power down in front, then take 1 off the power. A constant goes to 0.' : 'These are all standard derivatives.',
        ...easy.map((t) => quick(t, v))))
    }
    for (const t of hard) steps.push(...work(t, v, done).steps)
    if (x.a.length > 1) steps.push(step('Add the terms up', 'Put the pieces back together in the same order.', `${tex(S.add(...x.a.map((t) => S.tidy(S.diff(t, v)))))}`))
    return { d, steps }
  }

  // Constant multiples
  const constant = x.k === '*' ? x.a.filter((f) => !has(f, v)) : []
  if (constant.length) {
    const c = S.mul(...constant)
    const rest = S.div(x, c)
    const [top, bottom] = S.fraction(rest)
    if (!(has(bottom, v) && isNum(top, 1) && isNum(c) && c.d === 1)) {
      const w = work(rest, v, done)
      return {
        d,
        steps: [
          step('Keep the constant outside', `${plainNumber(c)} is only multiplying, so leave it in front and differentiate the rest.`, `${D(x, v)} = ${texIn(c)} \\cdot ${D(rest, v)}`),
          ...w.steps,
          step('Multiply by the constant', 'Bring back the constant you left outside.', `${texIn(c)} \\cdot ${texIn(w.d)} = ${tex(d)}`),
        ],
      }
    }
  }

  if (x.k === '*') {
    const [top, bottom] = S.fraction(x)
    // Quotients
    if (has(bottom, v) && has(top, v)) {
      const u = part(top, 'u')
      const w = part(bottom, 'w')
      const du = S.tidy(S.diff(top, v))
      const dw = S.tidy(S.diff(bottom, v))
      return {
        d,
        steps: [
          step('Quotient rule', 'One function is divided by another. Call the top u and the bottom w.',
            `\\left(\\frac{u}{w}\\right)' = \\frac{u'w - uw'}{w^{2}}`, `u = ${tex(top)} \\qquad w = ${tex(bottom)}`),
          ...u.steps, ...w.steps,
          step('Derivatives of the two parts', 'You need both before you can use the rule.', u.line, w.line),
          step('Put them into the rule', 'Keep the order on top the right way round: u′w comes first.',
            `\\frac{\\left(${tex(du)}\\right)\\left(${tex(bottom)}\\right) - \\left(${tex(top)}\\right)\\left(${tex(dw)}\\right)}{\\left(${tex(bottom)}\\right)^{2}}`,
            `= ${tex(d)}`),
        ],
      }
    }
    // Products
    if (has(top, v) && top.k === '*') {
      const fs = top.a.filter((f) => has(f, v))
      if (fs.length > 1) {
        const a = fs[0]
        const b = S.mul(...fs.slice(1))
        const u = part(a, 'u')
        const w = part(b, 'w')
        const da = S.tidy(S.diff(a, v))
        const db = S.tidy(S.diff(b, v))
        const raw = `${texIn(da)} \\cdot ${texIn(b)} + ${texIn(a)} \\cdot ${texIn(db)}`
        return {
          d,
          steps: [
            step('Product rule', fs.length > 2 ? 'There are more than two factors, so call the first one u and all the rest w.' : 'Two functions are multiplied together. Call them u and w.',
              `(uw)' = u'w + uw'`, `u = ${tex(a)} \\qquad w = ${tex(b)}`),
            ...u.steps, ...w.steps,
            step('Derivatives of the two parts', 'You need both before you can use the rule.', u.line, w.line),
            step('Put them into the rule', 'Each part takes one turn at being differentiated.', raw, `= ${tex(d)}`),
          ],
        }
      }
    }
    // A constant over a function of v: treat it as a negative power.
    const f = x.a.find((g) => has(g, v))
    const c = S.div(x, f)
    if (f.k === '^') return powerSteps(f, c, x, d, v, done, part)
  }

  if (x.k === '^') return powerSteps(x, S.ONE, x, d, v, done, part)

  // A function of something more than v: chain rule
  const u = part(x.a, 'u')
  const du = S.tidy(S.diff(x.a, v))
  const U = S.sym('u')
  if (x.name === 'log' && x.a.k === 'f' && x.a.name === 'abs') {
    return { d, steps: [step('Differentiate the log', 'The derivative of ln|u| is u′ over u.', `${D(x, v)} = ${tex(d)}`)] }
  }
  return {
    d,
    steps: [
      step('Chain rule', `There is a function inside the ${FN_WORDS[x.name]}. Differentiate the outside, keep the inside as it is, then multiply by the derivative of the inside.`,
        `\\left(f(u)\\right)' = f'(u) \\cdot u'`, `f(u) = ${tex(S.fn(x.name, U))} \\qquad u = ${tex(x.a)}`),
      ...u.steps,
      step('Outside times inside', 'Put u back in once you have both derivatives.',
        `f'(u) = ${tex(S.OUTER[x.name](U))} \\qquad ${u.line}`, `${texIn(S.OUTER[x.name](x.a))} \\cdot ${texIn(du)} = ${tex(d)}`),
    ],
  }
}

function powerSteps(x, c, whole, d, v, done, part) {
  const U = S.sym('u')
  // u(x)^n
  if (!has(x.e, v)) {
    const steps = []
    const isRoot = x.e.k === 'n' && x.e.d > 1
    if (isRoot || S.coef(x.e)[0].n < 0) {
      const e = tex(x.e)
      steps.push(step('Rewrite it as a power', isRoot ? 'A root is a fractional power, which lets you use the power rule.' : 'Dividing is the same as a negative power, which lets you use the power rule.',
        `${tex(whole)} = ${isNum(c, 1) ? '' : `${tex(c)} \\cdot `}${x.b.k === 's' ? tex(x.b) : `\\left(${tex(x.b)}\\right)`}^{${e}}`))
    }
    if (x.b.k === 's') {
      steps.push(step('Power rule', 'Bring the power down in front, then take 1 off the power.', `${D(whole, v)} = ${tex(d)}`))
      return { d, steps }
    }
    const u = part(x.b, 'u')
    const outer = S.mul(c, x.e, S.pow(U, S.sub(x.e, S.ONE)))
    steps.push(
      step('Chain rule with a power', 'Use the power rule on the outside, then multiply by the derivative of the inside.',
        `\\left(u^{n}\\right)' = n\\,u^{n-1} \\cdot u'`, `u = ${tex(x.b)} \\qquad n = ${tex(x.e)}`),
      ...u.steps,
      step('Outside times inside', 'Put u back in once you have both derivatives.',
        `${u.line}`, `${texIn(S.subst(outer, 'u', x.b))} \\cdot ${texIn(S.tidy(S.diff(x.b, v)))} = ${tex(d)}`))
    return { d, steps }
  }
  // a^u(x)
  if (!has(x.b, v)) {
    const isE = key(x.b) === 'e'
    const u = part(x.e, 'u')
    return {
      d,
      steps: [
        step('Chain rule with an exponential', isE ? 'e to a power stays the same when differentiated. Then multiply by the derivative of the power.' : 'An exponential stays the same but picks up the log of its base. Then multiply by the derivative of the power.',
          isE ? `\\left(e^{u}\\right)' = e^{u} \\cdot u'` : `\\left(a^{u}\\right)' = a^{u} \\ln a \\cdot u'`, `u = ${tex(x.e)}`),
        ...u.steps,
        step('Multiply by the derivative of the power', 'Copy the exponential, then put u′ beside it.', u.line, `${D(whole, v)} = ${tex(d)}`),
      ],
    }
  }
  // f(x)^g(x)
  const ln = S.mul(x.e, S.fn('log', x.b))
  const w = work(ln, v, done)
  return {
    d,
    steps: [
      step('Take logs first', `${v} is in the base and in the power, so neither the power rule nor the exponential rule works alone. Taking logs brings the power down.`,
        `y = ${tex(x)}`, `\\ln y = ${tex(ln)}`),
      ...w.steps,
      step('Differentiate both sides', 'The left side gives y′ over y by the chain rule.', `\\frac{y'}{y} = ${tex(w.d)}`),
      step('Multiply through by y', 'Then swap y for the function you started with.', `y' = ${tex(x)} \\cdot ${texIn(w.d)}${isNum(c, 1) ? '' : ` \\quad\\text{(times } ${tex(c)}\\text{)}`}`),
    ],
  }
}

const plainNumber = (c) => (c.k === 'n' && c.d === 1 ? `The ${c.n}` : 'The constant')

// ───────────── The Derivatives page ─────────────

const mark = (i) => (i <= 3 ? `f${"'".repeat(i)}` : `f^{(${i})}`)
const ORDINAL = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

export function derivative({ expr, var: rawVar, order }) {
  const v = cleanVar(rawVar)
  const src = normalize(expr)
  if (!src) throw new MathError('Type a function first, for example x^2 · sin(x).')
  if (src.includes('=')) throw new MathError('Type just the function, without an equals sign.')
  const n = order === undefined || String(order).trim() === '' ? 1 : Number(order)
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new MathError('The order has to be a whole number from 1 to 10.')
  parse(src)
  const others = otherLetters(src, v)

  const op = n === 1 ? `\\frac{d}{d${v}}` : `\\frac{d^{${n}}}{d${v}^{${n}}}`
  const given = `${op}\\left[${writtenTex(src)}\\right]`
  let f = numericFn(src, v)
  const graph = (slope) => others.length ? undefined : ({
    curves: [{ f, label: 'f' }, { f: slope, label: n === 1 ? "f′" : `f (order ${n})`, second: true }],
    v, tangent: true,
  })

  try {
    let x = S.fromText(src)
    const read = x
    f = (t) => S.evaluate(read, { [v]: t })
    const steps = []
    for (let i = 1; i <= n; i++) {
      const w = work(x, v)
      if (i > 1) steps.push(step(`Now the ${ORDINAL[i]} derivative`, 'Differentiate the answer you just found.', `${mark(i)}(${v}) = ${D(x, v)}`))
      steps.push(...w.steps)
      if (!S.agree(S.diff(x, v), w.d, v) && has(w.d, v)) throw new S.Unsupported('check failed')
      x = w.d
      if (n > 1 || w.steps.length > 1) {
        const line = `${mark(i)}(${v}) = ${tex(x)}`
        const last = steps.at(-1)
        const already = last.tex.at(-1).replace(/^= /, '') === tex(x)
        if (already && n === 1) continue
        if (already && last.tex.length === 1) steps.pop()
        steps.push(step(n > 1 ? `The ${ORDINAL[i]} derivative` : 'Tidy up', 'Collect like terms and take out anything they share.', line))
      }
    }
    const end = x
    return { given, steps, result: tex(end), graph: graph((t) => S.evaluate(end, { [v]: t })) }
  } catch (e) {
    if (e instanceof MathError) throw e
    // Outside the step-by-step core: the library still knows the answer.
    let out
    try {
      out = nerdamer(`diff(${parse(src).toString()}, ${v}, ${n})`).toString()
    } catch {
      throw new MathError('This function could not be differentiated. Check how it is typed.')
    }
    return {
      given,
      steps: [step('Differentiate', 'This function is outside the step-by-step rules, so only the finished derivative is shown.', libTex(out))],
      result: libTex(out),
      graph: graph(numericFn(out, v)),
    }
  }
}
