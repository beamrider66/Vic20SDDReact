export interface RgbColour {
  readonly red: number
  readonly green: number
  readonly blue: number
}

export const BLACK_RGB: RgbColour = { red: 0, green: 0, blue: 0 }

export function parseHexColour(value: string | undefined): RgbColour {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value ?? '')
  if (match === null) {
    return BLACK_RGB
  }
  return {
    red: Number.parseInt(match[1]!, 16),
    green: Number.parseInt(match[2]!, 16),
    blue: Number.parseInt(match[3]!, 16),
  }
}

export function fillPixelBuffer(
  data: Uint8ClampedArray,
  colour: RgbColour,
): void {
  for (let index = 0; index < data.length; index += 4) {
    data[index] = colour.red
    data[index + 1] = colour.green
    data[index + 2] = colour.blue
    data[index + 3] = 255
  }
}

export function writePixel(
  data: Uint8ClampedArray,
  canvasWidth: number,
  x: number,
  y: number,
  pixelWidth: number,
  colour: RgbColour,
): void {
  for (let offset = 0; offset < pixelWidth; offset += 1) {
    const index = (y * canvasWidth + x + offset) * 4
    data[index] = colour.red
    data[index + 1] = colour.green
    data[index + 2] = colour.blue
    data[index + 3] = 255
  }
}
