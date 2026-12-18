const svgNamespace = 'http://www.w3.org/2000/svg'
const nightColors = ['#eef4ff', '#e3eeed', '#c2d5ee', '#eee2ec', '#d2e4ee']
const lightColors = ['#53697a', '#4e716f', '#566687', '#76637e', '#506b7e']
const petalAngle = (Math.PI * 2) / 5

function randomSource(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function horizonAt(x) {
  return 0.51 - 0.17 * Math.min(1, Math.abs(x * 2 - 1)) + 0.025 * Math.sin(x * 12 + 0.8)
}

function smallBlossom(x, y, radius, angle) {
  function point(turn, distance) {
    return `${(x + Math.cos(turn) * distance).toFixed(1)} ${(y + Math.sin(turn) * distance).toFixed(1)}`
  }

  const inside = radius * 0.47
  const outside = radius * 1.37
  let shape = `M${point(angle - petalAngle / 2, inside)}`
  for (let i = 0; i < 5; i++) {
    const turn = angle + i * petalAngle
    shape += `C${point(turn - 0.32, outside)} ${point(turn + 0.32, outside)} ${point(turn + petalAngle / 2, inside)}`
  }
  return `${shape}Z`
}

function makeDistantFlowers(group, width, heroHeight) {
  const phone = width < 768
  const columns = phone ? 12 : 20
  const random = randomSource(20118)
  const fragment = document.createDocumentFragment()
  const clusters = Array.from({ length: columns * 2 }, (_, index) => {
    const column = index % columns
    const row = Math.floor(index / columns)
    const x = (column + 0.5) / columns
    let shape = ''
    for (let i = 0; i < (phone ? 17 : 30); i++) {
      const position = (column + random()) / columns
      const y = heroHeight * (horizonAt(position) + row * 0.083 + random() ** 1.45 * 0.14)
      const radius = (0.62 + random() * 1.34) * (1 + row * 0.28)
      shape += smallBlossom(position * width, y, radius, random() * Math.PI * 2)
    }
    const node = document.createElementNS(svgNamespace, 'path')
    node.setAttribute('d', shape)
    fragment.append(node)
    return { node, x, row, phase: random() * Math.PI * 2 }
  })
  group.replaceChildren(fragment)
  return clusters
}

function makeFlowers(group, count) {
  const random = randomSource(72913)
  const fragment = document.createDocumentFragment()
  const flowers = Array.from({ length: count }, (_, index) => {
    const node = document.createElementNS(svgNamespace, 'use')
    const depth = ((index + random()) / count) ** 1.46
    const x = random() * 1.06 - 0.03
    const tint = Math.floor(random() * nightColors.length)
    const blossom = random() < 0.63 ? '#meadow-blossom' : '#meadow-starflower'
    const size = (2.5 + 25 * depth ** 1.74) * (0.65 + random() * 0.68)
    const angle = random() * 360
    const tilt = 0.59 + random() * 0.41
    const phase = random() * Math.PI * 2
    const speed = 0.69 + random() * 0.64
    const slope = random() - 0.5
    node.setAttribute('href', depth < 0.36 ? '#meadow-petals' : blossom)
    node.setAttribute('opacity', '0')
    fragment.append(node)

    return {
      node, x, depth, tint, size, angle, tilt, phase, speed,
      edge: Math.min(1, Math.abs(x * 2 - 1)),
      meadowDepth: horizonAt(x) + depth ** 1.56 * 0.59 + slope * 0.09,
      pageDepth: 0.08 + depth * 0.98 + slope * 0.21,
    }
  })
  group.replaceChildren(fragment)
  return flowers
}

function makeStars(group) {
  const random = randomSource(522)
  const fragment = document.createDocumentFragment()
  for (let i = 0; i < 52; i++) {
    const star = document.createElementNS(svgNamespace, 'circle')
    star.setAttribute('cx', `${(random() * 100).toFixed(2)}%`)
    star.setAttribute('cy', `${(8 + random() * 40).toFixed(2)}%`)
    star.setAttribute('r', (0.35 + random() * 0.85).toFixed(2))
    star.setAttribute('opacity', (0.15 + random() * 0.39).toFixed(2))
    fragment.append(star)
  }
  group.append(fragment)
}

export function mountFlowerField(svg) {
  const field = svg.querySelector('[data-meadow-flowers]')
  const sky = svg.querySelector('[data-meadow-sky]')
  const distance = svg.querySelector('[data-meadow-distance]')
  const hero = document.querySelector('.hero')
  const darkSections = [...document.querySelectorAll('main [data-dark], footer[data-dark]')]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let flowers = []
  let distant = []
  let distantSize
  let regions = []
  let width, height, heroEnd, heroHeight, frame, lastFrame
  let scroll = window.scrollY
  let wake = 0

  makeStars(sky)

  function schedule() {
    if (!document.hidden) frame ??= requestAnimationFrame(draw)
  }

  function measure() {
    width = svg.clientWidth
    height = svg.clientHeight
    if (!width || !height) return

    svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
    const count = width < 768 ? 235 : width < 1100 ? 340 : 480
    if (flowers.length !== count) flowers = makeFlowers(field, count)

    regions = darkSections.map((section) => {
      const { top, bottom } = section.getBoundingClientRect()
      return { top: top + window.scrollY, bottom: bottom + window.scrollY }
    })
    heroEnd = hero.getBoundingClientRect().bottom + window.scrollY
    heroHeight = Math.min(height, heroEnd)
    const size = `${width}:${heroHeight}`
    if (size !== distantSize) {
      distant = makeDistantFlowers(distance, width, heroHeight)
      distantSize = size
    }
    schedule()
  }

  function draw(time) {
    frame = undefined
    if (!width || !height || document.hidden) return
    const moving = !reduced.matches && !document.body.classList.contains('entering')
    const elapsed = lastFrame === undefined ? 34 : Math.min(time - lastFrame, 100)
    if (moving && lastFrame !== undefined && elapsed < 28) {
      schedule()
      return
    }

    lastFrame = time
    const scrollY = window.scrollY
    const difference = scrollY - scroll
    if (moving) {
      scroll += difference * (1 - Math.exp(-elapsed / 77))
      wake = Math.max(wake * Math.exp(-elapsed / 410), Math.min(1, Math.abs(difference) / 135))
    } else {
      scroll = scrollY
      wake = 0
    }

    const heroBlend = Math.max(0, 1 - scroll / (heroEnd * 0.93))
    const composition = reduced.matches ? 1 : heroBlend
    const sizeFactor = Math.min(1.14, 0.85 + width / 3800)
    const clock = moving ? time / 1000 : 0
    const scrollPhase = scroll / 108
    sky.setAttribute('opacity', heroBlend.toFixed(2))
    distance.setAttribute('opacity', heroBlend.toFixed(2))

    if (heroBlend > 0) {
      for (const { node, x, row, phase } of distant) {
        const gust = Math.sin(clock * 0.88 + phase)
        const wave = Math.sin(scrollPhase - x * 5.1 + row * 1.06)
        const dy = gust * (1.3 + row) - wave * wake * heroHeight * (0.07 + row * 0.087)
        const shade = width < 768 ? 0.36 + row * 0.12 : 0.24 + x * 0.49
        node.setAttribute('opacity', (shade * (0.86 + gust * 0.12)).toFixed(2))
        node.setAttribute('transform', `translate(${(gust * 1.35).toFixed(1)} ${dy.toFixed(1)})`)
      }
    }

    for (const flower of flowers) {
      const { node, x, edge, depth, phase } = flower
      const gust = Math.sin(clock * flower.speed + phase)
      const meadowY = heroHeight * flower.meadowDepth
      const pageY = height * flower.pageDepth
      const groundY = pageY + (meadowY - pageY) * composition

      // Колебание проходит поперёк поля. Гребень поднимает цветы, впадина опускает их.
      const wave = scrollPhase - x * 5.1 + depth * 3.6
      const crest = Math.sin(wave)
      const crosswind = Math.cos(wave) * wake
      const lift = (crest > 0 ? crest * crest : crest * 0.43) * wake
      const y = groundY + gust * (1.1 + depth * 3.8) - lift * height * (0.16 + depth * 0.29)
      const px = x * width + gust * (0.9 + depth * 4.3) + crosswind * (2 + 19 * depth)
      const turn = flower.angle + gust * (5 + depth * 7) + crosswind * 24
      const size = flower.size * sizeFactor * (1 + Math.max(0, lift) * 0.39) / 20
      const documentY = scrollY + y
      const dark = regions.some(({ top, bottom }) => documentY >= top && documentY < bottom)

      if (dark !== flower.dark) {
        flower.dark = dark
        node.setAttribute('color', (dark ? nightColors : lightColors)[flower.tint])
      }

      let strength = 0.052 + edge * 0.17 + depth * 0.056 + Math.max(0, lift) * 0.13
      if (dark) {
        let shade = 0.28 + edge * 0.28
        if (documentY < heroEnd) {
          const vertical = y / heroHeight
          const underCopy = width < 768
            ? Math.min(1, Math.max(0.32, (vertical - 0.38) * 2.5))
            : Math.min(1, 0.26 + Math.max(x - 0.35, 0) * 1.37 + Math.max(vertical - 0.68, 0) * 1.56)
          const captionDistance = ((x - 0.89) / 0.17) ** 2 + ((vertical - 0.78) / 0.15) ** 2
          shade = underCopy * (1 - 0.53 * Math.exp(-captionDistance))
        }
        strength = (0.45 + depth * 0.49) * shade
      }
      const opacity = strength.toFixed(2)
      if (flower.opacity !== opacity) {
        flower.opacity = opacity
        node.setAttribute('opacity', opacity)
      }
      node.setAttribute('transform', `translate(${px.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${size.toFixed(3)} ${(size * flower.tilt).toFixed(3)})`)
    }

    if (moving) schedule()
  }

  function reset() {
    cancelAnimationFrame(frame)
    frame = lastFrame = undefined
    if (!document.hidden) {
      scroll = window.scrollY
      wake = 0
      schedule()
    }
  }

  const resize = new ResizeObserver(measure)
  resize.observe(svg)
  resize.observe(document.querySelector('main'))
  resize.observe(document.querySelector('footer'))
  const entrance = new MutationObserver(reset)
  entrance.observe(document.body, { attributes: true, attributeFilter: ['class'] })
  window.addEventListener('scroll', schedule, { passive: true })
  document.addEventListener('visibilitychange', reset)
  reduced.addEventListener('change', reset)
  measure()

  return () => {
    resize.disconnect()
    entrance.disconnect()
    window.removeEventListener('scroll', schedule)
    document.removeEventListener('visibilitychange', reset)
    reduced.removeEventListener('change', reset)
    cancelAnimationFrame(frame)
    field.replaceChildren()
    distance.replaceChildren()
    sky.replaceChildren()
  }
}
