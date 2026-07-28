import { useEffect, useRef } from 'react'
import { getHardwareProfile } from '../../hardware'
import {
  characterAtPalettePoint,
  characterPaletteSize,
  drawCharacterPalette,
} from '../../rendering'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'

export interface CharacterPaletteProps {
  readonly multicolourIndices: ReadonlySet<number>
  readonly selectedIndex: number
  readonly onSelect: (index: number) => void
}

export function CharacterPalette({
  multicolourIndices,
  selectedIndex,
  onSelect,
}: CharacterPaletteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const size = characterPaletteSize(
    project.characters.length,
    hardware.character.width,
    project.target.characterHeight,
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d', { alpha: false })
    if (canvas === null || canvas === undefined || context === null || context === undefined) {
      return
    }
    const draw = () => drawCharacterPalette(context, project, {
      multicolourIndices,
      selectedIndex,
    })
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
  }, [multicolourIndices, project, selectedIndex])

  return (
    <div className="character-palette-frame">
      <canvas
        ref={canvasRef}
        width={size.width}
        height={size.height}
        tabIndex={0}
        aria-label={`Character palette; selected character ${selectedIndex}`}
        title="Click a character to edit it; use arrow keys to move through the set"
        onKeyDown={(event) => {
          const offsets: Partial<Record<string, number>> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -16,
            ArrowDown: 16,
            Home: -selectedIndex,
            End: project.characters.length - 1 - selectedIndex,
          }
          const offset = offsets[event.key]
          if (offset !== undefined) {
            event.preventDefault()
            onSelect(Math.max(
              0,
              Math.min(project.characters.length - 1, selectedIndex + offset),
            ))
          }
        }}
        onPointerDown={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect()
          const x = (event.clientX - bounds.left) * (event.currentTarget.width / bounds.width)
          const y = (event.clientY - bounds.top) * (event.currentTarget.height / bounds.height)
          const index = characterAtPalettePoint(
            x,
            y,
            project.characters.length,
            hardware.character.width,
            project.target.characterHeight,
          )
          if (index !== undefined) {
            onSelect(index)
          }
        }}
      />
    </div>
  )
}
