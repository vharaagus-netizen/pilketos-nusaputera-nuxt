import { enforceRateLimit, generateUniqueToken } from '~/server/utils/security'
import { setVoterSession } from '~/server/utils/session'
import { createVotersBatch, getSettingsMap, getVoters, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'voter-register', 10, 60_000)

  const body = await readBody<{
    name?: string
    class_name?: string
    attendance_number?: number | string
    nis?: string
    gender?: string
  }>(event)

  const name = String(body?.name || '').trim()
  const className = String(body?.class_name || '').trim()
  const attNum = Number(body?.attendance_number)
  const rawNis = String(body?.nis || '').trim()
  const gender = String(body?.gender || 'L').trim().toUpperCase() === 'P' ? 'P' : 'L'

  if (name.length < 2 || name.length > 255) {
    throw createError({ statusCode: 422, statusMessage: 'Nama lengkap siswa wajib diisi (minimal 2 karakter).' })
  }
  if (!className || className.length > 50) {
    throw createError({ statusCode: 422, statusMessage: 'Silakan pilih kelas yang valid.' })
  }
  if (!Number.isInteger(attNum) || attNum < 1 || attNum > 60) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Nomor absen wajib diisi angka antara 1 sampai 60.',
    })
  }
  if (rawNis.length > 50) {
    throw createError({ statusCode: 422, statusMessage: 'NIS maksimal 50 karakter.' })
  }

  await prefetchTabs(['settings', 'voters'], true)
  const settings = await getSettingsMap()

  if ((settings.allow_registration ?? '0') !== '1') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Pendaftaran pemilih mandiri sedang dinonaktifkan oleh panitia.',
    })
  }

  if ((settings.is_active ?? '1') !== '1') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Pendaftaran pemilih ditutup karena sesi pemilihan belum dibuka atau telah berakhir.',
    })
  }

  const voters = await getVoters()

  // Check duplicate class + attendance_number
  const existingByAbsen = voters.find(
    (v) => v.class_name.toLowerCase() === className.toLowerCase() && v.attendance_number === attNum
  )

  if (existingByAbsen) {
    if (existingByAbsen.has_voted) {
      throw createError({
        statusCode: 409,
        statusMessage: `Siswa kelas ${className} dengan No. Absen ${attNum} sudah mencoblos sebelumnya.`,
      })
    }
    // SECURITY FIX: Do NOT leak existing voter's secret token in alert message!
    throw createError({
      statusCode: 409,
      statusMessage: `Data untuk kelas ${className} No. Absen ${attNum} sudah terdaftar di DPT. Silakan masuk menggunakan token Anda atau hubungi panitia bila lupa token.`,
    })
  }

  let finalNis = rawNis
  const existingNis = new Set(voters.map((v) => v.nis))
  if (finalNis !== '') {
    if (existingNis.has(finalNis)) {
      throw createError({ statusCode: 422, statusMessage: 'Nomor Induk Siswa (NIS) sudah terdaftar.' })
    }
  } else {
    const classCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6)
    const baseNis = `${classCode}-${String(attNum).padStart(2, '0')}`
    finalNis = baseNis
    let counter = 1
    while (existingNis.has(finalNis)) {
      finalNis = `${baseNis}-${counter++}`
    }
  }

  const tokenSet = new Set(voters.map((v) => v.token))
  const token = generateUniqueToken(tokenSet)

  const [created] = await createVotersBatch([
    {
      nis: finalNis,
      name,
      class_name: className,
      attendance_number: attNum,
      gender,
      token,
    },
  ])

  if (!created) {
    throw createError({ statusCode: 500, statusMessage: 'Gagal menyimpan data pemilih.' })
  }

  setVoterSession(event, created.id)

  return {
    ok: true,
    voter: {
      id: created.id,
      name: created.name,
      class_name: created.class_name,
      attendance_number: created.attendance_number,
      nis: created.nis,
    },
    message: `Pendaftaran berhasil! Selamat datang, ${created.name}.`,
  }
})
