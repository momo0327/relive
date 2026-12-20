import { DownloadButton } from '../DownloadButton/DownloadButton'
import { HeroCards } from '../HeroCards/HeroCards'
import { HeroMockup } from '../HeroMockup/HeroMockup'
import './Hero.css'
export function Hero() {
  return (
    <section className="intro wrap" aria-labelledby="headline">
      <h1 id="headline">
        Live now, <span>relive later.</span>
      </h1>
      <p>A shared camera roll that unlocks when your event ends.</p>
      <DownloadButton />
      <div className="scene">
        <HeroCards />
        <HeroMockup />
        <a className="preview" href="#how" aria-label="See how Relive works">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <rect x="5.6" y="1.8" width="12.8" height="20.4" rx="3.5" />
            <path d="M10 19.2h4" strokeLinecap="round" />
          </svg>
          See how it works
        </a>
      </div>
    </section>
  )
}
