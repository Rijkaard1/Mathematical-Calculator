import { useEffect, useMemo, useRef, useState } from 'react'
import katex from 'katex'
import { TOPICS, FUNCTION_KEYS } from './topics.js'
import { compute, preview } from './engine/index.js'
import Graph from './Graph.jsx'
import './App.css'

function Tex({ expr }) {
  const html = useMemo(() => katex.renderToString(`\\displaystyle ${expr}`, { throwOnError: false }), [expr])
  return <span dangerouslySetInnerHTML={{ __html: html }} />
}

/** Break a long "a = b" before the equals sign, the way you would on paper. */
function splitLine(line) {
  const plain = line.replace(/\\(left|right|frac|dfrac|text|,|;|quad|qquad)|[{}\\^_\s]/g, '')
  if (plain.length < 44 || line.includes('\\begin') || line.includes('\\qquad')) return [line]
  let depth = 0
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '{') depth++
    else if (line[i] === '}') depth--
    else if (depth === 0 && i > 0 && line.startsWith(' = ', i)) return [line.slice(0, i), `\\quad = ${line.slice(i + 3)}`]
  }
  return [line]
}

const Line = ({ tex }) => splitLine(tex).map((t, i) => (
  <div className="math" key={i}>
    <Tex expr={t} />
  </div>
))

function remembered(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

function remember(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private window: the choice is just not kept */
  }
}

function Choice({ label, options, value, onChange }) {
  return (
    <div className="choice" role="radiogroup" aria-label={label}>
      {options.map(([v, name]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}>
          {name}
        </button>
      ))}
    </div>
  )
}

function Question({ topic, values, setValues, mode, setMode, angle, setAngle, onWork, onExample }) {
  const inputs = useRef({})
  const [focused, setFocused] = useState('expr')
  const fields = topic.fields.filter((f) => !f.onlyFor || f.onlyFor === mode)
  const reads = useMemo(() => preview(topic.id, values, mode, angle), [topic, values, mode, angle])

  // Symbols go into whichever box was used last, at the caret.
  const press = (k) => {
    const key = fields.some((f) => f.key === focused) ? focused : 'expr'
    const el = inputs.current[key]
    const now = values[key] ?? ''
    const start = el?.selectionStart ?? now.length
    const end = el?.selectionEnd ?? now.length
    const text = FUNCTION_KEYS.includes(k) ? `${k}(` : k
    setValues({ ...values, [key]: now.slice(0, start) + text + now.slice(end) })
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(start + text.length, start + text.length)
    })
  }

  return (
    <form
      className="ask"
      onSubmit={(e) => {
        e.preventDefault()
        onWork()
      }}
    >
      {(topic.actions || topic.angles) && (
        <div className="options">
          {topic.actions && <Choice label="What to do" options={topic.actions.map((a) => [a, a])} value={mode} onChange={setMode} />}
          {topic.angles && <Choice label="Angles in" options={[['deg', 'Degrees'], ['rad', 'Radians']]} value={angle} onChange={setAngle} />}
        </div>
      )}

      <div className="fields">
        {fields.map((f) => (
          <label key={f.key} className={f.short ? 'field short' : 'field'}>
            <span>{f.label}</span>
            <input
              ref={(el) => {
                inputs.current[f.key] = el
              }}
              value={values[f.key] ?? ''}
              placeholder={f.placeholder}
              onFocus={() => setFocused(f.key)}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              spellCheck="false"
              autoComplete="off"
              autoCapitalize="off"
            />
          </label>
        ))}
        <button className="go" type="submit">Work it out</button>
      </div>

      <div className="reads" aria-live="off">
        {reads ? <Tex expr={reads} /> : <span className="reads-wait">{values.expr?.trim() ? 'Keep typing. This isn’t complete yet.' : 'Your question will appear here as you type.'}</span>}
      </div>

      <div className="symbols" role="group" aria-label="Symbols">
        {topic.keys.map((k) => (
          <button key={k} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => press(k)} aria-label={k === '^' ? 'to the power of' : undefined}>
            {k === '^' ? <span>x<sup>n</sup></span> : k}
          </button>
        ))}
      </div>
      <p className="hint">{topic.hint}</p>

      <div className="examples">
        <span>Try one:</span>
        {topic.examples.map((x) => (
          <button key={x.expr} type="button" onClick={() => onExample(x)}>{x.expr}</button>
        ))}
      </div>
    </form>
  )
}

function Working({ outcome, oneByOne, setOneByOne }) {
  const { steps } = outcome
  const [seen, setSeen] = useState(1)
  const latest = useRef(null)
  const moved = useRef(false)
  const count = oneByOne ? Math.min(seen, steps.length + 1) : steps.length + 1
  const done = count > steps.length

  useEffect(() => {
    if (moved.current) latest.current?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    moved.current = false
  }, [count])

  const go = (n) => {
    moved.current = true
    setSeen(n)
  }

  return (
    <section className="working" aria-label="Working">
      <div className="working-head">
        <Choice
          label="How to show the steps"
          options={[['all', 'All steps'], ['one', 'One step at a time']]}
          value={oneByOne ? 'one' : 'all'}
          onChange={(v) => {
            setSeen(1)
            setOneByOne(v === 'one')
          }}
        />
      </div>

      <div className="given">
        <Tex expr={outcome.given} />
      </div>

      <ol className="steps" aria-live={oneByOne ? 'polite' : 'off'}>
        {steps.slice(0, count).map((s, i) => (
          <li key={i} ref={i === count - 1 ? latest : null}>
            <p className="why">{s.why}</p>
            <div className="do">
              <h3>{s.title}</h3>
              {s.tex.map((t, j) => <Line key={j} tex={t} />)}
            </div>
          </li>
        ))}
      </ol>

      <div className="end">
        {done && (
          <div className="answer" ref={latest}>
            <span>Answer</span>
            <div className="math"><Tex expr={outcome.result} /></div>
          </div>
        )}
        {oneByOne && (
          <div className="walk">
            {!done && (
              <button type="button" className="go" onClick={() => go(count + 1)}>
                {count === steps.length ? 'Show the answer' : 'Next step'}
              </button>
            )}
            <button type="button" className="plain" disabled={count <= 1} onClick={() => go(count - 1)}>Back</button>
            {!done && <span>Step {count} of {steps.length}</span>}
          </div>
        )}
      </div>
    </section>
  )
}

const begin = (topic) => {
  const { mode = topic.actions?.[0], ...values } = topic.examples[0]
  return { values, mode }
}

export default function App() {
  const [topicId, setTopicId] = useState(() => {
    const last = remembered('topic', 'integral')
    return TOPICS.some((t) => t.id === last) ? last : 'integral'
  })
  const topic = TOPICS.find((t) => t.id === topicId)
  const [{ values, mode }, setInput] = useState(() => begin(topic))
  const [angle, setAngleState] = useState(() => (remembered('angle', 'rad') === 'deg' ? 'deg' : 'rad'))
  const [oneByOne, setOneState] = useState(() => remembered('steps', 'all') === 'one')
  // `id` changes with every new answer, so the working and the graph start afresh.
  const [answer, setAnswer] = useState(() => ({ id: 0, ...compute(topicId, values, mode, angle) }))

  const tabs = useRef(null)
  useEffect(() => {
    // On a phone the row of tabs is wider than the screen.
    const row = tabs.current
    const tab = row.querySelector('[aria-current]')
    row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  }, [topicId])

  const work = (id, v, m, a) => setAnswer((old) => ({ id: old.id + 1, ...compute(id, v, m, a) }))

  const open = (t) => {
    const next = begin(t)
    remember('topic', t.id)
    setTopicId(t.id)
    setInput(next)
    work(t.id, next.values, next.mode, angle)
  }
  const setMode = (m) => {
    // An untouched example gives way to one that suits the new choice.
    const untouched = topic.examples.some((x) => x.expr === values.expr)
    const other = topicId === 'algebra' && untouched && topic.examples.find((x) => x.mode === m)
    const next = other ? { var: 'x', ...other, mode: undefined } : values
    setInput({ values: next, mode: m })
    const ready = topic.fields.every((f) => (f.onlyFor && f.onlyFor !== m) || f.key === 'var' || f.key === 'order' || next[f.key]?.trim())
    if (ready) work(topicId, next, m, angle)
  }
  const setAngle = (a) => {
    setAngleState(a)
    remember('angle', a)
    work(topicId, values, mode, a)
  }
  const example = ({ mode: m = mode, ...v }) => {
    setInput({ values: v, mode: m })
    work(topicId, v, m, angle)
  }

  return (
    <div className="page">
      <h1>Mathematical Calculator</h1>
      <nav className="tabs" ref={tabs} aria-label="Topics">
        {TOPICS.map((t) => (
          <button key={t.id} type="button" aria-current={t.id === topicId ? 'page' : undefined} onClick={() => open(t)}>
            {t.name}
          </button>
        ))}
      </nav>
      <main className="sheet">
        <Question
          key={topicId}
          topic={topic}
          values={values}
          setValues={(v) => setInput({ values: v, mode })}
          mode={mode}
          setMode={setMode}
          angle={angle}
          setAngle={setAngle}
          onWork={() => work(topicId, values, mode, angle)}
          onExample={example}
        />
        {answer.error ? (
          <p className="problem" role="alert">{answer.error}</p>
        ) : (
          <div className={answer.graph ? 'body' : 'body no-graph'} key={answer.id}>
            {answer.graph && (
              <aside className="side">
                <Graph graph={answer.graph} />
              </aside>
            )}
            <Working
              outcome={answer}
              oneByOne={oneByOne}
              setOneByOne={(on) => {
                setOneState(on)
                remember('steps', on ? 'one' : 'all')
              }}
            />
          </div>
        )}
      </main>
    </div>
  )
}
