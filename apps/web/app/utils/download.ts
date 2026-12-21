/**
 * Saves text as a file through a temporary object URL and a download link. The data never leaves
 * the page: the blob: URL refers to memory in this document.
 */
export function downloadText(fileName: string, text: string, type = 'application/json'): void {
  downloadBlob(fileName, new Blob([text], { type }))
}

/** Saves binary data, such as a generated ZIP archive, as a file. */
export function downloadBytes(fileName: string, bytes: ArrayBuffer, type: string): void {
  downloadBlob(fileName, new Blob([bytes], { type }))
}

/** Saves a blob, such as a rendered PNG, as a file. */
export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  // Revoked on the next task: the click starts the download synchronously, but some browsers read
  // the URL slightly later.
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
