import { backdrop, gallery, type CardColumns } from '../../data/events'
import { EventCard } from '../EventCard/EventCard'
import './CardGrid.css'

type CardGridProps = {
  layout: 'gallery' | 'backdrop'
  columns?: CardColumns
  /** Load the photos straight away (the hero, which is on screen at first paint). */
  eager?: boolean
}

export function CardGrid({ layout, columns, eager }: CardGridProps) {
  const isGallery = layout === 'gallery'
  const groups = columns ?? (isGallery ? gallery : backdrop)
  return (
    <div className={isGallery ? 'event-gallery' : 'event-wall'} aria-hidden="true">
      {groups.map((group) => (
        <div key={group.join('/')} className={isGallery ? 'gallery-column' : 'event-column'}>
          {group.map((id) => (
            <EventCard key={id} eventId={id} eager={eager} />
          ))}
        </div>
      ))}
    </div>
  )
}
