import { describe, expect, it } from 'vitest'
import { pixelSourceValue } from '../../src/domain/colour'
import { ProjectHistory } from '../../src/domain/history'
import { createDefaultProject } from '../../src/domain/project'
import { VIC20_HARDWARE_PROFILE } from '../../src/hardware/vic20'

describe('VIC-20 hardware profile', () => {
  it('owns default viewport, register ranges, cell mask, and pixel selectors', () => {
    expect(VIC20_HARDWARE_PROFILE.defaultScreen).toEqual({ columns: 22, rows: 23 })
    expect(VIC20_HARDWARE_PROFILE.palettes.map((palette) => palette.id)).toEqual([
      'mike-pal',
      'mike-ntsc',
      'colodore_vic',
      'vice',
      'palette-6561-101-v1',
      'legacy-original',
    ])
    expect(VIC20_HARDWARE_PROFILE.palettes.every(
      (palette) => palette.colours.length === 16,
    )).toBe(true)
    expect(VIC20_HARDWARE_PROFILE.defaultPaletteIds).toEqual({
      PAL: 'mike-pal',
      NTSC: 'mike-ntsc',
    })
    expect(VIC20_HARDWARE_PROFILE.colourNames[10]).toBe('Pink')
    expect(VIC20_HARDWARE_PROFILE.character.initialForeground).toBe(6)
    expect(VIC20_HARDWARE_PROFILE.character.initialForeground).not.toBe(
      VIC20_HARDWARE_PROFILE.colourRegisters.find(
        (register) => register.id === 'background',
      )?.initialValue,
    )
    expect(VIC20_HARDWARE_PROFILE.colourCell.multicolourMask).toBe(0b1000)
    expect(VIC20_HARDWARE_PROFILE.colourRegisters).toMatchObject([
      { id: 'background', range: { maximum: 15 } },
      { id: 'border', range: { maximum: 7 } },
      { id: 'auxiliary', range: { maximum: 15 } },
    ])
    expect(pixelSourceValue(VIC20_HARDWARE_PROFILE, 'background')).toBe(0b00)
    expect(pixelSourceValue(VIC20_HARDWARE_PROFILE, 'border')).toBe(0b01)
    expect(pixelSourceValue(VIC20_HARDWARE_PROFILE, 'character')).toBe(0b10)
    expect(pixelSourceValue(VIC20_HARDWARE_PROFILE, 'auxiliary')).toBe(0b11)
  })

  it('changes and globally undoes the project display palette', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Set palette to VICE', {
      type: 'target/set-palette',
      paletteId: 'vice',
    })

    expect(history.project.target.paletteId).toBe('vice')
    expect(history.status.undoLabel).toBe('Set palette to VICE')
    history.undo()
    expect(history.project.target.paletteId).toBe('mike-pal')
  })

  it('resizes and undoes logical screens larger than the hardware viewport', () => {
    const history = new ProjectHistory(createDefaultProject())

    history.execute('Create large logical screen', {
      type: 'screen/resize-all',
      columns: 100,
      rows: 60,
    })

    expect(history.project.target).toMatchObject({ columns: 100, rows: 60 })
    expect(history.project.screens[0]!.characterRam).toHaveLength(6_000)
    history.undo()
    expect(history.project.target).toMatchObject({ columns: 22, rows: 23 })
  })
})
