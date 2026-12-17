import { enforceRateLimit } from '~/server/utils/security'
import { clearVoterSession, getVoterSession } from '~/server/utils/session'
import {
  findVoterById,
  formatCandidatePublic,
  getCandidatesRaw,
  getSettingsMap,
  prefetchTabs,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'voter-booth-read', 40, 60_000)

  const session = getVoterSession(event)
  if (!session) {
    throw createError({ statusCode: 401, statusMessage: 'Sesi pemilih tidak ditemukan.' })
  }

  await prefetchTabs(['settings', 'voters', 'candidates'])
  const [settings, voter, rawCandidates] = await Promise.all([
    getSettingsMap(),
    findVoterById(session.voterId),
    getCandidatesRaw(),
  ])

  if (!voter) {
    clearVoterSession(event)
    throw createError({ statusCode: 401, statusMessage: 'Akun pemilih tidak ditemukan.' })
  }

  if (voter.is_banned) {
    clearVoterSession(event)
    throw createError({
      statusCode: 403,
      statusMessage: `Akun Anda telah diblokir/diban oleh panitia. Alasan: ${
        voter.ban_reason || 'Pelanggaran tata tertib.'
      }`,
    })
  }

  if ((settings.is_active ?? '1') !== '1' && !voter.has_voted) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Sesi pemilihan telah ditutup oleh panitia.',
    })
  }

  return {
    voter: {
      id: voter.id,
      nis: voter.nis,
      name: voter.name,
      class_name: voter.class_name,
      attendance_number: voter.attendance_number,
      has_voted: voter.has_voted,
      voted_at: voter.voted_at,
      // Consistent stored receipt hash across refreshes
      receipt_hash: voter.vote_hash || '',
    },
    candidates: rawCandidates.map((c) => formatCandidatePublic(c)),
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
  }
})
