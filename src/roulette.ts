import { CONFIG } from "./config";

export const RING_SIZE = CONFIG.wager.ringSize;

// The coal ring persists across the whole run, not per catch
export interface CoalRing {
    coals: number;
}

export const RECOIL_SECONDS = CONFIG.wager.recoilSeconds;

export const createRing = (): CoalRing => ({ coals: RING_SIZE });

export type DrawResult = { kind: "cold" } | { kind: "live" };

// Odds the next draw is the live coal
export function currentOdds(_ring: CoalRing): number {
    return 1/_ring.coals
}

// Draw a coal at the current odds
export function drawCoal(_ring: CoalRing): DrawResult {
    const drawResult = currentOdds(_ring)
    if (Math.random() < drawResult)
        return {kind: "live"}
    _ring.coals -= 1
    return {kind: "cold"}
}
