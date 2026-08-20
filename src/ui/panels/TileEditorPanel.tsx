import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { getHardwareProfile } from '../../hardware'
import {
  characterPixelSource,
} from '../../domain/colour'
import type {
  CharacterMode,
  PixelColourSource,
  ProjectSnapshot,
} from '../../domain/types'
import {
  fillPixelBuffer,
  parseHexColour,
  writePixel,
  type RgbColour,
} from '../../rendering/pixelBuffer'
import { characterPreviewSourceColours } from '../../rendering/characterPreviewColours'
import { renderTileToCanvas } from '../../rendering'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { useEditorTools } from '../../state/EditorToolsContext'
import { CharacterPalette } from '../character'
import { screenStrokeCellsBetween } from '../screen/stroke'

const TILE_EDITOR_ZOOM_STEPS = [2, 3, 4, 6, 8]

function stepTileEditorZoom(current: number, direction: number): number {
  const index = TILE_EDITOR_ZOOM_STEPS.indexOf(current)
  if (index < 0) {
    return 2
  }
  const next = index + direction
  return TILE_EDITOR_ZOOM_STEPS[Math.max(0, Math.min(TILE_EDITOR_ZOOM_STEPS.length - 1, next))] ?? 2
}

function sourceColoursFor(
  project: ProjectSnapshot,
): Readonly<Record<PixelColourSource, RgbColour>> {
  return Object.fromEntries(
    Object.entries(characterPreviewSourceColours(project, undefined)).map(
      ([source, colour]) => [source, parseHexColour(colour)],
    ),
  ) as Readonly<Record<PixelColourSource, RgbColour>>
}

export function TileEditorPanel({ instanceId }: { readonly instanceId: string }) {
  const session = useProjectSession()
  const { documentEpoch, project } = useProjectSessionSnapshot()
  const tools = useEditorTools()
  const hardware = getHardwareProfile(project.target.hardware)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  const { tileSet } = project
  const tileCount = tileSet.tiles.length
  const focusedTileIndex = Math.min(
    tools.focusedTileIndex,
    Math.max(0, tileCount - 1),
  )
  const focusedTile = tileSet.tiles[focusedTileIndex]
  const { charRows, charCols } = tileSet
  const characterHeight = project.target.characterHeight
  const charCellWidth = hardware.character.width
  const charCellHeight = characterHeight

  const [zoom, setZoom] = useState(4)
  const [showCharGrid, setShowCharGrid] = useState(true)
  const [characterMode, setCharacterMode] = useState<CharacterMode>('hires')
  const [tileThumbnails, setTileThumbnails] = useState<HTMLCanvasElement[]>([])
  const [paintPreview, setPaintPreview] = useState<Map<number, number>>(new Map())
  const paintStrokeRef = useRef<{
    readonly pointerId: number
    readonly tileIndex: number
    readonly character: number
    readonly cells: Map<number, number>
    lastCell: { readonly row: number; readonly column: number }
  } | undefined>(undefined)

  const canvasWidth = charCols * charCellWidth
  const canvasHeight = charRows * charCellHeight

  // In Multicolour preview mode every character in the palette is rendered
  // with multicolour pixel decoding; in Hires mode none are.
  const multicolourIndices = useMemo(() => {
    if (characterMode !== 'multicolour') {
      return new Set<number>()
    }
    return new Set(project.characters.map((_, index) => index))
  }, [characterMode, project.characters])

  // Render the focused tile's character grid.
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null || focusedTile === undefined) {
      return
    }
    const context = canvas.getContext('2d', { alpha: false })
    if (context === null) {
      return
    }
    const draw = () => {
      const image = context.createImageData(canvasWidth, canvasHeight)
      fillPixelBuffer(image.data, parseHexColour('#171b24'))
      const sourceColours = sourceColoursFor(project)
      for (let charRow = 0; charRow < charRows; charRow += 1) {
        for (let charCol = 0; charCol < charCols; charCol += 1) {
          const charCellIndex = charRow * charCols + charCol
          const characterIndex =
            paintPreview.get(charCellIndex) ??
            focusedTile.charCells[charCellIndex] ??
            0
          const character = project.characters[characterIndex]
          if (character === undefined) {
            continue
          }
          const cellX = charCol * charCellWidth
          const cellY = charRow * charCellHeight
          // Multicolour characters have four logical columns, each rendered
          // two physical pixels wide; hires has eight one-pixel columns.
          const pixelColumns =
            characterMode === 'multicolour' ? charCellWidth / 2 : charCellWidth
          const pixelWidth = characterMode === 'multicolour' ? 2 : 1
          character.rows.forEach((rowValue, row) => {
            for (let pixelColumn = 0; pixelColumn < pixelColumns; pixelColumn += 1) {
              const source = characterPixelSource(
                hardware,
                rowValue,
                pixelColumn,
                characterMode,
              )
              writePixel(
                image.data,
                canvasWidth,
                cellX + pixelColumn * pixelWidth,
                cellY + row,
                pixelWidth,
                sourceColours[source],
              )
            }
          })
        }
      }
      context.imageSmoothingEnabled = false
      context.putImageData(image, 0, 0)
      if (showCharGrid) {
        context.strokeStyle = '#3a4150'
        context.lineWidth = 1
        for (let charCol = 0; charCol <= charCols; charCol += 1) {
          context.beginPath()
          context.moveTo(charCol * charCellWidth + 0.5, 0)
          context.lineTo(charCol * charCellWidth + 0.5, canvasHeight)
          context.stroke()
        }
        for (let charRow = 0; charRow <= charRows; charRow += 1) {
          context.beginPath()
          context.moveTo(0, charRow * charCellHeight + 0.5)
          context.lineTo(canvasWidth, charRow * charCellHeight + 0.5)
          context.stroke()
        }
      }
    }
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
    // Only the project fields the draw path reads are listed so unrelated
    // project changes (e.g. screen edits) do not force a tile redraw.
  }, [
    project.target,
    project.registers,
    project.characters,
    focusedTile,
    charRows,
    charCols,
    charCellWidth,
    charCellHeight,
    canvasWidth,
    canvasHeight,
    showCharGrid,
    characterMode,
    hardware,
    paintPreview,
  ])

  // Render the tile palette thumbnails. Each tile's canvas is cached and only
  // re-rendered when that tile's own cells or a character it references change
  // (or the preview colours/geometry change). Unrelated edits — e.g. painting
  // a screen — leave the thumbnails untouched.
  const thumbnailCacheRef = useRef<
    Map<number, { readonly colourKey: string; readonly signature: string; readonly canvas: HTMLCanvasElement }>
  >(new Map())
  useEffect(() => {
    const colourKey = [
      project.target.paletteId,
      project.target.hardware,
      project.target.characterHeight,
      project.registers.background,
      project.registers.border,
      project.registers.auxiliary,
      characterMode,
      tileSet.charRows,
      tileSet.charCols,
    ].join('|')

    const signatureFor = (tile: { readonly charCells: readonly number[] }): string => {
      const parts: string[] = []
      for (const characterIndex of tile.charCells) {
        const character = project.characters[characterIndex]
        parts.push(character === undefined ? '?' : character.rows.join(','))
      }
      return parts.join(';')
    }

    const cache = thumbnailCacheRef.current
    const next: HTMLCanvasElement[] = []
    let changed = false
    for (let index = 0; index < tileSet.tiles.length; index += 1) {
      const tile = tileSet.tiles[index]
      if (tile === undefined) {
        continue
      }
      const signature = signatureFor(tile)
      const cached = cache.get(index)
      if (
        cached !== undefined &&
        cached.colourKey === colourKey &&
        cached.signature === signature
      ) {
        next.push(cached.canvas)
      } else {
        changed = true
        const canvas = renderTileToCanvas(project, index, characterMode)
        cache.set(index, { colourKey, signature, canvas })
        next.push(canvas)
      }
    }
    for (const key of [...cache.keys()]) {
      if (key >= tileSet.tiles.length) {
        changed = true
        cache.delete(key)
      }
    }
    // Skip republishing the full array when every tile hit the cache and no
    // entries were cleaned up, so unrelated project changes do not trigger a
    // re-render of the thumbnail list.
    if (changed) {
      setTileThumbnails(next)
    }
    // Only the project fields the thumbnail path reads are listed.
  }, [
    project.target,
    project.registers,
    project.characters,
    project.tileSet,
    tileSet.tiles,
    tileSet.charRows,
    tileSet.charCols,
    characterMode,
  ])

  // Reset transient state when the document changes.
  useEffect(() => {
    setZoom(4)
    setPaintPreview(new Map())
    paintStrokeRef.current = undefined
  }, [documentEpoch])

  // A stroke is bound to the tile it started on; switching tiles mid-stroke
  // would commit to the wrong tile, so drop any in-progress stroke.
  useEffect(() => {
    setPaintPreview(new Map())
    paintStrokeRef.current = undefined
  }, [focusedTileIndex])

  const charCellAtPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget
    const bounds = canvas.getBoundingClientRect()
    const x = (event.clientX - bounds.left) * (canvas.width / bounds.width)
    const y = (event.clientY - bounds.top) * (canvas.height / bounds.height)
    const charCol = Math.floor(x / charCellWidth)
    const charRow = Math.floor(y / charCellHeight)
    if (charRow < 0 || charCol < 0 || charRow >= charRows || charCol >= charCols) {
      return undefined
    }
    return { row: charRow, column: charCol, index: charRow * charCols + charCol }
  }

  // Extend the active paint stroke to a new character cell, interpolating the
  // cells between the previous and current pointer positions so fast drags
  // leave no gaps. Cells are collected (not committed) and previewed locally.
  const extendPaintStroke = (cell: {
    readonly row: number
    readonly column: number
    readonly index: number
  }) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined) {
      return
    }
    const from = stroke.lastCell
    for (const painted of screenStrokeCellsBetween(from, cell, charCols)) {
      stroke.cells.set(painted.index, stroke.character)
    }
    stroke.lastCell = { row: cell.row, column: cell.column }
    setPaintPreview(new Map(stroke.cells))
  }

  const commitPaintStroke = (pointerId: number) => {
    const stroke = paintStrokeRef.current
    if (stroke === undefined || stroke.pointerId !== pointerId) {
      return
    }
    paintStrokeRef.current = undefined
    setPaintPreview(new Map())
    if (stroke.cells.size === 0) {
      return
    }
    const commands = [...stroke.cells.entries()].map(([charCellIndex, character]) => ({
      type: 'tile/set-char-cell' as const,
      tileIndex: stroke.tileIndex,
      charCellIndex,
      character,
    }))
    session.execute(`Paint ${commands.length} tile character cells`, {
      type: 'project/batch',
      commands,
    })
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const cell = charCellAtPointer(event)
    if (cell === undefined) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    paintStrokeRef.current = {
      pointerId: event.pointerId,
      tileIndex: focusedTileIndex,
      character: tools.characterIndex,
      cells: new Map([[cell.index, tools.characterIndex]]),
      lastCell: { row: cell.row, column: cell.column },
    }
    setPaintPreview(new Map([[cell.index, tools.characterIndex]]))
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.buttons !== 1) {
      return
    }
    const cell = charCellAtPointer(event)
    if (cell === undefined) {
      return
    }
    extendPaintStroke(cell)
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    commitPaintStroke(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }

  const addTile = useCallback(() => {
    session.execute('Add tile', { type: 'tile/add' })
    tools.setFocusedTileIndex(tileCount)
  }, [session, tools, tileCount])

  const removeTile = useCallback(() => {
    if (tileCount <= 1) {
      return
    }
    session.execute(`Remove tile ${focusedTileIndex}`, {
      type: 'tile/remove',
      tileIndex: focusedTileIndex,
    })
    tools.setFocusedTileIndex(Math.max(0, focusedTileIndex - 1))
  }, [session, tools, tileCount, focusedTileIndex])

  const clearTile = useCallback(() => {
    if (focusedTile === undefined) {
      return
    }
    const commands = focusedTile.charCells
      .map((character, charCellIndex) =>
        character === 0
          ? undefined
          : {
              type: 'tile/set-char-cell' as const,
              tileIndex: focusedTileIndex,
              charCellIndex,
              character: 0,
            })
      .filter((command): command is NonNullable<typeof command> => command !== undefined)
    if (commands.length === 0) {
      return
    }
    session.execute(`Clear tile ${focusedTileIndex}`, {
      type: 'project/batch',
      commands,
    })
  }, [session, focusedTile, focusedTileIndex])

  return (
    <section className="workspace-panel tileeditor-panel" data-panel-instance={instanceId}>
      <div className="screen-toolbar">
        <div className="screen-toolbar-row">
          <label className="screen-select-control">
            <span>Tile</span>
            <select
              aria-label="Focused tile"
              title="Choose which tile to edit"
              value={focusedTileIndex}
              onChange={(event) => tools.setFocusedTileIndex(Number(event.currentTarget.value))}
            >
              {tileSet.tiles.map((_, index) => (
                <option key={index} value={index}>{index + 1}</option>
              ))}
            </select>
          </label>
          <div className="zoom-stepper" aria-label="Tile editor zoom">
            <span>Zoom</span>
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out one step"
              disabled={zoom === TILE_EDITOR_ZOOM_STEPS[0]}
              onClick={() => setZoom((current) => stepTileEditorZoom(current, -1))}
            >
              −
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in one step"
              disabled={zoom === TILE_EDITOR_ZOOM_STEPS.at(-1)}
              onClick={() => setZoom((current) => stepTileEditorZoom(current, 1))}
            >
              +
            </button>
            <output>{zoom}×</output>
          </div>
          <label className="screen-toggle-control" title="Show or hide the character grid">
            <input
              type="checkbox"
              aria-label="Show character grid"
              checked={showCharGrid}
              onChange={(event) => setShowCharGrid(event.currentTarget.checked)}
            />
            <span>Grid</span>
          </label>
          <label className="screen-toggle-control" title="Preview tile characters in hires or multicolour mode">
            <select
              aria-label="Character preview mode"
              value={characterMode}
              onChange={(event) =>
                setCharacterMode(event.currentTarget.value as CharacterMode)
              }
            >
              <option value="hires">Hires</option>
              <option value="multicolour">Multicolour</option>
            </select>
          </label>
          <div className="screen-clipboard-controls" aria-label="Tile actions">
            <button
              type="button"
              onClick={addTile}
              disabled={tileCount >= 256}
              title="Add a new blank tile after the focused tile"
            >
              Add tile
            </button>
            <button
              type="button"
              onClick={removeTile}
              disabled={tileCount <= 1}
              title="Delete the focused tile"
            >
              Delete tile
            </button>
            <button
              type="button"
              onClick={clearTile}
              title="Clear the focused tile to blank characters"
            >
              Clear tile
            </button>
          </div>
        </div>
      </div>
      <div className="tileeditor-body">
        <div className="tileeditor-canvas-frame">
          <canvas
            ref={canvasRef}
            className="tileeditor-canvas-layer"
            width={canvasWidth}
            height={canvasHeight}
            style={{
              width: canvasWidth * zoom,
              height: canvasHeight * zoom,
              imageRendering: 'pixelated',
            }}
            aria-label={`Tile ${focusedTileIndex + 1} character grid, ${charCols} by ${charRows}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onLostPointerCapture={onPointerUp}
          />
        </div>
        <div className="tileeditor-side">
          <div className="tile-palette-frame" role="listbox" aria-label="Available tiles">
            {tileThumbnails.map((thumbnail, index) => (
              <button
                key={index}
                type="button"
                role="option"
                aria-selected={index === focusedTileIndex}
                className={index === focusedTileIndex ? 'tile-palette-thumb selected' : 'tile-palette-thumb'}
                title={`Tile ${index + 1}`}
                onClick={() => tools.setFocusedTileIndex(index)}
              >
                <canvas
                  width={thumbnail.width}
                  height={thumbnail.height}
                  ref={(node) => {
                    if (node === null) {
                      return
                    }
                    const context = node.getContext('2d')
                    if (context === null) {
                      return
                    }
                    context.imageSmoothingEnabled = false
                    context.clearRect(0, 0, node.width, node.height)
                    context.drawImage(thumbnail, 0, 0)
                  }}
                  style={{ imageRendering: 'pixelated' }}
                />
              </button>
            ))}
          </div>
          <div className="tileeditor-character-palette">
            <CharacterPalette
              multicolourIndices={multicolourIndices}
              selectedIndex={tools.characterIndex}
              onSelect={(index) => tools.setCharacterIndex(index)}
            />
          </div>
        </div>
      </div>
      <p className="panel-hint">
        Paint the selected character onto the focused tile. Pick a tile from the
        palette, then add or delete tiles as needed.
      </p>
    </section>
  )
}
