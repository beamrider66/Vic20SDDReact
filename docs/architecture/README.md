# Architecture documentation

This directory will hold durable descriptions of the implemented system rather
than speculative design notes.

Implemented documents include:

- [Domain model](DOMAIN_MODEL.md) — project state, VIC registers, colour RAM,
  and invariants.
- [Command history](COMMAND_HISTORY.md) — command transactions and pervasive
  undo/redo.
- [Persistence](PERSISTENCE.md) — native/legacy formats, IndexedDB, autosave,
  and recovery.
- [Hardware profiles](HARDWARE_PROFILES.md) — machine-owned display rules and
  logical screen geometry.
- [Multi-window workspace](MULTI_WINDOW.md) — panel instances, popouts, shared
  state, and independent layout persistence.
- [Rendering strategy](RENDERING.md) — semantic character pixels and the planned
  incremental Canvas path for larger surfaces.

These files will be added or expanded alongside the corresponding implementation
so that documentation continues to describe verified behaviour.
