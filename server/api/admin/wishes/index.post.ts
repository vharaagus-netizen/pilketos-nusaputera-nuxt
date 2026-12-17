import { requireAdminSession } from '~/server/utils/session'
import { createVoterWish } from '~/server/utils/sheets-db'
import type { VoterWishItem } from '~/types/pilketos'

const VALID_COLORS = new Set(['amber', 'emerald', 'sky', 'purple', 'rose'])

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const body = await readBody<{
    student_name?: string
    student_class?: string
    wish?: string
    color_tag?: string
    is_visible?: boolean
  }>(event)

  const student_name = String(body?.student_name || '').trim()
  const student_class = String(body?.student_class || '').trim()
  const wish = String(body?.wish || '').trim()
  const color_tag = String(body?.color_tag || 'amber').trim().toLowerCase()
  const is_visible = body?.is_visible !== false

  if (!student_name || student_name.length > 100) {
    throw createError({ statusCode: 422, statusMessage: 'Nama siswa wajib diisi.' })
  }
  if (wish.length < 2 || wish.length > 500) {
    throw createError({ statusCode: 422, statusMessage: 'Pesan harapan harus antara 2–500 karakter.' })
  }
  if (!VALID_COLORS.has(color_tag)) {
    throw createError({ statusCode: 422, statusMessage: 'Pilihan warna kartu tidak valid.' })
  }

  const created = await createVoterWish({
    voter_id: null,
    student_name,
    student_class,
    wish,
    color_tag: color_tag as VoterWishItem['color_tag'],
    is_visible,
  })

  return { ok: true, wish: created, message: 'Pesan harapan baru berhasil ditambahkan.' }
})
