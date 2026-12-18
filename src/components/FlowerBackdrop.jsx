import { useEffect, useRef } from 'react'
import { mountFlowerField } from '../flowers'

export function FlowerBackdrop() {
  const field = useRef(null)

  useEffect(() => mountFlowerField(field.current), [])

  return <canvas ref={field} className="flower-backdrop" aria-hidden="true" />
}
