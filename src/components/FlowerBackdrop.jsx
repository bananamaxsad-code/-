import { useEffect, useRef } from 'react'
import { mountFlowerField } from '../flowers'

export function FlowerBackdrop() {
  const field = useRef(null)

  useEffect(() => mountFlowerField(field.current), [])

  return (
    <svg ref={field} className="flower-backdrop" aria-hidden="true" focusable="false">
      <defs>
        <path
          id="meadow-petals"
          fill="currentColor"
          d="M-1.6-2.2C-5-5.3-3.8-10.5-.8-10.7C2.5-11 3.5-6.3 1.8-2.6C4.7-6.8 9.1-7.5 10-4.5C11.1-1.6 7.1.4 3.3.5C7.2 1.4 9.5 5.1 7.4 7.5C5.4 9.8 2 6.2.9 3.2C1.4 7.1-.7 11.1-3.4 10.1C-6.2 9.1-5.1 5.3-2.3 2.4C-6.1 5.1-10.8 4.5-10.9 1.5C-11-1.5-6.1-3.3-1.6-2.2Z"
        />
        <g id="meadow-blossom">
          <use href="#meadow-petals" />
          <path fill="#fff" opacity=".26" d="M-1.7-2.9C-3.4-5.6-3.1-8.6-.9-9.6C-1.3-7.8-.9-5.2-.1-3.7ZM4-1.5C6.1-4.8 8.3-5.4 9.4-4.4C8.4-3 6.6-2.4 4-1.5Z" />
          <path fill="none" stroke="#344353" strokeWidth=".48" opacity=".24" d="M-.2-.3Q-1.3-3.3-.9-6.3M.8-.5Q4-2 6.4-3.3M.3 1.1Q2.7 3.9 5.1 5.1M-1 .9Q-2.7 3.6-3.4 5.9M-1.3.2Q-4.5.4-6.6 1.5" />
          <circle r="1.42" fill="#758995" />
          <circle cx="-.35" cy="-.35" r=".53" fill="#f2e7d5" />
        </g>
        <g id="meadow-starflower">
          <path
            fill="currentColor"
            d="M-1.2-2.3C-4.2-5.2-3-10.3-.4-10.3C2.1-10.4 2.9-6 1.4-2.4C2.8-5.7 6.8-8 8.4-6C10-4 7.2-.7 3.7.2C7.5-.7 10.7.5 10.5 2.9C10.1 5.6 5.7 5.9 2.6 3.3C5.5 6.4 4.9 10.3 2.8 10.8C.3 11.3-1.3 7.7-.5 4C-1.9 7.6-5.1 9.8-7 8.1C-8.8 6.5-7 3.3-3.6 1.7C-7.4 2.8-11 1.5-10.7-.9C-10.4-3.4-5.1-4.2-1.2-2.3Z"
          />
          <path fill="#fff" opacity=".19" d="M-.9-2.3Q-3.7-7.5-.5-9.6Q-1.1-5.7.3-3.2ZM3 1Q7.9-.3 9.6 2.8Q6.6 1.4 3.2 2.1Z" />
          <circle cx="-.2" cy=".45" r="1.2" fill="#798c9b" />
        </g>
      </defs>
      <g data-meadow-sky fill="#d5e0f9" />
      <g data-meadow-distance fill="#cedcee" />
      <g data-meadow-flowers />
    </svg>
  )
}
