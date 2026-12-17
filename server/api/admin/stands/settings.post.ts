import { clearStandVoteSession, requireAdminSession } from '~/server/utils/session'
import { getSettingsMap, resetStandVotes, upsertSettings } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const body = await readBody<{
    action?: 'toggle_voting' | 'toggle_ranking' | 'reset_votes' | 'clear_device_lock'
  }>(event)

  const action = body?.action

  if (action === 'toggle_voting') {
    const settings = await getSettingsMap(true)
    const nextVal = (settings.stand_voting_active ?? '1') === '1' ? '0' : '1'
    await upsertSettings({ stand_voting_active: nextVal })
    return {
      ok: true,
      stand_voting_active: nextVal === '1',
      message: nextVal === '1' ? 'Voting Stand Terbaik DIBUKA!' : 'Voting Stand Terbaik DITUTUP.',
    }
  }

  if (action === 'toggle_ranking') {
    const settings = await getSettingsMap(true)
    const nextVal = (settings.show_stand_ranking ?? '1') === '1' ? '0' : '1'
    await upsertSettings({ show_stand_ranking: nextVal })
    return {
      ok: true,
      show_stand_ranking: nextVal === '1',
      message:
        nextVal === '1'
          ? 'Peringkat Stand Terbaik sekarang DITAMPILKAN ke publik.'
          : 'Peringkat Stand Terbaik sementara DISEMBUNYIKAN dari publik.',
    }
  }

  if (action === 'reset_votes') {
    await resetStandVotes()
    clearStandVoteSession(event)
    return {
      ok: true,
      message: 'Seluruh suara voting Stand Terbaik berhasil di-reset bersih (data Pilketos tetap aman).',
    }
  }

  if (action === 'clear_device_lock') {
    clearStandVoteSession(event)
    return {
      ok: true,
      message: 'Sesi vote stand pada browser ini berhasil di-reset untuk uji coba ulang.',
    }
  }

  throw createError({ statusCode: 400, statusMessage: 'Aksi pengaturan stand tidak valid.' })
})
