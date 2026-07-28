# Rendering strategy

Status: initial character editor implemented

## Current renderer

The character editor uses a small semantic grid of buttons. A character contains
at most 64 hires pixels or 32 multicolour pixels per eight rows, so DOM controls
provide useful keyboard focus and accessible labels without a meaningful render
cost. Multicolour pixels are shown at their real double width.

The grid interprets bitmap bytes through the active hardware profile. Pixel
buttons store selectors only: changing Background, Border, or Auxiliary updates
their displayed colours without rewriting character data. The standalone CHAR
colour is explicitly a panel-local preview because the real value belongs to a
screen colour-RAM cell.

## Screen and bitmap surfaces

Large screen and bitmap editors will use Canvas 2D at native logical resolution,
scaled with pixelated rendering. Those surfaces have many more cells and need
dirty-region redraws, cached glyphs, and pointer-stroke batching. React will own
controls and panel composition, not individual screen pixels.

WebAssembly, WebGL, workers, and OffscreenCanvas remain profile-driven options.
They will be introduced only if repeatable representative workloads miss the
interaction budget after the Canvas 2D renderer is cached and incremental.

## Popout rule

Rendering code must derive its `window`, `document`, animation frame, and resize
observers from the panel's owning element. This keeps the same renderer valid
when FlexLayout portals the panel to another monitor.
