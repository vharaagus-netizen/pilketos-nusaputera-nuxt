import { requireAdminSession } from '~/server/utils/session'
import { getSettingsMap, upsertSettings } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const body = await readBody<{ key?: string }>(event)
  const key = body?.key
  if (key !== 'is_active' && key !== 'allow_registration' && key !== 'show_wishes' && key !== 'show_quick_count') {
    throw createError({ statusCode: 422, statusMessage: 'Key pengaturan tidak valid.' })
  }

  const settings = await getSettingsMap(true)
  const defaultVal = key === 'allow_registration' ? '0' : '1'
  const current = settings[key] ?? defaultVal
  const nextVal = current === '1' ? '0' : '1'

  await upsertSettings({ [key]: nextVal })

  let message = 'Pengaturan diperbarui.'
  if (key === 'is_active') {
    message = `Pemilihan berhasil ${nextVal === '1' ? 'dibuka' : 'ditutup'}!`
  } else if (key === 'allow_registration') {
    message =
      nextVal === '1'
        ? 'Pendaftaran mandiri siswa berhasil diaktifkan (ON).'
        : 'Pendaftaran mandiri siswa dinonaktifkan (OFF).'
  } else if (key === 'show_wishes') {
    message =
      nextVal === '1'
        ? 'Pohon Harapan kini ditampilkan di layar Quick Count publik.'
        : 'Pohon Harapan disembunyikan dari layar Quick Count publik.'
  } else if (key === 'show_quick_count') {
    message =
      nextVal === '1'
        ? 'Quick Count publik dibuka.'
        : 'Quick Count publik disembunyikan.'
  }

  return {
    ok: true,
    key,
    value: nextVal === '1',
    message,
  }
})
