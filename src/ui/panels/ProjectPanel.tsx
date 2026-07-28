import { validateProject } from '../../domain/validation'
import { getHardwareProfile } from '../../hardware'
import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { HistoryControls } from '../HistoryControls'
import { LogicalScreenControls } from '../LogicalScreenControls'

export function ProjectPanel({ instanceId }: { readonly instanceId: string }) {
  const { project } = useProjectSessionSnapshot()
  const validation = validateProject(project)
  const hardware = getHardwareProfile(project.target.hardware)

  return (
    <section className="workspace-panel project-panel" data-panel-instance={instanceId}>
      <header className="panel-heading">
        <div>
          <p className="eyebrow">Shared project</p>
          <h2>{project.name}</h2>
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
          <dt>Panel instance</dt>
          <dd className="instance-id">{instanceId}</dd>
        </div>
      </dl>
      <LogicalScreenControls />
      <HistoryControls />
    </section>
  )
}
