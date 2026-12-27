import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { GlassCard } from '../../vendor/liquid-glass'
import type { GlassSettings } from './settings'

// Harness portals the list to body. Keep its original rows, focus and placement,
// and mount the glass inside the empty, non-interactive material layer.
export function WorkspaceViewGlass({ settings }: { settings: GlassSettings }) {
  const [host, setHost] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    const sync = () => setHost(document.querySelector<HTMLElement>(
      '[data-menu-material][class*="_viewOptionsMenu"] > [class*="_material"]',
    ))
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { childList: true })
    sync()
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const menu = host?.parentElement
    if (!menu || menu.hasAttribute('data-glass-skip')) return
    menu.setAttribute('data-glass-skip', '')
    return () => menu.removeAttribute('data-glass-skip')
  }, [host])

  return host && createPortal(
    <GlassCard
      aria-hidden="true"
      data-glass-fit=""
      dropShadow={false}
      className="lg-workspace-view-glass"
      surface={settings.surface}
      tint={settings.tint / 100}
      blur={settings.blur}
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', borderRadius: 'inherit' }}
    />,
    host,
  )
}
