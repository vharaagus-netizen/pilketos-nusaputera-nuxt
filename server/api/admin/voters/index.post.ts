import { generateUniqueToken } from '~/server/utils/security'
import { requireAdminSession } from '~/server/utils/session'
import { createVotersBatch, getVoters } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const body = await readBody<{
    nis?: string
    name?: string
    class_name?: string
    attendance_number?: number | string | null
    gender?: string
    token?: string
  }>(event)

  const nis = String(body?.nis || '').trim()
  const name = String(body?.name || '').trim()
  const class_name = String(body?.class_name || '').trim()
  const rawAtt = body?.attendance_number
  const attendance_number =
    rawAtt !== null && rawAtt !== undefined && String(rawAtt).trim() !== ''
      ? Number(rawAtt)
      : null
  const gender = String(body?.gender || 'L').trim().toUpperCase() === 'P' ? 'P' : 'L'
  let token = String(body?.token || '').trim().toUpperCase()

  if (!nis || nis.length > 50) {
    throw createError({ statusCode: 422, statusMessage: 'NIS wajib diisi (maks 50 karakter).' })
  }
  if (!name || name.length > 255) {
    throw createError({ statusCode: 422, statusMessage: 'Nama pemilih wajib diisi.' })
  }
  if (!class_name || class_name.length > 100) {
    throw createError({ statusCode: 422, statusMessage: 'Kelas wajib dipilih.' })
  }
  if (attendance_number !== null && (!Number.isInteger(attendance_number) || attendance_number < 1 || attendance_number > 60)) {
    throw createError({ statusCode: 422, statusMessage: 'Nomor absen harus angka antara 1 sampai 60.' })
  }

  const existing = await getVoters(true)
  if (existing.some((v) => v.nis === nis)) {
    throw createError({ statusCode: 422, statusMessage: `NIS ${nis} sudah terdaftar.` })
  }

  const tokenSet = new Set(existing.map((v) => v.token))
  if (!token) {
    token = generateUniqueToken(tokenSet)
  } else if (tokenSet.has(token)) {
    throw createError({ statusCode: 422, statusMessage: `Token ${token} sudah digunakan pemilih lain.` })
  }

  const [created] = await createVotersBatch([
    {
      nis,
      name,
      class_name,
      attendance_number,
      gender,
      token,
    },
  ])

  return {
    ok: true,
    voter: created,
    message: 'Pemilih baru berhasil ditambahkan.',
  }
})
