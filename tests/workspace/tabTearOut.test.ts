import { describe, expect, it } from 'vitest'
import { Model, TabNode } from 'flexlayout-react'
import { DEFAULT_WORKSPACE_LAYOUT } from '../../src/workspace/layoutPersistence'
import {
  createTearOutLayout,
  createTearOutRect,
  isPointOutsideBrowserWindow,
  tearOutTab,
} from '../../src/workspace/tabTearOut'

const browser = {
  screenX: 100,
  screenY: 50,
  outerWidth: 1200,
  outerHeight: 800,
}

describe('tab tear-out', () => {
  it('distinguishes the current browser from another monitor', () => {
    expect(isPointOutsideBrowserWindow(
      { screenX: 500, screenY: 400 },
      browser,
    )).toBe(false)
    expect(isPointOutsideBrowserWindow(
      { screenX: 1500, screenY: 400 },
      browser,
    )).toBe(true)
    expect(isPointOutsideBrowserWindow(
      { screenX: -800, screenY: 400 },
      browser,
    )).toBe(true)
  })

  it('places a sensibly bounded window near the release point', () => {
    expect(createTearOutRect(
      { screenX: 1700, screenY: 200 },
      { width: 320, height: 1200 },
    )).toEqual({
      x: 1540,
      y: 176,
      width: 480,
      height: 1000,
    })
  })

  it('creates an empty destination tabset for the existing tab', () => {
    expect(createTearOutLayout('tearout-test')).toEqual({
      type: 'row',
      children: [{
        type: 'tabset',
        id: 'tearout-test',
        selected: 0,
        children: [],
      }],
    })
  })

  it('moves the existing tab into a window sublayout without cloning it', () => {
    const model = Model.fromJson(DEFAULT_WORKSPACE_LAYOUT)

    expect(tearOutTab(
      model,
      'character-primary',
      { screenX: 1600, screenY: 300 },
      'tearout-character',
    )).toBe(true)

    const character = model.getNodeById('character-primary')
    expect(character).toBeInstanceOf(TabNode)
    expect(character?.getLayoutId()).not.toBe(Model.MAIN_LAYOUT_ID)
    expect(model.getNodeById('tearout-character')?.getChildren())
      .toContain(character)
  })
})
