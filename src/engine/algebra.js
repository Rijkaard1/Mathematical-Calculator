// Algebra: simplify, expand, factor and solve.
import nerdamer from 'nerdamer'
import { math, normalize, cleanVar, tex, parse, valueOf, fmt, hasVar, numericFn, angleScope, TRIG, INVERSE_TRIG, MathError } from './common.js'

// A letter must not come just before (so "asin" is not read as "sin"), but a digit may ("2sin").
const TRIG_CALL = /(^|[^a-zA-Z])(sin|cos|tan|sec|csc|cot|asin|acos|atan)\s*\(/
const FORWARD_TRIG_CALL = /(^|[^a-zA-Z])(sin|cos|tan|sec|csc|cot)\s*\(/

/** Write a periodic solution as  a + b·n  (e.g. 30 + 360n), the constant first. */
function periodicTex(s) {
  try {
    const a = nerdamer(s, { _n: 0 }).toString()
    const b = nerdamer(`(${nerdamer(s, { _n: 1 }).toString()})-(${a})`).toString()
    const bTex = b === '1' ? '' : b === '-1' ? '-' : tex(b)
    // The space keeps "2\pi n" from running together into an unknown command "\pin".
    if (a === '0') return `${bTex} n`
    const sign = bTex.startsWith('-') ? '-' : '+'
    return `${tex(a)} ${sign} ${bTex.replace(/^-/, '')} n`
  } catch {
    return tex(s.replace(/_n/g, 'n'))
  }
}

/**
 * Rewrite one side of an equation so that its angles are read in degrees:
 * sin(u) → sin(π/180 · u), and asin(u) → (180/π) · asin(u).
 */
function degreesToRadians(side) {
  const { FunctionNode, OperatorNode, ParenthesisNode } = math
  const walk = (node) => {
    const m = node.map((child) => walk(child))
    const name = m.isFunctionNode ? (m.fn.name ?? m.name) : null
    if (TRIG.includes(name)) {
      const scaled = new OperatorNode('*', 'multiply', [math.parse('(pi/180)'), new ParenthesisNode(m.args[0])])
      return new FunctionNode(m.fn, [scaled])
    }
    if (INVERSE_TRIG.includes(name)) {
      return new ParenthesisNode(new OperatorNode('*', 'multiply', [math.parse('(180/pi)'), m]))
    }
    return m
  }
  return walk(math.parse(side)).toString({ implicit: 'show' })
}

function splitEquation(src) {
  const parts = src.split('=')
  if (parts.length > 2) throw new MathError('An equation can only have one equals sign.')
  return parts.map((p) => p.trim())
}

function run(op, s) {
  try {
    return nerdamer(`${op}(${s})`).toString()
  } catch {
    throw new MathError(`The calculator couldn’t ${op} this. Check how it is typed.`)
  }
}

export function algebra(values, mode = 'Simplify', angle = 'rad') {
  const out = work(values, mode, angle)
  const graph = graphOf(normalize(values.expr, angle), mode, values.var, angle, out.roots)
  return { given: out.given, steps: out.steps, result: out.result, graph }
}

/** Both sides of an equation, or the expression itself, as something to draw. */
function graphOf(src, mode, rawVar, angle, roots = []) {
  try {
    const sides = src.split('=').map((s) => s.trim())
    const names = [...new Set(sides.flatMap((s) => math.parse(s).filter((n) => n.isSymbolNode && !math[n.name]).map((n) => n.name)))]
    if (names.length !== 1) return undefined
    const [v] = names
    if (mode === 'Solve' && v !== cleanVar(rawVar)) return undefined
    const scope = angleScope(angle)
    const [left, right] = sides.map((s) => numericFn(s, v, scope))
    const flat = !right || sides[1] === '0'
    const curves = [{ f: left, label: flat ? 'f' : 'left side' }]
    if (!flat) curves.push({ f: right, label: 'right side', second: true })
    const points = roots.filter(Number.isFinite).map((x) => ({ x, y: left(x) })).filter((p) => Number.isFinite(p.y))
    return { curves, v, points, degrees: angle === 'deg' && TRIG_CALL.test(src) }
  } catch {
    return undefined
  }
}

function work({ expr, var: rawVar }, mode, angle) {
  const src = normalize(expr, angle)
  if (!src) throw new MathError('Type an expression or equation first, for example x^2 - 5x + 6 = 0.')

  if (mode === 'Solve') return solve(src, cleanVar(rawVar), angle)

  if (src.includes('=')) {
    throw new MathError('This is an equation, so choose “Solve”. For the other options, remove the equals sign.')
  }
  const original = parse(src).toString()
  const given = tex(original)

  if (mode === 'Expand') {
    const r = run('expand', src)
    return {
      given,
      steps: [
        { title: 'Multiply out the brackets', why: 'Everything in one bracket multiplies everything in the next.', tex: ['a(b+c) = ab + ac'] },
        { title: 'Collect like terms', why: 'Terms with the same letters and powers add together.', tex: [tex(r)] },
      ],
      result: tex(r),
    }
  }

  if (mode === 'Factor') {
    const expanded = run('expand', src)
    const r = run('factor', src)
    const steps = []
    if (expanded !== original) steps.push({ title: 'Multiply it out', why: 'It is easier to spot factors when everything is written out.', tex: [tex(expanded)] })
    steps.push(
      r === expanded
        ? { title: 'It doesn’t factor', why: 'There is no common factor and no whole number or fraction that makes it 0.', tex: [] }
        : { title: 'Write it as factors', why: 'Take out common factors, then look for numbers that make the expression 0. Each one gives a factor.', tex: [tex(r)] },
    )
    return { given, steps, result: tex(r) }
  }

  // Simplify
  const r = run('simplify', src)
  const steps = []
  if (r === original) steps.push({ title: 'Nothing to simplify', why: 'This is already as simple as it gets.', tex: [] })
  else {
    steps.push({ title: 'Simplify', why: 'Collect like terms, cancel anything the top and bottom share, and use known identities.', tex: [tex(r)] })
  }
  const n = valueOf(r)
  const result = Number.isFinite(n) && !/^-?\d+$/.test(r) ? `${tex(r)} \\approx ${fmt(n)}` : tex(r)
  return { given, steps, result }
}

function solve(src, v, angle = 'rad') {
  const [lhs, rhs = '0'] = splitEquation(src)
  if (!lhs) throw new MathError('The left side of the equation is empty.')
  const zero = rhs === '0' ? lhs : `(${lhs})-(${rhs})`
  if (!hasVar(zero, v)) throw new MathError(`There is no “${v}” in this equation. Check the letter you are solving for.`)

  const given = `${tex(lhs)} = ${tex(rhs)}`
  const steps = []

  // A trigonometric equation: solved directly, measuring angles as the student chose.
  if (TRIG_CALL.test(src)) return solveTrig(lhs, rhs, v, angle, given)

  let standard
  try {
    standard = nerdamer(`expand(${zero})`).toString()
  } catch {
    standard = parse(zero).toString()
  }
  if (rhs !== '0') steps.push({ title: 'Bring everything to one side', why: 'It is easier to solve when one side is 0.', tex: [`${tex(standard)} = 0`] })

  let factored = false
  try {
    const f = nerdamer(`factor(${standard})`).toString()
    if (f !== standard && /\)\s*\*|\*\s*\(|\)\^/.test(f)) {
      steps.push({ title: 'Factor it', why: 'Look for numbers that make the left side 0.', tex: [`${tex(f)} = 0`] })
      steps.push({ title: 'Set each factor to 0', why: 'A product is 0 only when one of its factors is 0.', tex: [] })
      factored = true
    }
  } catch {
    /* not factorable */
  }

  // A quadratic that will not factor is solved by the formula, which shows
  // plainly when the roots must be sought among the imaginary numbers.
  let explainedImaginary = false
  if (!factored) {
    const q = quadraticSteps(standard, v)
    if (q) {
      steps.push(...q.steps)
      explainedImaginary = q.imaginary
    }
  }

  let roots
  try {
    roots = nerdamer.solve(src.includes('=') ? src : `${src}=0`, v)
  } catch {
    throw new MathError('This equation couldn’t be solved. Check how it is typed.')
  }
  const list = roots
    .toString()
    .replace(/^[[{]|[\]}]$/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  if (!list.length) {
    steps.push({ title: 'No solution', why: `No value of ${v} makes both sides equal.`, tex: [] })
    return { given, steps, result: '\\text{No solution}' }
  }

  if (list[0] === 'all') {
    steps.push({ title: 'Both sides are the same', why: `Whatever ${v} is, the two sides are equal.`, tex: [] })
    return { given, steps, result: `\\text{Every value of } ${v} \\text{ works}` }
  }

  const real = list.filter((r) => !isComplexRoot(r))
  const complex = list.filter(isComplexRoot).map(complexParts)

  const shown = real.map((r) => {
    const n = valueOf(r)
    if (isDecimal(r)) return `${v} \\approx ${fmt(n)}`
    // nerdamer writes "any whole number" as _n; show it as a plain n.
    const exact = tex(r.replace(/_n/g, "n"))
    const approx = Number.isFinite(n) && !/^-?\d+$/.test(r) ? ` \\approx ${fmt(n)}` : ''
    return `${v} = ${exact}${approx}`
  })
  shown.push(...pairConjugates(complex).map((c) => (c.startsWith('\\approx') ? `${v} ${c}` : `${v} = ${c}`)))
  if (list.some(isDecimal)) steps.push({ title: 'Find the solutions as decimals', why: 'There is no exact formula to use here, so the calculator homes in on each solution numerically.', tex: [] })

  if (list.some((r) => /_n/.test(r))) steps.push({ title: 'About n', why: 'n can be any whole number, so there are endlessly many solutions.', tex: [] })
  if (complex.length && !explainedImaginary) {
    steps.push({
      title: 'Use imaginary numbers',
      why: real.length ? 'Some of the solutions are not real numbers. They use i, the square root of −1.' : 'No real number works, so the solutions use i, the square root of −1.',
      tex: ['i = \\sqrt{-1} \\qquad i^2 = -1'],
    })
  }
  if (complex.length) {
    steps.push({ title: 'They come in pairs', why: 'If a + bi is a solution, then so is a − bi.', tex: [] })
  }

  return { given, steps, result: joinRoots(shown), roots: real.map(valueOf) }
}

// ───────────── Trigonometric equations ─────────────

function solveTrig(lhs, rhs, v, angle, given) {
  const deg = angle === 'deg'
  const steps = []
  let equation = `${lhs}=${rhs}`
  if (deg) {
    let l, r
    try {
      l = degreesToRadians(lhs)
      r = degreesToRadians(rhs)
    } catch {
      throw new MathError('That can’t be read. Check for a missing bracket or symbol.')
    }
    equation = `${l}=${r}`
    steps.push({
      title: 'Change degrees to radians',
      why: 'Multiply each angle by π/180.',
      tex: [`${tex(l)} = ${tex(r)}`],
    })
  } else {
    steps.push({ title: 'Undo the trig function', why: 'Angles are set to radians. Use the inverse function to get the angle on its own.', tex: [] })
  }

  let roots
  try {
    roots = nerdamer.solve(equation, v).toString()
  } catch {
    throw new MathError('This equation couldn’t be solved. Check how it is typed.')
  }
  // Keep only real solutions: sin(x) = 2 gives arcsin(2), which is not a real angle.
  const isReal = (r) => {
    try {
      return Number.isFinite(valueOf(nerdamer(r, { _n: 0 }).toString()))
    } catch {
      return false
    }
  }
  const found = roots
    .replace(/^[[{]|[\]}]$/g, '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const list = found.filter(isReal)
  if (!list.length) {
    steps.push({
      title: 'No real solution',
      why: found.length ? 'Sine and cosine never go above 1 or below −1, so no real angle works.' : 'No angle makes both sides equal.',
      tex: [],
    })
    return { given, steps, result: '\\text{No real solution}' }
  }

  const periodic = list.some((r) => /_n/.test(r))
  // The unknown is an angle only when it is inside sin, cos, …; in asin(x) = 30 it is a ratio.
  const unknownIsAngle = deg && FORWARD_TRIG_CALL.test(`${lhs}=${rhs}`)
  const shown = list.map((r) => {
    let s = r
    try {
      s = nerdamer(`expand(${r})`).toString()
    } catch {
      /* keep as found */
    }
    const exact = /_n/.test(s) ? periodicTex(s) : tex(s)
    const n = valueOf(s)
    const approx = Number.isFinite(n) && !/^-?\d+$/.test(s) ? ` \\approx ${fmt(n)}` : ''
    if (!unknownIsAngle) return `${v} = ${exact}${approx}`
    const plain = /^-?[\d.]+$/.test(s)
    return `${v} = ${plain ? `${exact}^{\\circ}` : `\\left(${exact}\\right)^{\\circ}`}${approx ? `${approx}^{\\circ}` : ''}`
  })

  if (periodic) {
    steps.push({
      title: 'Add the repeats',
      why: deg
        ? 'Sine and cosine repeat every 360°, and tangent every 180°. n can be any whole number.'
        : 'Sine and cosine repeat every 2π, and tangent every π. n can be any whole number.',
      tex: [],
    })
  }
  return { given, steps, result: joinRoots(shown) }
}

/** Short answers sit side by side; long ones are stacked, one per line, so none is cut off. */
function joinRoots(shown) {
  const length = shown.join('').replace(/\\[a-z]+|[{}]/g, '').length
  if (shown.length < 2 || length <= 26) return shown.join(',\\quad ')
  return `\\begin{aligned}${shown.map((s) => `&${s}`).join(' \\\\[4pt] ')}\\end{aligned}`
}

// ───────────── Imaginary roots ─────────────

/** Long digits over long digits: a decimal found numerically, not an exact answer. */
const isDecimal = (r) => /\d{13,}/.test(r)

const isComplexRoot = (r) => /(^|[^a-zA-Z_])i([^a-zA-Z_]|$)/.test(r) && !/_n/.test(r)

const neg = (s) => nerdamer(`-(${s})`).toString()

function complexParts(r) {
  const re = nerdamer(`realpart(${r})`).toString()
  const im = nerdamer(`imagpart(${r})`).toString()
  return { re, im, reV: valueOf(re), imV: valueOf(im) }
}

/** TeX of b·i for a positive coefficient b. */
function imTex(b) {
  if (b === '1') return 'i'
  const t = tex(b)
  return /[+-]/.test(t.replace(/^-/, '')) ? `\\left(${t}\\right) i` : `${t}\\,i`
}

const plain = (s) => /^-?\d+$/.test(s)

/** Write imaginary roots as a ± bi, joining each root with its conjugate. */
function pairConjugates(roots) {
  const out = []
  const used = new Set()
  roots.forEach((r, k) => {
    if (used.has(k)) return
    used.add(k)
    const mate = roots.findIndex(
      (o, j) => !used.has(j) && Math.abs(o.reV - r.reV) < 1e-12 && Math.abs(o.imV + r.imV) < 1e-12,
    )
    const b = r.imV < 0 ? neg(r.im) : r.im
    const reZero = Math.abs(r.reV) < 1e-15
    const head = reZero ? '' : `${tex(r.re)} `
    let exact
    if (mate >= 0) {
      used.add(mate)
      exact = `${head}\\pm ${imTex(b)}`
    } else {
      exact = `${head}${r.imV < 0 ? '-' : reZero ? '' : '+'} ${imTex(b)}`
    }
    if (isDecimal(r.re) || isDecimal(r.im)) {
      out.push(`\\approx ${reZero ? '' : `${fmt(r.reV)} `}${mate >= 0 ? '\\pm' : r.imV < 0 ? '-' : '+'} ${fmt(Math.abs(r.imV))}i`)
      return
    }
    const tidy = plain(r.re) && plain(b)
    const sign = mate >= 0 ? '\\pm' : r.imV < 0 ? '-' : '+'
    const approx = tidy ? '' : ` \\approx ${reZero ? '' : `${fmt(r.reV)} `}${sign} ${fmt(Math.abs(r.imV))}i`
    out.push(`${exact}${approx}`)
  })
  return out
}

/** Steps of the quadratic formula for a·x² + b·x + c = 0 with numeric coefficients. */
function quadraticSteps(poly, v) {
  let c, b, a
  try {
    if (nerdamer(`deg(${poly}, ${v})`).toString() !== '2') return null
    ;[c, b, a] = nerdamer.coeffs(poly, v).toString().replace(/^\[|\]$/g, '').split(',').map((s) => s.trim())
  } catch {
    return null
  }
  if ([a, b, c].some((k) => !Number.isFinite(valueOf(k)))) return null
  const disc = nerdamer(`(${b})^2-4*(${a})*(${c})`).toString()
  const d = valueOf(disc)
  const steps = [
    {
      title: 'Use the quadratic formula',
      why: 'It doesn’t factor neatly, so use the formula. Read a, b and c off the equation.',
      tex: [`${v} = \\dfrac{-b \\pm \\sqrt{\\Delta}}{2a}, \\quad \\Delta = b^2 - 4ac`, `a = ${tex(a)} \\qquad b = ${tex(b)} \\qquad c = ${tex(c)}`],
    },
    { title: 'Work out the discriminant', why: 'Its sign tells you how many real solutions there are.', tex: [`\\Delta = \\left(${tex(b)}\\right)^2 - 4\\left(${tex(a)}\\right)\\left(${tex(c)}\\right) = ${tex(disc)}`] },
  ]
  if (d < 0) {
    const root = nerdamer(`sqrt(${neg(disc)})`).toString()
    steps.push({
      title: 'Take its square root',
      why: 'The discriminant is negative, so there are no real solutions. Its square root uses i.',
      tex: [`\\sqrt{${tex(disc)}} = \\sqrt{${tex(neg(disc))}}\\cdot\\sqrt{-1} = ${imTex(root)}, \\qquad i^2 = -1`],
    })
    steps.push({
      title: 'Put it into the formula',
      why: 'The ± gives the two solutions.',
      tex: [`${v} = \\dfrac{${tex(neg(b))} \\pm ${imTex(root)}}{${tex(nerdamer(`2*(${a})`).toString())}}`],
    })
    return { steps, imaginary: true }
  }
  const plug = `${v} = \\dfrac{${tex(neg(b))} \\pm \\sqrt{${tex(disc)}}}{${tex(nerdamer(`2*(${a})`).toString())}}`
  steps.push({
    title: 'Put it into the formula',
    why: d === 0 ? 'The discriminant is 0, so both solutions are the same.' : 'The discriminant is positive, so there are two real solutions, one for + and one for −.',
    tex: [plug],
  })
  return { steps, imaginary: false }
}
