# Vic20SDD React

Vic20SDD React is a staged, maintainable port of the legacy
`C:\cbmDev\Current\Vic20SDD` editor.

The new application will preserve the useful legacy workflows while replacing
the global jQuery application with typed domain logic, React editor panels, a
shared project store, pervasive undo/redo, and rendering constrained by real
VIC-20 hardware capabilities.

## Project status

The project is currently in the planning and behavioural-baseline stage. Tile
and tile-map functionality is intentionally deferred until the character,
screen, bitmap, shared-window, and hardware-validation foundations are proven.

## Documentation

- [Migration plan](docs/MIGRATION_PLAN.md)
- [Current migration status](docs/STATUS.md)
- [Legacy feature matrix](docs/LEGACY_FEATURE_MATRIX.md)
- [Architecture documentation](docs/architecture/README.md)
- [Architecture decisions](docs/decisions/README.md)

## Source project

The legacy project remains the behavioural reference and is not modified by
this port:

```text
C:\cbmDev\Current\Vic20SDD
```
