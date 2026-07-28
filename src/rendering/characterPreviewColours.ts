import type { PixelColourSource, ProjectSnapshot } from '../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../hardware'

export const UNSYNCED_CHARACTER_PREVIEW_COLOUR = '#7f8797'

export function characterPreviewSourceColours(
  project: ProjectSnapshot,
  characterColour: number | undefined,
): Readonly<Record<PixelColourSource, string>> {
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const paletteColour = (index: number) => palette[index] ?? '#000000'

  return {
    background: paletteColour(project.registers.background),
    border: paletteColour(project.registers.border),
    character: characterColour === undefined
      ? UNSYNCED_CHARACTER_PREVIEW_COLOUR
      : paletteColour(characterColour),
    auxiliary: paletteColour(project.registers.auxiliary),
  }
}
