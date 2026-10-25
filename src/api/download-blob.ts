import type { DownloadedFile } from './http'

/** Saves a downloaded file through a temporary object URL. */
export const downloadBlob = ({ blob, filename }: DownloadedFile, fallbackName: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename ?? fallbackName
  link.click()
  // Revoked on the next task: the click has started the download by then.
  setTimeout(() => URL.revokeObjectURL(url))
}
