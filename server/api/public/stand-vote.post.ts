import crypto from 'node:crypto'
import { enforceRateLimit, getClientIp } from '~/server/utils/security'
import { getStandVoteSession, setStandVoteSession } from '~/server/utils/session'
import { getSettingsMap, recordStandVote } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'stand-vote', 25, 60_000)

  const existingVote = getStandVoteSession(event)
  if (existingVote) {
    throw createError({
      statusCode: 409,
      statusMessage: `Anda sudah memberikan suara untuk Stand #0${existingVote.standNumber} (${existingVote.standName}). Maksimal 1 vote per pengunjung.`,
    })
  }

  const settings = await getSettingsMap(true)
  const standVotingActive = (settings.stand_voting_active ?? '1') === '1'
  if (!standVotingActive) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Maaf, voting Stand Terbaik sedang ditutup oleh panitia.',
    })
  }

  const body = await readBody<{ stand_id?: number | string }>(event)
  const standId = Number(body?.stand_id)
  if (!Number.isInteger(standId) || standId <= 0) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Silakan pilih salah satu stand pameran terlebih dahulu.',
    })
  }

  const ipAddress = getClientIp(event)
  const voterMarker = crypto.randomUUID().replace(/-/g, '').slice(0, 16)
  const { stand, voteCode, votedAt } = await recordStandVote({
    standId,
    voterMarker,
    ipAddress,
  })

  setStandVoteSession(event, {
    votedStandId: stand.id,
    standNumber: stand.stand_number,
    standName: stand.name,
    votedAt,
    voteCode,
  })

  return {
    ok: true,
    receipt: {
      stand_id: stand.id,
      stand_number: stand.stand_number,
      stand_name: stand.name,
      voted_at: votedAt,
      vote_code: voteCode,
    },
    message: `Terima kasih! Suara Anda untuk Stand #0${stand.stand_number} (${stand.name}) berhasil dicatat.`,
  }
})
