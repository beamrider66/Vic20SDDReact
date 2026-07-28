import { validateProject } from '../domain/validation'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'
import { VicRegisterControls } from './VicRegisterControls'
import { getHardwareProfile } from '../hardware'
import { LogicalScreenControls } from './LogicalScreenControls'

export function App() {
  const session = useProjectSession()
  const { project, history } = useProjectSessionSnapshot()
  const validation = validateProject(project)
  const hardware = getHardwareProfile(project.target.hardware)

  return (
    <main className="app-shell">
      <section className="status-card" aria-labelledby="app-title">
        <p className="eyebrow">Migration foundation</p>
        <h1 id="app-title">Vic20SDD React</h1>
        <p>
          The typed VIC-20 domain model and command history are being built
          before editor panels are connected.
        </p>
        <dl>
          <div>
            <dt>Target</dt>
            <dd>
              {project.target.videoStandard} {hardware.displayName}
            </dd>
          </div>
          <div>
            <dt>Screen</dt>
            <dd>
              {project.target.columns} × {project.target.rows}
            </dd>
          </div>
          <div>
            <dt>Hardware model</dt>
            <dd>{validation.valid ? 'Valid' : 'Invalid'}</dd>
          </div>
        </dl>
        <LogicalScreenControls />
        <VicRegisterControls />
        <div className="history-controls" aria-label="Project history">
          <button type="button" disabled={!history.canUndo} onClick={() => session.undo()}>
            Undo{history.undoLabel === undefined ? '' : `: ${history.undoLabel}`}
          </button>
          <button type="button" disabled={!history.canRedo} onClick={() => session.redo()}>
            Redo{history.redoLabel === undefined ? '' : `: ${history.redoLabel}`}
          </button>
        </div>
      </section>
    </main>
  )
}
