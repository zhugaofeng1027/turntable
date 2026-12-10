import { useEffect, useState } from 'react'
import { Check, ChevronRight, Copy, List, Plus, SquarePen, Trash2 } from 'lucide-react'
import { DeleteDialog, SettingsSheet, WheelEditor } from './Dialogs'
import { loadData, newId, STORAGE_KEY, type Wheel } from './model'
import { WheelView } from './WheelView'

type Tab = 'wheel' | 'list'
type Overlay = { type: 'settings' } | { type: 'editor'; wheel?: Wheel } | { type: 'delete'; wheel: Wheel }
const emptyRound: string[] = []

function WheelIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="2.1" fill="currentColor" stroke="none" />
      <path d="M12 5v3.3m0 7.4V19M5 12h3.3m7.4 0H19M7.1 7.1l2.3 2.3m5.2 5.2 2.3 2.3m0-9.8-2.3 2.3m-5.2 5.2-2.3 2.3" />
    </svg>
  )
}

export function App() {
  const [data, setData] = useState(loadData)
  const [tab, setTab] = useState<Tab>('wheel')
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [spinning, setSpinning] = useState(false)
  const [wheelVersion, setWheelVersion] = useState(0)
  const active = data.wheels.find(({ id }) => id === data.activeId) ?? data.wheels[0]

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)) } catch { /* The app remains usable when storage is blocked or full. */ }
  }, [data])

  const close = () => setOverlay(null)

  function select(wheel: Wheel) {
    setData((before) => ({ ...before, activeId: wheel.id }))
    setTab('wheel')
  }

  function save(wheel: Wheel) {
    setData((before) => {
      const exists = before.wheels.some(({ id }) => id === wheel.id)
      const wheels = exists ? before.wheels.map((entry) => entry.id === wheel.id ? wheel : entry) : [...before.wheels, wheel]
      const ids = new Set(wheel.items.map(({ id }) => id))
      const drawn = (before.drawn[wheel.id] ?? []).filter((id) => ids.has(id))
      return { ...before, wheels, drawn: { ...before.drawn, [wheel.id]: drawn } }
    })
    if (wheel.id === active.id) setWheelVersion((version) => version + 1)
    close()
  }

  function duplicate(wheel: Wheel) {
    const copy = { ...wheel, id: newId(), title: `${Array.from(wheel.title).slice(0, 76).join('')} 副本`,
      items: wheel.items.map((item) => ({ ...item, id: newId() })) }
    setData((before) => {
      const wheels = [...before.wheels]
      wheels.splice(wheels.findIndex(({ id }) => id === wheel.id) + 1, 0, copy)
      return { ...before, wheels }
    })
  }

  function remove(wheel: Wheel) {
    setData((before) => {
      if (before.wheels.length <= 1) return before
      const wheels = before.wheels.filter(({ id }) => id !== wheel.id)
      const drawn = { ...before.drawn }
      delete drawn[wheel.id]
      return { ...before, wheels, activeId: before.activeId === wheel.id ? wheels[0].id : before.activeId, drawn }
    })
    close()
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>{tab === 'wheel' ? '转盘' : '列表'}</h1>
        {tab === 'list' && (
          <button type="button" className="add-wheel circle-button" aria-label="新建转盘"
            onClick={() => setOverlay({ type: 'editor' })}><Plus /></button>
        )}
      </header>
      <div className="app-content" hidden={tab !== 'wheel'}>
        <WheelView key={`${active.id}:${wheelVersion}:${data.settings.withoutReplacement}`}
          wheel={active} settings={data.settings} drawn={data.drawn[active.id] ?? emptyRound}
          onSpinning={setSpinning}
          onDraw={(id) => setData((before) => ({
            ...before, drawn: { ...before.drawn, [active.id]: [...(before.drawn[active.id] ?? []), id] },
          }))}
          onReset={() => setData((before) => ({ ...before, drawn: { ...before.drawn, [active.id]: [] } }))}
          onSettings={() => setOverlay({ type: 'settings' })}
          onEdit={() => setOverlay({ type: 'editor', wheel: active })} />
      </div>
      {tab === 'list' && (
        <main className="app-content list-page">
          <div className="list-heading"><h2>我的转盘</h2><span>{data.wheels.length} 个</span></div>
          <ul className="wheel-list">
            {data.wheels.map((wheel) => {
              const current = wheel.id === active.id
              return (
                <li className={`wheel-card${current ? ' wheel-card-active' : ''}`} key={wheel.id}>
                  <button type="button" className="card-select" onClick={() => select(wheel)}
                    aria-label={`使用转盘：${wheel.title}`} aria-current={current ? 'true' : undefined}>
                    <span className="card-emoji" aria-hidden="true">{wheel.emoji}</span>
                    <span className="card-main">
                      <span className="card-title">{wheel.title}</span>
                      <span className="card-meta">
                        {wheel.items.length} 个条目
                        {current && <span className="active-tag"><Check size={11} /> 使用中</span>}
                      </span>
                    </span>
                    <ChevronRight size={19} className="card-chevron" aria-hidden="true" />
                    <span className="card-summary">{wheel.items.map(({ label }) => label).join(' · ')}</span>
                  </button>
                  <div className="card-actions">
                    <button type="button" aria-label={`编辑：${wheel.title}`}
                      onClick={() => setOverlay({ type: 'editor', wheel })}><SquarePen size={15} /> 编辑</button>
                    <button type="button" aria-label={`复制：${wheel.title}`}
                      onClick={() => duplicate(wheel)}><Copy size={15} /> 复制</button>
                    <button type="button" aria-label={`删除：${wheel.title}`} disabled={data.wheels.length <= 1}
                      title={data.wheels.length <= 1 ? '至少保留一个转盘' : undefined}
                      onClick={() => setOverlay({ type: 'delete', wheel })}><Trash2 size={15} /> 删除</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </main>
      )}
      <nav className="tab-bar" aria-label="主导航">
        <button type="button" aria-current={tab === 'wheel' ? 'page' : undefined} onClick={() => setTab('wheel')}>
          <WheelIcon /><span>转盘</span>
        </button>
        <button type="button" aria-current={tab === 'list' ? 'page' : undefined} onClick={() => setTab('list')}
          disabled={spinning}>
          <List aria-hidden="true" /><span>列表</span>
        </button>
      </nav>
      {overlay?.type === 'settings' && (
        <SettingsSheet settings={data.settings} onClose={close}
          onChange={(patch) => setData((before) => ({ ...before, settings: { ...before.settings, ...patch } }))} />
      )}
      {overlay?.type === 'editor' && <WheelEditor wheel={overlay.wheel} onClose={close} onSave={save} />}
      {overlay?.type === 'delete' && <DeleteDialog wheel={overlay.wheel} onClose={close} onDelete={() => remove(overlay.wheel)} />}
    </div>
  )
}
