// Arithmetic, worked one operation at a time in the order of operations.
import { math, normalize, fmt, fmtComplex, parts, angleScope, TRIG, INVERSE_TRIG, MathError } from './common.js'

const { ConstantNode, ParenthesisNode } = math

const OP_NAMES = {
  add: 'Add',
  subtract: 'Subtract',
  multiply: 'Multiply',
  divide: 'Divide',
  pow: 'Work out the power',
  factorial: 'Work out the factorial',
  unaryMinus: 'Change the sign',
  mod: 'Find the remainder',
}

const FN_NAMES = {
  sqrt: 'Take the square root',
  cbrt: 'Take the cube root',
  nthRoot: 'Take the root',
  sin: 'Work out the sine',
  cos: 'Work out the cosine',
  tan: 'Work out the tangent',
  sec: 'Work out the secant',
  csc: 'Work out the cosecant',
  cot: 'Work out the cotangent',
  asin: 'Find the angle from its sine',
  acos: 'Find the angle from its cosine',
  atan: 'Find the angle from its tangent',
  log: 'Take the natural log',
  log10: 'Take the base 10 log',
  exp: 'Work out the exponential',
  abs: 'Take the absolute value',
}

// Why each kind of operation comes when it does.
const REASONS = {
  add: 'Adding and subtracting come last, working from left to right.',
  subtract: 'Adding and subtracting come last, working from left to right.',
  multiply: 'Multiplying and dividing come before adding and subtracting.',
  divide: 'Multiplying and dividing come before adding and subtracting.',
  pow: 'Powers come before multiplying, dividing, adding and subtracting.',
  factorial: 'A factorial multiplies every whole number from 1 up to that number.',
}

const CONSTANTS = new Set(['pi', 'e', 'i', 'Infinity', 'phi', 'tau'])

/** A leaf that already holds a number (or a named constant). */
function isLeaf(n) {
  if (n.isConstantNode) return true
  if (n.isSymbolNode && CONSTANTS.has(n.name)) return true
  if (n.isParenthesisNode) return isLeaf(n.content)
  // A negative number such as −4 is one number, not an operation to perform.
  if (n.isOperatorNode && n.fn === 'unaryMinus' && n.args[0].isConstantNode) return true
  return isComplexLiteral(n)
}

/** A complex number as written, such as 3 + 2i, 2i or 1 − i: one number, not a sum to work out. */
function isComplexLiteral(n) {
  let constants = 0
  let units = 0
  let ok = true
  n.traverse((c) => {
    // A complex constant was computed by an earlier step, so it is not as written.
    if (c.isConstantNode && typeof c.value === 'object') ok = false
    else if (c.isConstantNode) constants++
    else if (c.isSymbolNode && c.name === 'i') units++
    else if (c.isParenthesisNode) return
    else if (!(c.isOperatorNode && ['add', 'subtract', 'multiply', 'unaryMinus'].includes(c.fn))) ok = false
  })
  return ok && units === 1 && constants <= 2
}

// Trim floating-point noise such as 0.30000000000000004
const clean = (x) => (Number.isFinite(x) && !Number.isInteger(x) ? Number(x.toPrecision(14)) : x)

const isImaginary = ({ re, im }) => Math.abs(im) > 1e-12 * Math.max(1, Math.abs(re))

/** A number as a tree node: real numbers plainly, complex ones as (a + bi). */
function toConstant(value) {
  const p = parts(value)
  if (isImaginary(p)) {
    const re = Math.abs(p.re) < 1e-12 * Math.abs(p.im) ? 0 : clean(p.re)
    return new ParenthesisNode(new ConstantNode(math.complex(re, clean(p.im))))
  }
  const v = clean(p.re)
  const c = new ConstantNode(v)
  return v < 0 ? new ParenthesisNode(c) : c
}

const valueOfLeaf = (n) => (n.isParenthesisNode ? valueOfLeaf(n.content) : n.value)

const fnName = (n) => (n.isFunctionNode ? (n.fn.name ?? n.name) : null)

/**
 * LaTeX options. In degrees, the angle inside sin, cos, … is marked with °,
 * so the page reads sin(30°) rather than sin(30).
 */
function texOptions(angle) {
  return {
    handler: (node, opts) => {
      // Long decimals are shown rounded; the working keeps every digit.
      if (node.isConstantNode && typeof node.value === 'number' && !Number.isInteger(node.value)) return fmt(node.value)
      if (angle !== 'deg') return undefined
      const name = fnName(node)
      if (!TRIG.includes(name)) return undefined
      const arg = node.args[0]
      const inner = arg.toTex(opts)
      const simple = isLeaf(arg) && !arg.isParenthesisNode
      return `\\${name}\\left(${simple ? inner : `\\left(${inner}\\right)`}^{\\circ}\\right)`
    },
  }
}

/** True when a trigonometric function is applied to a whole number that looks like degrees, e.g. sin(30). */
function looksLikeDegrees(node) {
  return node
    .filter((n) => TRIG.includes(fnName(n)))
    .some((n) => {
      const a = n.args[0]
      return a.isConstantNode && Number.isInteger(a.value) && Math.abs(a.value) >= 10
    })
}

/**
 * Evaluate the first innermost operation whose operands are all numbers.
 * Returns { node, changed, sub } where `sub` describes the operation performed.
 */
function reduceOnce(node, ctx) {
  if (node.isParenthesisNode) {
    const r = reduceOnce(node.content, ctx)
    if (!r.changed) return { node, changed: false }
    const inner = r.node
    const bare = inner.isConstantNode || (inner.isParenthesisNode && inner.content.isConstantNode)
    return { ...r, inBrackets: true, node: bare ? inner : new ParenthesisNode(inner) }
  }

  if (isLeaf(node)) return { node, changed: false }
  if (node.isOperatorNode || node.isFunctionNode) {
    for (let i = 0; i < node.args.length; i++) {
      const r = reduceOnce(node.args[i], ctx)
      if (r.changed) {
        const copy = node.clone()
        copy.args = node.args.slice()
        copy.args[i] = r.node
        return { ...r, node: copy }
      }
    }
    if (node.args.every(isLeaf)) {
      let value = node.evaluate(ctx.scope)
      // An odd root of a negative number has a real value: (−8)^(1/3) = −2.
      if (node.isOperatorNode && node.fn === 'pow') {
        const base = parts(node.args[0].evaluate(ctx.scope))
        const exp = parts(node.args[1].evaluate(ctx.scope))
        const n = 1 / exp.re
        if (!isImaginary(base) && !isImaginary(exp) && base.re < 0 && Math.abs(n - Math.round(n)) < 1e-9 && Math.round(n) % 2 !== 0) {
          value = -Math.pow(-base.re, exp.re)
        }
      }
      const name = node.isOperatorNode ? OP_NAMES[node.fn] : FN_NAMES[node.fn.name ?? node.name]
      const result = toConstant(value)
      const out = parts(valueOfLeaf(result))
      // A real operation yielding an imaginary result (e.g. √−4) deserves remark.
      const inputsReal = node.args.every((a) => {
        try {
          return !isImaginary(parts(a.evaluate(ctx.scope)))
        } catch {
          return true
        }
      })
      return {
        node: result,
        changed: true,
        bornImaginary: inputsReal && isImaginary(out),
        sub: {
          name: name || `Work out ${node.name || node.fn}`,
          why: node.isOperatorNode ? REASONS[node.fn] : undefined,
          tex: `${node.toTex(ctx.tex)} = ${fmtComplex(out.re, out.im)}${ctx.angle === 'deg' && INVERSE_TRIG.includes(fnName(node)) ? '^{\\circ}' : ''}`,
        },
      }
    }
  }
  return { node, changed: false }
}

export function arithmetic({ expr }, _mode, angle = 'rad') {
  const ctx = { angle, scope: angleScope(angle), tex: texOptions(angle) }
  const src = normalize(expr, angle)
  if (!src) throw new MathError('Type a sum first, for example (3 + 4) × 12.')

  let node
  try {
    node = math.parse(src)
  } catch {
    throw new MathError('That can’t be read. Check for a missing bracket or symbol.')
  }

  const unknowns = node
    .filter((n) => n.isSymbolNode && !CONSTANTS.has(n.name) && !math[n.name])
    .map((n) => n.name)
  if (unknowns.length) {
    throw new MathError(
      `Arithmetic works with numbers only, and this has the letter “${unknowns[0]}”. Use Algebra for letters.`,
    )
  }

  const given = node.toTex(ctx.tex)
  const steps = []
  const usesTrig = node.filter((n) => TRIG.includes(fnName(n)) || INVERSE_TRIG.includes(fnName(n))).length > 0
  const rootIsInverse = INVERSE_TRIG.includes(fnName(node.isParenthesisNode ? node.content : node))
  if (usesTrig && angle === 'deg') {
    steps.push({ title: 'Check the angle setting', why: 'Angles are set to degrees.', tex: ['360^{\\circ} = 2\\pi \\text{ radians}'] })
    const piInside = node
      .filter((n) => TRIG.includes(fnName(n)))
      .some((n) => n.args[0].filter((c) => c.isSymbolNode && c.name === 'pi').length > 0)
    if (piInside) {
      steps.push({
        title: 'Did you mean radians?',
        why: 'π inside a sine or cosine usually means radians. In degrees, π/2 is only 1.57°. For a right angle, switch to Radians or type 90.',
        tex: [],
      })
    }
  } else if (usesTrig && looksLikeDegrees(node)) {
    steps.push({
      title: 'Did you mean degrees?',
      why: 'Angles are set to radians. For degrees, switch to Degrees or add the degree sign, as in sin(30°).',
      tex: [],
    })
  }
  let seen = given
  for (let i = 0; i < 60; i++) {
    const r = reduceOnce(node, ctx)
    if (!r.changed) break
    node = r.node
    const whole = node.toTex(ctx.tex)
    if (whole === seen) continue
    seen = whole
    if (r.bornImaginary && !steps.some((s) => s.imaginary)) {
      steps.push({
        title: 'Use imaginary numbers',
        why: 'No real number works here, so the answer uses i, the square root of −1.',
        tex: ['i = \\sqrt{-1} \\qquad i^2 = -1'],
        imaginary: true,
      })
    }
    steps.push({
      title: r.sub.name,
      why: r.inBrackets ? 'Work inside the brackets first.' : r.sub.why,
      // The last step needs no second line: its result is the whole answer.
      tex: isLeaf(node) ? [r.sub.tex] : [r.sub.tex, `= ${whole}`],
    })
  }

  // Constants standing alone (π, e, i) still need a value.
  let raw
  try {
    raw = node.evaluate(ctx.scope)
  } catch (e) {
    throw new MathError(e.message)
  }
  const p = parts(raw)
  if (Number.isNaN(p.re) || Number.isNaN(p.im)) throw new MathError('This has no value. It may come down to 0 ÷ 0.')
  if (isImaginary(p)) {
    if (!steps.length) steps.push({ title: 'Nothing to work out', why: 'This is already as simple as it gets.', tex: [] })
    return { given, steps, result: fmtComplex(clean(p.re), clean(p.im)) }
  }
  const value = p.re

  let result = fmt(value)
  // Offer an exact fraction when the decimal is a tidy rational.
  if (Number.isFinite(value) && !Number.isInteger(value) && String(value).length > 8 && !/pi|e\b|sqrt|sin|cos|tan|log/.test(src)) {
    try {
      const f = math.fraction(value)
      const d = Number(f.d)
      if (d > 1 && d <= 10000 && Math.abs(Number(f.s) * Number(f.n) / d - value) < 1e-12) {
        result = `${Number(f.s) < 0 ? '-' : ''}\\dfrac{${f.n}}{${f.d}} \\approx ${fmt(value)}`
      }
    } catch {
      /* no tidy fraction */
    }
  }
  if (value === Infinity || value === -Infinity) {
    steps.push({ title: 'Dividing by zero', why: 'Dividing by smaller and smaller numbers gives bigger and bigger results, so this has no ordinary value.', tex: [] })
  }
  if (!steps.length) steps.push({ title: 'Nothing to work out', why: 'This is already as simple as it gets.', tex: [] })
  // An angle found by an inverse function is given in the chosen measure.
  if (rootIsInverse && Number.isFinite(value)) result += angle === 'deg' ? '^{\\circ}' : '\\text{ rad}'

  return { given, steps, result }
}
