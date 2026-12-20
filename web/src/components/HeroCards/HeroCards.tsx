import { CardGrid } from '../CardGrid/CardGrid'
import './HeroCards.css'

export function HeroCards() {
  return (
    <div className="hero-backdrop" aria-hidden="true">
      <CardGrid layout="backdrop" eager />
    </div>
  )
}
