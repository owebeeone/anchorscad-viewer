import type { ArcballControls } from 'three-stdlib'

// three-stdlib registers its drag listeners on the window that imported the
// module. It has no public event-target option. Keep that dependency on its
// bound handlers here, and transfer only this control's active gesture.
export function followCanvas(canvas: HTMLCanvasElement, controls: ArcballControls) {
  const move = controls['onPointerMove'] as (event:PointerEvent)=>void
  const up = controls['onPointerUp'] as (event:PointerEvent)=>void
  const cancel = controls['onPointerCancel'] as ()=>void
  const pointers = new Set<number>()
  let owner:Window | undefined
  function release() {
    owner?.removeEventListener('pointermove',drag)
    owner?.removeEventListener('pointerup',end)
    owner?.removeEventListener('blur',abort)
    owner?.removeEventListener('pagehide',abort)
    owner = undefined
    pointers.clear()
  }
  function abort() {
    if (owner) { cancel(); release() }
  }
  function drag(event:PointerEvent) {
    if (pointers.has(event.pointerId)) { move(event) }
  }
  function end(event:PointerEvent) {
    if (!pointers.delete(event.pointerId)) { return }
    up(event)
    if (!pointers.size) { release() }
  }
  function begin(event:PointerEvent) {
    const view = canvas.ownerDocument.defaultView
    if (!view || view === window) { return }
    // This listener runs after Arcball's pointerdown on the same canvas.
    window.removeEventListener('pointermove',move)
    window.removeEventListener('pointerup',up)
    if (owner && owner !== view) { abort() }
    owner = view
    pointers.add(event.pointerId)
    view.addEventListener('pointermove',drag)
    view.addEventListener('pointerup',end)
    view.addEventListener('blur',abort)
    view.addEventListener('pagehide',abort)
  }
  canvas.addEventListener('pointerdown',begin)
  canvas.addEventListener('pointercancel',abort)
  return () => {
    abort()
    canvas.removeEventListener('pointerdown',begin)
    canvas.removeEventListener('pointercancel',abort)
  }
}
