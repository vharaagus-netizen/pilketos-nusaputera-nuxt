import { requireAdminSession } from '~/server/utils/session'
import { getSettingsMap, getVoterWishes, prefetchTabs } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const q = getQuery(event)
  const search = String(q.search || '').trim().toLowerCase()
  const visibility = String(q.visibility || 'all')
  const filterClass = String(q.class || '').trim()
  const page = Math.max(1, Number(q.page) || 1)
  const perPage = 12

  await prefetchTabs(['settings', 'voter_wishes'])
  const [settings, allWishes] = await Promise.all([getSettingsMap(), getVoterWishes()])

  const totalWishes = allWishes.length
  const visibleCount = allWishes.filter((w) => w.is_visible).length
  const hiddenCount = allWishes.filter((w) => !w.is_visible).length
  const availableClasses = Array.from(
    new Set(allWishes.map((w) => w.student_class).filter(Boolean))
  ).sort()

  let filtered = [...allWishes].sort((a, b) => b.id - a.id)
  if (search) {
    filtered = filtered.filter(
      (w) =>
        w.wish.toLowerCase().includes(search) ||
        w.student_name.toLowerCase().includes(search) ||
        w.student_class.toLowerCase().includes(search)
    )
  }
  if (visibility === 'visible') {
    filtered = filtered.filter((w) => w.is_visible)
  } else if (visibility === 'hidden') {
    filtered = filtered.filter((w) => !w.is_visible)
  }
  if (filterClass) {
    filtered = filtered.filter((w) => w.student_class === filterClass)
  }

  const totalFiltered = filtered.length
  const lastPage = Math.max(1, Math.ceil(totalFiltered / perPage))
  const safePage = Math.min(page, lastPage)
  const items = filtered.slice((safePage - 1) * perPage, safePage * perPage)

  return {
    items,
    pagination: {
      page: safePage,
      per_page: perPage,
      total: totalFiltered,
      last_page: lastPage,
    },
    stats: {
      total: totalWishes,
      visible: visibleCount,
      hidden: hiddenCount,
    },
    show_global_wishes: (settings.show_wishes ?? '1') === '1',
    available_classes: availableClasses,
  }
})
