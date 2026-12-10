import type { Item } from './model'

export const TAU = Math.PI * 2
export const mod = (value: number, period = TAU) => ((value % period) + period) % period

interface Sector {
  item: Item
  start: number
  end: number
}

export interface Layout {
  sectors: Sector[]
  crossings: number[]
}

export function layoutWheel(items: Item[]): Layout {
  const total = items.reduce((sum, item) => sum + item.weight, 0)
  const origin = -TAU * (items[0].weight / total) / 2
  let weight = 0
  const sectors = items.map((item) => {
    const start = origin + TAU * (weight / total)
    weight += item.weight
    return { item, start, end: origin + TAU * (weight / total) }
  })
  return { sectors, crossings: sectors.map(({ start }) => mod(-start)).sort((a, b) => a - b) }
}

function upperBound(length: number, matches: (index: number) => boolean) {
  let low = 0
  let high = length
  while (low < high) {
    const mid = Math.floor((low + high) / 2)
    if (matches(mid)) low = mid + 1
    else high = mid
  }
  return low
}

export function itemAtPointer(layout: Layout, rotation: number) {
  const { sectors } = layout
  const origin = sectors[0].start
  const angle = origin + mod(-rotation - origin)
  return sectors[Math.min(sectors.length - 1, upperBound(sectors.length, (i) => sectors[i].end <= angle))].item
}

export function crossingIndex(layout: Layout, rotation: number) {
  const revolutions = Math.floor(rotation / TAU)
  const phase = rotation - revolutions * TAU
  return revolutions * layout.crossings.length +
    upperBound(layout.crossings.length, (i) => layout.crossings[i] <= phase)
}

// Reject the unused portion of the bit range instead of applying a biased modulus.
function randomBelow(bound: bigint) {
  if (bound === 1n) return 0n
  const bits = (bound - 1n).toString(2).length
  const bytes = new Uint8Array(Math.ceil(bits / 8))
  const mask = 255 >>> (bytes.length * 8 - bits)
  let value: bigint
  do {
    crypto.getRandomValues(bytes)
    value = BigInt(bytes[0] & mask)
    for (let i = 1; i < bytes.length; i++) value = (value << 8n) | BigInt(bytes[i])
  } while (value >= bound)
  return value
}

export function pickLanding(layout: Layout) {
  const total = layout.sectors.reduce((sum, { item }) => sum + BigInt(item.weight), 0n)
  let ticket = randomBelow(total)
  const sector = layout.sectors.find(({ item }) => {
    ticket -= BigInt(item.weight)
    return ticket < 0n
  })!
  const width = sector.end - sector.start
  const padding = Math.min(width * 0.18, Math.PI / 45)
  const unit = (crypto.getRandomValues(new Uint32Array(1))[0] + 0.5) / 2 ** 32
  return { item: sector.item, angle: sector.start + padding + unit * (width - 2 * padding) }
}

export function destination(from: number, angle: number, seconds: number, reducedMotion: boolean) {
  if (reducedMotion) return from + mod(-angle - from + Math.PI) - Math.PI
  const turns = 1.5 + seconds * 0.85
  // Choose the matching final angle closest to the target travel.
  const targetPhase = mod(-angle)
  const nearest = Math.round((from + turns * TAU - targetPhase) / TAU)
  const target = targetPhase + nearest * TAU
  return target < from ? target + TAU : target
}
