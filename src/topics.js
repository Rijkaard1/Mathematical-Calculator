// The five topics. `examples` are offered under the input; the first one is
// worked out as soon as the topic is opened.

export const TOPICS = [
  {
    id: 'arithmetic',
    name: 'Arithmetic',
    fields: [{ key: 'expr', label: 'What do you want to work out?', placeholder: '(3 + 4) × 12 ÷ 7' }],
    examples: [
      { expr: '(3 + 4) × 12 ÷ 7' },
      { expr: '2^10 − 5! ÷ (3 + 1)' },
      { expr: '√(3^2 + 4^2) × 1/3' },
      { expr: '(3 + 2i) × (1 − i)' },
    ],
    angles: true,
    keys: ['^', '√', '×', '÷', '(', ')', 'π', 'e', '!', 'i', '°', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log'],
    hint: 'log is base 10 and ln is the natural log. i is the square root of −1.',
  },
  {
    id: 'algebra',
    name: 'Algebra',
    actions: ['Solve', 'Simplify', 'Expand', 'Factor'],
    fields: [
      { key: 'expr', label: 'Expression or equation', placeholder: 'x^2 - 5x + 6 = 0' },
      { key: 'var', label: 'Solve for', placeholder: 'x', short: true, onlyFor: 'Solve' },
    ],
    examples: [
      { expr: 'x^2 - 5x + 6 = 0', var: 'x', mode: 'Solve' },
      { expr: '2x^2 + 3x - 4 = 0', var: 'x', mode: 'Solve' },
      { expr: 'x^3 - 6x^2 + 11x = 6', var: 'x', mode: 'Solve' },
      { expr: '(x^2 - 1) / (x - 1)', mode: 'Simplify' },
      { expr: '(x + 1)^3', mode: 'Expand' },
      { expr: 'x^4 - 1', mode: 'Factor' },
    ],
    angles: true,
    keys: ['=', '^', '√', '(', ')', '÷', 'π', 'e', 'sin', 'cos', 'tan', 'ln', 'log', 'abs', '°'],
    hint: 'You can write 2x or 2*x. If there are no real solutions, you get the imaginary ones.',
  },
  {
    id: 'derivative',
    name: 'Derivatives',
    fields: [
      { key: 'expr', label: 'What do you want to differentiate?', placeholder: 'x^2 · sin(x)' },
      { key: 'var', label: 'Variable', placeholder: 'x', short: true },
      { key: 'order', label: 'Times', placeholder: '1', short: true },
    ],
    examples: [
      { expr: 'x^2 · sin(x)', var: 'x', order: '1' },
      { expr: 'e^(sin(x^2)) / (x^2 + 1)', var: 'x', order: '1' },
      { expr: 'x^3 · e^(2x) · cos(x)', var: 'x', order: '1' },
      { expr: 'ln(sin(3x))', var: 'x', order: '1' },
      { expr: 'x^x', var: 'x', order: '1' },
      { expr: 'x^4 - 3x^2 + 2', var: 'x', order: '2' },
    ],
    keys: ['^', '√', '(', ')', '÷', 'e', 'π', 'sin', 'cos', 'tan', 'sec', 'ln', 'log', 'asin', 'acos', 'atan'],
    hint: 'Angles are in radians here, because that is what the calculus rules need.',
  },
  {
    id: 'integral',
    name: 'Integrals',
    actions: ['Definite', 'Indefinite'],
    fields: [
      { key: 'expr', label: 'What do you want to integrate?', placeholder: 'x^2 · e^x' },
      { key: 'var', label: 'Variable', placeholder: 'x', short: true },
      { key: 'lower', label: 'From', placeholder: '0', short: true, onlyFor: 'Definite' },
      { key: 'upper', label: 'To', placeholder: '1', short: true, onlyFor: 'Definite' },
    ],
    examples: [
      { expr: 'x^2 · e^x', var: 'x', lower: '0', upper: '1', mode: 'Definite' },
      { expr: '(3x + 5) / (x^2 + x - 2)', var: 'x', mode: 'Indefinite' },
      { expr: 'e^(2x) · cos(3x)', var: 'x', mode: 'Indefinite' },
      { expr: 'sqrt(tan(x))', var: 'x', mode: 'Indefinite' },
      { expr: '1 / (2 + cos(x))', var: 'x', mode: 'Indefinite' },
      { expr: 'x^2 / sqrt(-x^2 + 3x - 2)', var: 'x', mode: 'Indefinite' },
      { expr: 'abs(1 + 2sin(x))', var: 'x', lower: '0', upper: '2π', mode: 'Definite' },
      { expr: 'ln(1 + x) / (1 + x^2)', var: 'x', lower: '0', upper: '1', mode: 'Definite' },
      { expr: 'sin(x) / x', var: 'x', lower: '0', upper: '∞', mode: 'Definite' },
      { expr: 'x^3 / (e^x - 1)', var: 'x', lower: '0', upper: '∞', mode: 'Definite' },
    ],
    keys: ['^', '√', '(', ')', '÷', 'e', 'π', '∞', 'sin', 'cos', 'tan', 'sec', 'ln', 'asin', 'atan', 'abs'],
    hint: 'The limits can be numbers, π/2 or ∞. Angles are in radians.',
  },
  {
    id: 'limit',
    name: 'Limits',
    actions: ['Both sides', 'From left', 'From right'],
    fields: [
      { key: 'expr', label: 'Which function?', placeholder: '(x - sin(x)) / x^3' },
      { key: 'var', label: 'Variable', placeholder: 'x', short: true },
      { key: 'to', label: 'Gets close to', placeholder: '0', short: true },
    ],
    examples: [
      { expr: '(x - sin(x)) / x^3', var: 'x', to: '0', mode: 'Both sides' },
      { expr: '(x^3 - 1) / (x^2 - 1)', var: 'x', to: '1', mode: 'Both sides' },
      { expr: '(1 + 1/x)^x', var: 'x', to: '∞', mode: 'Both sides' },
      { expr: '1/ln(x) - 1/(x - 1)', var: 'x', to: '1', mode: 'Both sides' },
      { expr: 'x · sin(1/x)', var: 'x', to: '0', mode: 'Both sides' },
      { expr: 'x · ln(x)', var: 'x', to: '0', mode: 'From right' },
    ],
    keys: ['∞', '^', '√', '(', ')', '÷', 'e', 'π', 'sin', 'cos', 'tan', 'ln', 'abs', 'atan'],
    hint: 'x can get close to a number, ∞ or −∞. Angles are in radians.',
  },
]

/** Keys that open a bracket after themselves. */
export const FUNCTION_KEYS = ['sin', 'cos', 'tan', 'sec', 'ln', 'log', '√', 'abs', 'asin', 'acos', 'atan']
