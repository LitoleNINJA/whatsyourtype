import { CONFIG } from "./config";

export interface Tier {
    readonly id: string;
    readonly name: string;
    readonly openingWpm: number;
    readonly blurb: string;
}

// Difficulty Levels
export const TIERS: readonly Tier[] = [
    {
        id: "embers",
        name: "Embers",
        openingWpm: 25,
        blurb: "Fun typing time.",
    },
    {
        id: "kindling",
        name: "Kindling",
        openingWpm: 50,
        blurb: "Are you a 'typist' ?",
    },
    {   id: "blaze", 
        name: "Blaze", 
        openingWpm: 75, 
        blurb: "Fancy a job ?" 
    },
    {
        id: "inferno",
        name: "Inferno",
        openingWpm: 90,
        blurb: "OK you might need help.",
    },
];

// The fire starts this many seconds behind the line
export const FIRE_COOLDOWN = CONFIG.fire.leadSeconds;

export const tierById = (id: string): Tier => {
    const t = TIERS.find((x) => x.id === id);
    if (!t) throw new Error(`unknown tier: ${id}`);
    return t;
};

// 5 chars = one "word"
export const wpmToCharsPerSec = (wpm: number): number => (wpm * 5) / 60;

// Accelerating-additive growth
export const SCALING = CONFIG.fire.scaling;

// Fire speed (chars/sec) at the opening of a given stage of a run.
export function fireSpeedForStage(_tier: Tier, _stageIndex: number): number {
    let wpm = _tier.openingWpm;
    let step = SCALING.firstStep;
    for (let i = 0; i < _stageIndex; i++) {
        wpm += step;
        step += SCALING.growth;
    }

    return wpmToCharsPerSec(wpm);
}

/** Fire's left-edge position in characters, as the integral of speed over accumulated game-time. */
export function firePositionChars(
    _speed: number,
    _elapsedTime: number,
): number {
    return _speed * (_elapsedTime - FIRE_COOLDOWN);
}
