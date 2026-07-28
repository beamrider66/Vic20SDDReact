import type { SetScreenCellCommand } from '../../domain/commands'

export interface ScreenAffects {
  readonly character: boolean
  readonly characterColour: boolean
  readonly multicolour: boolean
}

export type ScreenAffect = keyof ScreenAffects

export const ALL_SCREEN_AFFECTS: ScreenAffects = {
  character: true,
  characterColour: true,
  multicolour: true,
}

export const SCREEN_AFFECT_OPTIONS: readonly {
  readonly id: ScreenAffect
  readonly label: string
}[] = [
  { id: 'character', label: 'Character' },
  { id: 'characterColour', label: 'Colour' },
  { id: 'multicolour', label: 'MC (Multicolor) state' },
]

export interface ScreenCellAttributes {
  readonly character: number
  readonly characterColour: number
  readonly multicolour: boolean
}

export function enabledScreenAffectCount(affects: ScreenAffects): number {
  return SCREEN_AFFECT_OPTIONS.filter(({ id }) => affects[id]).length
}

export function toggleScreenAffect(
  affects: ScreenAffects,
  affect: ScreenAffect,
): ScreenAffects {
  if (affects[affect] && enabledScreenAffectCount(affects) === 1) {
    return affects
  }
  return { ...affects, [affect]: !affects[affect] }
}

export function describeScreenAffects(affects: ScreenAffects): string {
  if (enabledScreenAffectCount(affects) === SCREEN_AFFECT_OPTIONS.length) {
    return 'All'
  }
  return SCREEN_AFFECT_OPTIONS
    .filter(({ id }) => affects[id])
    .map(({ label }) => label)
    .join(' + ')
}

export function screenAttributesForAffects(
  affects: ScreenAffects,
  attributes: ScreenCellAttributes,
): Pick<
  SetScreenCellCommand,
  'character' | 'characterColour' | 'multicolour'
> {
  return {
    ...(affects.character ? { character: attributes.character } : {}),
    ...(affects.characterColour
      ? { characterColour: attributes.characterColour }
      : {}),
    ...(affects.multicolour ? { multicolour: attributes.multicolour } : {}),
  }
}
