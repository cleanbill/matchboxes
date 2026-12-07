# MENACE — Matchbox Educable Noughts and Crosses Engine

A browser-based simulation of **MENACE**, Donald Michie's 1961 matchbox machine that learned to play Tic-Tac-Toe through reinforcement rather than explicit search.

Play against the engine, watch its matchboxes change as it learns, or run thousands of training games at once.

## Features

- **Human vs MENACE** — play as X while MENACE (O) picks moves by drawing beads from its matchboxes.
- **Live matchbox inspector** — search, filter by turn, sort, and inspect the bead distribution and statistics for every board position.
- **Batch reinforcement training** — train against a random opponent, a perfect minimax opponent, or in self-play.
- **Learning analytics** — win/draw/loss rates, unbeaten rate, and a convergence trend.
- **Persistence** — trained matchboxes and statistics are saved in `localStorage`, so learning survives a reload.
- **Symmetry reduction** — all 8 rotations/reflections of a board map to one canonical matchbox.

## Getting started

Requires **Node.js 24.x** (see `engines` in `package.json`).

```bash
npm install
npm run dev
```

Open [http://localhost:3033](http://localhost:3033).

To create and run a production build:

```bash
npm run build
npm start
```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Next.js dev server on port **3033** (webpack). |
| `npm run build` | Create a production build. |
| `npm start` | Serve the production build on port **3033**. |
| `npm run lint` | Run ESLint. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run test:coverage` | Run tests with V8 coverage. |

## How MENACE learns

Each matchbox represents a canonical board position and holds coloured beads corresponding to legal moves. On each turn a bead is drawn at random, and the move it represents is played.

When a game ends, every matchbox used during that game is reinforced:

| Result | Change |
| --- | --- |
| MENACE wins | **+3** beads on the move that was played |
| Draw | **+1** bead on the move that was played |
| MENACE loses | **−1** bead on the move that was played |

Bead counts are **floored at 1**, so a matchbox always retains a small amount of exploration and can recover from a losing streak. Bead counts are also gently scaled down when a box grows past 500 beads to keep training stable.

### Symmetry

The 8 rigid transformations of the grid (rotations and reflections) are applied to every board state, and the lexicographically smallest result becomes the canonical ID. This simulation generates **627 canonical non-terminal positions**, covering both players' turns so the same repository can power human play and self-play. Michie's original machine used 304 matchboxes for the positions it could encounter.

### Initial bead weights

Every legal move starts with **4 beads**. This deliberately differs from Michie's original 4/3/2/1 schedule: flat weights give every position the same amount of early exploration and make the simulation less sensitive to the opening schedule.

## Project structure

```
src/
├── app/                     # Next.js App Router entry point, layout, global styles
├── components/              # UI: board, matchbox drawer, training controls, analytics
└── lib/
    ├── hooks/useMenace.ts   # Game + training state machine and persistence
    └── menace/              # Pure engine
        ├── boardUtils.ts    # Win detection, legal moves, memoised minimax
        ├── matchboxGenerator.ts
        ├── menaceEngine.ts  # Bead selection and reinforcement
        ├── symmetry.ts      # Canonical board IDs and move mapping
        └── types.ts
```

## Testing

The engine is covered by Vitest tests alongside the source (`*.test.ts`). They include:

- win/draw detection and legal move generation,
- symmetry round-trips and canonical move mapping,
- matchbox generation invariants,
- bead selection, reinforcement, and the "never drain a matchbox" invariant,
- learning improvements against random and perfect opponents,
- the `useMenace` hook (turn flow, persistence, auto-play, batch training).

```bash
npm test
npm run test:coverage
```

## Tech stack

- [Next.js](https://nextjs.org) (App Router) + React
- TypeScript
- Tailwind CSS v4
- Vitest + Testing Library

## Data storage

Trained state is stored in the browser under `MENACE_MATCHBOXES_V2` and `MENACE_STATS_V2`. Use **Reset MENACE** in the UI to clear both and start from fresh beads.
