import { useEffect, useRef } from 'react'
import type { CharacterMode } from '../../domain/types'
import { getHardwareProfile } from '../../hardware'
import {
  characterAtPalettePoint,
  characterPaletteSize,
  drawCharacterPalette,
} from '../../rendering'
import { useEditorTools } from '../../state/EditorToolsContext'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'

export function CharacterPalette({ mode }: { readonly mode: CharacterMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const tools = useEditorTools()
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
      mode,
      characterColour: tools.characterColour,
      selectedIndex: tools.characterIndex,
    })
    const ownerWindow = canvas.ownerDocument.defaultView
    if (ownerWindow === null) {
      draw()
      return
    }
    const frame = ownerWindow.requestAnimationFrame(draw)
    return () => ownerWindow.cancelAnimationFrame(frame)
  }, [mode, project, tools.characterColour, tools.characterIndex])

  return (
    <div className="character-palette-frame">
      <canvas
        ref={canvasRef}
        width={size.width}
        height={size.height}
        tabIndex={0}
        aria-label={`Character palette; selected character ${tools.characterIndex}`}
        onKeyDown={(event) => {
          const offsets: Partial<Record<string, number>> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -16,
            ArrowDown: 16,
            Home: -tools.characterIndex,
            End: project.characters.length - 1 - tools.characterIndex,
          }
          const offset = offsets[event.key]
          if (offset !== undefined) {
            event.preventDefault()
            tools.setCharacterIndex(Math.max(
              0,
              Math.min(project.characters.length - 1, tools.characterIndex + offset),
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
            tools.setCharacterIndex(index)
          }
        }}
      />
    </div>
  )
}
