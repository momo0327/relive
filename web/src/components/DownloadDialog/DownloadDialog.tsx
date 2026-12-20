import { useRef, type MouseEvent } from 'react'
import { DownloadButton } from '../DownloadButton/DownloadButton'
import './DownloadDialog.css'

export function DownloadDialog() {
  const ref = useRef<HTMLDialogElement>(null)
  function closeOnBackdrop(event: MouseEvent<HTMLDialogElement>) {
    const dialog = event.currentTarget
    if (event.target !== dialog) return
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    if (
      event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom
    )
      dialog.close()
  }
  return (
    <dialog
      id="download-dialog"
      ref={ref}
      aria-labelledby="get-title"
      onClick={closeOnBackdrop}
    >
      <button
        type="button"
        className="close"
        aria-label="Close download dialog"
        onClick={() => ref.current?.close()}
      >
        ×
      </button>
      <h2 id="get-title">Get Relive</h2>
      <p>Scan with your iPhone camera to download Relive for free.</p>
      <img
        alt="QR code for Relive on the App Store"
        width={225}
        height={225}
        src="./download.svg"
      />
      <DownloadButton label="Open App Store" />
    </dialog>
  )
}
