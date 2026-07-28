import { characterPixelSource } from '../../domain/colour'
import type { PixelColourSource, ProjectSnapshot } from '../../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../../hardware'

function colourForSource(
  project: ProjectSnapshot,
  palette: readonly string[],
  source: PixelColourSource,
  characterColour: number,
): string {
  const colourIndex = source === 'character'
    ? characterColour
    : project.registers[source]
  return palette[colourIndex] ?? '#000000'
}

export function createScreenDrawCursorSvg(
  project: ProjectSnapshot,
  characterIndex: number,
  characterColour: number,
  multicolour: boolean,
): string {
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const character = project.characters[characterIndex] ?? project.characters[0]
  const characterWidth = hardware.character.width
  const characterHeight = project.target.characterHeight
  const scale = characterHeight <= 8 ? 3 : 2
  const padding = 1
  const width = characterWidth * scale + padding * 2
  const height = characterHeight * scale + padding * 2
  const mode = multicolour ? 'multicolour' : 'hires'
  const pixelColumns = multicolour ? characterWidth / 2 : characterWidth
  const pixelWidth = multicolour ? scale * 2 : scale
  const background = colourForSource(
    project,
    palette,
    'background',
    characterColour,
  )
  const pixels: string[] = []

  for (let row = 0; row < characterHeight; row += 1) {
    const rowValue = character?.rows[row] ?? 0
    for (let column = 0; column < pixelColumns; column += 1) {
      const source = characterPixelSource(hardware, rowValue, column, mode)
      if (source === 'background') {
        continue
      }
      pixels.push(
        `<rect x="${padding + column * pixelWidth}" y="${padding + row * scale}" ` +
        `width="${pixelWidth}" height="${scale}" ` +
        `fill="${colourForSource(project, palette, source, characterColour)}"/>`,
      )
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
      `viewBox="0 0 ${width} ${height}" shape-rendering="crispEdges">`,
    `<rect x="${padding}" y="${padding}" width="${characterWidth * scale}" ` +
      `height="${characterHeight * scale}" fill="${background}"/>`,
    ...pixels,
    `<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" ` +
      'fill="none" stroke="#ffffff" stroke-opacity="0.85"/>',
    '</svg>',
  ].join('')
}

export function createScreenDrawCursor(
  project: ProjectSnapshot,
  characterIndex: number,
  characterColour: number,
  multicolour: boolean,
): string {
  const svg = createScreenDrawCursorSvg(
    project,
    characterIndex,
    characterColour,
    multicolour,
  )
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 1 1, crosshair`
}
