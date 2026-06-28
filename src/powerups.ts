import { CONFIG } from "./config";

export type PowerupKind = "wind" | "leap" | "frost";

export interface PowerupDef {
    readonly kind: PowerupKind;
    readonly name: string;
    /** Reserved hue band (HSL degrees). Any two powerups must be distinct by color alone. */
    readonly hue: number;
    readonly glyph: string;
    readonly blurb: string;
}

export const POWERUPS: Record<PowerupKind, PowerupDef> = {
    wind: {
        kind: "wind",
        name: "Wind",
        hue: 265,
        glyph: "≈",
        blurb: "Slows the fire.",
    },
    leap: {
        kind: "leap",
        name: "Leap",
        hue: 135,
        glyph: "↟",
        blurb: "Jumps ahead, measured in seconds of fire.",
    },
    frost: {
        kind: "frost",
        name: "Frost",
        hue: 195,
        glyph: "❄",
        blurb: "Freezes the fire.",
    },
};

// Effects
export const LEAP_SECONDS = CONFIG.powerups.leapSeconds;
export const WIND_SECONDS = CONFIG.powerups.windSeconds;
export const FROST_SECONDS = CONFIG.powerups.frostSeconds;

export type SlotIndex = 0 | 1;

export interface SlotItem {
    readonly kind: PowerupKind;
}

// Two persistent slots
export type SlotState = readonly [SlotItem | null, SlotItem | null];

export const createSlots = (): SlotState => [null, null];

export const slotCount = (slots: SlotState): number =>
    (slots[0] ? 1 : 0) + (slots[1] ? 1 : 0);

// Meter is normalized 0..1; it drops a powerup at 1 and stalls there if both slots are full.
export const METER_FULL = CONFIG.meter.full;

// A typo bleeds the meter
export const METER_PENALTY = CONFIG.meter.typoPenalty;
const METER_INC_FACTOR = CONFIG.meter.chargePerCombo;

export const hasEmptySlot = (slots: SlotState): boolean =>
    slots[0] === null || slots[1] === null;

// Drop an item into the first empty slot; returns slots unchanged if both are full.
export const placeInSlot = (slots: SlotState, item: SlotItem): SlotState =>
    slots[0] === null
        ? [item, slots[1]]
        : slots[1] === null
          ? [slots[0], item]
          : slots;

export const clearSlot = (slots: SlotState, index: SlotIndex): SlotState =>
    index === 0 ? [null, slots[1]] : [slots[0], null];

export function chargeMeter(_meter: number, _combo: number): number {
    return Math.min(METER_FULL, _meter + _combo * METER_INC_FACTOR)
}

// select a powerup for the slow
export function selectPowerup(_stageIndex: number): PowerupKind {
    // TODO: weighted select maybe ?
    const powerupArray = Object.keys(POWERUPS) as PowerupKind[]
    const ind = Math.floor(Math.random() * powerupArray.length)
    return powerupArray[ind]
}   
