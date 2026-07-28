import type { CSSProperties } from 'react'

export function readableTextColour(background: string): string {
  const red = Number.parseInt(background.slice(1, 3), 16)
  const green = Number.parseInt(background.slice(3, 5), 16)
  const blue = Number.parseInt(background.slice(5, 7), 16)
  return red * 0.299 + green * 0.587 + blue * 0.114 > 150
    ? '#10131a'
    : '#ffffff'
}

export function paletteColourStyle(colour: string | undefined): CSSProperties | undefined {
  return colour === undefined
    ? undefined
    : {
        backgroundColor: colour,
        color: readableTextColour(colour),
      }
}
