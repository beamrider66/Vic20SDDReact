import { useState, type CSSProperties } from 'react'
import type {
  CharacterMode,
  PixelColourSource,
} from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { HistoryControls } from '../HistoryControls'
import { VicRegisterControls } from '../VicRegisterControls'

const SOURCE_LABELS: Readonly<Record<PixelColourSource, string>> = {
  background: 'BG',
  border: 'Border',
  character: 'CHAR',
  auxiliary: 'AUX',
}

const ALL_SOURCES: readonly PixelColourSource[] = [
  'background',
  'border',
  'character',
  'auxiliary',
]

function pixelSourceAt(
  rowValue: number,
  column: number,
  mode: CharacterMode,
  selectors: Readonly<Record<PixelColourSource, number>>,
): PixelColourSource {
  if (mode === 'hires') {
    return (rowValue & (1 << (7 - column))) === 0 ? 'background' : 'character'
  }
  const value = (rowValue >> (6 - column * 2)) & 0b11
  return ALL_SOURCES.find((source) => selectors[source] === value) ?? 'background'
}

export function CharacterPanel({ instanceId }: { readonly instanceId: string }) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const [characterIndex, setCharacterIndex] = useState(0)
  const [mode, setMode] = useState<CharacterMode>('hires')
  const [source, setSource] = useState<PixelColourSource>('character')
  const [previewCharacterColour, setPreviewCharacterColour] = useState(1)
  const [zoom, setZoom] = useState(28)
  const character = project.characters[characterIndex]
  const palette = hardware.palette[project.target.videoStandard]
  const columns = mode === 'hires' ? hardware.character.width : hardware.character.width / 2
  const availableSources = mode === 'hires'
    ? (['background', 'character'] as const)
    : ALL_SOURCES

  const sourceColour = (pixelSource: PixelColourSource): string => {
    const colourIndex = pixelSource === 'character'
      ? previewCharacterColour
      : project.registers[pixelSource]
    return palette[colourIndex] ?? '#000000'
  }

  const changeMode = (nextMode: CharacterMode) => {
    setMode(nextMode)
    if (nextMode === 'hires' && source !== 'background' && source !== 'character') {
      setSource('character')
    }
  }

  if (character === undefined) {
    return <p>Character {characterIndex} is unavailable.</p>
  }

  return (
    <section className="workspace-panel character-panel" data-panel-instance={instanceId}>
      <header className="panel-heading compact">
        <div>
          <p className="eyebrow">Instance-local view</p>
          <h2>Character editor</h2>
        </div>
        <span className="revision">Character {characterIndex}</span>
      </header>

      <div className="character-editor-toolbar">
        <label>
          <span>Character</span>
          <input
            type="number"
            min="0"
            max={hardware.character.count - 1}
            value={characterIndex}
            onChange={(event) => {
              const value = Number(event.currentTarget.value)
              if (Number.isInteger(value) && value >= 0 && value < hardware.character.count) {
                setCharacterIndex(value)
              }
            }}
          />
        </label>
        <label>
          <span>Mode</span>
          <select
            value={mode}
            onChange={(event) => changeMode(event.currentTarget.value as CharacterMode)}
          >
            <option value="hires">Hires</option>
            <option value="multicolour">Multicolour</option>
          </select>
        </label>
        <label>
          <span>Preview CHAR</span>
          <select
            value={previewCharacterColour}
            onChange={(event) => setPreviewCharacterColour(Number(event.currentTarget.value))}
          >
            {Array.from(
              { length: hardware.character.foregroundRange.maximum + 1 },
              (_, value) => <option key={value}>{value}</option>,
            )}
          </select>
        </label>
        <label className="zoom-control">
          <span>Zoom {zoom}px</span>
          <input
            type="range"
            min="12"
            max="48"
            value={zoom}
            onChange={(event) => setZoom(Number(event.currentTarget.value))}
          />
        </label>
      </div>

      <div className="paint-sources" aria-label="Pixel colour source">
        {availableSources.map((availableSource) => (
          <button
            type="button"
            key={availableSource}
            className={source === availableSource ? 'selected' : undefined}
            aria-pressed={source === availableSource}
            onClick={() => setSource(availableSource)}
          >
            <span style={{ backgroundColor: sourceColour(availableSource) }} />
            {SOURCE_LABELS[availableSource]}
          </button>
        ))}
      </div>

      <div className="character-canvas-frame">
        <div
          className={`character-pixel-grid ${mode}`}
          style={{
            '--pixel-size': `${zoom}px`,
            '--pixel-columns': columns,
          } as CSSProperties}
        >
          {character.rows.flatMap((rowValue, row) =>
            Array.from({ length: columns }, (_, column) => {
              const pixelSource = pixelSourceAt(
                rowValue,
                column,
                mode,
                hardware.multicolourPixelSelectors,
              )
              return (
                <button
                  type="button"
                  key={`${row}-${column}`}
                  aria-label={`Row ${row}, column ${column}: ${SOURCE_LABELS[pixelSource]}`}
                  title={`${SOURCE_LABELS[pixelSource]} — paint ${SOURCE_LABELS[source]}`}
                  style={{ backgroundColor: sourceColour(pixelSource) }}
                  onClick={() => session.execute(
                    `Paint character ${characterIndex}`,
                    {
                      type: 'character/paint-pixel',
                      characterIndex,
                      row,
                      column,
                      mode,
                      source,
                    },
                  )}
                />
              )
            }),
          )}
        </div>
      </div>

      <p className="panel-hint">
        Character selection, mode, preview CHAR colour, paint source, and zoom
        belong to this panel instance. Bitmap bytes and VIC registers are shared.
      </p>
      <VicRegisterControls />
      <HistoryControls />
    </section>
  )
}
