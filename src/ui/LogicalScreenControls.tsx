import { useEffect, useState, type FormEvent } from 'react'
import { MAX_LOGICAL_SCREEN_CELLS } from '../domain/types'
import { getHardwareProfile } from '../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'

export function LogicalScreenControls() {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const [columns, setColumns] = useState(String(project.target.columns))
  const [rows, setRows] = useState(String(project.target.rows))
  const [error, setError] = useState<string | undefined>(undefined)

  useEffect(() => {
    setColumns(String(project.target.columns))
    setRows(String(project.target.rows))
    setError(undefined)
  }, [project.target.columns, project.target.rows])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextColumns = Number(columns)
    const nextRows = Number(rows)
    if (
      !Number.isInteger(nextColumns) ||
      !Number.isInteger(nextRows) ||
      nextColumns < 1 ||
      nextRows < 1 ||
      nextColumns * nextRows > MAX_LOGICAL_SCREEN_CELLS
    ) {
      setError(
        `Enter positive dimensions containing no more than ${MAX_LOGICAL_SCREEN_CELLS.toLocaleString()} cells.`,
      )
      return
    }
    setError(undefined)
    session.execute('Resize logical screens', {
      type: 'screen/resize-all',
      columns: nextColumns,
      rows: nextRows,
    })
  }

  return (
    <form className="geometry-controls" onSubmit={submit}>
      <fieldset>
        <legend>Logical screen size</legend>
        <label>
          <span>Columns</span>
          <input
            type="number"
            min="1"
            max={MAX_LOGICAL_SCREEN_CELLS}
            required
            title="Number of character cells across every project screen"
            value={columns}
            onChange={(event) => setColumns(event.currentTarget.value)}
          />
        </label>
        <span aria-hidden="true">×</span>
        <label>
          <span>Rows</span>
          <input
            type="number"
            min="1"
            max={MAX_LOGICAL_SCREEN_CELLS}
            required
            title="Number of character cells down every project screen"
            value={rows}
            onChange={(event) => setRows(event.currentTarget.value)}
          />
        </label>
        <button
          type="submit"
          title="Resize every project screen while preserving the top-left cells"
        >
          Resize
        </button>
      </fieldset>
      <p>
        {hardware.displayName} defaults to {hardware.defaultScreen.columns} ×{' '}
        {hardware.defaultScreen.rows}, but the editable document may be larger.
      </p>
      {error === undefined ? null : (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}
