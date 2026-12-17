import { fetchDriveImage } from '~/server/utils/google'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id') || ''
  const { buffer, mimeType } = await fetchDriveImage(id)

  setResponseHeaders(event, {
    'Content-Type': mimeType,
    'Content-Length': String(buffer.length),
    'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
    'X-Content-Type-Options': 'nosniff',
  })

  return buffer
})
