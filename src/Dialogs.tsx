import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react'
import {
  MAX_WEIGHT, colorNames, emojiChoices, newId, palette, probability, validWeight,
  wheelFromLabels, type Item, type Settings, type Wheel,
} from './model'

function Modal({ title, children, onClose, kind }: {
  title: string; children: ReactNode; onClose: () => void; kind: 'sheet' | 'editor' | 'confirm'
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className={`modal modal-${kind}`} aria-labelledby="dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="dialog-panel">
        {kind === 'sheet' && <div className="sheet-handle" aria-hidden="true" />}
        <header className="dialog-heading">
          <h2 id="dialog-title">{title}</h2>
          <button type="button" className="close-button" aria-label="关闭" onClick={onClose} autoFocus>
            <X size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

const toggles = [
  ['sound', '音效', '播放拨片声与中奖提示音'],
  ['withoutReplacement', '不放回模式', '同一轮里，每个条目最多抽中一次'],
  ['showProbabilities', '显示概率', '在转盘下方显示各条目的中奖概率'],
] as const

export function SettingsSheet({ settings, onChange, onClose }: {
  settings: Settings; onChange: (value: Partial<Settings>) => void; onClose: () => void
}) {
  return (
    <Modal title="转盘设置" kind="sheet" onClose={onClose}>
      <div className="settings-body">
        <div className="duration-setting">
          <div className="flex items-center justify-between">
            <label htmlFor="duration">转动时长</label>
            <output htmlFor="duration">{settings.duration} s</output>
          </div>
          <input id="duration" type="range" min={1} max={10} step={0.5} value={settings.duration}
            aria-valuetext={`${settings.duration} 秒`}
            style={{ background: `linear-gradient(to right, var(--accent) ${(settings.duration - 1) / 9 * 100}%, #e9edf3 0)` }}
            onChange={(event) => onChange({ duration: event.currentTarget.valueAsNumber })} />
          <div className="range-marks flex justify-between"><span>1 s</span><span>10 s</span></div>
        </div>
        {toggles.map(([key, label, description]) => (
          <label className="setting-row" key={key}>
            <span><strong>{label}</strong><small>{description}</small></span>
            <input className="switch" type="checkbox" role="switch" aria-label={label} checked={settings[key]}
              onChange={() => onChange({ [key]: !settings[key] })} />
          </label>
        ))}
      </div>
      <footer className="dialog-footer"><button type="button" className="primary-button" onClick={onClose}>完成</button></footer>
    </Modal>
  )
}

type DraftItem = Omit<Item, 'weight'> & { weight: string }

export function WheelEditor({ wheel, onSave, onClose }: {
  wheel?: Wheel; onSave: (wheel: Wheel) => void; onClose: () => void
}) {
  const [initial] = useState(() => wheel ?? wheelFromLabels('🎲', '', ['', '']))
  const [emoji, setEmoji] = useState(initial.emoji)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [title, setTitle] = useState(initial.title)
  const [items, setItems] = useState<DraftItem[]>(() => initial.items.map((item) => ({ ...item, weight: String(item.weight) })))
  const [openColor, setOpenColor] = useState<string>()
  const [error, setError] = useState('')
  const [focusId, setFocusId] = useState<string>()
  const emojiToggle = useRef<HTMLButtonElement>(null)
  const fields = useRef(new Map<string, HTMLInputElement>())
  const total = items.reduce((sum, item) => sum + (validWeight(Number(item.weight)) ? Number(item.weight) : 0), 0)
  const currentEmoji = emoji.trim() || '🎲'

  useEffect(() => {
    if (focusId) fields.current.get(focusId)?.focus()
  }, [focusId])

  function closeEmojiPanel() {
    setEmojiOpen(false)
    emojiToggle.current?.focus()
  }

  function changeItem(id: string, patch: Partial<DraftItem>) {
    setItems((before) => before.map((item) => item.id === id ? { ...item, ...patch } : item))
    setError('')
  }

  function addItem() {
    const item = { id: newId(), label: '', weight: '1', color: palette[items.length % palette.length] }
    setItems((before) => [...before, item])
    setFocusId(item.id)
    setError('')
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!title.trim()) {
      setError('请输入转盘名称。')
      event.currentTarget.querySelector<HTMLInputElement>('#wheel-name')?.focus()
      return
    }
    const empty = items.find((item) => !item.label.trim())
    if (empty) {
      setError('请为每个条目填写名称。')
      fields.current.get(empty.id)?.focus()
      return
    }
    const invalid = items.findIndex((item) => !validWeight(Number(item.weight)))
    if (invalid >= 0) {
      setError(`第 ${invalid + 1} 项的权重须为 1 到 1000000 之间的整数。`)
      event.currentTarget.querySelector<HTMLInputElement>(`#weight-${items[invalid].id}`)?.focus()
      return
    }
    onSave({
      id: initial.id, title: title.trim(), emoji: currentEmoji,
      items: items.map((item) => ({ ...item, label: item.label.trim(), weight: Number(item.weight) })),
    })
  }

  return (
    <Modal title={wheel ? '编辑转盘' : '新建转盘'} kind="editor" onClose={onClose}>
      <form className="editor-form" noValidate onSubmit={save}>
        <div className="editor-scroll">
          <div onKeyDown={(event) => {
            if (event.key === 'Escape' && emojiOpen && !event.nativeEvent.isComposing) {
              event.preventDefault()
              closeEmojiPanel()
            }
          }}>
            <div className="editor-title-row">
              <button ref={emojiToggle} type="button" className="field emoji-toggle"
                aria-label={`选择 Emoji（当前：${currentEmoji}）`} aria-expanded={emojiOpen} aria-controls="editor-emoji-panel"
                onClick={() => setEmojiOpen((open) => !open)}>
                <span>{currentEmoji}</span><ChevronDown size={13} aria-hidden="true" />
              </button>
              <input id="wheel-name" className="field" aria-label="转盘名称" placeholder="例如：今天吃什么" value={title} maxLength={80}
                onChange={(event) => { setTitle(event.currentTarget.value); setError('') }} />
            </div>
            <div className="emoji-panel" id="editor-emoji-panel" hidden={!emojiOpen}>
              <div className="emoji-custom-row">
                <input className="field" aria-label="自定义 Emoji" placeholder="输入自定义 Emoji" value={emoji} maxLength={24}
                  onChange={(event) => setEmoji(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault()
                      closeEmojiPanel()
                    }
                  }} />
                <button type="button" className="emoji-apply" aria-label="应用自定义 Emoji" onClick={closeEmojiPanel}>
                  <Check size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="emoji-choices" role="group" aria-label="常用 Emoji">
                {emojiChoices.map((choice) => (
                  <button key={choice} type="button" aria-label={`选用 ${choice}`} aria-pressed={currentEmoji === choice}
                    onClick={() => { setEmoji(choice); closeEmojiPanel() }}>{choice}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="editor-section-heading">
            <h3>转盘条目 <span>{items.length}</span></h3>
            <span>权重 · 中奖概率</span>
          </div>
          <div className="item-list">
            {items.map((item, index) => {
              const weight = Number(item.weight)
              const invalid = !validWeight(weight)
              return (
                <div className="item-editor" key={item.id}>
                  <div className="item-name-row">
                    <button type="button" className="color-button" style={{ background: item.color }}
                      aria-label={`第 ${index + 1} 项颜色`} aria-expanded={openColor === item.id}
                      onClick={() => setOpenColor((before) => before === item.id ? undefined : item.id)}>
                      <ChevronDown size={13} />
                    </button>
                    <input ref={(element) => { if (element) fields.current.set(item.id, element); else fields.current.delete(item.id) }}
                      className="item-name" value={item.label} placeholder={`条目 ${index + 1}`}
                      aria-label={`第 ${index + 1} 项名称`} maxLength={120}
                      onChange={(event) => changeItem(item.id, { label: event.currentTarget.value })} />
                    <button type="button" className="remove-button" disabled={items.length <= 2}
                      aria-label={`删除第 ${index + 1} 项`}
                      onClick={() => { setItems((before) => before.filter(({ id }) => id !== item.id)); setError('') }}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                  {openColor === item.id && (
                    <div className="palette" aria-label="选择扇区颜色">
                      {palette.map((color, colorIndex) => (
                        <button key={color} type="button" style={{ background: color }} aria-label={colorNames[colorIndex]}
                          aria-pressed={item.color === color} onClick={() => { changeItem(item.id, { color }); setOpenColor(undefined) }}>
                          {item.color === color && <Check size={14} />}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="item-weight-row">
                    <label htmlFor={`weight-${item.id}`}>权重</label>
                    <div className="stepper">
                      <button type="button" aria-label={`减少第 ${index + 1} 项权重`} disabled={!invalid && weight <= 1}
                        onClick={() => changeItem(item.id, { weight: String(invalid ? 1 : weight - 1) })}><Minus size={15} /></button>
                      <input id={`weight-${item.id}`} aria-label={`第 ${index + 1} 项权重`} inputMode="numeric"
                        aria-invalid={invalid} value={item.weight} maxLength={7}
                        onChange={(event) => {
                          const value = event.currentTarget.value
                          if (/^\d*$/.test(value)) changeItem(item.id, { weight: value })
                        }} />
                      <button type="button" aria-label={`增加第 ${index + 1} 项权重`} disabled={weight >= MAX_WEIGHT}
                        onClick={() => changeItem(item.id, { weight: String(invalid ? 1 : weight + 1) })}><Plus size={15} /></button>
                    </div>
                    <output aria-label={`第 ${index + 1} 项中奖概率`}>{invalid ? '—' : probability(weight, total)}</output>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
        <footer className="dialog-footer editor-footer">
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="editor-footer-actions">
            <button type="button" className="secondary-button" onClick={addItem}><Plus size={18} /> 添加条目</button>
            <button type="submit" className="primary-button">保存转盘</button>
          </div>
        </footer>
      </form>
    </Modal>
  )
}

export function DeleteDialog({ wheel, onClose, onDelete }: { wheel: Wheel; onClose: () => void; onDelete: () => void }) {
  return (
    <Modal title="删除转盘" kind="confirm" onClose={onClose}>
      <p className="confirm-copy">确定删除「{wheel.title}」？删除后无法恢复。</p>
      <footer className="dialog-footer editor-footer-actions">
        <button type="button" className="secondary-button" onClick={onClose}>取消</button>
        <button type="button" className="primary-button destructive-button" onClick={onDelete}>确认删除</button>
      </footer>
    </Modal>
  )
}
