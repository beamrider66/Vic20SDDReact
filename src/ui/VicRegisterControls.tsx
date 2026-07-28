import type { GlobalColourRegister } from '../domain/types'
import {
  useProjectSession,
  useProjectSessionSnapshot,
} from '../state/ProjectSessionContext'

const REGISTER_LABELS: Readonly<Record<GlobalColourRegister, string>> = {
  background: 'Background',
  border: 'Border',
  auxiliary: 'Auxiliary',
}

function RegisterSelect({ register }: { readonly register: GlobalColourRegister }) {
  const session = useProjectSession()
  const { project } = useProjectSessionSnapshot()
  const maximum = register === 'border' ? 7 : 15
  const value = project.registers[register]

  return (
    <label>
      <span>{REGISTER_LABELS[register]}</span>
      <select
        value={value}
        onChange={(event) => {
          const nextValue = Number(event.currentTarget.value)
          session.execute(`Set ${REGISTER_LABELS[register]} colour`, {
            type: 'register/set-colour',
            register,
            value: nextValue,
          })
        }}
      >
        {Array.from({ length: maximum + 1 }, (_, colour) => (
          <option key={colour} value={colour}>
            {colour}
          </option>
        ))}
      </select>
    </label>
  )
}

export function VicRegisterControls() {
  return (
    <fieldset className="register-controls">
      <legend>Shared VIC registers</legend>
      <RegisterSelect register="background" />
      <RegisterSelect register="border" />
      <RegisterSelect register="auxiliary" />
    </fieldset>
  )
}
