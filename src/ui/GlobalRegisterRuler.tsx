import type { GlobalColourRegister } from '../domain/types'
import { getHardwarePalette, getHardwareProfile } from '../hardware'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'
import { paletteColourStyle } from './colourStyles'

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
  const palette = getHardwarePalette(hardware, project.target.paletteId).colours
  const colour = palette[value] ?? '#000000'

  return (
    <label title={`${label} register`}>
      <span>{label}</span>
      <select
        className="global-colour-select"
        aria-label={`${label} register colour`}
        value={value}
        style={paletteColourStyle(colour)}
        onChange={(event) => {
          session.execute(`Set ${label} colour`, {
            type: 'register/set-colour',
            register,
            value: Number(event.currentTarget.value),
          })
        }}
      >
        {Array.from({ length: maximum + 1 }, (_, colourIndex) => {
          const optionColour = palette[colourIndex] ?? '#000000'
          return (
            <option
              key={colourIndex}
              value={colourIndex}
              style={paletteColourStyle(optionColour)}
            >
              {hardware.colourNames[colourIndex] ?? colourIndex}
            </option>
          )
        })}
      </select>
    </label>
  )
}

export function GlobalRegisterRuler() {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const hardware = getHardwareProfile(project.target.hardware)
  const selectedPalette = getHardwarePalette(hardware, project.target.paletteId)

  return (
    <div className="global-register-ruler" aria-label="Global VIC colour registers">
      <strong>Global colours</strong>
      <label className="global-palette-control">
        <span>Palette</span>
        <select
          aria-label="Project display palette"
          value={project.target.paletteId}
          title={selectedPalette.source}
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
      </label>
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
