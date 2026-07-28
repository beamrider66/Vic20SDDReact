export const SCREEN_ZOOM_STEPS = [0.25, 0.5, 1, 2, 3, 4, 5] as const

export type ScreenZoom = (typeof SCREEN_ZOOM_STEPS)[number]

export function stepScreenZoom(
  current: ScreenZoom,
  direction: -1 | 1,
): ScreenZoom {
  const currentIndex = SCREEN_ZOOM_STEPS.indexOf(current)
  const nextIndex = Math.max(
    0,
    Math.min(SCREEN_ZOOM_STEPS.length - 1, currentIndex + direction),
  )
  return SCREEN_ZOOM_STEPS[nextIndex] ?? current
}
