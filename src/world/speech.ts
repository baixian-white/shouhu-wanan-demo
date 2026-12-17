export type Rect = { x: number; y: number; width: number; height: number }
type Side = 'left' | 'right' | 'above' | 'below'
type Speaker = { x: number; y: number; radius: number; top: number; bottom: number }

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max))

// Prefer the space next to the face. In a row of speakers the space above their nameplates is clearer.
export function placeSpeech(face: Speaker, bubble: Pick<Rect, 'width' | 'height'>, bounds: Rect, obstacles: Rect[], preferAbove: boolean) {
  const { x, y, radius, top, bottom } = face
  const { width, height } = bubble
  const left = bounds.x, right = left + bounds.width - width
  const high = bounds.y, low = high + bounds.height - height
  const middle = clamp(x - width / 2, left, right)
  const beside = clamp(y - height * 0.68, high, low)
  const positions: { side: Side; x: number; y: number }[] = [
    { side: 'left', x: x - radius - 17 - width, y: beside },
    { side: 'right', x: x + radius + 17, y: beside },
    { side: 'left', x: x - radius - 17 - width, y: y - height * 0.35 },
    { side: 'right', x: x + radius + 17, y: y - height * 0.35 },
    { side: 'above', x: middle, y: top - height - 16 },
    { side: 'above', x: clamp(x - 25, left, right), y: top - height - 16 },
    { side: 'above', x: clamp(x - width + 25, left, right), y: top - height - 16 },
    { side: 'below', x: middle, y: bottom + 16 },
  ]
  let best = Infinity
  let result = { x: 0, y: 0, side: 'above' as Side, tip: 0 }
  for (const candidate of positions) {
    const side = candidate.side
    const horizontal = side === 'left' || side === 'right'
    const bx = clamp(candidate.x, left, right)
    const by = clamp(candidate.y, high, low)
    const shift = Math.abs(bx - candidate.x) + Math.abs(by - candidate.y)
    const tip = horizontal ? clamp(y - by, 16, height - 16) : clamp(x - bx, 18, width - 18)
    const miss = horizontal ? Math.abs(y - by - tip) : Math.abs(x - bx - tip)
    let score = shift * 100 + miss * 2
    if (side === 'below') score += 80
    else if (horizontal === preferAbove) score += 20
    for (const obstacle of obstacles) {
      const dx = Math.min(bx + width + 5, obstacle.x + obstacle.width) - Math.max(bx - 5, obstacle.x)
      const dy = Math.min(by + height + 5, obstacle.y + obstacle.height) - Math.max(by - 5, obstacle.y)
      if (dx > 0 && dy > 0) score += 100 + dx * dy
    }
    if (score < best) {
      best = score
      result = { x: Math.round(bx), y: Math.round(by), side, tip: Math.round(tip) }
    }
  }
  return result
}
