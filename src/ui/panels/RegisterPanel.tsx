import { useProjectSessionSnapshot } from '../../state/ProjectSessionContext'
import { HistoryControls } from '../HistoryControls'
import { VicRegisterControls } from '../VicRegisterControls'

export function RegisterPanel({ instanceId }: { readonly instanceId: string }) {
  const { revision } = useProjectSessionSnapshot()

  return (
    <section className="workspace-panel register-panel" data-panel-instance={instanceId}>
      <header className="panel-heading compact">
        <div>
          <p className="eyebrow">Hardware colours</p>
          <h2>Shared colour registers</h2>
        </div>
        <span className="revision">Revision {revision}</span>
      </header>
      <p>
        Every register panel edits the same hardware state. Pop this tab onto
        another monitor and changes remain synchronized.
      </p>
      <VicRegisterControls />
      <HistoryControls />
      <p className="instance-label">Panel instance: {instanceId}</p>
    </section>
  )
}
