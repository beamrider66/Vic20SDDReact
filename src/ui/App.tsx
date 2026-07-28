import { createDefaultProject } from '../domain/project'
import { validateProject } from '../domain/validation'

export function App() {
  const project = createDefaultProject()
  const validation = validateProject(project)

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
            <dd>{project.target.videoStandard} VIC-20</dd>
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
      </section>
    </main>
  )
}

