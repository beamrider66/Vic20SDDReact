import { PIXEL_COLOUR_SOURCES } from '../../domain/colour'
import type { CharacterMode, PixelColourSource } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { PIXEL_SOURCE_LABELS } from './characterTools'

export interface PixelSourcePickerProps {
  readonly mode: CharacterMode
  readonly selected: PixelColourSource
  readonly characterColour: number
  readonly onChange: (source: PixelColourSource) => void
}

export function PixelSourcePicker({
  mode,
  selected,
  characterColour,
  onChange,
}: PixelSourcePickerProps) {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const palette = hardware.palette[project.target.videoStandard]
  const sources = mode === 'hires'
    ? (['background', 'character'] as const)
    : PIXEL_COLOUR_SOURCES

  const sourceColour = (source: PixelColourSource): string => {
    const colourIndex = source === 'character'
      ? characterColour
      : project.registers[source]
    return palette[colourIndex] ?? '#000000'
  }

  return (
    <div className="paint-sources" aria-label="Pixel colour source">
      {sources.map((source) => (
        <button
          type="button"
          key={source}
          className={selected === source ? 'selected' : undefined}
          aria-pressed={selected === source}
          onClick={() => onChange(source)}
        >
          <span style={{ backgroundColor: sourceColour(source) }} />
          {PIXEL_SOURCE_LABELS[source]}
        </button>
      ))}
    </div>
  )
}
