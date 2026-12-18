// All artwork is in local vector coordinates. Cache repeated shapes at the
// current display scale so a moving flower costs just one draw call at rest.
export function randomSource(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

export function horizon(x) {
  return 0.55 - 0.14 * Math.abs(x * 2 - 1) ** 1.45 + 0.009 * Math.sin(x * 12)
}

function gradient(ctx, x, y, dx, dy, colors) {
  const fill = ctx.createLinearGradient(x, y, dx, dy)
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color))
  return fill
}

function tile(size, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.ceil(size)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / 160, canvas.height / 160)
  ctx.translate(80, 80)
  paint(ctx)
  return canvas
}

const petal = new Path2D('M0 3 C-9 -5 -27 -38 -14 -61 Q-8 -72 0 -75 C11 -72 19 -58 19 -46 Q20 -22 0 3Z')
const fold = new Path2D('M0 0 Q-9 -43 0 -75 Q-2 -38 0 0')
const veins = new Path2D('M-2 -7 Q-15 -47 -4 -69 M-3 -10 Q-21 -47 -8 -66 M3 -11 Q14 -48 4 -69 M4 -12 Q20 -42 9 -64')
const rim = new Path2D('M-17 -40 Q-20 -65 0 -75 Q14 -70 18 -51')

// Angle, breadth and foreshortened length of each petal, back to front.
export const blooms = [
  [[-0.65, 0.8, 1], [0.28, 1.13, 0.94], [1.48, 0.77, 1], [-1.52, 0.76, 0.97], [2.64, 0.86, 0.66]],
  [[0.02, 1.06, 0.92], [-1.26, 0.63, 1.05], [1.17, 0.58, 1.06], [-2.02, 0.65, 0.79], [2.09, 0.61, 0.76]],
  [[-0.26, 0.94, 0.98], [0.86, 0.66, 1.02], [-1.29, 0.67, 1], [1.71, 0.71, 0.95], [-2.64, 0.84, 0.57]],
]

function paintPetal(ctx, pale) {
  ctx.fillStyle = gradient(ctx, -19, -40, 19, -40, pale
    ? ['#4f6779', '#99afc5', '#e4f0f8', '#97acc1', '#678299', '#c7d9e9']
    : ['#23374a', '#465f72', '#8397a1', '#526c80', '#2d485b', '#587184'])
  ctx.fill(petal)
  ctx.fillStyle = gradient(ctx, 0, 1, 0, -72, ['#34351edb', '#65737954', '#ccdeeb00', '#f8feff30'])
  ctx.fill(petal)
  ctx.fillStyle = '#fbffff55'
  ctx.fill(fold)
  ctx.strokeStyle = '#f5fcff50'
  ctx.lineWidth = 0.72
  ctx.stroke(veins)
  ctx.strokeStyle = '#eef9ffc4'
  ctx.lineWidth = 1.5
  ctx.stroke(rim)
}

function paintCenter(ctx) {
  for (const [x, y] of [[-14, -32], [12, -28], [3, -39], [-5, -26], [19, -20], [-18, -18]]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(x * 0.38, y * 0.8, x, y)
    ctx.strokeStyle = '#e5d5a6'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(x, y, 1.75, 2.6, -x / 24, 0, 2 * Math.PI)
    ctx.fillStyle = '#ffdc92'
    ctx.fill()
    ctx.fillStyle = '#fff9db'
    ctx.fillRect(x - 1, y - 2, 1.6, 1.8)
  }
}

export function flowerArt(scale) {
  const size = Math.ceil(144 * scale)
  return [false, true].map(pale => ({
    petal: tile(size, ctx => paintPetal(ctx, pale)),
    center: tile(size, paintCenter),
    flowers: blooms.map(parts => [20, 56, size].map(resolution => tile(resolution, ctx => {
      for (const [turn, breadth, length] of parts) {
        ctx.save()
        ctx.rotate(turn)
        ctx.scale(breadth, length)
        paintPetal(ctx, pale)
        ctx.restore()
      }
      paintCenter(ctx)
    }))),
  }))
}

function leafTile(light, scale) {
  const canvas = document.createElement('canvas')
  const unit = Math.ceil(1.6 * scale)
  canvas.width = 30 * unit
  canvas.height = 100 * unit
  const ctx = canvas.getContext('2d')
  ctx.scale(unit, unit)
  ctx.translate(15, 100)
  ctx.fillStyle = gradient(ctx, -10, -55, 9, -55,
    ['#02080a', '#0a1d1c', light, '#071717', '#010608'])
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.bezierCurveTo(-11, -31, -19, -61, 12, -100)
  ctx.bezierCurveTo(1, -72, 20, -41, 0, 0)
  ctx.fill()
  ctx.strokeStyle = '#94bce337'
  ctx.lineWidth = 0.95
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.quadraticCurveTo(-9, -59, 12, -100)
  ctx.stroke()
  return canvas
}

// The horizon, foliage and pinpoints of reflected light are painted only on resize.
export function paintMeadow(canvas, width, height, scale) {
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  const random = randomSource(7713)
  for (let i = 0; i < width / 26; i++) {
    ctx.fillStyle = 'rgba(196,222,255,' + (0.16 + random() * 0.57) + ')'
    ctx.beginPath()
    ctx.arc(random() * width, random() * height * 0.53, 0.3 + random() * 0.65, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let row = 0; row < 3; row++) {
    ctx.fillStyle = ['#0a131b', '#0b1b20', '#051114'][row]
    ctx.beginPath()
    ctx.moveTo(0, height)
    for (let x = 0; x <= width + 4; x += 4) {
      const y = horizon(x / width) + row * 0.026 + 0.015 * Math.sin(x / 90 + row * 2)
      ctx.lineTo(x, y * height + random() * 3)
    }
    ctx.lineTo(width, height)
    ctx.fill()
  }

  const lights = ['#1d363c', '#15272b', '#28454e', '#122424', '#0d1e20']
  const leaves = lights.map(color => leafTile(color, scale))
  const density = Math.round(width * 3.8)
  for (let i = 0; i < density; i++) {
    const depth = i / density
    const x = random()
    const y = (horizon(x) + 0.012 + depth ** 1.65 * 0.76) * height
    const length = (8 + depth ** 2.4 * height * 0.29) * (0.46 + random() * 0.84)
    ctx.save()
    ctx.translate(x * width, y)
    ctx.rotate((random() - 0.5) * 2.6)
    ctx.drawImage(leaves[i % leaves.length], -length * 0.15, -length, length * 0.3, length)
    ctx.restore()
    if (random() < 0.07 && depth > 0.32) {
      const tip = x * width + (random() - 0.5) * length
      ctx.beginPath()
      ctx.moveTo(x * width, y)
      ctx.quadraticCurveTo(tip, y - length * 0.9, tip, y - length)
      ctx.strokeStyle = '#273526'
      ctx.lineWidth = length * 0.016
      ctx.stroke()
      ctx.beginPath()
      const radius = Math.min(width * 0.011, length * 0.032)
      ctx.ellipse(tip, y - length, radius, radius * 1.25, x - 0.5, 0, Math.PI * 2)
      ctx.fillStyle = gradient(ctx, tip, y - length - radius, tip, y - length + radius,
        ['#c4d7e2', '#746f57', '#131f19'])
      ctx.fill()
    }
  }
  ctx.fillStyle = '#b8d4ee'
  for (let i = 0; i < width * 3.5; i++) {
    const x = random()
    const depth = random() ** 1.7
    const y = horizon(x) + 0.024 + depth * 0.135 + 0.016 * Math.sin(18 * x + depth * 4)
    const r = (0.52 + random() * 1.2) * (0.81 + depth)
    ctx.beginPath()
    ctx.ellipse(x * width, y * height, r, r * 0.66, random() - 0.5, 0, Math.PI * 2)
    ctx.globalAlpha = 0.12 + random() * 0.62
    ctx.fill()
  }
  ctx.globalAlpha = 1
  const shade = width < 768
    ? gradient(ctx, 0, height * 0.4, 0, height * 0.8, ['#02050bd9', '#02050b52', '#02050b00'])
    : gradient(ctx, 0, 0, width, 0, ['#02050bbe', '#02050ba8', '#02050b40', '#02050b00'])
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, width, height)
}
