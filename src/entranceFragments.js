function noise(value) {
  const wave = Math.sin(value * 73.197 + 31.417) * 43758.5453
  return wave - Math.floor(wave)
}

function smoothstep(t) {
  return t * t * (3 - 2 * t)
}

function fragmentPolygons(width, height) {
  const narrow = width < 768
  const columns = narrow ? 4 : 7
  const rows = narrow ? 7 : 6
  const cellWidth = width / columns
  const cellHeight = height / rows
  const points = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_, column) => {
      const seed = row * (columns + 1) + column
      return {
        x: (column + (column && column < columns ? (noise(seed) - 0.5) * 0.52 : 0)) * cellWidth,
        y: (row + (row && row < rows ? (noise(seed + 83) - 0.5) * 0.52 : 0)) * cellHeight,
      }
    }),
  )

  const shapes = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const [a, b] = [points[row][column], points[row][column + 1]]
      const [d, c] = [points[row + 1][column], points[row + 1][column + 1]]
      if (noise(column + row * columns + 29) > 0.77) {
        shapes.push([a, b, d], [b, c, d])
      } else {
        shapes.push([a, b, c, d])
      }
    }
  }
  return shapes
}

function copyFirstScreen(root, width, height) {
  const snapshot = document.createElement('div')
  snapshot.className = 'fragment-page'
  Object.assign(snapshot.style, { width: width + 'px', height: height + 'px' })
  const main = document.createElement('main')
  snapshot.append(root.querySelector('header').cloneNode(true), main)
  for (const section of root.querySelector('main').children) {
    if (section.getBoundingClientRect().top < height) main.append(section.cloneNode(true))
  }
  // Фильтр фотографии уже определён на основной странице. Сохраняем один экземпляр ID.
  snapshot.querySelectorAll('[id]').forEach((node) => node.removeAttribute('id'))
  return snapshot
}

function flightFrames(dx, dy, startAngle, seed) {
  const turn = 0.62 + noise(seed) * 0.84
  const tilt = 42 + noise(seed + 1) * 48
  const direction = noise(seed + 2) > 0.5 ? 1 : -1
  const radius = Math.hypot(dx, dy)
  const destination = Math.atan2(dy, dx)

  return Array.from({ length: 41 }, (_, index) => {
    const time = index / 40
    const travel = smoothstep(time)
    const sweep = (1 - travel) ** 1.65
    const angle = destination + turn * sweep
    const distance = radius * travel
    const x = Math.cos(angle) * distance + Math.cos(startAngle) * 22 * sweep - dx
    const y = Math.sin(angle) * distance + Math.sin(startAngle) * 9 * sweep - dy
    const grow = smoothstep(Math.min(1, time / 0.78))
    const fit = smoothstep(Math.max(0, (time - 0.62) / 0.38))
    const scale = 0.055 + grow * 0.715 + fit * 0.23
    return {
      transform: `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)
        rotateZ(${(direction * 36 * sweep).toFixed(2)}deg)
        rotateY(${(direction * tilt * sweep).toFixed(2)}deg)
        rotateX(${(-30 * sweep).toFixed(2)}deg) scale(${scale.toFixed(4)})`,
      opacity: smoothstep(Math.min(1, time / 0.18)),
    }
  })
}

function scatterLight(field, width, height, duration) {
  const count = width < 768 ? 22 : 40
  const radius = Math.min(width * 0.351, height * 0.284)
  const sparks = document.createDocumentFragment()
  const tracks = Array.from({ length: count }, (_, index) => {
    const spark = document.createElement('i')
    spark.className = 'disk-splinter'
    spark.style.width = 2 + noise(index + 120) * 9 + 'px'
    spark.style.height = 1 + noise(index + 144) * 3 + 'px'
    sparks.append(spark)
    const angle = noise(index + 95) * Math.PI * 2
    const distance = radius * (0.55 + noise(index + 189) * 1.0)
    const spread = 0.8 + noise(index + 211) * 1.1
    const frames = Array.from({ length: 21 }, (_, step) => {
      const time = step / 20
      const progress = smoothstep(time)
      const orbit = angle + progress * spread
      const length = distance * (1 + 0.92 * progress)
      const x = Math.cos(orbit) * length
      const y = Math.sin(orbit) * length * 0.59 - x * 0.19 + radius * 0.13
      return {
        transform: `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) rotate(${orbit + Math.PI / 2}rad)`,
        opacity: Math.sin(time * Math.PI) * (0.34 + noise(index + 175) * 0.63),
      }
    })
    return { spark, frames, delay: duration * (0.13 + noise(index + 411) * 0.22) }
  })
  field.append(sparks)
  return tracks.map(({ spark, frames, delay }) =>
    spark.animate(frames, { delay, duration: duration * 0.43, fill: 'both' }),
  )
}

export function assemblePage(field, root, duration) {
  const width = field.clientWidth
  const height = field.clientHeight
  const centerX = width * 0.5
  const centerY = height * 0.49
  const snapshot = copyFirstScreen(root, width, height)
  const layers = document.createDocumentFragment()
  const animations = []
  for (const [index, points] of fragmentPolygons(width, height).entries()) {
    const left = Math.min(...points.map(({ x }) => x))
    const top = Math.min(...points.map(({ y }) => y))
    const right = Math.max(...points.map(({ x }) => x))
    const bottom = Math.max(...points.map(({ y }) => y))
    const dx = (left + right) / 2 - centerX
    const dy = (top + bottom) / 2 - centerY
    const outline = points.map(({ x, y }) => `${x - left}px ${y - top}px`).join(', ')

    const fragment = document.createElement('div')
    fragment.className = 'page-fragment'
    Object.assign(fragment.style, {
      left: left + 'px',
      top: top + 'px',
      width: right - left + 'px',
      height: bottom - top + 'px',
    })
    const face = document.createElement('div')
    face.className = 'fragment-face'
    face.style.clipPath = `polygon(${outline})`
    const page = snapshot.cloneNode(true)
    page.style.left = -left + 'px'
    page.style.top = -top + 'px'
    const glow = document.createElement('div')
    glow.className = 'fragment-glow'
    glow.style.backgroundPosition = `${noise(index + 54) * 100}% ${noise(index + 69) * 100}%`
    face.append(page, glow)
    fragment.append(face)
    layers.append(fragment)

    const phase = (Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)
    const launch = duration * (0.13 + phase * 0.1 + noise(index + 7) * 0.15)
    const flight = duration * (0.84 + noise(index + 19) * 0.075) - launch
    animations.push({
      fragment,
      glow,
      launch,
      flight,
      frames: flightFrames(dx, dy, phase * 2 * Math.PI, index),
    })
  }

  const splinters = scatterLight(field, width, height, duration)
  field.append(layers)
  const running = animations.flatMap(({ fragment, glow, launch, flight, frames }) => [
    fragment.animate(frames, { delay: launch, duration: flight, fill: 'both' }),
    glow.animate(
      [
        { opacity: 1 },
        { opacity: 0.9, offset: 0.26 },
        { opacity: 0.36, offset: 0.5 },
        { opacity: 0, offset: 0.81 },
        { opacity: 0 },
      ],
      { delay: launch, duration: flight, fill: 'both', easing: 'ease-out' },
    ),
  ])
  return () => {
    splinters.forEach((animation) => animation.cancel())
    running.forEach((animation) => animation.cancel())
    field.replaceChildren()
  }
}
