import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { GlassCard } from '../../vendor/liquid-glass'

/**
 * Fit an official GlassCard behind Harness' floating right-hand session
 * panel. The panel keeps ownership of its scroll area, collapse controls and
 * drag-to-reorder sections; only its opaque surface is made transparent.
 */
export function SessionPanelGlassCard({ surface, tint, blur }: {
  surface: 'hybrid' | 'liquid' | 'frosted'
  tint: number
  blur: number
}) {
  const [glass, setGlass] = useState<{
    overlay: HTMLElement
    left: number
    top: number
    width: number
    height: number
  } | null>(null)

  useEffect(() => {
    let raf = 0
    let resizeObserver: ResizeObserver | undefined

    const measure = (): void => {
      raf = 0
      const panel = document.querySelector<HTMLElement>('[data-session-panel]')
      if (panel === null) {
        setGlass(null)
        return
      }
      const overlay = panel.parentElement
      if (overlay === null) {
        setGlass(null)
        return
      }

      // The panel's own 160ms slide/fade is driven by a transform. Let its
      // lightweight CSS surface carry that frame; the GlassCard takes over
      // the moment the panel has settled.
      const moving = panel.dataset.sessionPanelMotion !== undefined
      if (moving) panel.removeAttribute('data-lg-glass-backed')
      else if (!panel.hasAttribute('data-lg-glass-backed')) panel.setAttribute('data-lg-glass-backed', '')

      if (moving) {
        setGlass(null)
        return
      }
      const rect = panel.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        setGlass(null)
        return
      }
      const next = {
        overlay,
        left: Math.round(rect.left),
        top: Math.round(rect.top),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      }
      setGlass(previous => previous !== null
        && previous.overlay === next.overlay
        && previous.left === next.left
        && previous.top === next.top
        && previous.width === next.width
        && previous.height === next.height
        ? previous
        : next)
      resizeObserver?.disconnect()
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(schedule)
        resizeObserver.observe(panel)
      }
    }

    const schedule = (): void => {
      if (raf === 0) raf = requestAnimationFrame(measure)
    }

    schedule()
    window.addEventListener('resize', schedule)
    const portals = new MutationObserver(schedule)
    portals.observe(document.body, { childList: true })
    const onClick = (): void => schedule()
    document.addEventListener('click', onClick, true)
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      resizeObserver?.disconnect()
      document.removeEventListener('click', onClick, true)
      portals.disconnect()
      window.removeEventListener('resize', schedule)
      document.querySelector<HTMLElement>('[data-session-panel]')?.removeAttribute('data-lg-glass-backed')
    }
  }, [])

  if (glass === null) return null
  return createPortal((
    <GlassCard
      aria-hidden="true"
      className="lg-session-panel-glass"
      surface={surface}
      tintAmount="default"
      tint={tint}
      blur={blur}
      style={{
        position: 'fixed',
        left: glass.left,
        top: glass.top,
        width: glass.width,
        height: glass.height,
        zIndex: 29,
        pointerEvents: 'none',
      }}
    />
  ), glass.overlay)
}
