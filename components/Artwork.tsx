import { useEffect, useRef, useState } from 'react'
import type { Show } from '../catalog'

export function Tee({ item, interactive = false }: { item: Show; interactive?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const blank = useRef<HTMLImageElement>(null)
  const ink = useRef<HTMLImageElement>(null)
  const [drawn, paint] = useState(false)
  useEffect(() => {
    if (!interactive) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let stop: (() => void) | undefined
    let version = 0
    async function start() {
      const request = ++version
      stop?.()
      paint(false)
      if (
        motion.matches ||
        !window.WebGL2RenderingContext ||
        !canvas.current ||
        !blank.current ||
        !ink.current
      )
        return
      try {
        const context = canvas.current.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        })
        if (!context) return
        const { mountFabric } = await import('./fabric')
        if (request !== version) return
        const dispose = await mountFabric(context, canvas.current!, blank.current!, ink.current!, (v) => {
          if (request === version) paint(v)
        })
        if (request !== version) dispose?.()
        else stop = dispose
      } catch {
        if (request === version) paint(false)
      }
    }
    start()
    motion.addEventListener('change', start)
    return () => {
      version++
      motion.removeEventListener('change', start)
      stop?.()
    }
  }, [interactive, item.print])
  return (
    <span className={'tee ' + (drawn ? 'rendered' : '')} aria-hidden="true">
      <img ref={blank} src="/studio.webp" alt="" draggable="false" />
      <img
        ref={ink}
        className="ink"
        src={item.print}
        alt=""
        draggable="false"
        loading={interactive ? 'eager' : 'lazy'}
      />
      {interactive && <canvas ref={canvas} />}
    </span>
  )
}

export function Spark({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      viewBox="0 0 64 76"
      fill="#fffdf4"
      stroke="currentColor"
      strokeWidth="3.3"
      strokeLinejoin="round"
    >
      <path d="M32 2C29 30 25 34 2 38c23 3 27 7 30 36 3-29 7-33 30-36C39 34 35 30 32 2Z" />
    </svg>
  )
}

const rays = Array.from({ length: 32 }, (_, i) => {
  const a = (i * Math.PI) / 16,
    r = i % 2 ? 45 : 58
  return [60 + Math.cos(a) * r, 60 + Math.sin(a) * r].join(',')
}).join(' ')

export function Buddy({ onTap, active }: { onTap: () => void; active: boolean }) {
  const root = useRef<HTMLButtonElement>(null)
  const eyes = useRef<SVGGElement>(null)
  const [wink, setWink] = useState(false)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const look = (e: PointerEvent) => {
      if (!eyes.current || !root.current || motion.matches) return
      const b = root.current.getBoundingClientRect()
      const x = e.clientX - b.x - b.width / 2,
        y = e.clientY - b.y - b.height / 2
      const len = Math.max(70, Math.hypot(x, y))
      eyes.current.setAttribute('transform', 'translate(' + (5 * x) / len + ' ' + (5 * y) / len + ')')
    }
    window.addEventListener('pointermove', look)
    return () => window.removeEventListener('pointermove', look)
  }, [])
  useEffect(() => {
    if (wink) {
      const t = setTimeout(() => setWink(false), 650)
      return () => clearTimeout(t)
    }
  }, [wink])
  return (
    <button
      className={'buddy ' + (active || wink ? 'happy' : '')}
      title="Say hi"
      aria-label="Make the mascot wink"
      ref={root}
      onClick={() => {
        onTap()
        setWink(true)
      }}
    >
      <svg
        viewBox="-2 -2 128 130"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <polygon points={rays} transform="translate(2 4)" fill="currentColor" />
        <polygon points={rays} fill="var(--accent)" />
        <g transform="rotate(8 60 60)">
          <g ref={eyes} fill="currentColor" stroke="none">
            <ellipse cx="49" cy="49" rx="5" ry="12" />
            {wink || active ? (
              <path d="M65 51q5-9 12-2" stroke="currentColor" strokeWidth="4" fill="none" />
            ) : (
              <ellipse cx="71" cy="49" rx="5" ry="12" />
            )}
          </g>
          <path
            d={wink || active ? 'M34 66Q59 82 86 66 Q60 111 34 66Z' : 'M34 66C43 86 75 88 86 66'}
            strokeWidth="3.5"
            fill={wink || active ? 'currentColor' : 'none'}
          />
          <path d="M30 69q1-5 8-6m44 0q6 1 8 6" strokeWidth="3.4" />
        </g>
      </svg>
    </button>
  )
}
