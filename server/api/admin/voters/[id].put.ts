import { generateUniqueToken } from '~/server/utils/security'
import { requireAdminSession } from '~/server/utils/session'
import {
  annulVoterVote,
  findVoterById,
  getVoters,
  updateVoterById,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID pemilih tidak valid.' })
  }

  const body = await readBody<{
    action?: 'update' | 'regenerateToken' | 'ban' | 'unban' | 'annulVote' | 'resetVoteStatus'
    nis?: string
    name?: string
    class_name?: string
    attendance_number?: number | string | null
    gender?: string
    token?: string
    ban_reason?: string
  }>(event)

  const action = body?.action || 'update'

  if (action === 'regenerateToken') {
    const voters = await getVoters(true)
    const found = voters.find((v) => v.id === id)
    if (!found) throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    const tokenSet = new Set(voters.map((v) => v.token))
    const newToken = generateUniqueToken(tokenSet)
    const updated = await updateVoterById(id, { token: newToken })
    return { ok: true, voter: updated, message: `Token baru untuk ${updated.name}: ${newToken}` }
  }

  if (action === 'ban') {
    const found = await findVoterById(id, true)
    if (!found) throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    if (found.has_voted) {
      await annulVoterVote(id)
    }
    const updated = await updateVoterById(id, {
      is_banned: true,
      banned_at: new Date().toISOString(),
      ban_reason: String(body?.ban_reason || '').trim() || 'Didiskualifikasi / Pelanggaran tata tertib oleh panitia',
    })
    return { ok: true, voter: updated, message: `Pemilih ${updated.name} berhasil DIBLOKIR / DIBAN.` }
  }

  if (action === 'unban') {
    const updated = await updateVoterById(id, {
      is_banned: false,
      banned_at: '',
      ban_reason: '',
    })
    return { ok: true, voter: updated, message: `Blokir akun pemilih ${updated.name} berhasil dibuka kembali.` }
  }

  if (action === 'annulVote') {
    const updated = await annulVoterVote(id)
    return {
      ok: true,
      voter: updated,
      message: `Suara pemilih ${updated.name} berhasil dibatalkan dan dikurangkan dari perolehan paslon.`,
    }
  }

  if (action === 'resetVoteStatus') {
    const found = await findVoterById(id, true)
    if (!found) throw createError({ statusCode: 404, statusMessage: 'Data pemilih tidak ditemukan.' })
    const updated = found.has_voted
      ? await annulVoterVote(id)
      : await updateVoterById(id, {
          has_voted: false,
          voted_at: '',
          voting_ip: '',
          voted_candidate_id: null,
          vote_hash: '',
        })
    return {
      ok: true,
      voter: updated,
      message: `Status pemilih ${updated.name} direset ke Belum Memilih.`,
    }
  }

  // Default: full edit update
  const nis = String(body?.nis || '').trim()
  const name = String(body?.name || '').trim()
  const class_name = String(body?.class_name || '').trim()
  const rawAtt = body?.attendance_number
  const attendance_number =
    rawAtt !== null && rawAtt !== undefined && String(rawAtt).trim() !== ''
      ? Number(rawAtt)
      : null
  const gender = String(body?.gender || 'L').trim().toUpperCase() === 'P' ? 'P' : 'L'
  const token = String(body?.token || '').trim().toUpperCase()

  if (!nis || !name || !class_name || !token) {
    throw createError({ statusCode: 422, statusMessage: 'NIS, Nama, Kelas, dan Token wajib diisi.' })
  }
  if (attendance_number !== null && (!Number.isInteger(attendance_number) || attendance_number < 1 || attendance_number > 60)) {
    throw createError({ statusCode: 422, statusMessage: 'Nomor absen harus angka 1–60.' })
  }

  const updated = await updateVoterById(id, {
    nis,
    name,
    class_name,
    attendance_number,
    gender,
    token,
  })

  return { ok: true, voter: updated, message: 'Data pemilih berhasil diperbarui.' }
})
