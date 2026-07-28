# Hardware profiles and logical screens

Status: implemented foundation

## Purpose

`HardwareProfile` is the boundary between reusable editor behaviour and rules
owned by a particular video system. The project and command layers ask the
active profile for character dimensions and count, register ranges, colour-RAM
masks, and multicolour pixel selectors.

Only the VIC-20 profile is implemented. This abstraction is deliberately small:
it removes VIC-20 constants from generic command and validation paths without
spending migration time on an unrequested second target.

## VIC-20 profile

The profile currently defines:

- A default visible screen of 22 columns by 23 rows.
- Six project-selectable sixteen-colour display palettes: VICE Mike PAL, Mike
  NTSC, Colodore, VICE, and PALette 6561-101_v1, plus the legacy editor's
  Original palette.
- VICE's canonical VIC-20 colour names shared by every colour control.
- 256 characters, eight pixels wide, with 8- and 16-row heights.
- Background and Auxiliary register values from 0 through 15.
- Border and per-cell character colours from 0 through 7.
- Colour-RAM bit 3 as the per-cell multicolour designation.
- VIC-20 two-bit multicolour selector meanings.
- Blue as the initial per-cell foreground and focused drawing colour.
- The complete 2,048-byte upper-case/graphics character ROM used by the legacy
  editor, including its inverse character half.

## New-project templates

New standard VIC-20 documents copy the ROM bytes into their editable character
set, create the five traditional screen slots, initialize screen colour RAM to
VIC blue, and place a short starter message on the first screen. Added screens
and cells introduced by resizing use the same profile-owned foreground. The ROM
is a template, not a separate rendering
source: editing a character changes every screen cell that refers to that
character, as it would on the machine.

Explicitly sized programmatic projects keep blank screens unless a welcome
template is requested. Legacy import starts from ROM characters and five blank
screen slots before copying the sections present in the old file. Native saved
projects already contain their complete character and screen data and are
therefore unaffected.

New PAL projects select Mike (PAL), while new NTSC projects select Mike (NTSC).
The palette controls display colour only; they do not relax register or
colour-RAM constraints and therefore cannot make a project invalid for real
hardware.

## Logical geometry

The project screen is a logical document rather than a claim that every cell is
visible at once. It can be resized above or below the profile's default
viewport, and resize commands remain part of global undo and redo. The current
per-screen cell budget is an application memory guard, not a hardware register
range.

Renderers may show a viewport into a larger screen. Exporters must explicitly
map the requested region and memory placement to the selected hardware instead
of assuming that logical document dimensions are display-register values.

## Future targets

A C64 profile can be added behind the same boundary later. Although both
machines use colour-RAM bit 3 in multicolour character mode, the C64 also has a
global multicolour enable and assigns different colour sources to the two-bit
pixel selectors. Those rules must be expressed by a real C64 profile and its
validation tests; they are not approximated in the current VIC-20 profile.
