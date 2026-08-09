import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../../src/domain/project'
import { createMinigrafikProject } from '../../src/io/minigrafik'
import { createBitmapWriteCommands } from '../../src/ui/bitmap/bitmapOperations'
import { convertImageToBitmapBuffer } from '../../src/ui/bitmap/imageImport'

describe('bitmap image import', () => {
  it('maps image colours to the actual hires VIC sources', () => {
    const project = createDefaultProject({ columns: 1, rows: 1 })
    project.registers.background = 0
    project.screens[0]!.colourRam[0] = 1
    const pixels = new Uint8ClampedArray([
      0, 0, 0, 255,
      255, 255, 255, 255,
    ])
    expect(convertImageToBitmapBuffer(
      { width: 2, height: 1, data: pixels },
      project,
      project.screens[0]!,
      { screenId: 'screen-0', firstRow: 0, lastRow: 0, firstColumn: 0, lastColumn: 0 },
      { x: 0, y: 0, width: 2, height: 1 },
      false,
    ).bits).toEqual([0, 1])
  })

  it('produces visible character data in a new MINIGRAFIK drawing', () => {
    const project = createMinigrafikProject(createDefaultProject())
    const screen = project.screens[0]!
    const config = {
      screenId: screen.id,
      firstRow: 0,
      lastRow: 0,
      firstColumn: 0,
      lastColumn: 0,
    }
    const selection = { x: 0, y: 0, width: 8, height: 1 }
    const pixels = new Uint8ClampedArray(
      Array.from({ length: 8 }, (_, index) =>
        index < 4 ? [0, 0, 0, 255] : [255, 255, 255, 255],
      ).flat(),
    )
    const buffer = convertImageToBitmapBuffer(
      { width: 8, height: 1, data: pixels },
      project, screen, config, selection, false,
    )
    const commands = createBitmapWriteCommands(
      project, screen, config, selection, buffer,
    )

    expect(screen.colourRam[0]).toBe(0)
    expect(buffer.bits).toEqual([1, 1, 1, 1, 0, 0, 0, 0])
    expect(commands[0]?.rows[0]).toBe(0xf0)
  })
})
