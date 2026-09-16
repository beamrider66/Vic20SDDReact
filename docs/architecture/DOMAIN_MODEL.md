# VIC domain model

Status: implemented foundation

## Project aggregate

`ProjectState` is the complete hardware-relevant saved document. It currently
contains:

- A version number and project name.
- An explicit hardware profile, PAL or NTSC video standard, and display palette.
- Screen columns, rows, and character height.
- Global background, border, and auxiliary register values.
- Project-level background-character and keyboard-character-base settings.
- 256 character bitmaps.
- One to five screen character-RAM and colour-RAM buffers. VIC-20 New and
  legacy-import workflows populate all five traditional editor slots; the
  versioned native model still validates older projects containing fewer slots.

The VIC-20 profile defaults to a 22-column by 23-row visible viewport, but this
is not a document-size limit. Logical screens may be larger or smaller so that
scrolling worlds and oversized working areas can be represented. The current
application safety bound is 1,048,576 cells per screen; it prevents accidental
memory exhaustion and is not described as a VIC hardware limit.

## Hardware profile boundary

Machine-owned rules live in `HardwareProfile`, including character dimensions
and count, display palettes and names, colour-register ranges, colour-RAM masks,
and multicolour pixel selectors. The only implemented profile is VIC-20. Project files record its
explicit `vic20` identifier, allowing another profile to be added later without
making the current domain pretend to support it.

Screen geometry remains part of the logical project target. Rendering and
export adapters are responsible for selecting a hardware viewport or memory
layout from that logical data.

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

- Supported format, hardware profile, video standard, and palette.
- Positive logical screen dimensions within the application cell budget.
- Hardware register ranges.
- Exactly 256 character slots.
- Exactly 8 or 16 bytes per character.
- Byte ranges for every character row.
- Unique screen identifiers.
- Screen buffers matching configured geometry.
- Character RAM bytes from `0..255`.
- A keyboard character base from `0..255`; translated characters beyond 255
  are ignored.
- Colour RAM nibbles from `0..15`.
- Between one and five screens.

The history exposes frozen snapshots, so UI code cannot silently mutate the
authoritative state. All changes must be expressed as project commands.
