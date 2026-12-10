import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { RotateCcw, Settings as Gear, SquarePen } from 'lucide-react'
import { playTicks, playWin, unlockAudio } from './audio'
import { probability, type Item, type Settings, type Wheel } from './model'
import { crossingIndex, destination, itemAtPointer, layoutWheel, mod, pickLanding } from './spin'
import { WheelCanvas } from './WheelCanvas'

interface Props {
  wheel: Wheel
  settings: Settings
  drawn: string[]
  onDraw: (id: string) => void
  onReset: () => void
  onSettings: () => void
  onEdit: () => void
  onSpinning: (spinning: boolean) => void
}

export function WheelView({ wheel, settings, drawn, onDraw, onReset, onSettings, onEdit, onSpinning }: Props) {
  const available = useMemo(() => settings.withoutReplacement
    ? wheel.items.filter((item) => !drawn.includes(item.id))
    : wheel.items, [wheel.items, settings.withoutReplacement, drawn])
  const [snapshot, setSnapshot] = useState<Item[] | null>(null)
  const [preview, setPreview] = useState<Item | null>(null)
  const [result, setResult] = useState<Item | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [celebration, setCelebration] = useState(0)
  const frame = useRef(0)
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const spinningRef = useRef(false)
  const rotor = useRef<HTMLSpanElement>(null)
  const rotation = useRef(0)

  const exhausted = available.length === 0
  const settling = Boolean(snapshot && result && settings.withoutReplacement)
  const displayed = snapshot ?? (exhausted ? wheel.items : available)
  const layout = useMemo(() => layoutWheel(displayed), [displayed])
  const probabilityItems = snapshot ?? available
  const total = probabilityItems.reduce((sum, item) => sum + item.weight, 0)
  const probabilityIds = new Set(probabilityItems.map(({ id }) => id))

  function rotate(angle: number) {
    rotation.current = angle
    if (rotor.current) rotor.current.style.transform = `rotate(${angle}rad)`
  }

  useEffect(() => () => {
    cancelAnimationFrame(frame.current)
    clearTimeout(settle.current)
  }, [])

  // A new round or edited geometry starts with the first eligible slice at twelve o'clock.
  useLayoutEffect(() => {
    if (!snapshot && settings.withoutReplacement && !spinning) rotate(0)
  }, [displayed, snapshot, settings.withoutReplacement, spinning])

  function spin() {
    if (spinningRef.current || settling || exhausted) return
    if (settings.sound) unlockAudio()
    clearTimeout(settle.current)
    const activeLayout = layoutWheel(available)
    setSnapshot(available)
    const from = mod(rotation.current)
    rotate(from)
    const { item: winner, angle } = pickLanding(activeLayout)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const end = destination(from, angle, settings.duration, reduced)
    const duration = reduced ? 160 : settings.duration * 1000
    let previous = itemAtPointer(activeLayout, from)
    let crossings = crossingIndex(activeLayout, from)
    const start = performance.now()
    spinningRef.current = true
    setSpinning(true)
    onSpinning(true)
    setResult(null)
    setPreview(previous)

    function step(now: number) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration))
      const current = from + (end - from) * (1 - (1 - progress) ** 4)
      rotate(current)
      const nextCrossings = crossingIndex(activeLayout, current)
      if (settings.sound && nextCrossings !== crossings) playTicks(Math.abs(nextCrossings - crossings))
      crossings = nextCrossings
      const pointed = itemAtPointer(activeLayout, current)
      if (pointed.id !== previous.id) {
        previous = pointed
        setPreview(pointed)
      }
      if (progress < 1) {
        frame.current = requestAnimationFrame(step)
        return
      }
      rotate(mod(end))
      setResult(winner)
      setCelebration((value) => value + 1)
      setPreview(null)
      setSpinning(false)
      spinningRef.current = false
      onSpinning(false)
      if (settings.sound) playWin()
      if (settings.withoutReplacement) {
        onDraw(winner.id)
        // Hold the winning position through the celebration, then reflow the remaining weights.
        settle.current = setTimeout(() => setSnapshot(null), reduced ? 0 : 720)
      } else {
        setSnapshot(null)
      }
    }

    frame.current = requestAnimationFrame(step)
  }

  function reset() {
    clearTimeout(settle.current)
    setSnapshot(null)
    setResult(null)
    setPreview(null)
    rotate(0)
    onReset()
  }

  return (
    <main className={`wheel-page${settings.showProbabilities ? ' wheel-page-probabilities' : ''}`}>
      <div className="wheel-scroll" tabIndex={settings.showProbabilities ? 0 : undefined}
        role={settings.showProbabilities ? 'region' : undefined}
        aria-label={settings.showProbabilities ? '转盘和中奖概率' : undefined}>
        <div className={`wheel-stage${settings.withoutReplacement ? ' wheel-stage-round' : ''}`}>
          <h2 className="wheel-title"><span>{wheel.emoji}</span> {wheel.title}</h2>
          <div className="result-slot">
            <div key={result ? celebration : 'preview'} aria-hidden="true"
              className={`result-label${result ? ' result-won' : ''}${spinning ? ' result-live' : ''}`}>
              {result?.label ?? preview?.label ?? '??'}
            </div>
            <span className="sr-only" role="status">{result ? `抽中：${result.label}` : ''}</span>
          </div>
          <div className="wheel-space">
            <WheelCanvas layout={layout} inactive={exhausted && !snapshot} exhausted={exhausted} settling={settling} spinning={spinning}
              highlight={snapshot ? result?.id : undefined} onSpin={spin} rotation={rotation} rotor={rotor} />
          </div>
          {settings.withoutReplacement && (
            <div className="round-controls">
              <span role="status">{exhausted ? '本轮已抽完' : `本轮剩余 ${available.length} / ${wheel.items.length} 项`}</span>
              <button type="button" className="reset-button" onClick={reset} disabled={spinning || !drawn.length}>
                <RotateCcw size={14} aria-hidden="true" /> 重置本轮
              </button>
            </div>
          )}
        </div>
        {settings.showProbabilities && (
          <ul className="probability-list" aria-label="各条目中奖概率">
            {wheel.items.map((item) => (
              <li key={item.id} className={probabilityIds.has(item.id) ? '' : 'probability-drawn'}>
                <span className="color-dot" style={{ background: item.color }} />
                <span className="truncate">{item.label}</span>
                <strong>{probability(probabilityIds.has(item.id) ? item.weight : 0, total)}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="wheel-actions">
        <button type="button" className="circle-button" onClick={onSettings} disabled={spinning} aria-label="转盘设置">
          <Gear aria-hidden="true" />
        </button>
        <button type="button" className="circle-button" onClick={onEdit} disabled={spinning} aria-label="编辑当前转盘">
          <SquarePen aria-hidden="true" />
        </button>
      </div>
    </main>
  )
}
