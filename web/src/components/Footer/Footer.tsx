import { Logo } from '../Logo/Logo'
import { links } from '../../data/links'
import './Footer.css'

export function Footer() {
  return (
    <footer className="wrap">
      <Logo />
      <span>© 2026 Zenia Digital AB</span>
      <a href={links.privacy}>Privacy policy</a>
      <a href={links.terms}>Terms</a>
      <a href={links.support}>Support</a>
    </footer>
  )
}
