# Persistence and file formats

Status: implemented foundation

## Native project files

The native JSON envelope contains:

```text
fileType:      vic20-sdd-project
schemaVersion: 6
project:       complete ProjectState
```

Zod validates the file structure, after which the VIC domain validator checks
hardware invariants. Files that pass structural validation but contain invalid
registers, buffers, or geometry are rejected.

The loader includes an explicit migration boundary. Schema 0 omitted the
`fileType` discriminator. Schemas 0 and 1 also treated the VIC-20 target as
implicit; schema 2 stores `target.hardware: "vic20"`. Each older form is migrated
in order before current validation. Schema 3 stores `target.paletteId`; schema 2
PAL and NTSC projects migrate to the matching Mike palette. Schema 4 stores the
project-level `backgroundCharacter`; older projects migrate to VIC space (32).
Schema 5 adds tile data, and schema 6 adds the project-level
`keyboardCharacterBase`; older projects migrate to base 0.
Future upgrades must add a migration rather than weakening current validation.

The top Project menu exposes this native boundary directly. Native Save downloads a
`.vic20sdd.json` file to the browser's configured download destination. Load
parses, migrates, and hardware-validates a selected file before resetting the
shared document. New creates the standard ROM-based template as `Untitled`.
The singleton Project pane edits the name used for the download; Save asks for
a name only while it remains Untitled.

## Legacy files

The legacy assembler-like exporter supports:

- Decimal bytes.
- `$`-prefixed hexadecimal bytes.
- `0x`-prefixed hexadecimal bytes.
- `%`-prefixed binary bytes.
- Optional legacy RLE for screen and colour RAM.
- Multiple screens.
- 8- and 16-row character data.
- The project background character through the compatible
  `;background-character=N` setting extension.
- The keyboard character base through the compatible
  `;keyboard-character-base=N` setting extension.

The Project menu exposes this adapter separately as `Import legacy...` and
`Export legacy...`; native Load/Save remain unambiguous. Import accepts `.txt`
or `.asm`, names the project from the selected file, validates the translated
hardware state, and resets shared history after the same dirty-project warning
as native Load. Export downloads code-friendly `$NN` `.byte` source without RLE
by default. It does not mark the native project clean because legacy text omits
the project name, palette, stable screen identifiers, and other native metadata.

Real files produced by the old editor require two compatibility repairs. Bitmap
rows written as signed JavaScript bitwise results (`-1..-256`) are converted to
their low eight bits. Characters omitted after the highest modified index retain
their VIC ROM definitions. Old colour bytes outside `0..15` are reduced to the
hardware colour-RAM low nibble without interrupting the import. Compatibility
warnings are written to the importing window's developer console rather than
shown as blocking browser alerts; parse errors still block the import.

The old editor always had five screen slots but omitted unused screens from its
text export. Import therefore restores Screens 1–5 and applies each numbered
section to its original slot without collapsing gaps. Export likewise skips
screens containing only the project's background character so generated source
remains compact. Files without the extension retain character 32 as the default.

Round-trip tests compare hardware state rather than native-only project names
and screen identifiers, which the legacy format cannot represent.

Tiles and ambient preview attributes remain explicit deferred warnings. They
are never misinterpreted as character or screen bytes.

MINIPAINT import/export is intentionally not carried forward.

## Browser repository

`ProjectRepository` separates storage from the editor and exposes load, save,
and remove operations. Implementations currently include:

- `IndexedDbProjectRepository` for browser persistence.
- `MemoryProjectRepository` for deterministic tests and temporary sessions.

IndexedDB stores the validated native envelope, not mutable state objects.
Loading therefore passes through the same schema, migration, and hardware
validation boundary as a user-opened native file.

## Autosave

`ProjectAutosave` subscribes to the one global `ProjectHistory`. Execute, undo,
and redo all schedule a debounced save. Several changes inside the debounce
window produce one write containing the latest frozen snapshot.

The service supports explicit flush, recovery, disposal, and an error callback.
A failed write is reported but does not poison the promise chain; a later change
can retry persistence.

The repository and autosave service are implemented and tested foundations but
are not yet attached to the live SharedWorker session. Native Project-menu
Save/Load is therefore the current durable document workflow; only workspace
layout is restored automatically by the shell.
