import type { ProjectSnapshot } from '../../domain/types'
import { assertValidProject } from '../../domain/validation'
import { getVic20UppercaseRomCharacter } from '../../hardware/vic20Rom'

export type LegacyRadix = 'decimal' | 'hex-dollar' | 'hex-c' | 'binary'

export interface LegacyExportOptions {
  readonly radix?: LegacyRadix
  readonly rle?: boolean
}

function formatByte(value: number, radix: LegacyRadix): string {
  switch (radix) {
    case 'decimal':
      return String(value)
    case 'hex-dollar':
      return `$${value.toString(16).padStart(2, '0').toUpperCase()}`
    case 'hex-c':
      return `0x${value.toString(16).padStart(2, '0').toUpperCase()}`
    case 'binary':
      return `%${value.toString(2).padStart(8, '0')}`
  }
}

export function encodeLegacyRle(source: readonly number[]): number[] {
  const encoded: number[] = []
  let index = 0

  while (index < source.length) {
    const value = source[index]
    if (value === undefined) {
      break
    }

    let count = 1
    while (
      count < 127 &&
      index + count < source.length &&
      source[index + count] === value
    ) {
      count += 1
    }

    if (count === 1 && value < 128) {
      encoded.push(value + 128)
    } else {
      encoded.push(count, value)
    }
    index += count
  }

  return encoded
}

function appendByteLines(
  lines: string[],
  values: readonly number[],
  radix: LegacyRadix,
  itemsPerLine = 8,
): void {
  for (let index = 0; index < values.length; index += itemsPerLine) {
    lines.push(
      `.byte  ${values
        .slice(index, index + itemsPerLine)
        .map((value) => formatByte(value, radix))
        .join(',')}`,
    )
  }
}

function highestLegacyCharacterToExport(project: ProjectSnapshot): number {
  let highestModified = 0

  project.characters.forEach((character, characterIndex) => {
    const romRows = getVic20UppercaseRomCharacter(characterIndex)
    const differsFromRom = character.rows.some(
      (value, rowIndex) => value !== (romRows[rowIndex] ?? 0),
    )
    if (differsFromRom) {
      highestModified = characterIndex
    }
  })

  return highestModified
}

export function serializeLegacyProject(
  project: ProjectSnapshot,
  options: LegacyExportOptions = {},
): string {
  assertValidProject(project)

  const radix = options.radix ?? 'hex-dollar'
  const useRle = options.rle ?? false
  const lines: string[] = [
    ';settings',
    `;background-colour=${project.registers.background}`,
    `;border-colour=${project.registers.border}`,
    `;aux-colour=${project.registers.auxiliary}`,
    `;background-character=${project.backgroundCharacter}`,
    `;keyboard-character-base=${project.keyboardCharacterBase}`,
  ]

  if (useRle) {
    lines.push(';rle-encoded=true')
  }

  lines.push(
    `;char-height=${project.target.characterHeight}`,
    `;row-count=${project.target.rows}`,
    `;col-count=${project.target.columns}`,
    '',
    ';char data',
    'CharData:',
  )

  project.characters
    .slice(0, highestLegacyCharacterToExport(project) + 1)
    .forEach((character, characterIndex) => {
      lines.push(
        `char${characterIndex}: .byte  ${character.rows
          .map((value) => formatByte(value, radix))
          .join(',')}`,
      )
    })

  project.screens.forEach((screen, screenIndex) => {
    if (
      screen.characterRam.every(
        (character) => character === project.backgroundCharacter,
      )
    ) {
      return
    }
    const characterRam = useRle ? encodeLegacyRle(screen.characterRam) : screen.characterRam
    const colourRam = useRle ? encodeLegacyRle(screen.colourRam) : screen.colourRam

    lines.push('', `;screen data${screenIndex}`, `ScreenData${screenIndex}:`, '')
    appendByteLines(lines, characterRam, radix)
    lines.push(
      '',
      `;colour data${screenIndex}`,
      `ColourDataScreen${screenIndex}:`,
      '',
    )
    appendByteLines(lines, colourRam, radix)
  })

  const { tileSet, tileMap } = project

  lines.push(
    '',
    ';tile data',
    '',
    `;tile char-rows=${tileSet.charRows}`,
    `;tile char-cols=${tileSet.charCols}`,
    `;tile rows=${tileMap.rows}`,
    `;tile cols=${tileMap.cols}`,
    '',
    ';tiles',
    'TileData:',
  )
  // The original importer creates one tile per `.byte` line, so each tile must
  // be emitted on its own line rather than flattened into shared 8-byte lines.
  tileSet.tiles.forEach((tile) => {
    lines.push(`.byte ${tile.charCells.map((value) => formatByte(value, radix)).join(',')}`)
  })
  lines.push('', ';tile Layout', 'TileLayoutData:')
  appendByteLines(lines, tileMap.cells, radix, tileMap.cols)

  return `${lines.join('\n')}\n`
}
