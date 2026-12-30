# Mathematical Calculator

A free calculator for students. It covers arithmetic, algebra, derivatives, integrals and
limits, shows every step with the reason for it, and draws graphs you can move.

**Live site:** https://rijkaard1.github.io/Mathematical-Calculator/ · **Full documentation:** [docs/](docs/README.md)

## What it does

| Topic | What it works out |
|---|---|
| Arithmetic | `+ − × ÷`, powers, roots, factorials, trig, logs, imaginary numbers |
| Algebra | solve, simplify, expand, factor |
| Derivatives | any order from 1 to 10, with every rule applied all the way down |
| Integrals | definite and indefinite, by substitution, parts, partial fractions, trig identities and more |
| Limits | from both sides or one, with factoring, conjugates, squeezing, logs and repeated l’Hôpital |

- **Working:** all on one page, or one step at a time.
- **Graphs:** scroll along the curve to read x and y, drag to look around, zoom in and out.
  Derivatives show the tangent line and integrals show the area.

## Running locally

```bash
npm install
npm run dev
```

Built with React and Vite, KaTeX for formulas, math.js and nerdamer for reading input and
solving equations, and the Andika typeface from Google Fonts.

## Checking the engine

```bash
node scripts/engine-check.mjs
```

This prints the full working for a set of problems. It then differentiates a list of
integrals back, and compares limits with known values, and reports anything that is wrong.
