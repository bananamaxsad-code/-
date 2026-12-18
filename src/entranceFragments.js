// Соседние фрагменты используют одни и те же вершины и координаты текстуры.
function makePolygons(width, height, columns) {
  const rows = 4
  const corners = Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns + 1 }, (_, column) => {
      const x = column / columns
      return {
        x: width * (column === 1 ? x + Math.sin(row * 2.2) * 0.12 : x),
        y: height * (row === 0 || row === rows ? row / rows : row / rows - (x - 0.5) * 0.12),
      }
    }),
  )

  const polygons = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const top = corners[row]
      const bottom = corners[row + 1]
      polygons.push([top[column], top[column + 1], bottom[column + 1], bottom[column]])
    }
  }
  return polygons
}

function foldFrames(x, y, width, height, index) {
  const centerX = x - width / 2
  const centerY = y - height / 2
  const drift = (index % 2 === 0 ? -1 : 1) * width * 0.035
  // Общая траектория стягивает кольцо, затем отдельные участки
  // скользят по дуге, расправляются и открывают исходный интерфейс.
  return [
    { transform: 'none', opacity: 1, offset: 0, easing: 'ease-in-out' },
    {
      transform: `translate(${-centerY * 0.025}px, ${centerX * 0.025}px) rotate(1.4deg) scale(1.04)`,
      opacity: 1,
      offset: 0.21,
      easing: 'cubic-bezier(.36, 0, .54, 1)',
    },
    {
      transform: `translate(${-centerY * 0.15 + drift}px, ${-centerY * 0.52 + centerX * 0.18}px)
        rotate(${12 - (centerY * 25) / height}deg) scale(0.94, 0.62)`,
      opacity: 1,
      offset: 0.45,
      easing: 'cubic-bezier(.34, 0, .24, 1)',
    },
    {
      transform: `translate(${centerX * 0.04 + drift}px, ${centerY * 0.06 - centerX * 0.025}px)
        rotate(${(centerY * 4) / height}deg) scale(1.07, 0.34)`,
      opacity: 0.72,
      offset: 0.67,
      easing: 'cubic-bezier(.19, .5, .28, 1)',
    },
    { transform: 'translate(0, 0) rotate(0) scale(1.14, 0.08)', opacity: 0, offset: 1 },
  ]
}

export function foldDisk(field, portrait, duration) {
  const width = field.clientWidth
  const height = field.clientHeight
  const imageHeight = portrait ? width * 1.25 : Math.min(height, width * (0.351 / 0.284))
  const imageWidth = portrait ? width : imageHeight * (2880 / 1320)
  const imageLeft = (width - imageWidth) / 2
  const imageTop = (height - imageHeight) / 2
  const columns = width < 900 || matchMedia('(pointer: coarse)').matches ? 2 : 3
  const elements = document.createDocumentFragment()
  const layers = makePolygons(width, height, columns).map((points, index) => {
    const left = Math.min(...points.map(({ x }) => x)) - 1
    const top = Math.min(...points.map(({ y }) => y)) - 1
    const right = Math.max(...points.map(({ x }) => x)) + 1
    const bottom = Math.max(...points.map(({ y }) => y)) + 1
    const x = (left + right) / 2
    const y = (top + bottom) / 2
    // Небольшой нахлёст закрывает субпиксельные зазоры, пока изображение целое.
    const outline = points.map((point) => {
      const px = point.x - left + Math.sign(point.x - x)
      const py = point.y - top + Math.sign(point.y - y)
      return `${px}px ${py}px`
    })
    const piece = document.createElement('div')
    piece.className = 'disk-fragment'
    Object.assign(piece.style, {
      left: left + 'px',
      top: top + 'px',
      width: right - left + 'px',
      height: bottom - top + 'px',
      clipPath: `polygon(${outline.join(', ')})`,
      backgroundSize: `${imageWidth}px ${imageHeight}px`,
      backgroundPosition: `${imageLeft - left}px ${imageTop - top}px`,
    })
    elements.append(piece)
    return { piece, frames: foldFrames(x, y, width, height, index), index }
  })

  field.append(elements)
  const animations = layers.map(({ piece, frames, index }) => {
    const delay = duration * (index / layers.length) * 0.085
    return piece.animate(frames, { delay, duration: duration * 0.96 - delay, fill: 'both' })
  })
  return () => {
    animations.forEach((animation) => animation.cancel())
    field.replaceChildren()
  }
}
