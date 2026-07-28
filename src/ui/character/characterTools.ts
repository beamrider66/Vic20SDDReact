import type { PixelColourSource } from '../../domain/types'

export const PIXEL_SOURCE_LABELS: Readonly<Record<PixelColourSource, string>> = {
  background: 'BG',
  border: 'Border',
  character: 'CHAR',
  auxiliary: 'AUX',
}
