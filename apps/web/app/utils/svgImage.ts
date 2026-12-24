// Turns an SVG drawing into a PNG in the browser: the SVG is loaded as an image from a blob URL
// (the CSP allows blob: images) and painted onto a canvas at twice its size, for sharp output on
// high-density screens, or smaller when that canvas would exceed the area cap. The SVG has no external references, so nothing is fetched.

/**
 * The largest canvas painted, in pixels: 16.7 million (4096 × 4096). Browsers refuse larger canvases
 * on some devices (iOS Safari caps a canvas at 16,777,216 pixels) and return a blank image, so a
 * large drawing is painted at a smaller scale instead.
 */
export const MAX_CANVAS_AREA = 4096 * 4096

/** The scale that keeps a drawing of this size within the canvas area cap, never above `scale`. */
export function pngScale(width: number, height: number, scale: number): number {
  const area = width * height * scale * scale
  return area <= MAX_CANVAS_AREA ? scale : Math.sqrt(MAX_CANVAS_AREA / (width * height))
}

/** The drawing's displayed size from its width and height attributes, in CSS pixels. */
export function svgSize(svg: string): { width: number, height: number } {
  const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement
  const width = Number.parseFloat(root.getAttribute('width') ?? '')
  const height = Number.parseFloat(root.getAttribute('height') ?? '')
  return { width: Number.isFinite(width) && width > 0 ? width : 800, height: Number.isFinite(height) && height > 0 ? height : 600 }
}

export async function svgToPng(svg: string, scale = 2): Promise<Blob> {
  const { width, height } = svgSize(svg)
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    const fitted = pngScale(width, height, scale)
    canvas.width = Math.max(1, Math.floor(width * fitted))
    canvas.height = Math.max(1, Math.floor(height * fitted))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot draw the image.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('The image could not be created.'))), 'image/png'))
  }
  finally {
    URL.revokeObjectURL(url)
  }
}
