import { TIERS } from './fire'
import type { SlotIndex, SlotState } from './powerups'

let tierIndex = 0
let selectSlot: SlotIndex = 0

export const navTier = (): number => tierIndex
export const navSelectSlot = (): SlotIndex => selectSlot

export const cycleTier = (): void => {
  tierIndex = (tierIndex + 1) % TIERS.length
}

export const resetSelectSlot = (slots: SlotState): void => {
  selectSlot = slots[0] ? 0 : 1
}

export const cycleSelectSlot = (slots: SlotState): void => {
  const other: SlotIndex = selectSlot === 0 ? 1 : 0
  if (slots[other]) selectSlot = other
}
