import { defineGrip } from '@grythjs/plugin-api'
import {
  BaseTap, createAtomValueTap, type Grip, type Grok, type GripContext, type AtomTapHandle,
} from '@owebeeone/grip-react'
import { GALLERY } from '../gallery'
import { layoutKey, readStoredLayout } from '@grythjs/desktop'
import { entry, showOnStartup } from '../stores'

// One page owns one modal. Only startup preference is durable.
type Panel = 'welcome' | 'about' | 'menu' | null
export const PANEL = defineGrip<Panel>('AnchorSCAD.Panel')
export const PANEL_TAP = defineGrip<AtomTapHandle<Panel>>('AnchorSCAD.Panel.Tap')
export const STARTUP = defineGrip<boolean>('AnchorSCAD.Startup')
export const STARTUP_TAP = defineGrip<AtomTapHandle<boolean>>('AnchorSCAD.Startup.Tap')
export const FULL_SCREEN = defineGrip<boolean>('AnchorSCAD.FullScreen')
export const FOCUS_TAB = defineGrip<(id?: string) => void>('AnchorSCAD.FocusTab')
export const HOLD_DESKTOP = defineGrip<(event:PointerEvent, show:()=>void)=>void>('AnchorSCAD.HoldDesktop')
export const TOGGLE_SCREEN = defineGrip<() => void>('AnchorSCAD.ToggleScreen')
export const ARRANGE = defineGrip<boolean>('AnchorSCAD.Arrange')
export const ARRANGE_TAP = defineGrip<AtomTapHandle<boolean>>('AnchorSCAD.Arrange.Tap')

class ShellLifetime extends BaseTap {
  private timer?: ReturnType<typeof setTimeout>
  private cancelHold?: () => void
  private readonly holdDesktop = (start:PointerEvent, show:()=>void) => {
    this.cancelHold?.()
    if (!start.isPrimary || start.pointerType === 'mouse' || start.button !== 0) { return }
    const target = start.target
    const move = (event:PointerEvent) => {
      if (Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)>10) { cancel() }
    }
    const cancel = () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove',move,true)
      window.removeEventListener('pointerup',cancel,true)
      window.removeEventListener('pointercancel',cancel,true)
      window.removeEventListener('blur',cancel)
      this.cancelHold = undefined
    }
    const timer = setTimeout(() => {
      cancel()
      if (target instanceof Element && target.closest('#anchor-menu[open]')) { show() }
    }, 500)
    this.cancelHold = cancel
    window.addEventListener('pointermove',move,true)
    window.addEventListener('pointerup',cancel,true)
    window.addEventListener('pointercancel',cancel,true)
    window.addEventListener('blur',cancel)
  }
  private frame = 0
  private readonly focus = (id?: string) => {
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame(() => {
      const tab = id ? document.getElementById('responsive-tab-' + id)
        : document.querySelector<HTMLElement>('.responsive-group.focused [aria-selected="true"]')
          ?? document.querySelector<HTMLElement>('.responsive-tabs [aria-selected="true"]')
      const target = tab ?? document.getElementById('anchor-open')
      target?.focus()
    })
  }
  private inPage = false
  private readonly toggle = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else if (this.inPage) {
      this.inPage = false
    } else {
      try {
        await document.documentElement.requestFullscreen({navigationUI:'hide'})
      } catch {
        this.inPage = true
      }
    }
    this.sync()
    if (!this.inPage && !document.fullscreenElement) { this.focus('menu') }
  }
  private readonly sync = () => this.publish(new Map<Grip<unknown>, unknown>([
    [FULL_SCREEN, this.inPage || !!document.fullscreenElement], [TOGGLE_SCREEN, this.toggle], [FOCUS_TAB, this.focus], [HOLD_DESKTOP, this.holdDesktop],
  ]))

  constructor(private readonly panel: AtomTapHandle<Panel>) {
    super({ provides: [HOLD_DESKTOP, FOCUS_TAB, TOGGLE_SCREEN, FULL_SCREEN], homeParamGrips: [PANEL, GALLERY] })
  }

  onAttach(home: GripContext) {
    super.onAttach(home)
    document.addEventListener('fullscreenchange', this.sync)
    const params = this.getParamsContext()
    if (params) {
      for (const key of [PANEL, GALLERY] as Grip<unknown>[]) {
        params.getOrCreateConsumer(key)
        params.getGrok().resolver.addConsumer(params, key)
      }
    }
  }

  onDetach() {
    this.cancelHold?.()
    clearTimeout(this.timer)
    cancelAnimationFrame(this.frame)
    document.removeEventListener('fullscreenchange', this.sync)
    super.onDetach()
  }

  produce() {
    this.sync()
    this.produceOnParams()
  }

  produceOnParams() {
    const gallery = this.paramDrips.get(GALLERY)?.get() as {loading: boolean, error?: string} | undefined
    if (this.panel.get() !== 'welcome' || !gallery || gallery.loading || gallery.error) {
      clearTimeout(this.timer)
      this.timer = undefined
      if (gallery?.error && this.panel.get() === 'welcome') { this.panel.set(null) }
    } else if (this.timer === undefined) {
      this.timer = setTimeout(() => {
        if (this.panel.get() === 'welcome') { this.panel.set(null) }
      }, 6000)
    }
  }

  produceOnDestParams() {}
}

export function registerShell(grok: Grok) {
  let fresh = true
  try {
    fresh = readStoredLayout(localStorage, layoutKey(entry)) === null
  } catch { /* Browser storage may be disabled. */ }
  grok.registerTap(createAtomValueTap(ARRANGE, { initial: fresh, handleGrip: ARRANGE_TAP }))
  const startup = showOnStartup()
  const panel = createAtomValueTap(PANEL, { initial: startup ? 'welcome' as const : null, handleGrip: PANEL_TAP })
  grok.registerTap(panel)
  grok.registerTap(createAtomValueTap(STARTUP, { initial: startup, handleGrip: STARTUP_TAP }))
  grok.registerTap(new ShellLifetime(panel))
}
