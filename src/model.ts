export const palette = [
  '#EA7374', '#F2B857', '#EA82B5', '#B18BE6', '#8FD9F5', '#A3E4B5',
  '#F6DE78', '#F6A990', '#91C9EF', '#C3AFEA', '#8CDDD3', '#F1AFCE',
] as const
export const colorNames = [
  '珊瑚红', '杏子橙', '莓果粉', '香芋紫', '晴空蓝', '薄荷绿',
  '奶油黄', '蜜桃橙', '雾蓝', '薰衣草紫', '海盐绿', '樱花粉',
]
export const emojiChoices = ['🥣', '🍜', '🎲', '🍱', '☕️', '🍰', '🎬', '🎮', '🎵', '🧭', '✨', '🎯']
export const MAX_WEIGHT = 1_000_000
export const STORAGE_KEY = 'turntable:v1'

export interface Item {
  id: string
  label: string
  weight: number
  color: string
}

export interface Wheel {
  id: string
  emoji: string
  title: string
  items: Item[]
}

export interface Settings {
  duration: number
  sound: boolean
  withoutReplacement: boolean
  showProbabilities: boolean
}

export interface Data {
  wheels: Wheel[]
  activeId: string
  settings: Settings
  drawn: Record<string, string[]>
}

const defaultSettings: Settings = { duration: 4, sound: true, withoutReplacement: false, showProbabilities: false }

export function newId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16).padStart(8, '0')).join('')
}

export function wheelFromLabels(emoji: string, title: string, labels: string[]): Wheel {
  return {
    id: newId(), emoji, title,
    items: labels.map((label, index) => ({
      id: newId(), label, weight: 1, color: palette[index % palette.length],
    })),
  }
}

function defaultData(): Data {
  const wheels = [
    wheelFromLabels('🥣', '吃什么早餐', ['豆浆', '煎饼果子', '鸡蛋', '面条', '馒头', '包子', '油条']),
    wheelFromLabels('🍜', '中午吃什么', ['盖浇饭', '麻辣烫', '拉面', '轻食沙拉', '汉堡薯条', '煲仔饭']),
    wheelFromLabels('🎲', '周末干嘛', ['看电影', '逛公园', '在家躺平', '喝咖啡', '打游戏', '去运动']),
  ]
  return { wheels, activeId: wheels[0].id, settings: defaultSettings, drawn: {} }
}

export function validWeight(weight: number) {
  return Number.isInteger(weight) && weight >= 1 && weight <= MAX_WEIGHT
}

export function loadData(): Data {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (!stored) return defaultData()
    const data = JSON.parse(stored) as Data
    if (!Array.isArray(data.wheels) || !data.wheels.length || !data.wheels.every((wheel) =>
      typeof wheel.id === 'string' && typeof wheel.title === 'string' && Boolean(wheel.title.trim()) &&
      typeof wheel.emoji === 'string' && Array.isArray(wheel.items) && wheel.items.length >= 2 &&
      wheel.items.every((item) => typeof item.id === 'string' && typeof item.label === 'string' &&
        Boolean(item.label.trim()) && validWeight(item.weight) && /^#[0-9a-f]{6}$/i.test(item.color)),
    )) return defaultData()

    const duration = data.settings?.duration
    const settings: Settings = {
      duration: Number.isFinite(duration) && duration >= 1 && duration <= 10
        ? Math.round(duration * 2) / 2 : defaultSettings.duration,
      sound: typeof data.settings?.sound === 'boolean' ? data.settings.sound : defaultSettings.sound,
      withoutReplacement: data.settings?.withoutReplacement === true,
      showProbabilities: data.settings?.showProbabilities === true,
    }
    const drawn = Object.fromEntries(data.wheels.map((wheel) => {
      const raw = data.drawn?.[wheel.id]
      return [wheel.id, Array.isArray(raw) ? [...new Set(raw)].filter((id) => wheel.items.some((item) => item.id === id)) : []]
    }))
    const activeId = data.wheels.some((wheel) => wheel.id === data.activeId) ? data.activeId : data.wheels[0].id
    return { wheels: data.wheels, activeId, settings, drawn }
  } catch {
    return defaultData()
  }
}

export function probability(weight: number, total: number) {
  if (!weight || !total) return '0%'
  const percent = weight * 100 / total
  if (percent < 0.01) return '<0.01%'
  if (percent > 99.99 && weight < total) return '>99.99%'
  return `${Number(percent.toFixed(2))}%`
}
