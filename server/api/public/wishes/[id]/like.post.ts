import { enforceRateLimit } from '~/server/utils/security'
import { getVoterWishes, updateVoterWishById } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'like-wish', 40, 60_000)

  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID harapan tidak valid.' })
  }

  const wishes = await getVoterWishes()
  const existing = wishes.find((w) => w.id === id)
  if (!existing || !existing.is_visible) {
    throw createError({ statusCode: 404, statusMessage: 'Pesan harapan tidak ditemukan.' })
  }

  const updated = await updateVoterWishById(id, { incrementLike: true })
  return { ok: true, likes_count: updated.likes_count }
})
