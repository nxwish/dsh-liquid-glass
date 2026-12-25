import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { GlassCard } from '../../vendor/liquid-glass'

type DockGlass = {
  card: HTMLElement
  parent: HTMLElement
  left: number
  top: number
  width: number
  height: number
}

// The inserted GlassCard is also a direct child of the goal bar; without this
// guard it is measured as another dock surface and the glass layers multiply.
const DOCK_CARD_SELECTOR = '[data-goal-bar] > div:not([data-glass-host]), [data-testid="todo-panel"]'

/**
 * Put the official GlassCard behind the goal strip and the task-breakdown
 * panel. These dock surfaces come and go independently from the composer, so
 * they have their own measurement state instead of sharing the composer's.
 */
export function DockGlassCards({ surface, tint, blur }: {
  surface: 'hybrid' | 'liquid' | 'frosted'
  tint: number
  blur: number
}) {
  const [glass, setGlass] = useState<DockGlass[]>([])
  const glassRef = useRef<DockGlass[]>([])

  useEffect(() => {
    let raf = 0
    let resizeObserver: ResizeObserver | undefined

    const measure = (): void => {
      raf = 0
      const cards = Array.from(document.querySelectorAll<HTMLElement>(DOCK_CARD_SELECTOR))
      const next: DockGlass[] = []
      for (const card of cards) {
        const rect = card.getBoundingClientRect()
        if (rect.width === 0 || rect.height === 0) continue
        const parent = card.parentElement
        if (parent === null) continue
        if (!card.hasAttribute('data-lg-glass-backed')) card.setAttribute('data-lg-glass-backed', '')
        next.push({
          card,
          parent,
          left: card.offsetLeft,
          top: card.offsetTop,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        })
      }
      setGlass(previous => {
        if (previous.length === next.length) {
          let same = true
          for (let index = 0; index < next.length; index += 1) {
            const a = previous[index]
            const b = next[index]
            if (a.card !== b.card || a.parent !== b.parent || a.left !== b.left
              || a.top !== b.top || a.width !== b.width || a.height !== b.height) {
              same = false
              break
            }
          }
          if (same) {
            glassRef.current = previous
            return previous
          }
        }
        glassRef.current = next
        return next
      })
      resizeObserver?.disconnect()
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(schedule)
        for (const card of cards) resizeObserver.observe(card)
      }
    }

    const schedule = (): void => {
      if (raf === 0) raf = requestAnimationFrame(measure)
    }

    schedule()
    const poll = window.setInterval(schedule, 400)
    window.addEventListener('resize', schedule)
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      window.clearInterval(poll)
      window.removeEventListener('resize', schedule)
      resizeObserver?.disconnect()
      for (const item of glassRef.current) item.card.removeAttribute('data-lg-glass-backed')
    }
  }, [])

  return (
    <>
      {glass.map((item, index) => createPortal((
        <GlassCard
          aria-hidden="true"
          className="lg-dock-glass"
          surface={surface}
          tintAmount="default"
          tint={tint}
          blur={blur}
          style={{
            position: 'absolute',
            left: item.left,
            top: item.top,
            width: item.width,
            height: item.height,
            zIndex: 0,
            pointerEvents: 'none',
            borderRadius: 'var(--dsw-radius-lg, 1rem)',
          }}
        />
      ), item.parent, `lg-dock-glass-${String(index)}`))}
    </>
  )
}
