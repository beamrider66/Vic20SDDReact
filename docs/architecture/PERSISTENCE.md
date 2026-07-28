# Persistence and file formats

Status: implemented foundation

## Native project files

The native JSON envelope contains:

```text
fileType:      vic20-sdd-project
schemaVersion: 1
project:       complete ProjectState
```

Zod validates the file structure, after which the VIC domain validator checks
hardware invariants. Files that pass structural validation but contain invalid
registers, buffers, or geometry are rejected.

The loader includes an explicit migration boundary. It currently migrates the
pre-release schema 0 envelope, which used the same project payload but omitted
the `fileType` discriminator. Future schema upgrades must add a migration rather
than weakening current validation.

## Legacy files

The legacy assembler-like exporter supports:

- Decimal bytes.
- `$`-prefixed hexadecimal bytes.
- `0x`-prefixed hexadecimal bytes.
- `%`-prefixed binary bytes.
- Optional legacy RLE for screen and colour RAM.
- Multiple screens.
- 8- and 16-row character data.

Round-trip tests compare hardware state rather than native-only project names
and screen identifiers, which the legacy format cannot represent.

Tiles and ambient preview attributes remain explicit deferred warnings. They
are never misinterpreted as character or screen bytes.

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
