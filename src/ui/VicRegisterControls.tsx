import type { GlobalColourRegister } from '../domain/types'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'
import { getHardwareProfile } from '../hardware'

function RegisterSelect({
  register,
  label,
  maximum,
}: {
  readonly register: GlobalColourRegister
  readonly label: string
  readonly maximum: number
}) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const value = project.registers[register]
  const colour = hardware.palette[project.target.videoStandard][value] ?? '#000000'

  return (
    <label>
      <span>{label}</span>
      <div className="register-select-row">
        <span className="register-swatch" style={{ backgroundColor: colour }} />
        <select
          value={value}
          onChange={(event) => {
            const nextValue = Number(event.currentTarget.value)
            session.execute(`Set ${label} colour`, {
              type: 'register/set-colour',
              register,
              value: nextValue,
            })
          }}
        >
          {Array.from({ length: maximum + 1 }, (_, colourIndex) => (
            <option key={colourIndex} value={colourIndex}>
              {colourIndex}
            </option>
          ))}
        </select>
      </div>
    </label>
  )
}

export function VicRegisterControls() {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)

  return (
    <fieldset className="register-controls">
      <legend>Shared {hardware.displayName} registers</legend>
      {hardware.colourRegisters.map((register) => (
        <RegisterSelect
          key={register.id}
          register={register.id}
          label={register.label}
          maximum={register.range.maximum}
        />
      ))}
    </fieldset>
  )
}
