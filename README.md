# What's Your Type

A browser typing game: type a line of text while a fire eats it from the left. See
`whatsyourtype-spec.md` for the full design.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + production bundle
```

## Build status — Step 1: clock + FSM spine

The scaffold is in place: the rAF loop, the per-frame timing gate, DOM/render plumbing,
the canvas ember layer, audio graph, and typed interfaces for every system. Two pieces are
left as `// TODO(human)` stubs that currently throw — implement them to bring the spine to life:

| File | Stub | What it owns |
| --- | --- | --- |
| `src/state.ts` | `transition(state, event)` | the FSM: maps state + event → next state |
| `src/loop.ts`  | `advanceClock(gameTime, dt)` | integrate a frame's delta into game-time |

The app boots to the menu without either. Picking a tier calls `transition` → it throws,
pointing you at the first stub. Implement `transition`, then `advanceClock`, and the spine runs:
`MENU → FUSE → TYPING (clock ticks) → SELECT (clock frozen) → …`.

Later-step human pieces (input matcher, fire math, meter/drops, wager) are already stubbed with
their interfaces in `input.ts` / `fire.ts` / `powerups.ts` / `wager.ts`, but are not wired yet.

### Exercising the spine

Real buttons drive `START`, `COMMIT_POWERUP`, `NEXT_STAGE`, `RESTART`; `Tab` drives `OPEN_SELECT`;
the loop fires `FUSE_COMPLETE` on its own. The triggers that belong to later mechanics
(`CAUGHT`, `STAGE_CLEARED`, `WAGER_DRAW`) are available in dev via the console:

```js
wyt.dispatch({ type: 'CAUGHT' })
wyt.dispatch({ type: 'STAGE_CLEARED' })
wyt.state            // inspect current state
```

TODO:
- [x] Add current correct, combo and misses and score in the UI
- [x] Fade out the 'you live another day' and they go back to start typing 
- [x] Better quotes and more quotes
- [x] Select a cool calm typing font and color scheme
- [x] Stage cleared must show stage stats summary
- [] Fix music and sound effects
- [] Backgound and effects 
- [ ] Fun facts as quotes
- instead of stage cleared, show the trivea for the stage