import { z } from 'zod'
import { MAX_LOGICAL_SCREEN_CELLS } from '../../domain/types'
import type { ScreenClipboard } from './clipboard'
import { vic20ScreenCodeForKeyboardKey } from './typing'

export const SCREEN_CLIPBOARD_TYPE = 'application/x-vic20sdd-screen'

const screenClipboardSchema = z.object({
  columns: z.number().int().min(1).max(MAX_LOGICAL_SCREEN_CELLS),
  rows: z.number().int().min(1).max(MAX_LOGICAL_SCREEN_CELLS),
  cells: z.array(z.object({
    character: z.number().int().min(0).max(255),
    characterColour: z.number().int().min(0).max(7),
    multicolour: z.boolean(),
  })).max(MAX_LOGICAL_SCREEN_CELLS),
}).refine((value) => value.cells.length === value.columns * value.rows)

export function readSystemScreenClipboard(
  data: Pick<DataTransfer, 'getData'>,
): ScreenClipboard | undefined {
  const encoded = data.getData(SCREEN_CLIPBOARD_TYPE)
  if (!encoded) return undefined
  try {
    const result = screenClipboardSchema.safeParse(JSON.parse(encoded))
    return result.success ? result.data : undefined
  } catch {
    return undefined
  }
}

export function writeSystemScreenClipboard(
  data: Pick<DataTransfer, 'setData'>,
  clipboard: ScreenClipboard,
  characterBase: number,
): void {
  const keysByCharacter = new Map<number, string>()
  for (const key of '@ABCDEFGHIJKLMNOPQRSTUVWXYZ[£] !"#$%&\'()*+,-./0123456789:;<=>?') {
    const character = vic20ScreenCodeForKeyboardKey(key, characterBase)
    if (character !== undefined) keysByCharacter.set(character, key)
  }
  const lines: string[] = []
  for (let row = 0; row < clipboard.rows; row += 1) {
    lines.push(clipboard.cells
      .slice(row * clipboard.columns, (row + 1) * clipboard.columns)
      .map((cell) => keysByCharacter.get(cell.character) ?? ' ')
      .join(''))
  }
  data.setData('text/plain', lines.join('\n'))
  data.setData(SCREEN_CLIPBOARD_TYPE, JSON.stringify(clipboard))
}

export function copyScreenCellsThroughBrowser(
  ownerDocument: Document,
  clipboard: ScreenClipboard,
  characterBase: number,
): void {
  // A selected text control lets toolbar Copy raise the same native event on
  // HTTP as Ctrl+C. Some browsers report success on a canvas without copying.
  const input = ownerDocument.createElement('textarea')
  input.value = ' '
  input.readOnly = true
  input.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
  input.addEventListener('copy', (event) => {
    if (event.clipboardData === null) return
    event.preventDefault()
    writeSystemScreenClipboard(event.clipboardData, clipboard, characterBase)
  })
  ownerDocument.body.append(input)
  try {
    input.focus({ preventScroll: true })
    input.select()
    ownerDocument.execCommand('copy')
  } catch {
    // The panel still retains its local clipboard if browser copying is denied.
  } finally {
    input.remove()
  }
}
