import { CardGrid } from '../CardGrid/CardGrid'
import { DownloadButton } from '../DownloadButton/DownloadButton'
import './CTA.css'

type CTAProps = {
  id?: string
  variant?: 'gallery' | 'overlay'
}

export function CTA({ id, variant = 'gallery' }: CTAProps) {
  const isGallery = variant === 'gallery'
  return (
    <div className="relive-cta" id={id}>
      <section
        className={isGallery ? 'gallery-cta' : 'closing wrap'}
        aria-label="Download Relive"
      >
        <CardGrid layout={isGallery ? 'gallery' : 'backdrop'} />
        {isGallery ? (
          <h2>
            Ready to <span>relive?</span>
          </h2>
        ) : (
          <>
            <img src="./icon.webp" alt="Relive" width={84} height={84} loading="lazy" />
            <h2>Ready to relive?</h2>
          </>
        )}
        <DownloadButton showQR />
      </section>
    </div>
  )
}
