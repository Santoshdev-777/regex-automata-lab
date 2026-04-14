export const EPSILON = 'ε'
const CONCAT = '·'
const BINARY_OPERATORS = new Set(['|', CONCAT])
const RESERVED = new Set(['(', ')', '|', '*'])

export const REGEX_PRESETS = [
  {
    id: 'ends-with-abb',
    title: 'Ends With abb',
    chapter: 'Regular Expressions and Finite Automata',
    regex: '(a|b)*abb',
    description:
      'A classic regular language where the machine accepts exactly the strings whose final three symbols are abb.',
    sampleInputs: ['abb', 'aabb', 'babb', 'abba', 'baa'],
  },
  {
    id: 'contains-101',
    title: 'Contains 101',
    chapter: 'Regular Expressions and Finite Automata',
    regex: '(0|1)*101(0|1)*',
    description:
      'Shows how substring detection becomes an automaton that remembers partial progress toward a pattern.',
    sampleInputs: ['101', '11010', '1001', '1111', ''],
  },
  {
    id: 'even-length-binary',
    title: 'Even-Length Binary Strings',
    chapter: 'Regular Languages and Closure Properties',
    regex: '((0|1)(0|1))*',
    description:
      'Useful for demonstrating how structure in the regular expression translates into compact deterministic states.',
    sampleInputs: ['', '01', '1010', '1', '101'],
  },
  {
    id: 'contains-double',
    title: 'Contains aa or bb',
    chapter: 'Regular Expressions and Finite Automata',
    regex: '(a|b)*(aa|bb)(a|b)*',
    description:
      'Accepts every string over {a, b} containing two equal adjacent symbols somewhere inside the input.',
    sampleInputs: ['aa', 'bba', 'abab', 'abba', 'aba'],
  },
]

function isLiteralToken(token) {
  return !RESERVED.has(token) && token !== CONCAT
}

function sortStateLabels(a, b) {
  const matchA = a.match(/^([A-Za-z_]+)(\d+)$/)
  const matchB = b.match(/^([A-Za-z_]+)(\d+)$/)

  if (matchA && matchB && matchA[1] === matchB[1]) {
    return Number(matchA[2]) - Number(matchB[2])
  }

  return a.localeCompare(b, undefined, { numeric: true })
}

function serializeStateSet(stateSet) {
  return [...stateSet].sort(sortStateLabels).join(',')
}

function tokenizeRegex(expression) {
  const tokens = []

  for (const rawChar of expression) {
    const char = rawChar.trim() === '' ? null : rawChar
    if (!char) {
      continue
    }

    if (RESERVED.has(char) || char === EPSILON) {
      tokens.push(char)
      continue
    }

    if (!/[A-Za-z0-9]/.test(char)) {
      throw new Error(
        `Unsupported symbol "${char}". Use letters, digits, parentheses, |, *, and ${EPSILON}.`,
      )
    }

    tokens.push(char)
  }

  if (tokens.length === 0) {
    throw new Error(`Enter a regular expression. Use ${EPSILON} for the empty string.`)
  }

  return tokens
}

function insertConcatOperators(tokens) {
  const expanded = []

  for (let index = 0; index < tokens.length; index += 1) {
    const current = tokens[index]
    const next = tokens[index + 1]

    expanded.push(current)

    if (!next) {
      continue
    }

    const leftCanConcat =
      isLiteralToken(current) || current === EPSILON || current === ')' || current === '*'
    const rightCanConcat = isLiteralToken(next) || next === EPSILON || next === '('

    if (leftCanConcat && rightCanConcat) {
      expanded.push(CONCAT)
    }
  }

  return expanded
}

function toPostfix(tokens) {
  const output = []
  const operators = []
  const precedence = {
    '|': 1,
    [CONCAT]: 2,
  }

  for (const token of tokens) {
    if (isLiteralToken(token) || token === EPSILON) {
      output.push(token)
      continue
    }

    if (token === '*') {
      output.push(token)
      continue
    }

    if (token === '(') {
      operators.push(token)
      continue
    }

    if (token === ')') {
      while (operators.length > 0 && operators[operators.length - 1] !== '(') {
        output.push(operators.pop())
      }

      if (operators.length === 0) {
        throw new Error('Unbalanced parentheses detected in the expression.')
      }

      operators.pop()
      continue
    }

    if (BINARY_OPERATORS.has(token)) {
      while (
        operators.length > 0 &&
        operators[operators.length - 1] !== '(' &&
        precedence[operators[operators.length - 1]] >= precedence[token]
      ) {
        output.push(operators.pop())
      }

      operators.push(token)
    }
  }

  while (operators.length > 0) {
    const operator = operators.pop()

    if (operator === '(') {
      throw new Error('Unbalanced parentheses detected in the expression.')
    }

    output.push(operator)
  }

  return output
}

function createTransitionBuckets(transitions, alphabet, includeEpsilon = false) {
  const symbols = includeEpsilon ? [...alphabet, EPSILON] : [...alphabet]
  const table = {}

  for (const transition of transitions) {
    table[transition.from] ??= {}
    table[transition.from][transition.symbol] ??= []
    table[transition.from][transition.symbol].push(transition.to)
  }

  for (const row of Object.values(table)) {
    for (const symbol of symbols) {
      row[symbol] ??= []
    }
  }

  return table
}

function buildEpsilonNfa(postfixTokens) {
  let stateCounter = 0
  const stack = []
  const transitions = []
  const states = new Set()
  const alphabet = new Set()

  const nextState = () => {
    const state = `q${stateCounter}`
    stateCounter += 1
    states.add(state)
    return state
  }

  const addTransition = (from, symbol, to) => {
    transitions.push({ from, symbol, to })
    if (symbol !== EPSILON) {
      alphabet.add(symbol)
    }
  }

  for (const token of postfixTokens) {
    if (isLiteralToken(token) || token === EPSILON) {
      const startState = nextState()
      const acceptState = nextState()
      addTransition(startState, token, acceptState)
      stack.push({ startState, acceptState })
      continue
    }

    if (token === CONCAT) {
      const right = stack.pop()
      const left = stack.pop()

      if (!left || !right) {
        throw new Error('Malformed expression: concatenation is missing an operand.')
      }

      addTransition(left.acceptState, EPSILON, right.startState)
      stack.push({ startState: left.startState, acceptState: right.acceptState })
      continue
    }

    if (token === '|') {
      const right = stack.pop()
      const left = stack.pop()

      if (!left || !right) {
        throw new Error('Malformed expression: union is missing an operand.')
      }

      const startState = nextState()
      const acceptState = nextState()

      addTransition(startState, EPSILON, left.startState)
      addTransition(startState, EPSILON, right.startState)
      addTransition(left.acceptState, EPSILON, acceptState)
      addTransition(right.acceptState, EPSILON, acceptState)

      stack.push({ startState, acceptState })
      continue
    }

    if (token === '*') {
      const fragment = stack.pop()

      if (!fragment) {
        throw new Error('Malformed expression: Kleene star has nothing to repeat.')
      }

      const startState = nextState()
      const acceptState = nextState()

      addTransition(startState, EPSILON, fragment.startState)
      addTransition(startState, EPSILON, acceptState)
      addTransition(fragment.acceptState, EPSILON, fragment.startState)
      addTransition(fragment.acceptState, EPSILON, acceptState)

      stack.push({ startState, acceptState })
    }
  }

  if (stack.length !== 1) {
    throw new Error('Malformed expression: the parser could not build a valid automaton.')
  }

  const [machine] = stack
  const orderedStates = [...states].sort(sortStateLabels)

  return {
    alphabet: [...alphabet].sort(),
    states: orderedStates,
    startState: machine.startState,
    acceptStates: [machine.acceptState],
    transitions,
    transitionBuckets: createTransitionBuckets(
      transitions,
      [...alphabet].sort(),
      true,
    ),
  }
}

function epsilonClosure(seedStates, epsilonMap) {
  const closure = new Set(seedStates)
  const queue = [...seedStates]

  while (queue.length > 0) {
    const current = queue.shift()
    const epsilonTargets = epsilonMap[current] ?? []

    for (const target of epsilonTargets) {
      if (!closure.has(target)) {
        closure.add(target)
        queue.push(target)
      }
    }
  }

  return closure
}

function moveWithSymbol(states, symbol, symbolMap) {
  const result = new Set()

  for (const state of states) {
    const targets = symbolMap[state]?.[symbol] ?? []
    for (const target of targets) {
      result.add(target)
    }
  }

  return result
}

function determinize(nfa) {
  const symbolMap = {}
  const epsilonMap = {}

  for (const transition of nfa.transitions) {
    if (transition.symbol === EPSILON) {
      epsilonMap[transition.from] ??= []
      epsilonMap[transition.from].push(transition.to)
      continue
    }

    symbolMap[transition.from] ??= {}
    symbolMap[transition.from][transition.symbol] ??= []
    symbolMap[transition.from][transition.symbol].push(transition.to)
  }

  const subsets = new Map()
  const queue = []
  const transitions = []

  const registerSubset = (subset) => {
    const key = serializeStateSet(subset)

    if (!subsets.has(key)) {
      const info = {
        state: `D${subsets.size}`,
        members: [...subset].sort(sortStateLabels),
      }
      subsets.set(key, info)
      queue.push(key)
    }

    return subsets.get(key)
  }

  const startSubset = epsilonClosure(new Set([nfa.startState]), epsilonMap)
  const startInfo = registerSubset(startSubset)

  while (queue.length > 0) {
    const currentKey = queue.shift()
    const currentInfo = subsets.get(currentKey)
    const currentSet = new Set(currentInfo.members)

    for (const symbol of nfa.alphabet) {
      const symbolTargets = moveWithSymbol(currentSet, symbol, symbolMap)

      if (symbolTargets.size === 0) {
        continue
      }

      const destination = epsilonClosure(symbolTargets, epsilonMap)
      const destinationInfo = registerSubset(destination)

      transitions.push({
        from: currentInfo.state,
        symbol,
        to: destinationInfo.state,
      })
    }
  }

  const acceptStates = []

  for (const info of subsets.values()) {
    if (info.members.some((state) => nfa.acceptStates.includes(state))) {
      acceptStates.push(info.state)
    }
  }

  const states = [...subsets.values()]
    .map((entry) => entry.state)
    .sort(sortStateLabels)

  return {
    alphabet: [...nfa.alphabet],
    states,
    startState: startInfo.state,
    acceptStates: acceptStates.sort(sortStateLabels),
    transitions,
    subsets: [...subsets.values()].sort((a, b) => sortStateLabels(a.state, b.state)),
    transitionBuckets: createTransitionBuckets(transitions, nfa.alphabet),
  }
}

function completeDfa(dfa) {
  const transitionLookup = {}
  const transitions = [...dfa.transitions]
  let hasDeadState = false

  for (const transition of dfa.transitions) {
    transitionLookup[transition.from] ??= {}
    transitionLookup[transition.from][transition.symbol] = transition.to
  }

  for (const state of dfa.states) {
    transitionLookup[state] ??= {}

    for (const symbol of dfa.alphabet) {
      if (!transitionLookup[state][symbol]) {
        hasDeadState = true
        transitionLookup[state][symbol] = 'DEAD'
        transitions.push({ from: state, symbol, to: 'DEAD' })
      }
    }
  }

  if (hasDeadState) {
    transitionLookup.DEAD ??= {}
    for (const symbol of dfa.alphabet) {
      transitionLookup.DEAD[symbol] = 'DEAD'
      transitions.push({ from: 'DEAD', symbol, to: 'DEAD' })
    }
  }

  const states = hasDeadState ? [...dfa.states, 'DEAD'] : [...dfa.states]

  return {
    alphabet: [...dfa.alphabet],
    states,
    startState: dfa.startState,
    acceptStates: [...dfa.acceptStates],
    transitions,
    transitionLookup,
  }
}

function minimizeDfa(dfa) {
  const completed = completeDfa(dfa)

  if (completed.states.length === 0) {
    throw new Error('The deterministic automaton has no states to minimize.')
  }

  const accepting = new Set(completed.acceptStates)
  let partitions = [
    new Set(completed.states.filter((state) => accepting.has(state))),
    new Set(completed.states.filter((state) => !accepting.has(state))),
  ].filter((partition) => partition.size > 0)

  let changed = true

  while (changed) {
    changed = false
    const nextPartitions = []
    const partitionIndex = new Map()

    partitions.forEach((partition, index) => {
      for (const state of partition) {
        partitionIndex.set(state, index)
      }
    })

    for (const partition of partitions) {
      const groups = new Map()

      for (const state of partition) {
        const signature = completed.alphabet
          .map((symbol) => {
            const target = completed.transitionLookup[state]?.[symbol]
            return `${symbol}:${partitionIndex.get(target)}`
          })
          .join('|')

        if (!groups.has(signature)) {
          groups.set(signature, new Set())
        }

        groups.get(signature).add(state)
      }

      nextPartitions.push(...groups.values())

      if (groups.size > 1) {
        changed = true
      }
    }

    partitions = nextPartitions
  }

  const stateToPartition = new Map()
  const groups = partitions.map((partition, index) => {
    const members = [...partition].sort(sortStateLabels)
    const state = `M${index}`

    for (const member of partition) {
      stateToPartition.set(member, state)
    }

    return { state, members }
  })

  const transitions = []
  const seen = new Set()

  for (const group of groups) {
    const representative = group.members[0]

    for (const symbol of completed.alphabet) {
      const target = completed.transitionLookup[representative]?.[symbol]
      const mappedTarget = stateToPartition.get(target)
      const key = `${group.state}:${symbol}:${mappedTarget}`

      if (!seen.has(key)) {
        seen.add(key)
        transitions.push({
          from: group.state,
          symbol,
          to: mappedTarget,
        })
      }
    }
  }

  const acceptStates = groups
    .filter((group) => group.members.some((member) => completed.acceptStates.includes(member)))
    .map((group) => group.state)
    .sort(sortStateLabels)

  const states = groups.map((group) => group.state).sort(sortStateLabels)
  const transitionLookup = {}

  for (const transition of transitions) {
    transitionLookup[transition.from] ??= {}
    transitionLookup[transition.from][transition.symbol] = transition.to
  }

  return {
    alphabet: [...completed.alphabet],
    states,
    startState: stateToPartition.get(completed.startState),
    acceptStates,
    transitions,
    groups,
    transitionBuckets: createTransitionBuckets(transitions, completed.alphabet),
    transitionLookup,
  }
}

export function compileRegexPipeline(expression) {
  const tokens = tokenizeRegex(expression)
  const withConcat = insertConcatOperators(tokens)
  const postfix = toPostfix(withConcat)
  const nfa = buildEpsilonNfa(postfix)
  const dfa = determinize(nfa)
  const minimizedDfa = minimizeDfa(dfa)

  return {
    source: expression,
    alphabet: [...nfa.alphabet],
    tokens: withConcat,
    postfix,
    nfa,
    dfa,
    minimizedDfa,
  }
}

export function stepDeterministicSimulation(machine, snapshot, rawInput) {
  const input = rawInput ?? ''
  const state = snapshot ?? {
    currentState: machine.startState,
    index: 0,
    status: 'ready',
    trace: [],
  }

  if (state.status === 'accepted' || state.status === 'rejected') {
    return state
  }

  if (input.length === 0) {
    const accepted = machine.acceptStates.includes(machine.startState)
    return {
      currentState: machine.startState,
      index: 0,
      status: accepted ? 'accepted' : 'rejected',
      trace: [
        {
          from: machine.startState,
          symbol: EPSILON,
          to: machine.startState,
          note: accepted
            ? 'The start state is accepting, so epsilon is accepted.'
            : 'The start state is not accepting, so epsilon is rejected.',
        },
      ],
    }
  }

  if (state.index >= input.length) {
    const accepted = machine.acceptStates.includes(state.currentState)
    return {
      ...state,
      status: accepted ? 'accepted' : 'rejected',
    }
  }

  const symbol = input[state.index]
  const nextState = machine.transitionLookup[state.currentState]?.[symbol]

  if (!machine.alphabet.includes(symbol)) {
    return {
      ...state,
      status: 'rejected',
      trace: [
        ...state.trace,
        {
          from: state.currentState,
          symbol,
          to: '∅',
          note: `The symbol "${symbol}" is outside the alphabet ${machine.alphabet.join(', ')}.`,
        },
      ],
    }
  }

  if (!nextState) {
    return {
      ...state,
      status: 'rejected',
      trace: [
        ...state.trace,
        {
          from: state.currentState,
          symbol,
          to: '∅',
          note: 'No transition exists for this symbol, so the string is rejected.',
        },
      ],
    }
  }

  const nextIndex = state.index + 1
  const accepted = nextIndex === input.length && machine.acceptStates.includes(nextState)
  const rejected = nextIndex === input.length && !machine.acceptStates.includes(nextState)

  return {
    currentState: nextState,
    index: nextIndex,
    status: accepted ? 'accepted' : rejected ? 'rejected' : 'running',
    trace: [
      ...state.trace,
      {
        from: state.currentState,
        symbol,
        to: nextState,
        note: accepted
          ? `The machine finishes in accepting state ${nextState}.`
          : rejected
            ? `The input ends in non-accepting state ${nextState}.`
            : `Read ${symbol} and moved to ${nextState}.`,
      },
    ],
  }
}

export function createInitialSimulation(machine) {
  return {
    currentState: machine.startState,
    index: 0,
    status: 'ready',
    trace: [],
  }
}
