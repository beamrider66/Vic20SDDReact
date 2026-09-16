import { useEffect, useState } from 'react'
import { getHardwareProfile } from '../../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../../state/ProjectSessionContext'
import { LogicalScreenControls } from '../LogicalScreenControls'

export function ProjectPanel({ instanceId }: { readonly instanceId: string }) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const [projectName, setProjectName] = useState(project.name)
  const [backgroundCharacter, setBackgroundCharacter] = useState(
    String(project.backgroundCharacter),
  )
  const [keyboardCharacterBase, setKeyboardCharacterBase] = useState(
    String(project.keyboardCharacterBase),
  )
  const hardware = getHardwareProfile(project.target.hardware)
  const maximumKeyboardCharacterBase = hardware.character.count - 1
  const selectedPalette = hardware.palettes.find(
    (palette) => palette.id === project.target.paletteId,
  )

  useEffect(() => setProjectName(project.name), [project.name])
  useEffect(
    () => setBackgroundCharacter(String(project.backgroundCharacter)),
    [project.backgroundCharacter],
  )
  useEffect(
    () => setKeyboardCharacterBase(String(project.keyboardCharacterBase)),
    [project.keyboardCharacterBase],
  )

  const commitProjectName = () => {
    const name = projectName.trim()
    if (name.length === 0) {
      setProjectName(project.name)
      return
    }
    if (name !== project.name) {
      session.execute('Rename project', { type: 'project/rename', name })
    }
  }

  const commitBackgroundCharacter = () => {
    const character = Number(backgroundCharacter)
    if (
      !Number.isInteger(character) ||
      character < 0 ||
      character >= hardware.character.count
    ) {
      setBackgroundCharacter(String(project.backgroundCharacter))
      return
    }
    if (character !== project.backgroundCharacter) {
      session.execute(`Set background character to ${character}`, {
        type: 'project/set-background-character',
        character,
      })
    }
  }

  const commitKeyboardCharacterBase = () => {
    const character = Number(keyboardCharacterBase)
    if (
      !Number.isInteger(character) ||
      character < 0 ||
      character > maximumKeyboardCharacterBase
    ) {
      setKeyboardCharacterBase(String(project.keyboardCharacterBase))
      return
    }
    if (character !== project.keyboardCharacterBase) {
      session.execute(`Set keyboard character base to ${character}`, {
        type: 'project/set-keyboard-character-base',
        character,
      })
    }
  }

  return (
    <section className="workspace-panel project-panel" data-panel-instance={instanceId}>
      <header className="panel-heading">
        <input
          className="project-name-input"
          aria-label="Project name"
          title="Project name used when saving"
          value={projectName}
          onChange={(event) => setProjectName(event.currentTarget.value)}
          onBlur={commitProjectName}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            } else if (event.key === 'Escape') {
              setProjectName(project.name)
              event.currentTarget.blur()
            }
          }}
        />
      </header>
      <dl>
        <div>
          <dt>Target</dt>
          <dd>
            {project.target.videoStandard} {hardware.displayName}
          </dd>
        </div>
        <div>
          <dt>Logical screen</dt>
          <dd>
            {project.target.columns} × {project.target.rows}
          </dd>
        </div>
        <div>
          <dt>Character size</dt>
          <dd>
            <select
              className="project-character-size-select"
              aria-label="Project character size"
              title="Set the width and height of every character"
              value={project.target.characterHeight}
              onChange={(event) => {
                const height = hardware.character.supportedHeights.find(
                  (candidate) => candidate === Number(event.currentTarget.value),
                )
                if (height === undefined || height === project.target.characterHeight) {
                  return
                }
                if (
                  height < project.target.characterHeight &&
                  !event.currentTarget.ownerDocument.defaultView?.confirm(
                    'Switch to 8 × 8 characters? The bottom eight rows of every 8 × 16 character will be discarded.',
                  )
                ) {
                  return
                }
                session.execute(`Set character size to ${hardware.character.width} × ${height}`, {
                  type: 'character/set-height',
                  height,
                })
              }}
            >
              {hardware.character.supportedHeights.map((height) => (
                <option key={height} value={height}>
                  {hardware.character.width} × {height}
                </option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt>Display palette</dt>
          <dd>
            <select
              className="project-palette-select"
              aria-label="Project display palette"
              value={project.target.paletteId}
              title={`Preview palette${selectedPalette?.source === undefined ? '' : ` — ${selectedPalette.source}`}`}
              onChange={(event) => {
                const paletteId = event.currentTarget.value
                const palette = hardware.palettes.find(
                  (candidate) => candidate.id === paletteId,
                )
                session.execute(`Set palette to ${palette?.label ?? paletteId}`, {
                  type: 'target/set-palette',
                  paletteId,
                })
              }}
            >
              {hardware.palettes.map((palette) => (
                <option key={palette.id} value={palette.id}>{palette.label}</option>
              ))}
            </select>
          </dd>
        </div>
        <div>
          <dt>Background character</dt>
          <dd>
            <input
              className="project-character-input"
              type="number"
              min={0}
              max={hardware.character.count - 1}
              step={1}
              aria-label="Project background character"
              title="Used for new screen cells, Cut, and right-button erase"
              value={backgroundCharacter}
              onChange={(event) => setBackgroundCharacter(event.currentTarget.value)}
              onBlur={commitBackgroundCharacter}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur()
                } else if (event.key === 'Escape') {
                  setBackgroundCharacter(String(project.backgroundCharacter))
                  event.currentTarget.blur()
                }
              }}
            />
          </dd>
        </div>
        <div>
          <dt>Keyboard character base</dt>
          <dd>
            <input
              className="project-character-input"
              type="number"
              min={0}
              max={maximumKeyboardCharacterBase}
              step={1}
              aria-label="Project keyboard character base"
              title={`Offset for the keyboard map (0 to ${maximumKeyboardCharacterBase}); translated characters past ${hardware.character.count - 1} are ignored`}
              value={keyboardCharacterBase}
              onChange={(event) => setKeyboardCharacterBase(event.currentTarget.value)}
              onBlur={commitKeyboardCharacterBase}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur()
                } else if (event.key === 'Escape') {
                  setKeyboardCharacterBase(String(project.keyboardCharacterBase))
                  event.currentTarget.blur()
                }
              }}
            />
          </dd>
        </div>
      </dl>
      <LogicalScreenControls />
    </section>
  )
}
