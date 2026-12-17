import { getClientIp } from '~/server/utils/security'
import { requireVoterSession } from '~/server/utils/session'
import { recordVoteAtomic } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  const session = requireVoterSession(event)
  const body = await readBody<{ candidate_id?: number | string }>(event)
  const candidateId = Number(body?.candidate_id)

  if (!Number.isInteger(candidateId) || candidateId <= 0) {
    throw createError({ statusCode: 422, statusMessage: 'Kandidat tidak valid.' })
  }

  const result = await recordVoteAtomic(session.voterId, candidateId, getClientIp(event))

  return {
    ok: true,
    receipt_hash: result.voteHash,
    vote_time: result.voteTime,
    message: 'Terima kasih! Suara Anda telah berhasil direkam secara aman, sah, dan rahasia.',
  }
})
