# 4. Design

This document explains how the calculator looks, and why.

---

## 4.1 The idea: an exercise book

The site looks like a page from a student's exercise book, because that is where this kind of
work is normally done.

| Part of the page | Where it comes from |
|---|---|
| **Topic tabs** | Subject dividers sticking out of the top of the book |
| **White page on blue** | The page and its cover |
| **Red margin line** | The ruled margin. The maths goes to the right, the reasons to the left. |
| **Red notes** | A teacher's comments beside the working |
| **Double underline** | How an answer is marked on paper |
| **Squared graph** | Graph paper |

---

## 4.2 Page layout

```
Mathematical Calculator
 [Arithmetic] [Algebra] [Derivatives] [INTEGRALS] [Limits]
┌──────────────────────────────────────────────────────────┐
│ Question box, Work it out                                │
│ The question as proper maths, symbols, examples          │
├───────────┬──────────────────────────┬───────────────────┤
│ reasons   │ steps                    │ graph             │
│ (red)     │                          │ x, y readings     │
│           │ answer                   │                   │
└───────────┴──────────────────────────┴───────────────────┘
```

The graph stays in view while you scroll through long working. On a phone everything goes into one
column, with the graph first and each reason under its step.

---

## 4.3 Colours

| Name | Hex | Used for |
|---|---|---|
| Ink | `#1c2b5a` | Text, curves, main buttons |
| Red pen | `#c22f3d` | Reasons, the point on the graph, the answer line |
| Squares | `#d3e2f1` | Graph grid and dividing lines |
| Cover | `#5b8fc7` | Background |
| Tint | `#e9f1f9` | Symbol buttons |
| Green | `#2f8a72` | The second curve, always dashed so that colour is not the only clue |

---

## 4.4 Typeface

**Andika**, by SIL, was designed for people learning to read. Letters that are easy to mix up, such
as I, l and 1, look clearly different, which matters in maths. One typeface is used throughout, in
regular and bold. Formulas are set by KaTeX.

---

## 4.5 Words

- Plain, short sentences. Say what to do and why.
- Buttons say what happens: "Work it out", "Next step", "Reset graph".
- Messages say what is wrong and how to fix it.

---

## 4.6 Comfort

- Buttons are at least 36 pixels high, and most are over 40.
- Everything can be used from the keyboard, with a clear red outline showing where you are.
- Nothing moves by itself. If your device asks for less motion, scrolling to the next step is instant.
