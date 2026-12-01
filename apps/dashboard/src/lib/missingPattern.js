import { MISSING_LINE } from '../config/dssThemes.js'

// map fill for "not recorded": white with dark diagonal lines
const patterns = new Map()
export function missingPattern(alpha = 1) {
  if (patterns.has(alpha)) return patterns.get(alpha)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 8
  const context = canvas.getContext('2d')
  context.fillStyle = `rgba(255, 255, 255, ${alpha})`
  context.fillRect(0, 0, 8, 8)
  context.strokeStyle = MISSING_LINE
  context.lineWidth = 1.6
  context.beginPath()
  for (const offset of [-8, 0, 8]) { context.moveTo(offset, 8); context.lineTo(offset + 8, 0) }
  context.stroke()
  const pattern = context.createPattern(canvas, 'repeat')
  patterns.set(alpha, pattern)
  return pattern
}
