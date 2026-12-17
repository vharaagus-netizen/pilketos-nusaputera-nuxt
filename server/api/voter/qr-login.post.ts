import { enforceRateLimit } from '~/server/utils/security'
import { setVoterSession } from '~/server/utils/session'
import { getSettingsMap, getVoters, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'voter-qr-login', 20, 60_000)

  const body = await readBody<{ token?: string }>(event)
  const rawToken = String(body?.token || '').trim().toUpperCase()
  if (!rawToken) {
    throw createError({ statusCode: 400, statusMessage: 'QR Code / Token tidak valid.' })
  }

  await prefetchTabs(['settings', 'voters'], true)
  const settings = await getSettingsMap()
  if ((settings.is_active ?? '1') !== '1') {
    throw createError({
      statusCode: 403,
      statusMessage: 'Sesi pemilihan belum dibuka atau telah ditutup.',
    })
  }

  const normalized = rawToken.replace(/[-\s]/g, '')
  const voters = await getVoters()
  const voter = voters.find((v) => {
    const t = v.token.toUpperCase()
    return t === rawToken || t.replace(/[-\s]/g, '') === normalized
  })

  if (!voter) {
    throw createError({
      statusCode: 404,
      statusMessage: 'QR Code / Token tidak valid atau tidak ditemukan.',
    })
  }

  if (voter.is_banned) {
    throw createError({
      statusCode: 403,
      statusMessage: `Akun ${voter.name} telah diblokir/diban oleh panitia. Alasan: ${
        voter.ban_reason || 'Pelanggaran tata tertib.'
      }`,
    })
  }

  if (voter.has_voted) {
    throw createError({
      statusCode: 409,
      statusMessage: `Pemilih ${voter.name} sudah menggunakan hak suara sebelumnya.`,
    })
  }

  setVoterSession(event, voter.id)
  return { ok: true, voter_name: voter.name }
})
