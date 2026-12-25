import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

import { GlassButton } from '../../vendor/liquid-glass'
import {
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTrigger,
} from '../../vendor/liquid-glass/glass-popover'
import { ChevronDownIcon, DownloadIcon } from './icons'

type AddPluginMenuOwner = {
  readonly t?: (key: string) => unknown
  readonly renderSlot?: (name: string, ownerProps: Record<string, unknown>) => ReactNode
}

type AddPluginScene = {
  readonly group: HTMLElement
  readonly primary: HTMLButtonElement
  readonly more: HTMLButtonElement
  readonly primaryHtml: string
  readonly primaryLabel: string
  readonly moreLabel: string
  readonly moreWidth: number
  readonly height: number
  readonly gap: number
  readonly disabled: boolean
  readonly owner: AddPluginMenuOwner | null
}

function readAddPluginOwner(button: HTMLButtonElement): AddPluginMenuOwner | null {
  const fiberKey = Object.getOwnPropertyNames(button).find(key => key.startsWith('__reactFiber$'))
  if (fiberKey === undefined) return null
  let fiber = (button as unknown as Record<string, unknown>)[fiberKey] as {
    return?: unknown
    memoizedProps?: Record<string, unknown>
  } | null
  for (let depth = 0; depth < 30 && fiber !== null && fiber !== undefined; depth += 1) {
    const props = fiber.memoizedProps
    if (props !== null && props !== undefined
      && typeof props.openInstall === 'function'
      && typeof props.renderSlot === 'function'
      && typeof props.t === 'function') {
      return props as AddPluginMenuOwner
    }
    fiber = fiber.return as typeof fiber
  }
  return null
}

function label(owner: AddPluginMenuOwner | null, key: string, fallback: string): string {
  try {
    const value = owner?.t?.(key)
    return typeof value === 'string' && value.length > 0 ? value : fallback
  } catch {
    return fallback
  }
}

/**
 * The plugin page's split Add action gets two separate glass controls: the
 * primary install action and a chevron that opens the official GlassPopover.
 * The source buttons keep their layout and state; the overlay only presents
 * them. The "create plugin" row is still rendered by its slot owner.
 */
export function PluginAddMenuGlass({ surface, tint }: {
  surface: 'hybrid' | 'liquid' | 'frosted'
  tint: number
}) {
  const [scene, setScene] = useState<AddPluginScene | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    let raf = 0
    const hidden = new Map<HTMLButtonElement, { opacity: string; pointerEvents: string }>()
    const positioned = new Map<HTMLElement, string>()

    const restore = (): void => {
      for (const [button, previous] of hidden) {
        if (!button.isConnected) continue
        button.style.opacity = previous.opacity
        button.style.pointerEvents = previous.pointerEvents
      }
      hidden.clear()
      for (const [element, previous] of positioned) {
        if (element.isConnected) element.style.position = previous
      }
      positioned.clear()
    }

    const measure = (): void => {
      raf = 0
      const group = document.querySelector<HTMLElement>('[class*="_addGroup"]')
      const primary = group?.querySelector<HTMLButtonElement>('button[class*="_addPrimary"]') ?? null
      const more = group?.querySelector<HTMLButtonElement>('button[class*="_addMore"]') ?? null
      if (group === null || primary === null || more === null) {
        setScene(null)
        return
      }
      const rect = group.getBoundingClientRect()
      const primaryRect = primary.getBoundingClientRect()
      const moreRect = more.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) {
        setScene(null)
        return
      }
      for (const button of [primary, more]) {
        if (!hidden.has(button)) {
          hidden.set(button, {
            opacity: button.style.opacity,
            pointerEvents: button.style.pointerEvents,
          })
        }
        button.style.setProperty('opacity', '0', 'important')
        button.style.setProperty('pointer-events', 'none', 'important')
      }
      if (!positioned.has(group)) {
        positioned.set(group, group.style.position)
        if (window.getComputedStyle(group).position === 'static') group.style.position = 'relative'
      }
      const next: AddPluginScene = {
        group,
        primary,
        more,
        primaryHtml: primary.innerHTML,
        primaryLabel: primary.getAttribute('aria-label') ?? '',
        moreLabel: more.getAttribute('aria-label') ?? '',
        moreWidth: Math.round(moreRect.width),
        height: Math.round(rect.height),
        gap: Math.min(8, Math.max(0, Math.round(primaryRect.width) - 60)),
        disabled: more.disabled,
        owner: readAddPluginOwner(primary) ?? readAddPluginOwner(more),
      }
      setScene(previous => {
        if (previous === null) return next
        if (previous.group === next.group
          && previous.primary === next.primary
          && previous.more === next.more
          && previous.primaryHtml === next.primaryHtml
          && previous.primaryLabel === next.primaryLabel
          && previous.moreLabel === next.moreLabel
          && previous.moreWidth === next.moreWidth
          && previous.height === next.height
          && previous.gap === next.gap
          && previous.disabled === next.disabled
          && previous.owner === next.owner) return previous
        return next
      })
    }

    const schedule = (): void => {
      if (raf === 0) raf = requestAnimationFrame(measure)
    }

    schedule()
    const poll = window.setInterval(schedule, 600)
    const portals = new MutationObserver(schedule)
    portals.observe(document.body, { childList: true })
    window.addEventListener('resize', schedule)
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf)
      window.clearInterval(poll)
      portals.disconnect()
      window.removeEventListener('resize', schedule)
      restore()
    }
  }, [])

  useEffect(() => {
    if (scene === null) setOpen(false)
  }, [scene])

  const close = useCallback((): void => { setOpen(false) }, [])
  const owner = scene?.owner ?? null
  const installLabel = label(owner, 'installExisting', '安装第三方插件')
  const installDescription = label(owner, 'installExistingDescription', '支持 npm 包、Git 仓库和本地目录')
  const slotActions = open && owner !== null && owner.renderSlot !== undefined
    ? owner.renderSlot('plugins.add.actions', { onDismiss: close })
    : null

  if (scene === null) return null

  return createPortal((
    <div
      className="lg-add-plugin-skins"
      style={{ position: 'absolute', inset: 0, gap: scene.gap }}
    >
      <div className="lg-add-plugin-primary">
        <GlassButton
          size="sm"
          pull={false}
          material="tinted"
          surface={surface}
          tint={tint}
          disabled={scene.primary.disabled}
          aria-label={scene.primaryLabel === '' ? undefined : scene.primaryLabel}
          className="lg-glass-skin-button lg-glass-skin-primary"
          onMouseDown={(event) => { event.preventDefault(); event.stopPropagation() }}
          onPointerDown={(event) => { event.stopPropagation() }}
          onClick={() => { scene.primary.click() }}
        >
          <span
            className="lg-glass-skin-content"
            dangerouslySetInnerHTML={{ __html: scene.primaryHtml }}
          />
        </GlassButton>
      </div>
      <div className="lg-add-plugin-more" style={{ inlineSize: scene.moreWidth }}>
        <GlassPopover
          open={open}
          onOpenChange={(next: boolean) => { setOpen(next) }}
          tempo="quick"
          surface={surface}
          from="bottom"
        >
          <GlassPopoverTrigger
            className="lg-glass-skin-button lg-add-plugin-trigger"
            aria-label={scene.moreLabel === '' ? undefined : scene.moreLabel}
            disabled={scene.disabled}
          >
            <ChevronDownIcon />
          </GlassPopoverTrigger>
          <GlassPopoverContent
            className="lg-add-plugin-popover"
            over="edge"
            side="bottom"
            align="end"
            sideOffset={8}
          >
            <div role="menu" className="lg-add-plugin-menu" aria-label={scene.moreLabel === '' ? undefined : scene.moreLabel}>
              <button
                type="button"
                role="menuitem"
                className="lg-add-plugin-item"
                onClick={() => {
                  setOpen(false)
                  scene.primary.click()
                }}
              >
                <span className="lg-add-plugin-item-icon" aria-hidden="true"><DownloadIcon /></span>
                <span className="lg-add-plugin-item-copy">
                  <span>{installLabel}</span>
                  <span className="lg-add-plugin-item-description">{installDescription}</span>
                </span>
              </button>
              {slotActions}
            </div>
          </GlassPopoverContent>
        </GlassPopover>
      </div>
    </div>
  ), scene.group)
}
