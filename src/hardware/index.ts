import type {
  HardwareId,
  HardwarePaletteDefinition,
  HardwareProfile,
} from './types'
import { VIC20_HARDWARE_PROFILE } from './vic20'

export * from './types'
export * from './vic20'
export * from './vic20Palettes'

const HARDWARE_PROFILES: Readonly<Record<HardwareId, HardwareProfile>> = {
  vic20: VIC20_HARDWARE_PROFILE,
}

export function findHardwareProfile(id: string): HardwareProfile | undefined {
  return Object.hasOwn(HARDWARE_PROFILES, id)
    ? HARDWARE_PROFILES[id as HardwareId]
    : undefined
}

export function getHardwareProfile(id: HardwareId): HardwareProfile {
  return HARDWARE_PROFILES[id]
}

export function findHardwarePalette(
  hardware: HardwareProfile,
  paletteId: string,
): HardwarePaletteDefinition | undefined {
  return hardware.palettes.find((palette) => palette.id === paletteId)
}

export function getHardwarePalette(
  hardware: HardwareProfile,
  paletteId: string,
): HardwarePaletteDefinition {
  const palette = findHardwarePalette(hardware, paletteId)
  if (palette === undefined) {
    throw new RangeError(
      `Palette ${paletteId} is not available for ${hardware.displayName}`,
    )
  }
  return palette
}
