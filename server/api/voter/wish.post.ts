import { enforceRateLimit } from '~/server/utils/security'
import { clearVoterSession, requireVoterSession } from '~/server/utils/session'
import { createVoterWish, findVoterById } from '~/server/utils/sheets-db'

const WISH_COLORS = ['amber', 'emerald', 'sky', 'purple', 'rose'] as const

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'voter-wish', 10, 60_000)

  const session = requireVoterSession(event)
  const body = await readBody<{ wish?: string }>(event)
  const cleanWish = String(body?.wish || '').trim()

  if (cleanWish.length < 3) {
    throw createError({ statusCode: 422, statusMessage: 'Harapan minimal terdiri dari 3 karakter.' })
  }
  if (cleanWish.length > 500) {
    throw createError({ statusCode: 422, statusMessage: 'Harapan maksimal 500 karakter.' })
  }

  const voter = await findVoterById(session.voterId, true)
  if (!voter || !voter.has_voted) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Anda harus menyelesaikan pencoblosan sebelum mengirim harapan.',
    })
  }

  const color = WISH_COLORS[Math.floor(Math.random() * WISH_COLORS.length)]!
  await createVoterWish({
    voter_id: voter.id,
    student_name: voter.name || 'Anonim',
    student_class: voter.class_name || '',
    wish: cleanWish,
    color_tag: color,
    is_visible: true,
  })

  clearVoterSession(event)

  return {
    ok: true,
    message: 'Pesan harapan Anda berhasil dikirim ke Pohon Harapan! Terima kasih telah menyalurkan hak suara Anda.',
  }
})
