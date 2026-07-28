# 0005: Document and tool-window workspace

## Status

Accepted; amended by ADR 0006

## Context

The legacy application kept its screen, character editor, palette, and operations
spatially close, but the first React shell made every concern feel like an
unrelated tab. Combining them into one monolithic panel would recover proximity
at the cost of independent resizing and multi-monitor placement.

## Decision

Follow the Visual Studio document/tool-window model. Screen Editors are document
views in the central region. Character, Project, and VIC-register views are
independently dockable tool windows. FlexLayout splitters, docking, and popouts
remain the composition mechanism; editor React components are not nested inside
one composite screen component.

Share active character and paint attributes as transient editor-tool state above
the layout. Continue to keep hardware data in `ProjectSession` and view geometry
inside individual panel instances.

## Consequences

- Screen and Character panes can be resized independently or placed on separate
  monitors.
- The two panes coordinate without duplicating saved project state.
- Tool choices do not clutter native files or hardware undo history.
- The initial design permitted multiple document views; ADR 0006 later made the
  Screen document singular after workflow evaluation.
- The default layout is optimized for the common workflow without becoming a
  fixed layout.

## Alternatives

A monolithic Screen workbench was rejected because its internal panes could not
participate naturally in application-level docking and popouts. Completely
isolated panels were rejected because selecting a character in one pane must be
usable immediately by screen drawing in another.
