import { requireAdminSession } from '~/server/utils/session'
import {
  getClassQuotas,
  getSettingsMap,
  getVoters,
  prefetchTabs,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const q = getQuery(event)
  const search = String(q.search || '').trim().toLowerCase()
  const filterClass = String(q.class || '').trim()
  const filterStatus = String(q.status || '').trim()
  const includePrint = q.print === '1'
  const page = Math.max(1, Number(q.page) || 1)
  const perPage = 15

  await prefetchTabs(['settings', 'voters'])
  const [settings, voters, baseQuotas] = await Promise.all([
    getSettingsMap(),
    getVoters(),
    getClassQuotas(),
  ])

  const totalCount = voters.length
  const votedCount = voters.filter((v) => v.has_voted).length
  const unvotedCount = voters.filter((v) => !v.has_voted && !v.is_banned).length
  const bannedCount = voters.filter((v) => v.is_banned).length

  // Single-pass class aggregation & quota stats
  const classGrouped = new Map<string, { count: number; minAbsen: number | null; maxAbsen: number | null }>()
  for (const v of voters) {
    if (!v.class_name) continue
    const entry = classGrouped.get(v.class_name) || { count: 0, minAbsen: null, maxAbsen: null }
    entry.count += 1
    if (v.attendance_number !== null) {
      entry.minAbsen = entry.minAbsen === null ? v.attendance_number : Math.min(entry.minAbsen, v.attendance_number)
      entry.maxAbsen = entry.maxAbsen === null ? v.attendance_number : Math.max(entry.maxAbsen, v.attendance_number)
    }
    classGrouped.set(v.class_name, entry)
  }

  const classQuotas: Record<string, number> = { ...baseQuotas }
  for (const [cls, stats] of classGrouped.entries()) {
    if (!(cls in classQuotas)) {
      classQuotas[cls] = stats.count || 36
    }
  }

  const classStats: Record<
    string,
    { current: number; target: number; min_absen: number | null; max_absen: number | null; is_complete: boolean }
  > = {}
  for (const [cls, targetRaw] of Object.entries(classQuotas)) {
    const target = Number(targetRaw) || 36
    const stats = classGrouped.get(cls) || { count: 0, minAbsen: null, maxAbsen: null }
    classStats[cls] = {
      current: stats.count,
      target,
      min_absen: stats.minAbsen,
      max_absen: stats.maxAbsen,
      is_complete: stats.count >= target && stats.minAbsen === 1 && stats.maxAbsen === target,
    }
  }

  let filtered = [...voters]
  if (search) {
    filtered = filtered.filter(
      (v) =>
        v.name.toLowerCase().includes(search) ||
        v.nis.toLowerCase().includes(search) ||
        v.token.toLowerCase().includes(search)
    )
  }
  if (filterClass) {
    filtered = filtered.filter((v) => v.class_name === filterClass)
  }
  if (filterStatus === 'voted') {
    filtered = filtered.filter((v) => v.has_voted)
  } else if (filterStatus === 'unvoted') {
    filtered = filtered.filter((v) => !v.has_voted && !v.is_banned)
  } else if (filterStatus === 'banned') {
    filtered = filtered.filter((v) => v.is_banned)
  }

  filtered.sort((a, b) => {
    const cCmp = a.class_name.localeCompare(b.class_name)
    if (cCmp !== 0) return cCmp
    const aAtt = a.attendance_number ?? 9999
    const bAtt = b.attendance_number ?? 9999
    if (aAtt !== bAtt) return aAtt - bAtt
    return a.name.localeCompare(b.name)
  })

  const totalFiltered = filtered.length
  const lastPage = Math.max(1, Math.ceil(totalFiltered / perPage))
  const safePage = Math.min(page, lastPage)
  const items = filtered.slice((safePage - 1) * perPage, safePage * perPage)

  const classes = Array.from(new Set(voters.map((v) => v.class_name).filter(Boolean))).sort()

  return {
    items,
    all_print_voters: includePrint ? filtered : [],
    pagination: {
      page: safePage,
      per_page: perPage,
      total: totalFiltered,
      last_page: lastPage,
    },
    stats: {
      total: totalCount,
      voted: votedCount,
      unvoted: unvotedCount,
      banned: bannedCount,
    },
    allow_registration: (settings.allow_registration ?? '0') === '1',
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    classes,
    class_quotas: classQuotas,
    class_stats: classStats,
  }
})
