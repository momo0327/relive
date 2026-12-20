import { PhoneFrame } from '../PhoneFrame/PhoneFrame'
import './HeroMockup.css'
export function HeroMockup() {
  return (
    <PhoneFrame>
      <img
        src="./trips.webp"
        fetchPriority="high"
        alt="Relive on iPhone showing events in Thailand and Portugal"
      />
      <div className="status" aria-hidden="true">
        <strong>9:41</strong>
        <i></i>
        <svg viewBox="0 0 83 15" fill="currentColor">
          <rect x="0" y="9" width="3.6" height="6" rx=".8" />
          <rect x="5" y="6" width="3.6" height="9" rx=".8" />
          <rect x="10" y="3" width="3.6" height="12" rx=".8" />
          <rect x="15" width="3.6" height="15" rx=".8" />
          <path d="M24.5 5a14 14 0 0 1 20 0l-2.4 2.3a11 11 0 0 0-15.2 0zM28.2 8.6a9 9 0 0 1 12.6 0l-2.4 2.3a5.6 5.6 0 0 0-7.8 0zM31.8 12.1a4 4 0 0 1 5.4 0l-2.7 2.8z" />
          <rect
            x="50"
            y="1"
            width="28"
            height="13"
            rx="4"
            stroke="currentColor"
            fill="none"
            opacity=".5"
          />
          <rect x="51.8" y="2.8" width="24.4" height="9.4" rx="2.3" />
          <path d="M80 5q4 2.5 0 5" opacity=".5" />
        </svg>
      </div>
    </PhoneFrame>
  )
}
