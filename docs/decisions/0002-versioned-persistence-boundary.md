# 0002: Versioned persistence boundary

## Status

Accepted

## Context

Autosave, native files, and future migrations must not allow malformed JSON or
hardware-invalid values to bypass the domain model. The legacy format also
cannot preserve native-only metadata such as stable screen identifiers.

## Decision

Use a discriminated, versioned native JSON envelope validated with Zod and then
with the VIC hardware validator. Store that same envelope in IndexedDB. Keep the
legacy assembler-like format as a separate compatibility adapter with semantic
round-trip tests.

## Consequences

- Autosave recovery and native file open use the same validation path.
- Schema upgrades require explicit migrations.
- Corrupt or future-version files fail at a defined boundary.
- Native metadata round-trips without forcing it into the legacy format.
- Legacy tile data remains deferred but is reported rather than silently lost.

## Alternatives considered

- Storing raw state objects in IndexedDB would bypass migrations and validation.
- Treating legacy text as the native format cannot preserve stable identifiers
  or evolve safely.
- Ad-hoc JSON property checks provide poorer diagnostics and are harder to keep
  aligned with the project model.
