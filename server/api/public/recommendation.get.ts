import {
  formatCandidatePublic,
  getCandidatesRaw,
  getSettingsMap,
  prefetchTabs,
} from '~/server/utils/sheets-db'

function limitText(str: string, max: number): string {
  const clean = str.trim()
  if (clean.length <= max) return clean
  return clean.slice(0, max - 3).trimEnd() + '...'
}

function getLinePoint(text: string | undefined, idx: number, limit = 140): string {
  if (!text || !text.trim()) return ''
  const lines = text.trim().split(/[\r\n]+/).filter((l) => l.trim() !== '')
  const target = (lines[idx] ?? lines[0] ?? '').trim()
  const clean = target.replace(/^(\d+[.)]|[-*])\s*/, '').trim()
  return limitText(clean || text, limit)
}

export default defineEventHandler(async () => {
  await prefetchTabs(['settings', 'candidates'])
  const [settings, rawCandidates] = await Promise.all([
    getSettingsMap(),
    getCandidatesRaw(),
  ])

  const candidates = rawCandidates.map((c) => formatCandidatePublic(c))

  if (candidates.length === 0) {
    return {
      school_name: settings.school_name || 'SMA Nusaputera Semarang',
      period: settings.period || '2026/2027',
      is_active: (settings.is_active ?? '1') === '1',
      candidates: [],
      questions: [],
    }
  }

  const NEUTRAL_BADGE_COLOR = '#475569'
  const optionLabel = (idx: number) => `Opsi ${String.fromCharCode(65 + idx)}`

  const questions = [
    {
      id: 1,
      category: 'Visi & Arah Gerak',
      icon: '🎯',
      title: 'Gagasan visi masa depan sekolah seperti apa yang paling kamu idamkan?',
      description: 'Pilih gagasan utama kepemimpinan OSIS yang paling selaras dengan impianmu untuk kemajuan sekolah kita.',
      options: candidates.map((c, idx) => ({
        target_candidate: c.candidate_number,
        badge: optionLabel(idx),
        text: limitText(
          c.vision || 'Mewujudkan OSIS yang aspiratif, berintegritas, dan membawa kemajuan sekolah.',
          160
        ),
        subtext: '',
        color: NEUTRAL_BADGE_COLOR,
      })),
    },
    {
      id: 2,
      category: 'Misi & Prioritas Aksi',
      icon: '🚀',
      title: 'Langkah kerja dan misi aksi apa yang menurutmu paling mendesak diwujudkan?',
      description: 'Pilih komitmen aksi nyata yang paling kamu harapkan segera dijalankan oleh kepengurusan OSIS baru.',
      options: candidates.map((c, idx) => ({
        target_candidate: c.candidate_number,
        badge: optionLabel(idx),
        text:
          getLinePoint(c.mission, 0) ||
          limitText(c.vision || 'Meningkatkan kegiatan yang membangun potensi dan bakat siswa.', 140),
        subtext: getLinePoint(c.mission, 1) || '',
        color: NEUTRAL_BADGE_COLOR,
      })),
    },
    {
      id: 3,
      category: 'Program Kerja Unggulan',
      icon: '🏆',
      title: 'Program kerja atau kegiatan seperti apa yang paling ingin kamu ikuti di sekolah?',
      description: 'Pilih program unggulan yang menurutmu paling bermanfaat, seru, dan berdampak positif bagi siswa.',
      options: candidates.map((c, idx) => ({
        target_candidate: c.candidate_number,
        badge: optionLabel(idx),
        text:
          getLinePoint(c.programs, 0) ||
          getLinePoint(c.mission, 1) ||
          c.slogan ||
          'Agenda kegiatan kreatif dan inovatif bagi seluruh siswa',
        subtext: getLinePoint(c.programs, 1) || '',
        color: NEUTRAL_BADGE_COLOR,
      })),
    },
    {
      id: 4,
      category: 'Motto & Nilai Kepemimpinan',
      icon: '💡',
      title: 'Motto dan semangat kepemimpinan mana yang paling menginspirasimu?',
      description: 'Nilai karakter utama yang ingin kamu lihat tercermin dalam diri ketua & wakil ketua OSIS yang memimpin.',
      options: candidates.map((c, idx) => {
        const mottoText = c.motto || c.slogan || limitText(c.vision, 90)
        return {
          target_candidate: c.candidate_number,
          badge: optionLabel(idx),
          text: `"${mottoText}"`,
          subtext: '',
          color: NEUTRAL_BADGE_COLOR,
        }
      }),
    },
    {
      id: 5,
      category: 'Gaya Kepemimpinan & Semangat',
      icon: '👑',
      title: 'Semangat perubahan dan fokus aksi seperti apa yang paling pas denganmu?',
      description: 'Pilih fokus gerakan kepemimpinan OSIS yang menurutmu paling dibutuhkan siswa saat ini.',
      options: candidates.map((c, idx) => ({
        target_candidate: c.candidate_number,
        badge: optionLabel(idx),
        text:
          c.slogan ||
          getLinePoint(c.programs, 2) ||
          getLinePoint(c.mission, 2) ||
          limitText(c.vision || 'Memajukan sekolah dengan dedikasi dan karya nyata.', 140),
        subtext: getLinePoint(c.programs, 2) && c.slogan ? getLinePoint(c.programs, 2) : '',
        color: NEUTRAL_BADGE_COLOR,
      })),
    },
  ]

  return {
    school_name: settings.school_name || 'SMA Nusaputera Semarang',
    period: settings.period || '2026/2027',
    is_active: (settings.is_active ?? '1') === '1',
    candidates,
    questions,
  }
})
