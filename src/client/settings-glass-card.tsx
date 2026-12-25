import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { GlassCard } from '../../vendor/liquid-glass'

/**
 * Put the official GlassCard behind Harness' settings dialog. The settings
 * component keeps its own grid, scroll areas and controls; only its opaque
 * surface is made transparent so the actual glass component shows through.
 */
export function SettingsGlassCard({ surface, tint, blur }: {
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
      const panel = document.querySelector<HTMLElement>('[data-shortcut-modal="settings"]')
      const overlay = panel?.parentElement
      if (panel === null || panel === undefined || overlay === null || overlay === undefined) {
        setGlass(null)
        return
      }
      if (!panel.hasAttribute('data-lg-glass-backed')) panel.setAttribute('data-lg-glass-backed', '')
      const rect = panel.getBoundingClientRect()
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
    const portals = new MutationObserver(schedule)
    portals.observe(document.body, { childList: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      portals.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('resize', schedule)
      const panel = document.querySelector<HTMLElement>('[data-shortcut-modal="settings"]')
      panel?.removeAttribute('data-lg-glass-backed')
    }
  }, [])

  if (glass === null) return null
  return createPortal((
    <GlassCard
      aria-hidden="true"
      className="lg-settings-glass"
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
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  ), glass.overlay)
}
