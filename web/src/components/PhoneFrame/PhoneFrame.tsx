import type { ReactNode } from 'react'
import './PhoneFrame.css'

export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="device">
      <div className="screen">{children}</div>
      <div className="edges" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
