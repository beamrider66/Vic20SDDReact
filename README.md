# Vic20SDD React

Vic20SDD React is a staged, maintainable port of the legacy
`C:\cbmDev\Current\Vic20SDD` editor.

The new application will preserve the useful legacy workflows while replacing
the global jQuery application with typed domain logic, React editor panels, a
shared project store, pervasive undo/redo, and rendering constrained by real
VIC-20 hardware capabilities.

## Local development

```powershell
npm.cmd install
npm.cmd run dev
```

Verification commands:

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

## QNAP deployment

Run `deploy-qnap.cmd` from Windows to create a production build with relative
asset URLs and mirror it to `\\qnap\qweb\vic20sdd`. The deployment removes
obsolete hashed assets from previous builds.

The typed domain, persistence, shared React session, and pervasive-history
foundations are implemented. Tile and tile-map functionality remains deferred
until the character, screen, bitmap, and shared-window editors are proven.

## Documentation

- [User help](docs/HELP.md)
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
