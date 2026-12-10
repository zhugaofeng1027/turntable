import { useLayoutEffect, useRef } from 'react'
import { mod, TAU, type Layout } from './spin'

const fontFamily = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null

function graphemes(label: string) {
  return segmenter ? [...segmenter.segment(label)].map(({ segment }) => segment) : Array.from(label)
}

function drawLabel(ctx: CanvasRenderingContext2D, label: string, middle: number, width: number, r: number) {
  const widthAtLabel = 2 * r * 0.58 * Math.sin(Math.min(width, Math.PI) / 2)
  const size = Math.min(23, r * 0.094, widthAtLabel * 0.72)
  if (size < 7) return // A subpixel slice cannot carry a readable label; its name remains in the list.
  const length = r * 0.45
  const upright = !/[\x21-\x7e]/.test(label)
  const chars = graphemes(label)
  const flipped = Math.cos(middle) < -0.0001
  ctx.save()
  ctx.rotate(middle)
  ctx.translate(0, -r * 0.755)
  if (flipped) ctx.rotate(Math.PI)
  ctx.font = `650 ${size}px ${fontFamily}`
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = '#27203662'
  ctx.shadowBlur = 1.5
  ctx.shadowOffsetY = 1
  if (upright) {
    const step = size * 1.01
    const max = Math.max(1, Math.floor(length / step))
    const glyphs = chars.length > max ? [...chars.slice(0, max - 1), '⋮'] : chars
    glyphs.forEach((glyph, i) => ctx.fillText(glyph, 0, (i - (glyphs.length - 1) / 2) * step))
  } else {
    ctx.rotate(-Math.PI / 2)
    let text = label
    if (ctx.measureText(text).width > length) {
      while (chars.length > 0 && ctx.measureText(chars.join('') + '…').width > length) chars.pop()
      text = chars.join('') + '…'
    }
    ctx.fillText(text, 0, 0)
  }
  ctx.restore()
}

function paint(canvas: HTMLCanvasElement, layout: Layout, inactive: boolean, highlight?: string) {
  const cssSize = canvas.offsetWidth
  if (!cssSize) return
  const pixels = Math.round(cssSize * (window.devicePixelRatio || 1))
  if (canvas.width !== pixels || canvas.height !== pixels) {
    canvas.width = pixels
    canvas.height = pixels
  }
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const ratio = pixels / cssSize
  const center = cssSize / 2
  const radius = center - 0.2
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, cssSize, cssSize)
  ctx.save()
  ctx.translate(center, center)
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, TAU)
  ctx.clip()
  const { sectors } = layout
  const radians = -Math.PI / 2
  for (const { start, end, item } of sectors) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, radius + 1, start + radians, end + radians)
    ctx.closePath()
    ctx.fillStyle = inactive ? '#d9dee6' : item.color
    ctx.fill()
    if (item.id === highlight) {
      ctx.fillStyle = '#ffffff38'
      ctx.fill()
    }
  }
  if (sectors.length > 1) {
    ctx.beginPath()
    for (const { start, end } of sectors) {
      const angle = start + radians
      // Keep the divider a hairline even for unusually narrow weighted slices.
      const width = radius * (end - start)
      if (width < 1.4) continue
      ctx.moveTo(0, 0)
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
    }
    ctx.strokeStyle = '#ffffffe8'
    ctx.lineWidth = 1
    ctx.stroke()
  }
  for (const { start, end, item } of sectors) {
    drawLabel(ctx, item.label, mod((start + end) / 2), end - start, radius)
  }
  ctx.restore()
}

interface Props {
  layout: Layout
  inactive: boolean
  exhausted: boolean
  settling: boolean
  highlight?: string
  onSpin: () => void
  spinning: boolean
  rotation: { current: number }
  rotor: { current: HTMLSpanElement | null }
}

export function WheelCanvas({ layout, inactive, exhausted, settling, highlight, onSpin, spinning, rotation, rotor }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const element = canvas.current
    if (!element) return
    const redraw = () => paint(element, layout, inactive, highlight)
    redraw()
    const observer = new ResizeObserver(redraw)
    observer.observe(element)
    window.addEventListener('resize', redraw)
    let density: MediaQueryList
    const watchDensity = () => {
      density?.removeEventListener('change', watchDensity)
      density = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
      density.addEventListener('change', watchDensity)
      redraw()
    }
    watchDensity()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', redraw)
      density?.removeEventListener('change', watchDensity)
    }
  }, [layout, inactive, highlight])

  return (
    <button type="button" className={`wheel-button${spinning ? ' wheel-spinning' : ''}${inactive ? ' wheel-unavailable' : ''}`}
      aria-label="GO，开始转动" disabled={spinning || settling || exhausted} onClick={onSpin}>
      <span className="wheel-rotor" ref={rotor} style={{ transform: `rotate(${rotation.current}rad)` }}>
        <canvas ref={canvas} aria-hidden="true" />
      </span>
      <span className="wheel-pointer" aria-hidden="true" />
      <span className="go-hub" aria-hidden="true"><span>GO</span></span>
    </button>
  )
}
