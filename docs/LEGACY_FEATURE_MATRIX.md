# Legacy feature matrix

This is the Stage 0 inventory of the application in
`C:\cbmDev\Current\Vic20SDD`. It distinguishes behaviour that must shape the
new architecture from features that can be migrated later.

## Application structure

The legacy application is a single 593-line HTML document with 24 first-party
JavaScript files (approximately 8,700 lines), plus vendored jQuery, jQuery UI,
RequireJS, Golden Layout 1.x, and RGBQuant code.

Shared application state is held in global variables. Editor refreshes are
coordinated through jQuery document events and deferred timer callbacks.

## Feature status

| Area | Legacy implementation | Migration disposition |
| --- | --- | --- |
| Character data | 256 programmable character slots, 8×8 or 8×16 rows | Stage 1 domain; Stage 3 UI |
| Character editing | Pixel draw, clear, copy/paste, invert, flip, rotate, shift, revert, bulk row operations, and smart reference swaps | Stage 3; focused and bulk operations ported |
| Character attributes | Intended per-cell colour and MC mode are stored on character objects for previews | Replace with transient focused-editor tools and neutral per-row browser preview modes; hardware result remains in colour RAM |
| Screens | Up to five character and colour buffers | Stage 1 domain; Stage 3 UI |
| Screen editing | Draw/select modes, keyboard entry, fill, copy/paste and selection manipulation | Stage 3; inclusive rectangle selection, clipboard/drop operations, continuous constrained drawing, and VIC-mapped keyboard entry ported |
| VIC colours | Global BG, Border and AUX controls plus per-cell CHAR/MC values and selectable display palettes | Stage 1 hardware model; singleton global controls, compact local selectors, and a saved VICE palette choice |
| Bitmap editor | Selection, pixel edits, transforms and image conversion | Stage 4; live Screen-range panel, pixel selection/drawing, clipboard, revert, and transforms ported; image conversion remains |
| Image conversion | RGB quantisation and several dithering kernels | Stage 4, profiled separately |
| Import/export | Assembler-like `.byte` format, decimal/hex/binary values, optional RLE | Compatibility adapters and Project-menu import/export implemented; broader export UI options remain Stage 5 |
| Autosave | Serialized legacy export in local storage | Replace with versioned IndexedDB snapshots |
| Layout | Golden Layout docked panels; popout icon disabled | Replace with FlexLayout and tested popouts in Stage 2 |
| Undo/redo | Hand-written action objects cover selected screen mutations | Replace with mandatory project commands and one global patch history |
| Tiles | Tile editor, tile palette and character dependencies | Stage 6; focused-tile character grid, tile palette, add/remove tile, and hires/multicolour preview ported. "Edit as Bitmap" (opening the focused tile in the live Bitmap editor) is excluded — the Bitmap editor is bound to a screen range, not tile character data, so it would need a new tile-scoped binding |
| Tile maps | Map selection, fill, copy/paste and geometry | Stage 6; map selection, fill, copy/paste, geometry, bounded viewport, and batched paint strokes ported |
| MINIGRAFIK integration (labelled MiniPaint in the original) | Fixed-geometry setup and PRG import/export helpers | Fixed 20 × 12, 8 × 16 setup and validated PRG import/export restored |

## Legacy text format observed

Recognised settings include:

```text
;background-colour=<0..15>
;border-colour=<0..7>
;aux-colour=<0..15>
;rle-encoded=true
;char-height=<8|16>
;row-count=<number>
;col-count=<number>
```

Data is introduced by comment markers and read from any line containing
`.byte`:

```text
;char data
;screen data0       (also the unsuffixed form)
;colour data0       (also the unsuffixed form)
;ambientCharData
;tiles
;tile Layout
```

Numbers may be decimal, `$`-prefixed hexadecimal, `0x`-prefixed hexadecimal,
or `%`-prefixed binary.

The decimal reader also accepts `-1..-256`, produced when the old JavaScript
bitwise inverter exported signed values, and restores the corresponding byte.
Omitted trailing characters retain their VIC ROM definitions. Colour values
outside the four-bit hardware range are reduced to their hardware low nibble and
reported in the developer console.

Screen and colour data may use the legacy byte RLE scheme:

- Values `128..255` encode a single literal `value - 128`.
- Values `1..127` encode a repeat count and consume the following byte as the
  repeated value.

The initial parser deliberately warns and skips ambient character preview
attributes and tile sections. Neither can leak into character or screen data.

## Known issues not to reproduce

- Hardware values and view/tool preferences are mixed in globals.
- Character preview attributes can be mistaken for character bitmap data.
- Undo coverage depends on individual handlers remembering to construct an
  action.
- Global selectors are difficult to reach from popped-out editors.
- UI controls are queried from inside drawing functions.
- Redraws cascade through overlapping direct calls and document events.
- Multiple drawing loops render individual pixel rectangles and grid strokes.
- Several range checks contain inconsistent boundary handling.
- The legacy RLE reader carries cross-line state through mutable globals.
- Layout restoration moves existing DOM nodes instead of mounting independent,
  instance-safe editor components.

## Stage 0 fixtures

`tests/fixtures/legacy/minimal-project.txt` is the first durable compatibility
fixture. It covers settings, hexadecimal character bytes, screen character RAM,
colour RAM, and MC colour-cell values. Additional real-world fixtures will be
reduced from the legacy examples as each importer feature becomes supported.
