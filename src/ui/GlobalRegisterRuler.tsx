import type { GlobalColourRegister } from '../domain/types'
import { getHardwareProfile } from '../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'

function GlobalRegisterControl({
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
    <label title={`${label} register`}>
      <span>{label}</span>
      <span className="global-register-input">
        <span
          className="register-swatch"
          style={{ backgroundColor: colour }}
          aria-hidden="true"
        />
        <select
          aria-label={`${label} register colour`}
          value={value}
          onChange={(event) => {
            session.execute(`Set ${label} colour`, {
              type: 'register/set-colour',
              register,
              value: Number(event.currentTarget.value),
            })
          }}
        >
          {Array.from({ length: maximum + 1 }, (_, colourIndex) => (
            <option key={colourIndex} value={colourIndex}>
              {colourIndex}
            </option>
          ))}
        </select>
      </span>
    </label>
  )
}

export function GlobalRegisterRuler() {
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)

  return (
    <div className="global-register-ruler" aria-label="Global VIC colour registers">
      <strong>Global colours</strong>
      {hardware.colourRegisters.map((register) => (
        <GlobalRegisterControl
          key={register.id}
          register={register.id}
          label={register.label}
          maximum={register.range.maximum}
        />
      ))}
    </div>
  )
}
