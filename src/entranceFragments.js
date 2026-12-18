// Геометрия диска совпадает с проекцией в blackHole.js.
// Две верхние дуги питают заголовок, нижняя — перчатку, передний край — обе кнопки.
const streams = [
  { selector: 'h1 span:first-child', radius: 1.43, start: 0.16, bend: -0.15 },
  { selector: 'h1 span:last-child', radius: 1, start: 0.21, bend: -0.09 },
  { selector: '.presentation .product-image', radius: -1.22, start: 0.18, bend: 0.27 },
  { selector: '.hero-cta button:first-child', side: -1, start: 0.26, bend: 0.12 },
  { selector: '.hero-cta button:last-child', side: 1, start: 0.3, bend: 0.17 },
]

function smooth(time) {
  const t = Math.max(0, Math.min(time, 1))
  return t * t * (3 - 2 * t)
}

function drawLabel(ctx, element, box) {
  const style = getComputedStyle(element)
  const icon = element.querySelector('svg')
  if (icon) {
    ctx.beginPath()
    if (ctx.roundRect)
      ctx.roundRect(0.5, 0.5, box.width - 1, box.height - 1, parseFloat(style.borderRadius))
    else ctx.rect(0.5, 0.5, box.width - 1, box.height - 1)
    ctx.fillStyle = style.backgroundColor
    ctx.strokeStyle = style.borderColor
    ctx.fill()
    ctx.stroke()
    const bounds = icon.getBoundingClientRect()
    ctx.save()
    ctx.translate(bounds.x - box.x, bounds.y - box.y)
    ctx.scale(bounds.width / 24, bounds.height / 24)
    ctx.strokeStyle = style.color
    ctx.lineWidth = Number(icon.getAttribute('stroke-width'))
    ctx.lineCap = ctx.lineJoin = 'round'
    icon.querySelectorAll('path').forEach((path) => ctx.stroke(new Path2D(path.getAttribute('d'))))
    ctx.restore()
  }

  const text = document.createRange()
  text.selectNodeContents(element.firstChild)
  const bounds = text.getBoundingClientRect()
  ctx.fillStyle = style.color
  ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
  ctx.letterSpacing = style.letterSpacing
  const metrics = ctx.measureText(element.textContent)
  const baseline =
    box.height / 2 +
    (metrics.fontBoundingBoxAscent !== undefined
      ? (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2
      : parseFloat(style.fontSize) * 0.36)
  ctx.translate(bounds.left - box.left, baseline)
  ctx.scale(bounds.width / metrics.width, 1)
  ctx.fillText(element.textContent, 0, 0)
}

// Только пять небольших текстур. Привязка берётся из фактической вёрстки,
// в том числе при переносе кнопок и изменении размеров шрифта.
function captureTarget(element, box, ratio) {
  const image = element.querySelector('img')
  if (image && !image.naturalWidth) return
  const texture = document.createElement('canvas')
  texture.width = Math.ceil(box.width * ratio)
  texture.height = Math.ceil(box.height * ratio)
  const ctx = texture.getContext('2d')
  ctx.scale(ratio, ratio)
  if (image) {
    const bounds = image.getBoundingClientRect()
    ctx.drawImage(image, bounds.x - box.x, bounds.y - box.y, bounds.width, bounds.height)
  } else {
    drawLabel(ctx, element, box)
  }
  return texture
}

function buildRibbon(stream, width, height, ratio, mobile) {
  const element = document.querySelector('.hero ' + stream.selector)
  const box = element.getBoundingClientRect()
  if (box.top >= height || !box.width) return
  const texture = captureTarget(element, box, ratio)
  const unit = Math.min(height * 0.284, width * 0.351)
  const count = 3 * Math.ceil(Math.max(box.width, unit * 1.6) / (mobile ? 10.5 : 9))
  const columns = Array.from({ length: count + 1 }, (_, index) => {
    const u = index / count
    const angle = (u - 0.5) * 2.45
    let x, y
    if (stream.radius) {
      x = Math.abs(stream.radius) * Math.sin(angle)
      y = -stream.radius * Math.cos(angle)
    } else {
      x = (u - 0.5 + stream.side * 0.5) * 1.46
      y = 0.185 + 0.035 * (1 - x * x)
    }
    return {
      fromX: width / 2 + unit * (x * 0.986 + y * 0.164),
      fromY: height / 2 + unit * (y * 0.986 - x * 0.164),
      toX: box.left + box.width * u,
      bend: unit * stream.bend * Math.sin(u * Math.PI),
      delay: (stream.side === 1 ? 1 - u : u) * 0.16,
      u,
    }
  })
  return { ...stream, element, texture, columns, box, unit, ratio }
}

function paintRibbon(ctx, ribbon, time) {
  const { columns, box, unit, start } = ribbon
  const progress = (time - start) / 0.49
  if (progress <= 0) return
  const texture = (ribbon.texture ??= captureTarget(ribbon.element, box, ribbon.ratio))
  if (progress >= 1) {
    if (texture) ctx.drawImage(texture, box.left, box.top, box.width, box.height)
    return
  }

  const centerY = box.y + box.height * 0.5
  const travel = smooth(progress / 0.96)
  for (const point of columns) {
    const t = smooth((progress - point.delay) / 0.84)
    const arc = 4 * t * (1 - t)
    point.x = point.fromX + (point.toX - point.fromX) * travel
    point.y = point.fromY + (centerY - point.fromY) * t + arc * point.bend
    point.height = 1 + (box.height - 1) * smooth((t - 0.16) / 0.84)
  }
  if (texture) {
    ctx.globalAlpha = smooth((progress - 0.23) / 0.33)
    // Убираем нахлёст полос до смены на цельную текстуру, чтобы буквы не дёргались.
    const overlap = 0.55 * (1 - smooth((progress - 0.72) / 0.27))
    for (let i = 0; i < columns.length - 1; i++) {
      const col = columns[i]
      const next = columns[i + 1]
      const h = (col.height + next.height) * 0.5
      const top = (col.y + next.y - h) / 2
      ctx.drawImage(
        texture,
        col.u * texture.width,
        0,
        texture.width / (columns.length - 1),
        texture.height,
        col.x,
        top,
        next.x - col.x + overlap,
        h,
      )
    }
  }

  // Длинные блики расплетаются веером вдоль той же кривой, что и будущие элементы.
  const light = smooth(progress / 0.19) * (1 - smooth((progress - 0.41) / 0.37))
  const spread = unit * (0.008 + 0.049 * Math.sin(progress * Math.PI))
  const highlight = ctx.createLinearGradient(columns[0].x, 0, columns.at(-1).x, 0)
  highlight.addColorStop(0, 'transparent')
  highlight.addColorStop(0.13, '#d6d5d4')
  highlight.addColorStop(0.5, '#fffaf1')
  highlight.addColorStop(0.87, '#d6d5d4')
  highlight.addColorStop(1, 'transparent')
  ctx.strokeStyle = highlight
  for (let lane = -2; lane <= 2; lane++) {
    ctx.beginPath()
    for (let i = 0; i < columns.length; i += 3) {
      const point = columns[i]
      const y = point.y + lane * spread * (0.46 + 0.36 * Math.sin(point.u * 6 + progress * 4))
      ctx.lineTo(point.x, y)
    }
    if (lane === 0) {
      ctx.lineWidth = Math.min(9, unit * 0.045)
      ctx.globalAlpha = light * 0.11
      ctx.stroke()
    }
    ctx.lineWidth = lane === 0 ? 1.45 : 0.75
    ctx.globalAlpha = light * (lane === 0 ? 0.95 : 0.38)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

export function assembleHero(canvas, duration) {
  const mobile = matchMedia('(max-width: 899px), (pointer: coarse)').matches
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt((mobile ? 570000 : 1600000) / (width * height)))
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')
  ctx.scale(ratio, ratio)
  const ribbons = streams
    .map((stream) => buildRibbon(stream, width, height, ratio, mobile))
    .filter(Boolean)
  return (start) => {
    let frame
    function draw(now) {
      const t = (now - start) / duration
      if (t >= 0.16) {
        ctx.clearRect(0, 0, width, height)
        for (const ribbon of ribbons) paintRibbon(ctx, ribbon, t)
      }
      if (t < 0.82) frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }
}
