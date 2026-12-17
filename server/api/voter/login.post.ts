import { enforceRateLimit } from '~/server/utils/security'
import { setVoterSession } from '~/server/utils/session'
import { getSettingsMap, getVoters, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'voter-login', 15, 60_000)

  const body = await readBody<{ token?: string; nis?: string }>(event)
  const rawToken = String(body?.token || '').trim()
  const optionalNis = String(body?.nis || '').trim()

  if (!rawToken) {
    throw createError({ statusCode: 422, statusMessage: 'Silakan masukkan kode token pemilih Anda.' })
  }

  await prefetchTabs(['settings', 'voters'], true)
  const settings = await getSettingsMap()
  if ((settings.is_active ?? '1') !== '1') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Mohon maaf, sesi pemilihan belum dibuka atau telah ditutup oleh panitia pemilihan.',
    })
  }

  const cleanToken = rawToken.toUpperCase()
  const normalizedToken = cleanToken.replace(/[-\s]/g, '')

  const voters = await getVoters()
  const voter = voters.find((v) => {
    const t = v.token.toUpperCase()
    return t === cleanToken || t.replace(/[-\s]/g, '') === normalizedToken
  })

  if (!voter) {
    throw createError({
      statusCode: 401,
      statusMessage:
        'Kode token yang Anda masukkan salah atau belum terdaftar di DPT. Silakan periksa kembali kartu token Anda atau temui panitia pemilihan.',
    })
  }

  if (optionalNis !== '' && voter.nis !== optionalNis) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Kombinasi Token atau NIS tidak valid.',
    })
  }

  if (voter.is_banned) {
    const reason = voter.ban_reason || 'Pelanggaran tata tertib pemilihan.'
    throw createError({
      statusCode: 403,
      statusMessage: `Akun ${voter.name} telah diblokir/didiskualifikasi oleh panitia. Alasan: ${reason}`,
    })
  }

  if (voter.has_voted) {
    const waktu = voter.voted_at
      ? new Date(voter.voted_at).toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '-'
    throw createError({
      statusCode: 409,
      statusMessage: `Pemilih ${voter.name} (${voter.class_name}) sudah menggunakan hak suara pada ${waktu} WIB. Setiap token hanya dapat digunakan 1 kali.`,
    })
  }

  setVoterSession(event, voter.id)

  return {
    ok: true,
    voter: {
      id: voter.id,
      name: voter.name,
      class_name: voter.class_name,
    },
    message: `Token terverifikasi! Selamat datang, ${voter.name} (${voter.class_name}).`,
  }
})
