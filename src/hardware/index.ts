import type { HardwareId, HardwareProfile } from './types'
import { VIC20_HARDWARE_PROFILE } from './vic20'

export * from './types'
export * from './vic20'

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
