# Architecture documentation

This directory will hold durable descriptions of the implemented system rather
than speculative design notes.

Expected documents include:

- `DOMAIN_MODEL.md` — project state, VIC registers, colour RAM, and invariants.
- `COMMAND_HISTORY.md` — command transactions and pervasive undo/redo.
- `MULTI_WINDOW.md` — panel instances, popouts, shared state, and lifecycle.
- `RENDERING.md` — Canvas render pipeline, caching, overlays, and profiling.
- `PERSISTENCE.md` — project formats, migrations, autosave, and recovery.

These files will be added or expanded alongside the corresponding implementation
so that documentation continues to describe verified behaviour.

