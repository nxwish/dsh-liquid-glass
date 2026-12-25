/**
 * Glass surfaces hold a snapshot of the page behind them. A modal dims that
 * page, so they can keep a dimmed snapshot after its mask is removed; a hover
 * would otherwise be the first thing to make them read the page again.
 * `glass-measure` is the kit's signal for exactly that refresh.
 */
function refreshGlassSurfaces(): void {
  if (document.querySelector('[role="dialog"][aria-modal="true"]') !== null) return
  // GlassPopup triggers are engine views too (they are not GlassLayer hosts),
  // so a host-only event does not refresh them. A transient style change on the
  // root runs the kit's own invalidation of every view (the same path used for
  // theme changes), including the account/menu/model triggers.
  const root = document.documentElement
  root.style.setProperty('--dsh-lg-glass-refresh', String(Math.round(performance.now())))
  root.style.removeProperty('--dsh-lg-glass-refresh')
  for (const host of document.querySelectorAll<HTMLElement>('[data-glass-host]')) {
    host.dispatchEvent(new Event('glass-measure'))
  }
}

/**
 * Wait for the last modal to leave the page, then refresh every glass host.
 * Both stock Harness modals and GlassDialog use an aria-modal dialog root.
 */
export function installModalGlassRefresh(): () => void {
  let wasOpen = document.querySelector('[role="dialog"][aria-modal="true"]') !== null
  let raf = 0

  const check = (): void => {
    raf = 0
    const isOpen = document.querySelector('[role="dialog"][aria-modal="true"]') !== null
    if (wasOpen && !isOpen) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(refreshGlassSurfaces)
      })
    }
    wasOpen = isOpen
  }

  const schedule = (): void => {
    if (raf === 0) raf = window.requestAnimationFrame(check)
  }

  const observer = new MutationObserver(schedule)
  observer.observe(document.body, { childList: true })
  return () => {
    if (raf !== 0) window.cancelAnimationFrame(raf)
    observer.disconnect()
  }
}
