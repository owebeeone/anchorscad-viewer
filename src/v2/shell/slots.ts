import type { ComponentType } from 'react'
import { defineGrip } from '@grythjs/plugin-api'
import type { AtomTapHandle } from '@owebeeone/grip-react'

// Optional development contributions, scoped to this page.
export const STATUS = defineGrip<ComponentType | null>('AnchorSCAD.Debug.Status', null)
export const ASSISTANCE = defineGrip<ComponentType | null>('AnchorSCAD.Debug.Assistance', null)

// Each Gryth tab provides its own pair. No counter survives tab disposal.
export const COUNT = defineGrip<number>('AnchorSCAD.TestView.Count', 0)
export const COUNT_TAP = defineGrip<AtomTapHandle<number>>('AnchorSCAD.TestView.Count.Tap')
