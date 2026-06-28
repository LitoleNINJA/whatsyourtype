import type { GameState, GameEvent } from "./state";
import { firePositionChars } from "./fire";
import { CONFIG } from "./config";

// Selecting a powerup resumes the fire from this fraction of full speed, ramping back over SLOWMO_RAMP
// seconds — so exiting the select screen is never free time.
export const SLOWMO_START = CONFIG.slowmo.start;
const SLOWMO_RAMP = CONFIG.slowmo.rampSeconds;

// Integrate one frame's delta into accumulated game-time (later: scale dt for slow-mo re-accel)
export function advanceClock(gameTime: number, dtSeconds: number): number {
    return gameTime + dtSeconds
}

// Per-frame timing gate. The clock advances ONLY in TYPING; every other phase is frozen by definition
export function tick(
    state: GameState,
    dt: number,
    dispatch: (e: GameEvent) => void,
): void {
    switch (state.phase) {
        case "TYPING": {
            const run = state.run;
            run.timeScale = Math.min(1, run.timeScale + dt / SLOWMO_RAMP);
            const gtDelta = dt * run.timeScale;
            run.gameTime = advanceClock(run.gameTime, gtDelta);
            // Frost: hold the fire in place while the clock keeps running, so WPM still counts.
            if (run.gameTime < run.frostUntil) run.stageStartedAt += gtDelta;
            run.firePosition = firePositionChars(
                run.fireSpeed,
                run.gameTime - run.stageStartedAt,
            );
            if (run.firePosition >= run.cursor)
                dispatch({ type: "CAUGHT" });
            return;
        }
        default:
            // Every non-TYPING phase (incl. SURVIVED) freezes the clock; SURVIVED waits for a keystroke.
            return;
    }
}

export interface Loop {
    start(): void;
    stop(): void;
}

/**
 * A backgrounded tab pauses rAF and resumes with a multi-second gap; clamp dt so that gap is never
 * integrated into the clock as one giant jump.
 */
const MAX_DT = 1 / 30;

export function createLoop(onFrame: (dt: number) => void): Loop {
    let raf = 0;
    let prev = -1; // -1 = no previous frame yet (a real timestamp could legitimately be 0)
    let running = false;

    const frame = (now: number): void => {
        if (!running)
            return;
        const dt = (prev < 0 ? 0 : Math.min((now - prev) / 1000, MAX_DT));
        prev = now;
        onFrame(dt);
        raf = requestAnimationFrame(frame);
    };

    return {
        start() {
            if (running) 
                return;
            running = true;
            prev = -1;
            raf = requestAnimationFrame(frame);
        },
        stop() {
            running = false;
            cancelAnimationFrame(raf);
        },
    };
}
