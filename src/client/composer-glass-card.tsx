import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { GlassCard } from '../../vendor/liquid-glass'

type ComposerGlass = {
  card: HTMLElement
  parent: HTMLElement
  left: number
  top: number
  width: number
  height: number
}

/**
 * Put an official GlassCard behind Harness' real composer card. The text editor
 * and its state stay Harness-owned; the card's own fill/shadow becomes
 * transparent while the glass component is behind it.
 */
export function ComposerGlassCard({ surface, tint, blur }: {
  surface: 'hybrid' | 'liquid' | 'frosted'
  tint: number
  blur: number
}) {
  const [glass, setGlass] = useState<ComposerGlass[]>([])
  const glassRef = useRef<ComposerGlass[]>([])

  useEffect(() => {
    let raf = 0
    let resizeObserver: ResizeObserver | undefined

    const measure = (): void => {
      raf = 0
      const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-composer-card]'))
      const next: ComposerGlass[] = []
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
    const portals = new MutationObserver(schedule)
    portals.observe(document.body, { childList: true })
    const poll = window.setInterval(schedule, 600)
    window.addEventListener('resize', schedule)
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      portals.disconnect()
      window.clearInterval(poll)
      resizeObserver?.disconnect()
      window.removeEventListener('resize', schedule)
      for (const item of glassRef.current) item.card.removeAttribute('data-lg-glass-backed')
    }
  }, [])

  return (
    <>
      {glass.map((item, index) => createPortal((
        <GlassCard
          aria-hidden="true"
          className="lg-composer-glass"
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
            borderRadius: 'var(--dsw-radius-panel, 1.75rem)',
          }}
        />
      ), item.parent, `lg-composer-glass-${String(index)}`))}
    </>
  )
}
