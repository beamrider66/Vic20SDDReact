import type { CharacterHeight, ProjectSnapshot } from '../../domain/types'
import { getVic20UppercaseRomCharacter } from '../../hardware/vic20Rom'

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
