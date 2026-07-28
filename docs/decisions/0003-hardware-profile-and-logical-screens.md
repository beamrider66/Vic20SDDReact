# 0003: Hardware profiles and logical screen geometry

## Status

Accepted

## Context

The first domain model treated the VIC-20's common 22-by-23 display as the
maximum screen size. The editor also needs oversized logical screens for
scrolling or off-screen content. A possible future C64 target shares some
concepts with the VIC-20 but not all multicolour semantics.

## Decision

Screen columns and rows describe logical document geometry. The active hardware
profile supplies a default viewport, not a maximum document size. A separate
cell budget protects application memory and does not claim to be a hardware
constraint.

Machine-specific character, register, colour-cell, and pixel-selector rules are
owned by a `HardwareProfile`. Only the VIC-20 profile is implemented now. Native
projects store its explicit identifier, and older native schemas migrate to it.

## Consequences

- Larger screens are available immediately and resizing participates in the
  same global history as every other project mutation.
- Viewport and export adapters must explicitly map logical screens to hardware.
- Future target support can add a profile without scattering conditionals
  through generic commands and validation.
- The abstraction does not imply that C64 rendering or export is supported.

## Alternatives

Keeping 22 by 23 as a hard maximum was rejected because it conflates a default
visible arrangement with useful document geometry. Implementing a C64 target
now was rejected because it would divert effort from the staged VIC-20 port.
