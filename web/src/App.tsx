import { Header } from './components/Header/Header'
import { Hero } from './components/Hero/Hero'
import { HowItWorks } from './components/HowItWorks/HowItWorks'
import { FAQ } from './components/FAQ/FAQ'
import { CTA } from './components/CTA/CTA'
import { Footer } from './components/Footer/Footer'
import { DownloadDialog } from './components/DownloadDialog/DownloadDialog'

export function App() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <HowItWorks />
        <FAQ />
        <CTA id="download-title" variant="gallery" />
      </main>
      <Footer />
      <DownloadDialog />
    </>
  )
}
