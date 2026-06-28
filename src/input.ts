import { TIERS, wpmToCharsPerSec } from "./fire"
import {
    METER_FULL,
    METER_PENALTY,
    chargeMeter,
    hasEmptySlot,
    placeInSlot,
    selectPowerup,
    slotCount,
} from "./powerups"
import {
    ensureAudio,
    playChime,
    playError,
    playTick,
    playTierSelect,
} from "./audio"
import { CONFIG } from "./config"
import {
    cycleSelectSlot,
    cycleTier,
    navSelectSlot,
    navTier,
    resetSelectSlot,
} from "./nav"
import { drawWager } from "./render"
import type { GameEvent, GameState, RunState } from "./state"

export interface Strictness {
    readonly punctuation: boolean
    readonly capitals: boolean
}

export type KeyOutcome =
    | { kind: "advance"; skipped: number }
    | { kind: "error" }
    | { kind: "ignore" }

// Punctuation, then capitals, start mattering above the WPM thresholds in CONFIG.fire.
export function strictnessForSpeed(_charsPerSec: number): Strictness {
    return {
        punctuation: _charsPerSec >= wpmToCharsPerSec(CONFIG.fire.strictPunctuationWpm),
        capitals: _charsPerSec >= wpmToCharsPerSec(CONFIG.fire.strictCapitalsWpm),
    }
}

// A char the lenient player is never required to type
const PUNCT = /[^\w\s]/u

// Block-on-typo, lenient case-fold + punctuation auto-skip.
export function matchKeystroke(
    run: RunState,
    key: string,
    strict: Strictness,
): KeyOutcome {
    const chars = [...run.quote.text]
    const skippable = (ch: string | undefined): boolean =>
        ch !== undefined && !strict.punctuation && PUNCT.test(ch)

    let i = run.cursor
    while (skippable(chars[i])) i++

    const expected = chars[i]
    if (expected === undefined) return { kind: "ignore" }

    const hit = strict.capitals
        ? key === expected
        : key.toLowerCase() === expected.toLowerCase()
    if (!hit) return { kind: "error" }

    let j = i + 1
    while (skippable(chars[j])) j++

    return { kind: "advance", skipped: i - run.cursor + (j - i - 1) }
}

// Apply one keystroke's outcome to the run in place, then signal the FSM only at the line boundary.
function applyKeystroke(
    run: RunState,
    key: string,
    dispatch: (e: GameEvent) => void,
): void {
    const outcome = matchKeystroke(run, key, strictnessForSpeed(run.fireSpeed))
    if (outcome.kind === "ignore") return

    if (run.typingStartedAt === null) run.typingStartedAt = run.gameTime

    if (outcome.kind === "error") {
        run.errors += 1
        run.combo = 0
        run.meter = Math.max(0, run.meter - METER_PENALTY)
        run.mistyped = true // flag the expected char red until it's typed correctly
        playError()
        return
    }

    run.mistyped = false
    run.cursor += 1 + outcome.skipped
    run.typedChars += 1
    run.combo += Math.min(CONFIG.meter.maxCombo, CONFIG.meter.comboPerChar)
    playTick()
    if (run.cursor >= [...run.quote.text].length) {
        dispatch({ type: "STAGE_CLEARED" })
        return
    }

    run.meter = chargeMeter(run.meter, run.combo)
    if (run.meter >= METER_FULL && hasEmptySlot(run.slots)) {
        run.slots = placeInSlot(run.slots, { kind: selectPowerup(run.stageIndex) })
        run.meter = 0
        playChime()
    }
}

const PRINTABLE = /^.$/u

// The keydown handler mutates state only the rAF loop owns all DOM writes.
export function attachInput(
    dispatch: (e: GameEvent) => void,
    getState: () => GameState,
): void {
    window.addEventListener("keydown", (e: KeyboardEvent) => {
        const state = getState()

        // Tab is the cursor key everywhere: cycle tiers on the menu, open the select (first powerup),
        // or step to the next held powerup once it's open. Never a focus change.
        if (e.key === "Tab") {
            e.preventDefault()
            if (state.phase === "MENU") {
                cycleTier()
                playTierSelect()
            } else if (
                state.phase === "TYPING" &&
                slotCount(state.run.slots) > 0
            ) {
                resetSelectSlot(state.run.slots)
                dispatch({ type: "OPEN_SELECT" })
            } else if (state.phase === "SELECT") cycleSelectSlot(state.run.slots)
            return
        }

        // Enter is the commit key on every non-typing screen.
        if (e.key === "Enter") {
            e.preventDefault()
            switch (state.phase) {
                case "MENU":
                    void ensureAudio()
                    dispatch({ type: "START", tier: TIERS[navTier()] })
                    break
                case "SELECT":
                    dispatch({ type: "SELECT_POWERUP", slot: navSelectSlot() })
                    break
                case "ROULETTE":
                    drawWager(dispatch)
                    break
                case "STAGE_CLEAR":
                    dispatch({ type: "NEXT_STAGE" })
                    break
                case "DEAD":
                    dispatch({ type: "RESTART" })
                    break
            }
            return
        }

        // Typing is live in FUSE (armed), TYPING, and SURVIVED (post-wager breather). The first
        // keystroke un-freezes the clock (FUSE_COMPLETE / RESUME) and is then consumed as a character.
        if (
            (state.phase === "FUSE" ||
                state.phase === "TYPING" ||
                state.phase === "SURVIVED") &&
            PRINTABLE.test(e.key) &&
            !e.ctrlKey &&
            !e.metaKey
        ) {
            e.preventDefault()
            if (state.phase === "FUSE") dispatch({ type: "FUSE_COMPLETE" })
            else if (state.phase === "SURVIVED") dispatch({ type: "RESUME" })
            applyKeystroke(state.run, e.key, dispatch)
            return
        }
    })
}
