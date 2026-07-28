import {
  Actions,
  DockLocation,
  TabNode,
  type IJsonRect,
  type IJsonRowNode,
  type Model,
} from 'flexlayout-react'

export interface ScreenPoint {
  readonly screenX: number
  readonly screenY: number
}

export interface BrowserWindowBounds {
  readonly screenX: number
  readonly screenY: number
  readonly outerWidth: number
  readonly outerHeight: number
}

export interface PanelSize {
  readonly width: number
  readonly height: number
}

export const FLEXLAYOUT_TAB_BUTTON_ID_PREFIX = 'flexlayout-tabbutton-'

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value))
}

export function tabIdFromDragTarget(target: EventTarget | null): string | undefined {
  const candidate = target as { closest?: (selector: string) => Element | null } | null
  const tabButton = candidate?.closest?.(
    `[id^="${FLEXLAYOUT_TAB_BUTTON_ID_PREFIX}"]`,
  )
  const id = tabButton?.id
  if (id === undefined || !id.startsWith(FLEXLAYOUT_TAB_BUTTON_ID_PREFIX)) {
    return undefined
  }
  const tabId = id.slice(FLEXLAYOUT_TAB_BUTTON_ID_PREFIX.length)
  return tabId.length === 0 ? undefined : tabId
}

export function isPointOutsideBrowserWindow(
  point: ScreenPoint,
  bounds: BrowserWindowBounds,
): boolean {
  if (bounds.outerWidth <= 0 || bounds.outerHeight <= 0) {
    return false
  }
  return point.screenX < bounds.screenX ||
    point.screenX >= bounds.screenX + bounds.outerWidth ||
    point.screenY < bounds.screenY ||
    point.screenY >= bounds.screenY + bounds.outerHeight
}

export function createTearOutRect(
  point: ScreenPoint,
  panelSize: PanelSize,
): IJsonRect {
  const width = clamp(Math.round(panelSize.width), 480, 1400)
  const height = clamp(Math.round(panelSize.height), 360, 1000)
  return {
    x: Math.round(point.screenX - Math.min(160, width / 3)),
    y: Math.round(point.screenY - 24),
    width,
    height,
  }
}

export function createTearOutLayout(tabsetId: string): IJsonRowNode {
  return {
    type: 'row',
    children: [{
      type: 'tabset',
      id: tabsetId,
      selected: 0,
      children: [],
    }],
  }
}

export function tearOutTab(
  model: Model,
  tabId: string,
  point: ScreenPoint,
  destinationTabsetId: string,
): boolean {
  const tabNode = model.getNodeById(tabId)
  if (!(tabNode instanceof TabNode) || !tabNode.isEnablePopout()) {
    return false
  }
  model.doAction(Actions.createPopout(
    createTearOutLayout(destinationTabsetId),
    createTearOutRect(point, tabNode.getRect()),
    'window',
  ))
  model.doAction(Actions.moveNode(
    tabId,
    destinationTabsetId,
    DockLocation.CENTER,
    0,
    true,
  ))
  return true
}
