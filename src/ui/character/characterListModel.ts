import type { CharacterHeight, ProjectSnapshot } from '../../domain/types'
import { getVic20UppercaseRomCharacter } from '../../hardware/vic20Rom'

export type CharacterPreviewMode = 'hires' | 'multicolour' | 'mixed'

export const NEUTRAL_CHARACTER_PREVIEW_COLOURS = {
  background: '#ffffff',
  border: '#aaaaaa',
  character: '#000000',
  auxiliary: '#555555',
} as const

export interface CharacterRowSelectionModifiers {
  readonly ctrlKey: boolean
  readonly metaKey: boolean
  readonly shiftKey: boolean
}

export function updateCharacterRowSelection(
  selected: ReadonlySet<number>,
  characterIndex: number,
  modifiers: CharacterRowSelectionModifiers,
): ReadonlySet<number> {
  if (modifiers.shiftKey && selected.size > 0) {
    const selectedIndices = [...selected]
    const first = Math.min(characterIndex, ...selectedIndices)
    const last = Math.max(characterIndex, ...selectedIndices)
    return new Set(
      Array.from({ length: last - first + 1 }, (_, offset) => first + offset),
    )
  }
  if (modifiers.ctrlKey || modifiers.metaKey) {
    return new Set([...selected, characterIndex])
  }
  return new Set([characterIndex])
}

export function petsciiCodeForScreenCode(screenCode: number): number {
  return (screenCode & 0x7f) + 64
}

export function formatPetsciiForScreenCode(screenCode: number): string {
  const petscii = petsciiCodeForScreenCode(screenCode)
  return `${petscii} ($${petscii.toString(16).padStart(2, '0').toUpperCase()})`
}

export function originalCharacterRows(
  characterIndex: number,
  height: CharacterHeight,
): readonly number[] {
  const romRows = getVic20UppercaseRomCharacter(characterIndex)
  return Array.from({ length: height }, (_, row) => romRows[row] ?? 0)
}

export function characterDiffersFromRom(
  project: ProjectSnapshot,
  characterIndex: number,
): boolean {
  const original = originalCharacterRows(
    characterIndex,
    project.target.characterHeight,
  )
  return project.characters[characterIndex]?.rows.some(
    (value, row) => value !== original[row],
  ) ?? false
}

export function summarizeCharacterUsage(
  project: ProjectSnapshot,
): readonly number[] {
  const count = Array.from({ length: project.characters.length }, () => 0)

  project.screens.forEach((screen) => {
    screen.characterRam.forEach((characterIndex) => {
      count[characterIndex] = (count[characterIndex] ?? 0) + 1
    })
  })

  return count
}

export function summarizeScreenSelectionPreviewModes(
  cells: readonly {
    readonly characterIndex: number
    readonly multicolour: boolean
  }[],
): ReadonlyMap<number, CharacterPreviewMode> {
  const modes = new Map<number, CharacterPreviewMode>()

  cells.forEach(({ characterIndex, multicolour }) => {
    const incoming = multicolour ? 'multicolour' : 'hires'
    const current = modes.get(characterIndex)
    modes.set(
      characterIndex,
      current === undefined || current === incoming ? incoming : 'mixed',
    )
  })

  return modes
}

export function setCharacterPreviewModeForSelection(
  current: ReadonlyMap<number, CharacterPreviewMode>,
  clickedIndex: number,
  selectedIndices: ReadonlySet<number>,
  multicolour: boolean,
): ReadonlyMap<number, CharacterPreviewMode> {
  const next = new Map(current)
  const targets = selectedIndices.has(clickedIndex)
    ? selectedIndices
    : new Set([clickedIndex])

  targets.forEach((characterIndex) => {
    if (multicolour) {
      next.set(characterIndex, 'multicolour')
    } else {
      next.delete(characterIndex)
    }
  })
  return next
}
