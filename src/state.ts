import { activeMap, nextStageQuote } from "./maps";
import { fireSpeedForStage, firePositionChars, wpmToCharsPerSec, type Tier } from "./fire";
import {
    clearSlot,
    createSlots,
    FROST_SECONDS,
    LEAP_SECONDS,
    WIND_SECONDS,
    type PowerupKind,
    type SlotIndex,
    type SlotState,
} from "./powerups";
import { createRing, drawCoal, RECOIL_SECONDS, type CoalRing } from "./roulette";
import { type Quote } from "./quotes";
import { SLOWMO_START } from "./loop";
import { CONFIG } from "./config";

// Game state
export interface RunState {
    tier: Tier;
    stageIndex: number;
    gameTime: number;
    fireSpeed: number;
    stageStartedAt: number;
    firePosition: number;
    timeScale: number;
    frostUntil: number;
    pendingEffect: PowerupKind | null;
    quote: Quote;
    quoteBag: Quote[]; // shuffled remaining quotes for this run, so none repeats until the pool cycles
    cursor: number;
    errors: number;
    combo: number;
    mistyped: boolean;
    typedChars: number;
    typingStartedAt: number | null;
    // Cumulative counters at the moment this stage's typing began, so a stage's own stats = now − base.
    stageBaseChars: number;
    stageBaseErrors: number;
    stageBaseTime: number;
    meter: number;
    slots: SlotState;
    ring: CoalRing;
}

export interface MenuState {
    readonly phase: "MENU";
}
export interface FuseState {
    readonly phase: "FUSE";
    run: RunState;
}
export interface TypingState {
    readonly phase: "TYPING";
    run: RunState;
}
export interface SelectState {
    readonly phase: "SELECT";
    run: RunState;
}
export interface RouletteState {
    readonly phase: "ROULETTE";
    run: RunState;
}
export interface StageClearState {
    readonly phase: "STAGE_CLEAR";
    run: RunState;
}
export interface SurvivedState {
    readonly phase: "SURVIVED";
    run: RunState;
}
export interface DeadState {
    readonly phase: "DEAD";
    run: RunState;
}

export type GameState =
    | MenuState
    | FuseState
    | TypingState
    | SelectState
    | RouletteState
    | StageClearState
    | SurvivedState
    | DeadState;

export type Phase = GameState["phase"];

export type GameEvent =
    | { type: "START"; tier: Tier }
    | { type: "FUSE_COMPLETE" }
    | { type: "OPEN_SELECT" }
    | { type: "SELECT_POWERUP"; slot: SlotIndex }
    | { type: "CAUGHT" }
    | { type: "ROULETTE_DRAW" }
    | { type: "STAGE_CLEARED" }
    | { type: "NEXT_STAGE" }
    | { type: "RESUME" }
    | { type: "RESTART" };

export const initialState: GameState = { phase: "MENU" };

// Fresh run for a tier
export function createRun(tier: Tier): RunState {
    const quoteBag: Quote[] = [];
    const quote = nextStageQuote(activeMap(), 0, quoteBag); // fills the bag + deals the first
    return {
        tier,
        stageIndex: 0,
        gameTime: 0,
        fireSpeed: wpmToCharsPerSec(tier.openingWpm),
        stageStartedAt: 0,
        firePosition: 0,
        timeScale: 1,
        frostUntil: 0,
        pendingEffect: null,
        quote,
        quoteBag,
        cursor: 0,
        errors: 0,
        combo: 0,
        mistyped: false,
        typedChars: 0,
        typingStartedAt: null,
        stageBaseChars: 0,
        stageBaseErrors: 0,
        stageBaseTime: 0,
        meter: 0,
        slots: createSlots(),
        ring: createRing(),
    };
}

/**
 * The FSM. Maps the current state + an event to the next state; illegal pairs return `state`
 * unchanged. Carry `run` forward so the run stays continuous, and never advance `run.gameTime`
 * here — the clock only moves in loop.ts while TYPING.
 */
export function transition(state: GameState, event: GameEvent): GameState {
    switch (state.phase) {
        case "MENU": 
            if (event.type === "START")
                return { phase: "FUSE", run: createRun(event.tier) }
            return state;
        case "FUSE":
            if (event.type === "FUSE_COMPLETE") {
                state.run.stageStartedAt = state.run.gameTime
                state.run.timeScale = 1
                state.run.stageBaseChars = state.run.typedChars
                state.run.stageBaseErrors = state.run.errors
                state.run.stageBaseTime = state.run.gameTime
                return {phase: "TYPING", run: state.run}
            }

            return state;
        case "TYPING":
            switch (event.type) {
                case "OPEN_SELECT": return {phase: "SELECT", run: state.run}
                case "CAUGHT": return {phase: "ROULETTE", run: state.run}
                case "STAGE_CLEARED": return {phase: "STAGE_CLEAR", run: state.run}
                default: return state;
            }
        case "SELECT":
            if (event.type === "SELECT_POWERUP") {
                const run = state.run
                const kind = run.slots[event.slot]?.kind
                if (!kind) 
                    return state
                run.slots = clearSlot(run.slots, event.slot)
                run.meter = 0
                run.timeScale = SLOWMO_START
                run.pendingEffect = kind 
                if (kind === "wind")
                    run.stageStartedAt += WIND_SECONDS
                else if (kind === "frost")
                    run.frostUntil = run.gameTime + FROST_SECONDS
                else if (kind === "leap") {
                    const chars = [...run.quote.text]
                    const len = chars.length
                    run.cursor = Math.min(len, run.cursor + Math.round(LEAP_SECONDS * run.fireSpeed))
                    const punctStrict = run.fireSpeed >= wpmToCharsPerSec(CONFIG.fire.strictPunctuationWpm)
                    let rest = run.cursor
                    if (!punctStrict)
                        while (rest < len && /[^\w\s]/u.test(chars[rest])) rest++
                    if (rest >= len)
                        return {phase: "STAGE_CLEAR", run}
                }
                return {phase: "TYPING", run}
            }
            return state;
        case "ROULETTE":
            if (event.type === "ROULETTE_DRAW") {
                const drawResult = drawCoal(state.run.ring)
                if (drawResult.kind === "cold") {
                    const run = state.run
                    run.stageStartedAt += RECOIL_SECONDS 
                    run.timeScale = 1
                    run.mistyped = false
                    run.firePosition = firePositionChars(run.fireSpeed, run.gameTime - run.stageStartedAt)
                    return {phase: "SURVIVED", run}
                }
                else if (drawResult.kind === "live")
                    return {phase: "DEAD", run: state.run}
            }
            return state;
        case "SURVIVED":
            if (event.type === "RESUME")
                return {phase: "TYPING", run: state.run}
            return state;
        case "DEAD":
            if (event.type === "RESTART")
                return {phase: "MENU"}
            return state;
        case "STAGE_CLEAR":
            if (event.type === "NEXT_STAGE") {
                state.run.stageIndex++
                state.run.fireSpeed = fireSpeedForStage(state.run.tier, state.run.stageIndex)
                state.run.quote = nextStageQuote(activeMap(), state.run.stageIndex, state.run.quoteBag, state.run.quote)
                state.run.cursor = 0
                state.run.combo = 0
                state.run.mistyped = false
                state.run.frostUntil = 0
                state.run.pendingEffect = null
                // The wager persists across the whole run — your odds carry over between stages.
                return {phase: "FUSE", run: state.run}
            }
            return state;
        default: {
            const _exhaustive: never = state;
            return _exhaustive;
        }
    }
}
