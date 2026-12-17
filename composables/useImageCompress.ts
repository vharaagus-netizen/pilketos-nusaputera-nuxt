/**
 * Compresses an image file in the browser via Canvas so uploads stay well below
 * Vercel Serverless Function's 4.5 MB body limit and upload quickly to Google Drive.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 900,
  maxHeight = 900,
  quality = 0.85
): Promise<{ file: File; previewUrl: string }> {
  const previewUrl = URL.createObjectURL(file)

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Gagal membaca file gambar.'))
    el.src = previewUrl
  })

  let { width, height } = img
  if (width > maxWidth || height > maxHeight) {
    const ratio = Math.min(maxWidth / width, maxHeight / height)
    width = Math.round(width * ratio)
    height = Math.round(height * ratio)
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { file, previewUrl }
  }
  ctx.drawImage(img, 0, 0, width, height)

  const targetMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, targetMime, quality)
  )

  if (!blob) {
    return { file, previewUrl }
  }

  const ext = targetMime === 'image/png' ? 'png' : 'jpg'
  const compressedFile = new File([blob], file.name.replace(/\.[^.]+$/, '') + '.' + ext, {
    type: targetMime,
    lastModified: Date.now(),
  })

  return { file: compressedFile, previewUrl }
}
