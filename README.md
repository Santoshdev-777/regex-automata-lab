# Regex Automata Lab

An interactive Theory of Computation simulation that takes a regular expression and shows the full pipeline:

1. Parse the regex
2. Build the epsilon-NFA using Thompson construction
3. Convert the epsilon-NFA into a DFA using subset construction
4. Minimize the DFA
5. Simulate strings on the minimized DFA

## Why this is a strong ToC submission

This project does more than display a final automaton. It simulates the algorithmic journey from a regular expression to an optimized deterministic automaton, which makes it a good class-participation project for regular languages and finite automata.

## Features

- Multiple built-in preset languages
- Regex input with support for `|`, `*`, parentheses, and `ε`
- Explicit token and postfix views
- Transition tables for epsilon-NFA, DFA, and minimized DFA
- Live accepted/rejected string simulation
- Step-by-step execution trace
- Responsive UI suitable for deployment and demo recording

## Local Run

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```

## Suggested Form Answers

- Module/Chapter number of topic chosen:
  Regular Expressions and Finite Automata
- Describe the simulation in 1-2 sentences:
  This application converts a regular expression into an epsilon-NFA, then into a DFA, and finally into a minimized DFA. It also lets the user test strings step by step on the minimized automaton and observe whether they are accepted or rejected.

## Deployment

This project is a standard Vite app, so it can be deployed directly on Vercel.

Build settings:

- Framework preset: `Vite`
- Build command: `npm run build`
- Output directory: `dist`

## Good 1-Minute Demo Flow

1. Open the app and briefly say the concept is regex to automata conversion.
2. Pick a preset such as `(a|b)*abb`.
3. Show the token stream, postfix conversion, epsilon-NFA, DFA, and minimized DFA.
4. Run one accepted string and one rejected string.
5. End by saying the minimized DFA recognizes the same language with fewer states.
