import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface ChipOption<T extends string | number> {
  value: T
  label: ReactNode
  /** Leading icon or emoji. */
  icon?: ReactNode
  disabled?: boolean
}

export interface ChipPickerProps<T extends string | number> {
  options: ChipOption<T>[]
  value: T | null | undefined
  onChange: (value: T) => void
  /** Accessible name of the group (the visible field label). */
  label: string
  /** Id of a visible label element (preferred over `label` when one exists). */
  labelledBy?: string
  /** Let the row scroll to the screen edges inside padded containers. */
  bleed?: boolean
  /**
   * When to wrap chips onto multiple lines instead of scrolling horizontally:
   * - 'desktop' (default): wraps at md+ so mouse users see every option; scrolls on mobile.
   * - 'always': wraps on all viewports.
   * - 'never': single horizontally scrollable row everywhere.
   */
  wrap?: 'desktop' | 'always' | 'never'
  className?: string
}

function fadeMask(canLeft: boolean, canRight: boolean): CSSProperties | undefined {
  if (!canLeft && !canRight) return undefined
  const left = canLeft ? 'transparent 0, black 20px' : 'black 0'
  const right = canRight ? 'black calc(100% - 20px), transparent 100%' : 'black 100%'
  const image = `linear-gradient(to right, ${left}, ${right})`
  return { maskImage: image, WebkitMaskImage: image }
}

/**
 * Single-select chips (category, account, day pickers). Wraps onto multiple
 * rows on desktop by default so options are never hidden behind a scrollbar;
 * when horizontally scrollable, supports vertical mouse-wheel scrolling and
 * edge fade cues. Keyboard: arrows move and select, like a radio group.
 */
export function ChipPicker<T extends string | number>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  bleed = false,
  wrap = 'desktop',
  className,
}: ChipPickerProps<T>) {
  const rowRef = useRef<HTMLDivElement>(null)
  const selectedIndex = options.findIndex((o) => o.value === value)
  const [overflow, setOverflow] = useState({ left: false, right: false })

  // Keep the selected chip visible (e.g. when a form opens with a value preset).
  useEffect(() => {
    const el = rowRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  }, [value])

  // Track horizontal overflow for edge-fade cues and translate vertical mouse
  // wheel scrolling into horizontal scrolling whenever the strip overflows.
  useEffect(() => {
    const el = rowRef.current
    if (!el || wrap === 'always') return

    const update = () => {
      const hasOverflow = el.scrollWidth > el.clientWidth + 1
      const left = hasOverflow && el.scrollLeft > 1
      const right = hasOverflow && el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      setOverflow((prev) => (prev.left === left && prev.right === right ? prev : { left, right }))
    }

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      if (el.scrollWidth <= el.clientWidth + 1) return
      const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
      const canLeft = el.scrollLeft > 1
      if ((e.deltaY > 0 && canRight) || (e.deltaY < 0 && canLeft)) {
        e.preventDefault()
        el.scrollLeft += e.deltaY
      }
    }

    const raf = requestAnimationFrame(update)
    el.addEventListener('scroll', update, { passive: true })
    el.addEventListener('wheel', onWheel, { passive: false })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null
    ro?.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('scroll', update)
      el.removeEventListener('wheel', onWheel)
      ro?.disconnect()
    }
  }, [wrap, options.length])

  const focusAndPick = (index: number) => {
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0)
    if (!enabled.length) return
    const pos = enabled.indexOf(index)
    const target = pos >= 0 ? index : enabled[0]
    onChange(options[target].value)
    rowRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[target]?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0)
    const current = enabled.indexOf(selectedIndex >= 0 ? selectedIndex : enabled[0])
    let next: number | null = null
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(current + 1) % enabled.length]
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = enabled[(current - 1 + enabled.length) % enabled.length]
    else if (e.key === 'Home') next = enabled[0]
    else if (e.key === 'End') next = enabled[enabled.length - 1]
    if (next !== null && next !== undefined) {
      e.preventDefault()
      focusAndPick(next)
    }
  }

  const maskStyle = wrap === 'always' ? undefined : fadeMask(overflow.left, overflow.right)

  return (
    <div
      ref={rowRef}
      role="radiogroup"
      data-vaul-no-drag
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      onKeyDown={onKeyDown}
      style={maskStyle}
      className={cn(
        'flex gap-2 py-0.5',
        wrap === 'always'
          ? 'flex-wrap'
          : wrap === 'desktop'
            ? 'no-scrollbar overflow-x-auto md:flex-wrap md:overflow-x-visible'
            : 'no-scrollbar overflow-x-auto',
        wrap !== 'always' && bleed && '-mx-[18px] scroll-px-[18px] px-[18px]',
        className,
      )}
    >
      {options.map((o, i) => {
        const checked = o.value === value
        const focusable = checked || (selectedIndex < 0 && i === 0)
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={o.disabled}
            tabIndex={focusable ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors outline-none',
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
              'disabled:opacity-50',
              checked
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground hover:bg-muted',
            )}
          >
            {o.icon ? (
              <span aria-hidden className="-ml-0.5 inline-flex [&_svg]:size-4">
                {o.icon}
              </span>
            ) : null}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
