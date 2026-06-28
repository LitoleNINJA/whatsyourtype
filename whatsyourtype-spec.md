# What's Your Type — Project Brief

A browser typing game: you type a line of text while a fire eats it
from the left at a speed you pick. Stay ahead or get caught. Clean typing earns
powerups; getting caught triggers a luck-based second chance. The run continues
across stages, each faster than the last, until the fire wins.

This document is the source of truth for the design. Read it fully before writing code.

---

## Division of labor (read first)

The goal is **learning while building**, so the work is split deliberately.

**You (Claude CLI) scaffold:**
- Build tooling, TS config, project structure, dev/build setup.
- All UI chrome: menu, result screen, stage transitions, the powerup select screen, HUD layout.
- Rendering plumbing: the per-character DOM model, class-swap rendering, the canvas particle layer harness.
- Animation and audio wiring: GSAP timelines, CSS ambient effects, Tone.js setup.
- Type definitions and module interfaces for every system below.
- The requestAnimationFrame loop harness.

**The human implements** (leave these as typed stubs with a one-line intent and a
`// TODO(human)` marker — define the interface, do **not** write the algorithm):
- The accumulated game-clock logic.
- The FSM transition function.
- Fire scaling and position math.
- The input matcher (block-on-typo + lenient strictness).
- Meter charge + powerup drop logic.
- The wager probability mechanic.

These are where the design decisions live, so they stay hand-written. Stub them with a
clear signature and a throw or no-op body. When a structural choice in the scaffold is
non-obvious, explain it in one or two sentences in the chat, not in code comments.

**Code quality, enforced:**
- Clean, idiomatic TypeScript. `strict: true`.
- **No useless comments.** No comments that restate what code does, no section banners,
  no narration. Comments exist only for non-obvious *why*, an invariant, or a gotcha.
  Let names and types carry intent.
- Discriminated unions for state so the compiler rejects illegal transitions.
- Small modules, single responsibility, no premature abstraction.

---

## Tech stack (decided)

- **Vite + vanilla TypeScript.** No React/Vue/Svelte. The animation load is continuous
  per-frame motion driven by an rAF loop; a framework's reconciler competes with that loop
  for frame budget and the symptom is input lag, which is the one thing this game cannot have.
- **DOM for the typing line** — per-character spans, state via class swaps. Do not move text
  to canvas.
- **Canvas layer for particles** (embers/sparks), behind the text. Hand-rolled particles are
  fine; reach for PixiJS only if the fire ends up looking flat and needs simulation-grade visuals.
- **GSAP** for orchestrated animation (slot punch-ins, screen transitions, wager reveal,
  slow-mo re-accel). **CSS** for ambient loops (flame flicker, glow, idle pulses).
- **Tone.js** (Web Audio) for ambient music and SFX. Not `<audio>` elements — they have
  latency and don't layer. Keystroke tick, slot-fill chime, and wager draw are all Web Audio.
- **State:** a plain TS module with a hand-rolled FSM. No Redux/Zustand/XState.
- **Deploy:** static SPA to Netlify/Vercel/GitHub Pages. No backend until a leaderboard is
  wanted, at which point an edge function + KV store, not a server.

---

## Project structure

```
/src
  loop.ts        rAF + accumulated game-clock
  state.ts       GameState, FSM, transitions
  input.ts       keydown -> matcher / Tab / strictness
  fire.ts        ramping speed, position, recoil
  powerups.ts    pool, drop logic, slot model
  wager.ts       coal draw, escalating odds
  render.ts      DOM span updates, slot UI, HUD
  audio.ts       Tone.js ambient + SFX
  maps.ts        config bundles: text / music / skin
  quotes.ts      public-domain text pools per map
```

---

## Locked design decisions

### Fire and stages
- Fire speed in chars/sec = `selectedWPM * 5 / 60` (5 chars = one "word", the typing-test convention).
- The run is **continuous across stages**, not one round per quote. Clear a line, the next
  loads, the fire carries forward faster.
- Tier selection sets the **opening** speed, not a fixed difficulty. Consequence, made on
  purpose: a tier is **sprint vs marathon**, not difficulty 1–4. High tiers are short and
  brutal; low tiers are long endurance climbs to the same wall. Frame the menu this way.
- Scaling is **accelerating additive**: increment grows each stage. First step `+5`, growth `+2`,
  giving `+5, +7, +9, +11, ...`. Shallow early so you find flow, steep late so the run builds
  to a climax and ends on purpose.
- Each stage opens with a fuse (~1600ms) before the fire ignites.

### Strictness (lenient by default)
- Strictness tightens by **fire speed, not stage index**, so it's consistent across tiers:
  punctuation starts mattering above ~60 WPM, capitals above ~90 WPM. This gives each tier an
  identity for free — Inferno opens at 95, so everything matters from the first keystroke.
- The displayed quote **always keeps its real capitals and punctuation**. Difficulty is a
  matching-strictness flag, never a mutation of the text.
- Lenient behavior: case auto-folds (Shift optional), punctuation auto-skips (the cursor steps
  past a comma with no keystroke).
- **Auto-skipped characters must not count toward WPM or combo.** Otherwise easy mode silently
  inflates scores.

### Typo handling (default mode)
- **Block on typo.** A wrong key does nothing: the cursor does not advance, nothing is inserted,
  no backspace needed. The wrong key counts as an error, resets the combo, and triggers a screen
  shake. Only correct keys move you forward, which makes accuracy load-bearing for survival.

### Meter, slots, powerups
- Clean typing fills an ember meter. When it fills, a **random powerup drops into an empty slot**.
  **No spin animation** — it would pull the eye off the text.
- On drop: a **distinct sound and a hue/tinge** tied to that powerup, so you register what you got
  in peripheral vision without looking away.
- The meter **stalls at full when both slots are occupied** (does not charge, does not discard,
  does not replace). This creates the "spend now to bank the next" decision.
- **Two slots, held persistently**, rendered right at the typing line (foveal / near-peripheral
  zone), each encoded redundantly: distinct shape + color + icon. Color alone must identify a
  powerup at peripheral resolution.
- **Tab pauses the game and opens a select screen** showing both held powerups; you **commit one,
  no cancel**. This is the only safe form of the pause: because opening it forces a spend, it
  can't be used as a free stall.
  - **Empty-handed Tab is a no-op** — no pause, no screen.
  - With one powerup, the screen shows the one card; you commit it.
  - On commit, the fire resumes via **slow-mo re-acceleration** (crawls back to full over a beat),
    so exiting the pause is never free time.

### Powerups (pool)
- Start with 4–6; exact set and numbers are deferred (see below). Known two:
  - **Frost** — slows the fire. Implement as a **multiplier**, so it scales with fire speed.
  - **Leap** — jumps the cursor ahead. Measured in **seconds of fire**, not a fixed character
    count, so it doesn't decay as the fire accelerates.
- Drop is **flat-random, or stage-weighted — never proximity-weighted.** No rubber-banding:
  the player must not get better powerups for being closer to death. That would reward failure
  and undercut the accuracy thesis.
- **Color-pre-distinct constraint:** any two powerups must be distinguishable by color alone in
  peripheral vision. Reserve a hue band per powerup up front (cyan = Frost, red-orange = a shove,
  green = recovery, etc.). This is a hard gate on adding any powerup and caps the practical pool size.

### Wager (second chance)
- When the fire catches the cursor, instead of instant death you get a **wager**.
- Reskin of Russian roulette as coals: a ring of six coals, one hiding a live flame.
- **Escalating odds within a single catch**, no reload: 1-in-6, then 1-in-5, then 1-in-4 …
  the sixth is certain. A cold coal is removed each draw.
- Survive (cold coal): the fire **recoils**, leaving a charred gap behind you. Recoil is measured
  in **seconds of fire**, not characters, so it stays meaningful at high speed.
- Live coal: consumed — run ends.
- The ring **persists across the entire run** (not reset per catch), with **+1 coal restored per
  stage cleared.** Skill (clean stages) refills luck; leaning on the wager drains it.
- **Slots are locked during the wager.** Powerups are how you avoid the catch (used before it),
  not how you cheat the roll.
- The wager grants **no score.** It is pure life-extension.

### Clock and state machine
- A **single accumulated game-time** that ticks **only during the active TYPING state.** Fire
  position, live WPM, and stage timers all read from it. Frozen states (select screen, wager)
  simply don't tick, so the clock can never be corrupted by a pause — build this first and
  everything else inherits correct timing.
- WPM timing starts on the first keystroke.
- FSM states: `MENU → FUSE → TYPING`; from `TYPING`: `→ SELECT` (Tab, frozen) → back to `TYPING`
  via slow-mo; `→ WAGER` (caught, frozen) → `TYPING` on survival or `→ DEAD` on the live coal;
  `→ STAGE_CLEAR` (line finished) → next `FUSE`/`TYPING`. Every non-typing state freezes the clock
  by definition. Model state as a discriminated union so illegal transitions (e.g. firing a
  powerup in `WAGER`) fail to compile.

### Maps and skins
- A **map is a config bundle**: `{ textPool, musicTrack, skinPalette, particleStyle }`. The engine
  pulls quotes from a pool, so swapping the pool per map is trivial. Maps slot in late and don't
  touch the clock or FSM.
- **Theme by public-domain world, never branded IP.** No Harry Potter / LOTR / Marvel etc.: the
  text is copyrighted, the music is more aggressively enforced than the text, and the name is
  trademarked. Use Sherlock (Conan Doyle), Eldritch (Lovecraft), High Seas (Treasure Island /
  Moby-Dick), The Bard (Shakespeare), Wonderland (Carroll), etc.
- **Music:** royalty-free / Creative Commons (verify each track's license, keep a per-track
  attribution file from day one) or original / synthesized. Never ship an unlicensed file.
- **Skins** are your own design work and mostly clean; just avoid skinning *toward* a brand's
  trade dress (house colors + crest-like marks).

### Default map (build this one)
- Nightish background, white text, a calming/soothing ambient bed.
- For the default music, prefer a **synthesized ambient drone/pad via Tone.js** — license-free
  forever, no files, infinitely loopable, and it fits an "embers under a calm pad" aesthetic.
  A verified CC loop is the alternative.

### Text
- **Public domain only.** Austen, Melville, Shakespeare, Shelley, Stoker, Sun Tzu, Frost,
  Fitzgerald (Gatsby entered PD in 2021), etc. Show the attribution after each line.

---

## Build order

Each step must be independently runnable before the next begins.

1. **Clock + FSM spine.** Accumulated game-time, the state machine, the rAF loop. No new
   mechanics — just correct structure and timing on a minimal typing surface. Riskiest piece,
   so it goes first; everything hangs off it.
2. **Input model.** Block-on-typo plus lenient strictness (case-fold, punctuation auto-skip),
   with skipped characters excluded from WPM and combo.
3. **Ramping fire + stage controller.** Continuous run, accelerating-additive scaling, strictness
   gated on fire speed, the stage-clear transition.
4. **Meter + slots + Tab select.** Meter fill, random drop into a slot, persistent color-coded
   slots, the commit-one select screen, slow-mo re-acceleration on exit.
5. **Wager.** Coal draw, escalating odds, persist-with-restore-per-stage, recoil in seconds of
   fire, slots locked.
6. **Powerup pool + maps + juice.** The 4–6 effects, sound and hue, particle layer, GSAP polish,
   reduced-motion fallbacks, map config bundles.

---

## Deferred — human decides later

- The exact 4–6 powerups and their effect numbers.
- Default-map music: Tone.js synthesis vs a verified CC loop.
- The map roster beyond the default.
- Whether later stages open the wager at worse-than-1-in-6 odds.

---

## Invariants — must never regress

- **Nothing pauses the fire except the wager and the commit-only Tab select.** No mechanic may
  introduce a free stall.
- **The clock ticks only in TYPING.** No system reads wall-clock time directly for game state.
- **No DOM writes inside the keydown handler.** It mutates state only; the rAF loop renders.
  This is what keeps input latency invisible.
- **Powerup drops are never proximity-weighted.** Being in danger never improves your luck.
- **Scaling quantities are in seconds of fire, not characters** (Leap distance, wager recoil),
  so they don't decay as the fire speeds up.
- **Any two powerups are color-distinct at peripheral resolution.**
- **Only public-domain text and licensed/original audio ship.** Ever.
- **Auto-skipped (lenient) characters never count toward WPM or combo.**
