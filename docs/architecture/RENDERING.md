# Rendering strategy

Status: initial character and screen editors implemented

## Current renderer

The character editor uses a small semantic grid of buttons. A character contains
at most 64 hires pixels or 32 multicolour pixels per eight rows, so DOM controls
provide useful keyboard focus and accessible labels without a meaningful render
cost. Multicolour pixels are shown at their real double width.

The grid interprets bitmap bytes through the active hardware profile. Pixel
buttons store selectors only: changing Background, Border, or Auxiliary updates
their displayed colours without rewriting character data. When Screen sync has
an active focused cell, the focused bitmap and CHAR swatch use that cell's
colour. Selecting a character directly clears that context and both use neutral
grey, because CHAR colour belongs to screen colour RAM rather than bitmap data.

Every hardware-output renderer resolves the display palette saved on the project
target. A palette change therefore redraws those views consistently without
changing VIC registers, colour RAM, or character bytes.

The Character tool window also renders its 256-character browser into one
pixelated Canvas `ImageData` buffer. Browser glyphs use the project's current
global BG, Border, and Auxiliary register colours, but always use neutral grey
for CHAR. They therefore show the shared hardware-register context without
borrowing a screen cell's foreground or implying a character-level colour.
The primary Character pane can enable Sync to screen to follow and change the
singleton Screen document's active character. Additional Character panes remain
independent.

The focused bitmap is flanked by its colour/mode tools on the left and bitmap
operations on the right. Its fine grid is a transient view overlay. At narrow
tool-pane widths the operations group moves below the bitmap rather than forcing
a horizontal control scrollbar. Primary-button strokes use the selected source;
secondary-button strokes always write the BG selector, so Hires bits are cleared
and MC pairs become `00` without changing the selected tool.

The lower browser offers the Canvas grid and a semantic scrolling list as tabs.
The list compares current bytes with the built-in ROM and renders compact SVG
previews for both Original and Modified bytes, with a tight Hires/MC pair in
each column. Both interpretations are always visible; neither is presented as a
stored character attribute. Its Count column is derived from real character-RAM references across
all project screens. Selecting the current Screen selection can still derive the
compact Canvas Grid's preview modes from actual colour-RAM cells. The condensed
table supports one focused row plus legacy-style additive and continuous
multi-row selection used by bulk Rows operations. Those commands are exposed
from a compact Operations dropdown in the Character set header. Its menu is
rendered as a portal into the panel's owning document, so it consumes almost no
permanent tool-pane space and also works in popout windows.

## Screen and bitmap surfaces

The initial screen editor uses Canvas 2D at the viewport's native VIC pixel
resolution and scales it with pixelated CSS rendering. React owns controls and
panel composition, not individual screen pixels. Hires cells use their colour-RAM
foreground; multicolour cells decode the profile's two-bit pixel selectors and
render double-width pixels. The frame surrounding that visible character area
uses the singleton Border register through the same selected palette.

The same pixel-buffer pass supports the legacy diagnostic views without
duplicating the Screen UI. Colour map fills each cell from its colour-RAM CHAR
colour, while MC state draws a white inset box and cross on black only when the
profile's colour-cell multicolour bit is set. The local view choice is transient
and does not change or enter the history of project data.

Logical document geometry is separate from canvas allocation. The Screen panel
owns a local origin and viewport size, currently bounded to 4,096 visible cells,
128 columns, and 128 rows. A million-cell logical screen therefore does not
allocate or redraw a million-cell canvas. Viewport redraws are coalesced through
the animation frame belonging to the panel's current window.

Newly opened or imported geometry initially fits the complete logical screen
when it is within those bounds. Larger documents open from the top-left using
the largest safe viewport rather than silently reverting to the 22×23 VIC
default.

Screen zoom is local view state. At 1× the visible screen fits the document
width; 0.5× and 0.25× provide overview scales, while 2× through 5× expand from
that fitted width and use the document scroller. A compact `1×` button beside
the zoom stepper returns directly to the fitted 1× scale.

The current first slice redraws the bounded viewport when its project snapshot
changes. It writes one native `ImageData` buffer rather than issuing a draw call
for every VIC pixel, then commits that buffer to Canvas once per frame. Screen
pointer strokes pass a local cell-override map into that same renderer for
immediate feedback without publishing partial project mutations. Later screen
work will add dirty-cell glyph caching before performance is measured against
representative legacy projects.

Draw mode also derives a compact SVG data-URL cursor from the current character
bitmap. It uses the active Hires/MC selector interpretation and resolves CHAR,
Background, Border, and Auxiliary through the current palette. The cursor is a
transient tool view and regenerates whenever its character or colour inputs
change.

Screen selection is a panel-local inclusive rectangle rendered as a separate
responsive DOM overlay above the canvas and fine grid. It is not baked into the
pixel buffer and therefore does not redraw or mutate project data while the
pointer moves. The normalized row/column bounds are available to later copy,
fill, and bulk-operation commands. Dragging within the rectangle adds a second
move/copy preview overlay; only pointer release commits the clamped destination
to project history.

WebAssembly, WebGL, workers, and OffscreenCanvas remain profile-driven options.
They will be introduced only if repeatable representative workloads miss the
interaction budget after the Canvas 2D renderer is cached and incremental.

## Popout rule

Rendering code must derive its `window`, `document`, animation frame, and resize
observers from the panel's owning element. This keeps the same renderer valid
when FlexLayout portals the panel to another monitor.
