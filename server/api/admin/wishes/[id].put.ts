import { requireAdminSession } from '~/server/utils/session'
import { getVoterWishes, updateVoterWishById } from '~/server/utils/sheets-db'
import type { VoterWishItem } from '~/types/pilketos'

const VALID_COLORS = new Set(['amber', 'emerald', 'sky', 'purple', 'rose'])

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID harapan tidak valid.' })
  }

  const body = await readBody<{
    action?: 'toggleVisibility' | 'update'
    student_name?: string
    student_class?: string
    wish?: string
    color_tag?: string
    is_visible?: boolean
  }>(event)

  if (body?.action === 'toggleVisibility') {
    const wishes = await getVoterWishes(true)
    const found = wishes.find((w) => w.id === id)
    if (!found) throw createError({ statusCode: 404, statusMessage: 'Pesan harapan tidak ditemukan.' })
    const updated = await updateVoterWishById(id, { is_visible: !found.is_visible })
    return {
      ok: true,
      wish: updated,
      message: updated.is_visible
        ? `Pesan dari ${updated.student_name} sekarang DITAMPILKAN di Quick Count.`
        : `Pesan dari ${updated.student_name} sekarang DISEMBUNYIKAN dari Quick Count.`,
    }
  }

  const student_name = String(body?.student_name || '').trim()
  const student_class = String(body?.student_class || '').trim()
  const wish = String(body?.wish || '').trim()
  const color_tag = String(body?.color_tag || 'amber').trim().toLowerCase()
  const is_visible = Boolean(body?.is_visible)

  if (!student_name || student_name.length > 100) {
    throw createError({ statusCode: 422, statusMessage: 'Nama siswa wajib diisi.' })
  }
  if (wish.length < 2 || wish.length > 500) {
    throw createError({ statusCode: 422, statusMessage: 'Pesan harapan harus antara 2–500 karakter.' })
  }
  if (!VALID_COLORS.has(color_tag)) {
    throw createError({ statusCode: 422, statusMessage: 'Pilihan warna kartu tidak valid.' })
  }

  const updated = await updateVoterWishById(id, {
    student_name,
    student_class,
    wish,
    color_tag: color_tag as VoterWishItem['color_tag'],
    is_visible,
  })

  return { ok: true, wish: updated, message: 'Pesan harapan siswa berhasil diperbarui.' }
})
