import type { MouseEvent } from 'react'
import { links } from '../../data/links'
import { StoreIcon } from './StoreIcon'
import './DownloadButton.css'

type DownloadButtonProps = {
  compact?: boolean
  showQR?: boolean
  label?: string
}

// Leave touch devices, modified clicks and standalone buttons on the normal link.
function openQR(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    window.matchMedia('(pointer: coarse)').matches
  )
    return
  const dialog = document.querySelector<HTMLDialogElement>('#download-dialog')
  if (!dialog?.showModal) return
  event.preventDefault()
  dialog.showModal()
}

export function DownloadButton({
  compact = false,
  showQR = false,
  label,
}: DownloadButtonProps) {
  return (
    <a
      className={compact ? 'pill' : 'pill primary'}
      href={links.appStore}
      onClick={showQR ? openQR : undefined}
    >
      <StoreIcon icon={compact ? 'qr' : 'apple'} />
      {label ?? (compact ? 'Download' : 'Download for iPhone')}
    </a>
  )
}
