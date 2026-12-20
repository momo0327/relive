import { events, type EventId } from '../../data/events'
import './EventCard.css'

export function EventCard({ eventId, eager = false }: { eventId: EventId; eager?: boolean }) {
  const { title, month } = events[eventId]
  return (
    <div className="moment">
      <img
        src={`./moments/${eventId}.webp`}
        width={440}
        height={550}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        alt=""
      />
      <b>{title}</b>
      <span>{month}</span>
    </div>
  )
}
