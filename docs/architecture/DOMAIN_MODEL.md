# VIC domain model

Status: implemented foundation

## Project aggregate

`ProjectState` is the complete hardware-relevant saved document. It currently
contains:

- A version number and project name.
- A standard PAL or NTSC target.
- Screen columns, rows, and character height.
- Global background, border, and auxiliary register values.
- 256 character bitmaps.
- One to five screen character-RAM and colour-RAM buffers.

The standard safe profile currently limits screens to 22 columns by 23 rows.
The model supports smaller geometry and 8- or 16-row characters. Legacy files
outside that safe profile are rejected rather than silently described as valid
VIC output. A future expert profile can make additional timing and memory
assumptions explicit.

## Colour ownership

The global register ranges are:

| Register | Range | Scope |
| --- | --- | --- |
| Background | `0..15` | Whole active display |
| Border | `0..7` | Whole active display |
| Auxiliary | `0..15` | Whole active display |

Each screen colour-RAM cell is a nibble:

```text
bits 0..2  character foreground colour
bit 3      multicolour flag
```

The character bitmap contains only pixel selectors. It does not own a character
colour. In hires mode a bit chooses background or the cell foreground. In MC
mode each pair chooses Background, Border, Character, or Auxiliary.

## Invariants

`validateProject` validates the complete aggregate. Commands are applied to a
draft and the resulting aggregate must pass validation before it becomes the
session snapshot.

The initial invariants include:

- Supported format, target profile, and video standard.
- Hardware register ranges.
- Exactly 256 character slots.
- Exactly 8 or 16 bytes per character.
- Byte ranges for every character row.
- Unique screen identifiers.
- Screen buffers matching configured geometry.
- Character RAM bytes from `0..255`.
- Colour RAM nibbles from `0..15`.
- Between one and five screens.

The history exposes frozen snapshots, so UI code cannot silently mutate the
authoritative state. All changes must be expressed as project commands.

