import { PUBLIC_DOMAIN, WONDERLAND_QUOTES, type Quote } from './quotes'
import { CURIOUS_FACTS, assembleReel, type FactCategory } from './facts'

export interface SkinPalette {
  readonly bg: string
  readonly ink: string
  readonly inkDim: string
  readonly ember: string
  readonly glow: string
}

export interface ParticleStyle {
  readonly hue: number
  readonly density: number
  readonly rise: number
}

// A map is a config bundle
export interface MapConfig {
  readonly id: string
  readonly name: string
  /** A quote pool (one picked per stage). Use this OR `factPool`. */
  readonly textPool?: readonly Quote[]
  /** Fact categories; each stage becomes a reel of several facts (see assembleReel). */
  readonly factPool?: readonly FactCategory[]
  readonly skin: SkinPalette
  readonly particle: ParticleStyle
}

/** Literary quotes (the full curated set + the Carroll ones) on the warm ember (red-orange) skin. */
export const WONDERLAND: MapConfig = {
  id: 'wonderland',
  name: 'Wonderland',
  textPool: [...PUBLIC_DOMAIN, ...WONDERLAND_QUOTES],
  skin: {
    bg: '#0a0a0f',
    ink: 'rgba(244, 244, 250, 0.92)',
    inkDim: 'rgba(244, 244, 250, 0.16)',
    ember: '#ff7a3c',
    glow: 'rgba(255, 122, 60, 0.10)',
  },
  particle: { hue: 24, density: 0.45, rise: 18 },
}

/** Weird-fact reels (content lives in facts.ts) — surreal violet "cold fire" skin. */
export const CURIOUS: MapConfig = {
  id: 'curious',
  name: 'Brainrot',
  factPool: CURIOUS_FACTS,
  skin: {
    bg: '#0b0a14',
    ink: 'rgba(240, 244, 255, 0.92)',
    inkDim: 'rgba(240, 244, 255, 0.16)',
    ember: '#b98cff',
    glow: 'rgba(150, 120, 255, 0.1)',
  },
  particle: { hue: 270, density: 0.45, rise: 18 },
}

export const MAPS: readonly MapConfig[] = [WONDERLAND, CURIOUS]

let active: MapConfig = WONDERLAND

/** The bundle the engine currently reads — quotes, skin, particles all flow from here. */
export const activeMap = (): MapConfig => active

export function setActiveMap(id: string): MapConfig {
  active = MAPS.find((m) => m.id === id) ?? active
  return active
}

function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = a[i]
    a[i] = a[j]
    a[j] = tmp
  }
  return a
}

/**
 * The next stage's text. Quote maps deal from a shuffled `bag` (the run's quote bag, refilled and
 * mutated in place) so every quote appears once before any repeats within a run; when the bag empties
 * it reshuffles, avoiding an immediate repeat at the seam. Fact maps assemble a fresh reel.
 */
export function nextStageQuote(
  map: MapConfig,
  stageIndex: number,
  bag: Quote[],
  avoid?: Quote,
): Quote {
  if (map.factPool) return assembleReel(map.factPool, stageIndex, avoid)
  if (!map.textPool) throw new Error(`map ${map.id} has no text source`)
  if (bag.length === 0) {
    const shuffled = shuffle(map.textPool)
    // We deal from the end (pop), so keep the last-played quote off the very next draw.
    if (avoid && shuffled.length > 1 && shuffled[shuffled.length - 1] === avoid) {
      const tmp = shuffled[shuffled.length - 1]
      shuffled[shuffled.length - 1] = shuffled[0]
      shuffled[0] = tmp
    }
    bag.push(...shuffled)
  }
  return bag.pop()!
}
