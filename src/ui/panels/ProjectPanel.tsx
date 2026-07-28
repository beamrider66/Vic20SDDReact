import { useEffect, useState } from 'react'
import { validateProject } from '../../domain/validation'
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
  const validation = validateProject(project)
  const hardware = getHardwareProfile(project.target.hardware)
  const selectedPalette = hardware.palettes.find(
    (palette) => palette.id === project.target.paletteId,
  )

  useEffect(() => setProjectName(project.name), [project.name])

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

  return (
    <section className="workspace-panel project-panel" data-panel-instance={instanceId}>
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Shared project</p>
          <input
            className="project-name-input"
            aria-label="Project name"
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
        </div>
        <span className={validation.valid ? 'validity valid' : 'validity invalid'}>
          {validation.valid ? 'Hardware valid' : 'Invalid'}
        </span>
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
          <dt>Display palette</dt>
          <dd>
            <select
              className="project-palette-select"
              aria-label="Project display palette"
              value={project.target.paletteId}
              title={selectedPalette?.source}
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
      </dl>
      <LogicalScreenControls />
    </section>
  )
}
