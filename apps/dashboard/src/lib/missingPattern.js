import { MISSING_LINE } from '../config/dssThemes.js'

// map fill for "not recorded": white with dark diagonal lines
let pattern = null
export function missingPattern() {
  if (pattern) return pattern
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 8
  const context = canvas.getContext('2d')
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, 8, 8)
  context.strokeStyle = MISSING_LINE
  context.lineWidth = 1.6
  context.beginPath()
  for (const offset of [-8, 0, 8]) { context.moveTo(offset, 8); context.lineTo(offset + 8, 0) }
  context.stroke()
  pattern = context.createPattern(canvas, 'repeat')
  return pattern
}
