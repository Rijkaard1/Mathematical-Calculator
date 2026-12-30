import { arithmetic } from './arithmetic.js'
import { algebra } from './algebra.js'
import { derivative } from './derivative.js'
import { integral } from './integral.js'
import { limit } from './limit.js'
import { math, normalize, MathError } from './common.js'

const ENGINES = { arithmetic, algebra, derivative, integral, limit }

/**
 * Work out one problem.
 * Returns { given, steps: [{ title, why?, tex: [lines] }], result, graph? } or { error }.
 */
export function compute(topicId, values, mode, angle = 'rad') {
  try {
    return ENGINES[topicId](values, mode, angle)
  } catch (e) {
    const message =
      e instanceof MathError ? e.message : 'Something went wrong with this one. Check how it is typed and try again.'
    return { error: message }
  }
}

/** What has been typed so far, set as mathematics; null while it is incomplete. */
export function preview(topicId, { expr, lower, upper, to, order, var: v }, mode, angle = 'rad') {
  const read = (s) => {
    const src = normalize(s, angle)
    return math.parse(src).toTex({ implicit: 'hide', parenthesis: 'keep' })
  }
  try {
    const x = (v ?? '').trim() || 'x'
    const parts = String(expr ?? '').split('=')
    if (!parts[0].trim() || parts.length > 2) return null
    const body = parts.map(read).join(' = ')
    const isSum = /^[^(]*[+−-]/.test(parts[0].trim().slice(1)) && !/\^\s*\(?\s*[-−]/.test(parts[0])
    if (topicId === 'derivative') {
      const n = Number(order) > 1 ? `^{${Number(order)}}` : ''
      return `\\frac{d${n}}{d${x}${n}}\\left[${body}\\right]`
    }
    if (topicId === 'integral') {
      const limits = mode === 'Definite' ? `_{${lower?.trim() ? read(lower) : '?'}}^{${upper?.trim() ? read(upper) : '?'}}` : ''
      return `\\int${limits} ${isSum ? `\\left(${body}\\right)` : body}\\,d${x}`
    }
    if (topicId === 'limit') {
      const side = mode === 'From left' ? '^{-}' : mode === 'From right' ? '^{+}' : ''
      return `\\lim_{${x} \\to ${to?.trim() ? read(to) : '?'}${side}} ${isSum ? `\\left(${body}\\right)` : body}`
    }
    return body
  } catch {
    return null
  }
}
