import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 36. Number subtle change — only changed digits cross-fade in place with direction. */
export function SubtleNumber({ value, className }: { value: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prevRef = useRef<number>(value)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const prev = prevRef.current
    const prevStr = prev.toLocaleString('en-US')
    const nextStr = value.toLocaleString('en-US')

    if (prev === value || prefersReducedMotion()) {
      el.classList.remove('is-animating')
      el.textContent = nextStr
      prevRef.current = value
      return
    }

    const sameLength = prevStr.length === nextStr.length
    el.style.setProperty('--subtle-dir', value >= prev ? '1' : '-1')
    el.classList.remove('is-animating')
    el.replaceChildren()

    ;[...nextStr].forEach((ch, idx) => {
      if (sameLength && prevStr[idx] === ch) {
        el.append(ch)
        return
      }
      const slot = document.createElement('span')
      slot.className = 't-subtle-slot'
      if (sameLength) {
        const old = document.createElement('span')
        old.className = 't-subtle-old'
        old.setAttribute('aria-hidden', 'true')
        old.setAttribute('data-old', prevStr[idx])
        slot.appendChild(old)
      }
      const fresh = document.createElement('span')
      fresh.className = 't-subtle-new'
      fresh.textContent = ch
      slot.appendChild(fresh)
      el.appendChild(slot)
    })

    prevRef.current = value
    void el.offsetHeight
    el.classList.add('is-animating')
  }, [value])

  return (
    <span ref={ref} className={className ? `t-subtle-number ${className}` : 't-subtle-number'}>
      {value.toLocaleString('en-US')}
    </span>
  )
}

/** 04. Text states swap — three-phase blurred vertical swap when a status state changes. */
export function TextStateSwap({ stateKey, children }: { stateKey: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [displayed, setDisplayed] = useState<{ key: string; node: ReactNode }>({ key: stateKey, node: children })
  const latestNode = useRef(children)

  useLayoutEffect(() => {
    latestNode.current = children
  }, [children])

  useEffect(() => {
    if (stateKey === displayed.key) return
    const el = ref.current
    const reduced = !el || prefersReducedMotion()
    const dur = reduced
      ? 0
      : parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-swap-dur')) || 150

    if (!reduced && el) el.classList.add('is-exit')

    const timer = window.setTimeout(() => {
      setDisplayed({ key: stateKey, node: latestNode.current })
      if (!reduced && el) {
        el.classList.remove('is-exit')
        el.classList.add('is-enter-start')
        void el.offsetHeight
        el.classList.remove('is-enter-start')
      }
    }, dur)

    return () => {
      window.clearTimeout(timer)
      el?.classList.remove('is-exit', 'is-enter-start')
    }
  }, [stateKey, displayed.key])

  const content = stateKey === displayed.key ? children : displayed.node
  return <span ref={ref} className="t-text-swap">{content}</span>
}

/** 10. Success check — calibrated SVG checkmark with stroke-draw + fade/bob. */
export function SuccessCheck({ show, size = 14, className }: { show: boolean; size?: number; className?: string }) {
  return (
    <span className={className ? `t-success-check ${className}` : 't-success-check'} data-state={show ? 'in' : 'out'} aria-hidden="true">
      <svg viewBox="0 0 18 18" width={size} height={size} fill="none">
        <path
          d="M3.5 9.5L7.2 13.2L14.5 5.2"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/** 24. Learn more hover — chevron slides and arms spread slightly on hover. */
export function LearnMoreChevron({ className }: { className?: string }) {
  return (
    <span className={className ? `t-learn-chevron ${className}` : 't-learn-chevron'} aria-hidden="true">
      <svg viewBox="0 0 16 16">
        <path className="t-learn-arm t-learn-arm-top" d="M6 4L10 8" />
        <path className="t-learn-arm t-learn-arm-bot" d="M10 8L6 12" />
      </svg>
    </span>
  )
}

/** 16. Tabs sliding — active pill glides smoothly between measured tabs, snapping on first paint & resize. */
export function useSlidingTabPill(barRef: RefObject<HTMLDivElement | null>, activeKey: string) {
  const initialized = useRef(false)

  useLayoutEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const pill = bar.querySelector<HTMLElement>('.t-tabs-pill')
    const activeTab = bar.querySelector<HTMLElement>('.t-tab[aria-selected="true"]')
    if (!pill || !activeTab) return

    const place = (animate: boolean) => {
      if (!animate || prefersReducedMotion()) {
        const prev = pill.style.transition
        pill.style.transition = 'none'
        pill.style.transform = `translateX(${activeTab.offsetLeft}px)`
        pill.style.width = `${activeTab.offsetWidth}px`
        void pill.offsetWidth
        pill.style.transition = prev
      } else {
        pill.style.transform = `translateX(${activeTab.offsetLeft}px)`
        pill.style.width = `${activeTab.offsetWidth}px`
      }
    }

    place(initialized.current)
    initialized.current = true

    const onResize = () => {
      const current = bar.querySelector<HTMLElement>('.t-tab[aria-selected="true"]')
      if (!current) return
      const prev = pill.style.transition
      pill.style.transition = 'none'
      pill.style.transform = `translateX(${current.offsetLeft}px)`
      pill.style.width = `${current.offsetWidth}px`
      void pill.offsetWidth
      pill.style.transition = prev
    }

    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [barRef, activeKey])
}

/** 21. Accordion expand — grid-rows 0fr↔1fr + symmetric vertical chevron flip. */
export function SmoothAccordion({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className={className ? `t-acc ${className}` : 't-acc'} data-open={open ? 'true' : 'false'}>
      <button type="button" className="t-acc-head" aria-expanded={open} onClick={() => setOpen(prev => !prev)}>
        <span>{title}</span>
        <span className="t-acc-chevron" aria-hidden="true">
          <svg viewBox="0 0 16 16"><path d="M4 6.5L8 10.5L12 6.5" /></svg>
        </span>
      </button>
      <div className="t-acc-panel" inert={!open || undefined} aria-hidden={!open || undefined}>
        <div className="t-acc-panel-inner">
          <div className="t-acc-panel-content">{children}</div>
        </div>
      </div>
    </div>
  )
}

/** 13. Input clear with dissolve — per-word streak + fly-out dissolve on Clear. */
function makeCubicBezier(str: string) {
  const m = String(str).match(/cubic-bezier\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)\)/)
  if (!m) return (t: number) => t
  const [x1, y1, x2, y2] = m.slice(1).map(parseFloat)
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  return (t: number) => {
    if (t <= 0) return 0
    if (t >= 1) return 1
    let s = t
    for (let i = 0; i < 8; i++) {
      const dx = ((ax * s + bx) * s + cx) * s - t
      const d = (3 * ax * s + 2 * bx) * s + cx
      if (Math.abs(dx) < 1e-6 || d === 0) break
      s -= dx / d
    }
    return ((ay * s + by) * s + cy) * s
  }
}

export function useInputClearDissolve(
  wrapRef: RefObject<HTMLDivElement | null>,
  inputRef: RefObject<HTMLInputElement | null>,
) {
  const clearingRef = useRef(false)

  return (text: string, onCleared: () => void) => {
    const wrap = wrapRef.current
    const input = inputRef.current
    if (!wrap || !input || !text || clearingRef.current || prefersReducedMotion()) {
      onCleared()
      return
    }
    const mirror = wrap.querySelector<HTMLElement>('.t-clear-mirror')
    const phold = wrap.querySelector<HTMLElement>('.t-clear-placeholder')
    const glow = wrap.querySelector<HTMLElement>('.t-clear-glow')
    if (!mirror || !phold || !glow) {
      onCleared()
      return
    }

    clearingRef.current = true
    const root = document.documentElement
    const cs = getComputedStyle(root)
    const num = (name: string, fb: number) => {
      const v = parseFloat(cs.getPropertyValue(name))
      return Number.isFinite(v) ? v : fb
    }
    const total = num('--clear-dur', 680)
    const outDur = num('--clear-out-dur', 340)
    const inDur = num('--clear-in-dur', 340)
    const outFly = num('--clear-out-fly', 10)
    const inFly = num('--clear-in-fly', 10)
    const blur = num('--clear-blur', 2)
    const delay = num('--glow-delay', 40)
    const peakAt = num('--glow-peak-at', 0.18)
    const gOp = num('--glow-opacity', 0.38)
    const spread = num('--glow-spread', 1.4)
    const easeOut = makeCubicBezier(cs.getPropertyValue('--clear-out-ease'))
    const easeIn = makeCubicBezier(cs.getPropertyValue('--clear-in-ease'))

    mirror.textContent = text.replace(/ /g, '\u00a0')

    // Build per-word radial-gradient streak stack
    const ctx = document.createElement('canvas').getContext('2d')
    if (ctx) {
      ctx.font = getComputedStyle(input).font
      const isNight = root.dataset.theme === 'night'
      const rgb = isNight ? '255,255,255' : '42,35,22'
      const w = wrap.clientWidth || 280
      const padLeft = 38
      const layers: string[] = []
      let x = 0
      text.split(/(\s+)/).forEach(seg => {
        const segW = ctx.measureText(seg).width
        if (seg.trim()) {
          const cx = padLeft + x + segW / 2
          const hw = Math.max(segW * 0.45, 8) * spread
          ;[
            [0, 0.8, 7, 0.22],
            [hw * 0.45, 0.55, 8, 0.18],
            [-hw * 0.4, 0.65, 6, 0.16],
            [hw * 0.15, 0.9, 5, 0.14],
          ].forEach(([dx, rwm, rh, a]) => {
            const lx = (((cx + dx) / w) * 100).toFixed(2)
            layers.push(`radial-gradient(ellipse ${Math.max(hw * rwm, 2).toFixed(1)}px ${rh}px at ${lx}% 100%, rgba(${rgb},${a}), transparent)`)
          })
        }
        x += segW
      })
      glow.style.background = layers.join(', ')
    }

    onCleared()
    wrap.classList.add('is-clearing')
    glow.style.opacity = '0'
    phold.style.transform = `translateY(-${inFly}px)`
    phold.style.opacity = '0.9'
    phold.style.filter = `blur(${blur}px)`

    const t0 = performance.now()
    const tick = (now: number) => {
      const el = now - t0
      const eo = easeOut(Math.min(1, el / outDur))
      mirror.style.transform = `translateY(${(eo * outFly).toFixed(1)}px)`
      mirror.style.opacity = (1 - eo).toFixed(3)
      mirror.style.filter = `blur(${(eo * blur).toFixed(1)}px)`

      const ei = easeIn(Math.min(1, el / inDur))
      phold.style.transform = `translateY(${(-inFly + ei * inFly).toFixed(1)}px)`
      phold.style.opacity = (0.9 + ei * 0.1).toFixed(3)
      phold.style.filter = `blur(${(blur - ei * blur).toFixed(1)}px)`

      let g = 0
      if (el > delay) {
        const gp = Math.min(1, (el - delay) / Math.max(1, total - delay))
        g = gp < peakAt ? gp / peakAt : 1 - (gp - peakAt) / (1 - peakAt)
      }
      glow.style.opacity = (g * gOp).toFixed(3)

      if (el < total) {
        requestAnimationFrame(tick)
      } else {
        wrap.classList.remove('is-clearing')
        mirror.style.transform = ''
        mirror.style.opacity = ''
        mirror.style.filter = ''
        phold.style.transform = ''
        phold.style.opacity = ''
        phold.style.filter = ''
        glow.style.opacity = '0'
        glow.style.background = ''
        clearingRef.current = false
        input.focus({ preventScroll: true })
      }
    }
    requestAnimationFrame(tick)
  }
}
