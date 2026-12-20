import { Logo } from '../Logo/Logo'
import { DownloadButton } from '../DownloadButton/DownloadButton'
import './Header.css'

export function Header() {
  return (
    <header className="wrap">
      <Logo />
      <nav aria-label="Main">
        <a href="#faq">FAQ</a>
        <DownloadButton compact showQR />
      </nav>
    </header>
  )
}
