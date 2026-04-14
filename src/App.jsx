import { startTransition, useEffect, useEffectEvent, useState } from 'react'
import {
  EPSILON,
  REGEX_PRESETS,
  compileRegexPipeline,
  createInitialSimulation,
  stepDeterministicSimulation,
} from './automata'
import './App.css'

function formatInputLabel(value) {
  return value === '' ? EPSILON : value
}

function buildTableRows(machine, includeEpsilon = false) {
  const columns = includeEpsilon ? [...machine.alphabet, EPSILON] : [...machine.alphabet]

  return machine.states.map((state) => ({
    state,
    cells: columns.map((symbol) => {
      const targets = machine.transitionBuckets[state]?.[symbol] ?? []
      return targets.length > 0 ? targets.join(', ') : '—'
    }),
  }))
}

function statusLabel(status) {
  if (status === 'accepted') {
    return 'Accepted'
  }

  if (status === 'rejected') {
    return 'Rejected'
  }

  if (status === 'running') {
    return 'Running'
  }

  return 'Ready'
}

function App() {
  const [selectedPresetId, setSelectedPresetId] = useState(REGEX_PRESETS[0].id)
  const [regexInput, setRegexInput] = useState(REGEX_PRESETS[0].regex)
  const [testInput, setTestInput] = useState(REGEX_PRESETS[0].sampleInputs[0] ?? '')
  const [compiled, setCompiled] = useState(() =>
    compileRegexPipeline(REGEX_PRESETS[0].regex),
  )
  const [compileError, setCompileError] = useState('')
  const [simulation, setSimulation] = useState(() =>
    createInitialSimulation(compileRegexPipeline(REGEX_PRESETS[0].regex).minimizedDfa),
  )
  const [isRunning, setIsRunning] = useState(false)
  const [speed, setSpeed] = useState(700)

  const activePreset =
    REGEX_PRESETS.find((preset) => preset.id === selectedPresetId) ?? REGEX_PRESETS[0]

  const resetSimulation = (nextInput = testInput) => {
    setTestInput(nextInput)
    setSimulation(createInitialSimulation(compiled.minimizedDfa))
    setIsRunning(false)
  }

  const compileExpression = (expression, nextInput = testInput) => {
    try {
      const nextCompiled = compileRegexPipeline(expression)
      setCompiled(nextCompiled)
      setCompileError('')
      setTestInput(nextInput)
      setSimulation(createInitialSimulation(nextCompiled.minimizedDfa))
      setIsRunning(false)
    } catch (error) {
      setCompileError(error.message)
      setIsRunning(false)
    }
  }

  const applyPreset = (preset) => {
    startTransition(() => {
      setSelectedPresetId(preset.id)
      setRegexInput(preset.regex)
    })

    compileExpression(preset.regex, preset.sampleInputs[0] ?? '')
  }

  const handleStep = () => {
    setIsRunning(false)
    setSimulation((current) =>
      stepDeterministicSimulation(compiled.minimizedDfa, current, testInput),
    )
  }

  const advanceSimulation = useEffectEvent(() => {
    setSimulation((current) =>
      stepDeterministicSimulation(compiled.minimizedDfa, current, testInput),
    )
  })

  useEffect(() => {
    if (
      !isRunning ||
      simulation.status === 'accepted' ||
      simulation.status === 'rejected'
    ) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      advanceSimulation()
    }, speed)

    return () => window.clearTimeout(timer)
  }, [isRunning, simulation.status, speed, testInput])

  const nfaColumns = [...compiled.nfa.alphabet, EPSILON]
  const dfaColumns = [...compiled.dfa.alphabet]
  const minimizedColumns = [...compiled.minimizedDfa.alphabet]

  return (
    <main className="app-shell">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Theory of Computation Class Participation</p>
          <h1>Regex Automata Lab</h1>
          <p className="hero-text">
            Compile a regular expression into an epsilon-NFA, convert it into a
            DFA, minimize the DFA, and then test strings on the final machine.
            This demonstrates one concept through a full simulation pipeline,
            not just a static output.
          </p>
          <div className="hero-tags">
            <span>Regex parsing</span>
            <span>Thompson construction</span>
            <span>Subset construction</span>
            <span>DFA minimization</span>
          </div>
        </div>

        <div className="hero-metrics">
          <div className="metric-card">
            <span className="metric-label">Preset topic</span>
            <strong>{activePreset.chapter}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">NFA states</span>
            <strong>{compiled.nfa.states.length}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">DFA states</span>
            <strong>{compiled.dfa.states.length}</strong>
          </div>
          <div className="metric-card accent">
            <span className="metric-label">Minimized states</span>
            <strong>{compiled.minimizedDfa.states.length}</strong>
          </div>
        </div>
      </section>

      <section className="workspace-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="panel-kicker">Choose a language</p>
              <h2>Preset Explorer</h2>
            </div>
            <span className="subtle-chip">Module: {activePreset.chapter}</span>
          </div>

          <div className="preset-list">
            {REGEX_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`preset-pill ${preset.id === selectedPresetId ? 'active' : ''}`}
                onClick={() => applyPreset(preset)}
              >
                {preset.title}
              </button>
            ))}
          </div>

          <p className="body-copy">{activePreset.description}</p>

          <label className="field">
            <span>Regular expression</span>
            <input
              value={regexInput}
              onChange={(event) => setRegexInput(event.target.value)}
              placeholder={`Use ${EPSILON}, |, *, and parentheses`}
            />
          </label>

          <div className="action-row">
            <button
              type="button"
              className="primary-button"
              onClick={() => compileExpression(regexInput)}
            >
              Compile Expression
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => applyPreset(activePreset)}
            >
              Reset Preset
            </button>
          </div>

          {compileError ? <p className="error-banner">{compileError}</p> : null}

          <div className="formula-strip">
            <div>
              <span className="mini-label">Token stream</span>
              <p>{compiled.tokens.join(' ')}</p>
            </div>
            <div>
              <span className="mini-label">Postfix form</span>
              <p>{compiled.postfix.join(' ')}</p>
            </div>
            <div>
              <span className="mini-label">Alphabet</span>
              <p>{compiled.alphabet.length > 0 ? compiled.alphabet.join(', ') : EPSILON}</p>
            </div>
          </div>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="panel-kicker">How the simulator works</p>
              <h2>Conversion Pipeline</h2>
            </div>
            <span className="subtle-chip language-safe">Language preserved</span>
          </div>

          <div className="pipeline-list">
            <div className="pipeline-step">
              <strong>1. Parse the regex</strong>
              <p>
                The expression is tokenized, concatenation is made explicit, and
                the regex is converted into postfix form.
              </p>
            </div>
            <div className="pipeline-step">
              <strong>2. Build an epsilon-NFA</strong>
              <p>
                Thompson&apos;s construction creates a nondeterministic machine
                with epsilon transitions between fragments.
              </p>
            </div>
            <div className="pipeline-step">
              <strong>3. Determinize it</strong>
              <p>
                Subset construction merges reachable epsilon-closures into DFA
                states with deterministic transitions.
              </p>
            </div>
            <div className="pipeline-step">
              <strong>4. Minimize the DFA</strong>
              <p>
                Equivalent states are merged so the final automaton is smaller
                but still recognizes the same language.
              </p>
            </div>
          </div>

          <div className="guide-grid">
            <div className="guide-card">
              <span className="mini-label">Supported syntax</span>
              <p>
                Symbols: letters and digits. Operators: <code>|</code>,
                <code>*</code>, parentheses, and <code>{EPSILON}</code>.
              </p>
            </div>
            <div className="guide-card">
              <span className="mini-label">Best video demo</span>
              <p>
                Show one preset, compile it, run an accepted input, then run a
                rejected input and point to the minimized DFA.
              </p>
            </div>
          </div>
        </article>
      </section>

      <section className="panel simulator-panel">
        <div className="panel-head">
          <div>
            <p className="panel-kicker">Live simulation</p>
            <h2>Minimized DFA Runner</h2>
          </div>
          <span className={`status-pill status-${simulation.status}`}>
            {statusLabel(simulation.status)}
          </span>
        </div>

        <div className="simulator-controls">
          <label className="field">
            <span>Test string</span>
            <input
              value={testInput}
              onChange={(event) => resetSimulation(event.target.value)}
              placeholder={`Enter a string or leave blank for ${EPSILON}`}
            />
          </label>

          <div className="examples-wrap">
            {activePreset.sampleInputs.map((sample) => (
              <button
                key={`${activePreset.id}-${sample || 'epsilon'}`}
                type="button"
                className="example-chip"
                onClick={() => resetSimulation(sample)}
              >
                {formatInputLabel(sample)}
              </button>
            ))}
          </div>

          <div className="control-row">
            <button
              type="button"
              className="primary-button"
              onClick={() => {
                setSimulation(createInitialSimulation(compiled.minimizedDfa))
                setIsRunning(true)
              }}
            >
              Run
            </button>
            <button type="button" className="ghost-button" onClick={handleStep}>
              Step
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => resetSimulation(testInput)}
            >
              Reset
            </button>
          </div>

          <label className="slider-field">
            <span>Playback speed</span>
            <input
              type="range"
              min="250"
              max="1400"
              step="50"
              value={speed}
              onChange={(event) => setSpeed(Number(event.target.value))}
            />
            <strong>{speed} ms</strong>
          </label>
        </div>

        <div className="simulator-layout">
          <div className="tape-card">
            <div className="machine-meta">
              <div>
                <span className="mini-label">Current state</span>
                <strong>{simulation.currentState}</strong>
              </div>
              <div>
                <span className="mini-label">Consumed symbols</span>
                <strong>
                  {simulation.index}/{testInput.length}
                </strong>
              </div>
              <div>
                <span className="mini-label">Accepting states</span>
                <strong>{compiled.minimizedDfa.acceptStates.join(', ')}</strong>
              </div>
            </div>

            <div className="input-track">
              {(testInput === '' ? [EPSILON] : [...testInput]).map((symbol, index) => {
                const isPointer =
                  (testInput === '' && index === 0) ||
                  (testInput !== '' && simulation.index === index)
                const isConsumed = testInput !== '' && index < simulation.index

                return (
                  <div
                    key={`${symbol}-${index}`}
                    className={`input-cell ${isPointer ? 'pointer' : ''} ${
                      isConsumed ? 'consumed' : ''
                    }`}
                  >
                    {symbol}
                  </div>
                )
              })}
            </div>

            <div className="mapping-block">
              <div>
                <span className="mini-label">DFA subsets</span>
                <ul className="mapping-list">
                  {compiled.dfa.subsets.map((subset) => (
                    <li key={subset.state}>
                      <strong>{subset.state}</strong> = {'{'}
                      {subset.members.join(', ')}
                      {'}'}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <span className="mini-label">Minimized groups</span>
                <ul className="mapping-list">
                  {compiled.minimizedDfa.groups.map((group) => (
                    <li key={group.state}>
                      <strong>{group.state}</strong> = {'{'}
                      {group.members.join(', ')}
                      {'}'}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="trace-card">
            <span className="mini-label">Execution trace</span>
            <ul className="trace-list">
              {simulation.trace.length === 0 ? (
                <li className="trace-item muted">
                  Press <strong>Step</strong> or <strong>Run</strong> to begin
                  the string simulation.
                </li>
              ) : (
                simulation.trace.map((entry, index) => (
                  <li key={`${entry.from}-${entry.to}-${index}`} className="trace-item">
                    <div className="trace-header">
                      <strong>
                        {entry.from} --{entry.symbol}--&gt; {entry.to}
                      </strong>
                    </div>
                    <p>{entry.note}</p>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </section>

      <section className="automata-grid">
        <article className="panel table-panel">
          <div className="panel-head compact">
            <div>
              <p className="panel-kicker">Stage 1</p>
              <h2>Epsilon-NFA</h2>
            </div>
            <span className="subtle-chip">
              Start: {compiled.nfa.startState} | Accept: {compiled.nfa.acceptStates.join(', ')}
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>State</th>
                  {nfaColumns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {buildTableRows(compiled.nfa, true).map((row) => (
                  <tr key={row.state}>
                    <td>{row.state}</td>
                    {row.cells.map((cell, index) => (
                      <td key={`${row.state}-${nfaColumns[index]}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel table-panel">
          <div className="panel-head compact">
            <div>
              <p className="panel-kicker">Stage 2</p>
              <h2>DFA</h2>
            </div>
            <span className="subtle-chip">
              Start: {compiled.dfa.startState} | Accept: {compiled.dfa.acceptStates.join(', ')}
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>State</th>
                  {dfaColumns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {buildTableRows(compiled.dfa).map((row) => (
                  <tr key={row.state}>
                    <td>{row.state}</td>
                    {row.cells.map((cell, index) => (
                      <td key={`${row.state}-${dfaColumns[index]}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="panel table-panel">
          <div className="panel-head compact">
            <div>
              <p className="panel-kicker">Stage 3</p>
              <h2>Minimized DFA</h2>
            </div>
            <span className="subtle-chip">
              Start: {compiled.minimizedDfa.startState} | Accept:{' '}
              {compiled.minimizedDfa.acceptStates.join(', ')}
            </span>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>State</th>
                  {minimizedColumns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {buildTableRows(compiled.minimizedDfa).map((row) => (
                  <tr key={row.state}>
                    <td>{row.state}</td>
                    {row.cells.map((cell, index) => (
                      <td key={`${row.state}-${minimizedColumns[index]}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </section>
    </main>
  )
}

export default App
