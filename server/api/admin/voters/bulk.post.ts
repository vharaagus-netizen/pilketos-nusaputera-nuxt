import { generateUniqueToken } from '~/server/utils/security'
import { requireAdminSession } from '~/server/utils/session'
import {
  createVotersBatch,
  DEFAULT_CLASS_QUOTAS,
  getClassQuotas,
  getVoters,
  resetAllVotersAndVotes,
  resetClassVotersAndRegenerate,
  upsertSettings,
} from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const body = await readBody<{
    action?: string
    class_name?: string
    count?: number
    force_reset?: boolean
    quotas?: Record<string, number>
  }>(event)

  const action = body?.action

  if (action === 'resetAll') {
    await resetAllVotersAndVotes()
    return {
      ok: true,
      message: 'Semua data pemilih, surat suara, dan perolehan paslon telah berhasil dihapus dan dikosongkan total.',
    }
  }

  if (action === 'generate100') {
    const voters = await getVoters(true)
    const tokenSet = new Set(voters.map((v) => v.token))
    const classes = Object.keys(DEFAULT_CLASS_QUOTAS)

    let maxNis = 20260000
    const usedNis = new Set<string>()
    const maxAbsenByClass = new Map<string, number>()

    for (const v of voters) {
      usedNis.add(v.nis)
      const numNis = /^\d+$/.test(v.nis) ? Number.parseInt(v.nis, 10) : 0
      if (numNis > maxNis) maxNis = numNis
      if (v.attendance_number !== null) {
        maxAbsenByClass.set(
          v.class_name,
          Math.max(maxAbsenByClass.get(v.class_name) || 0, v.attendance_number)
        )
      }
    }

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []

    for (let i = 1; i <= 100; i++) {
      const cls = classes[(i - 1) % classes.length]!
      const absen = (maxAbsenByClass.get(cls) || 0) + 1
      maxAbsenByClass.set(cls, absen)

      do {
        maxNis++
      } while (usedNis.has(String(maxNis)))
      usedNis.add(String(maxNis))

      batch.push({
        nis: String(maxNis),
        name: `Siswa Pemilih ${cls}-${absen}`,
        class_name: cls,
        attendance_number: absen,
        gender: i % 2 === 0 ? 'P' : 'L',
        token: generateUniqueToken(tokenSet),
      })
    }

    await createVotersBatch(batch)
    return {
      ok: true,
      count: batch.length,
      message: `Sebanyak ${batch.length} pemilih baru dengan Token Panjang Resmi telah berhasil digenerate dan siap dicetak/diekspor.`,
    }
  }

  if (action === 'sample20') {
    const voters = await getVoters(true)
    const tokenSet = new Set(voters.map((v) => v.token))
    const usedNis = new Set(voters.map((v) => v.nis))
    const classes = Object.keys(DEFAULT_CLASS_QUOTAS)
    const firstNamesL = ['Andi', 'Bagus', 'Dimas', 'Fajar', 'Hadi', 'Ilham', 'Reza', 'Surya', 'Taufik', 'Yusuf']
    const firstNamesP = ['Annisa', 'Citra', 'Dewi', 'Fitri', 'Gita', 'Laila', 'Maya', 'Nabila', 'Rina', 'Siti']
    const lastNames = ['Pratama', 'Saputra', 'Kusuma', 'Santoso', 'Wijaya', 'Nugroho', 'Wibowo', 'Siregar', 'Hidayat']

    let baseNis = 2000
    for (const v of voters) {
      const n = /^\d+$/.test(v.nis) ? Number.parseInt(v.nis, 10) : 0
      if (n > baseNis) baseNis = n
    }

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []

    for (let i = 0; i < 20; i++) {
      do {
        baseNis++
      } while (usedNis.has(String(baseNis)))
      usedNis.add(String(baseNis))

      const isMale = Math.random() >= 0.5
      const fname = isMale
        ? firstNamesL[Math.floor(Math.random() * firstNamesL.length)]!
        : firstNamesP[Math.floor(Math.random() * firstNamesP.length)]!
      const lname = lastNames[Math.floor(Math.random() * lastNames.length)]!
      const cls = classes[Math.floor(Math.random() * classes.length)]!

      batch.push({
        nis: String(baseNis),
        name: `${fname} ${lname}`,
        class_name: cls,
        attendance_number: (i % 35) + 1,
        gender: isMale ? 'L' : 'P',
        token: generateUniqueToken(tokenSet),
      })
    }

    await createVotersBatch(batch)
    return { ok: true, count: batch.length, message: `Berhasil men-generate ${batch.length} data pemilih contoh!` }
  }

  if (action === 'batchClass') {
    const className = String(body?.class_name || '').trim()
    const count = Math.max(1, Math.min(60, Number(body?.count) || 36))
    if (!className) {
      throw createError({ statusCode: 422, statusMessage: 'Kelas wajib dipilih.' })
    }

    const voters = await getVoters(true)
    const existingAbsen = new Set(
      voters
        .filter((v) => v.class_name === className && v.attendance_number !== null)
        .map((v) => v.attendance_number!)
    )
    const usedNis = new Set(voters.map((v) => v.nis))
    const tokenSet = new Set(voters.map((v) => v.token))
    const classCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6)

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []
    let skipped = 0

    for (let absen = 1; absen <= count; absen++) {
      if (existingAbsen.has(absen)) {
        skipped++
        continue
      }
      let nis = `${classCode}-${String(absen).padStart(2, '0')}`
      let suffix = 1
      while (usedNis.has(nis)) {
        nis = `${classCode}-${String(absen).padStart(2, '0')}-${suffix++}`
      }
      usedNis.add(nis)

      batch.push({
        nis,
        name: `Siswa ${className} #${absen}`,
        class_name: className,
        attendance_number: absen,
        gender: 'L',
        token: generateUniqueToken(tokenSet),
      })
    }

    await createVotersBatch(batch)
    let msg = `Berhasil membuat ${batch.length} pemilih untuk kelas ${className} (No. Absen 1 s/d ${count})!`
    if (skipped > 0) msg += ` (${skipped} nomor absen dilewati karena sudah ada).`
    return { ok: true, created: batch.length, skipped, message: msg }
  }

  if (action === 'updateQuotaCount') {
    const className = String(body?.class_name || '').trim()
    const count = Math.max(1, Math.min(60, Number(body?.count) || 36))
    if (!className) throw createError({ statusCode: 422, statusMessage: 'Nama kelas tidak valid.' })
    const quotas = await getClassQuotas()
    quotas[className] = count
    await upsertSettings({ class_quotas: JSON.stringify(quotas) })
    return { ok: true, quotas, message: `Kuota ${className} diubah menjadi ${count} siswa.` }
  }

  if (action === 'generateClassTokens') {
    const className = String(body?.class_name || '').trim()
    if (!className) throw createError({ statusCode: 422, statusMessage: 'Nama kelas wajib diisi.' })
    const quotas = await getClassQuotas()
    const count = Math.max(1, Math.min(60, Number(body?.count ?? quotas[className] ?? 36)))
    quotas[className] = count
    await upsertSettings({ class_quotas: JSON.stringify(quotas) })

    const forceReset = Boolean(body?.force_reset)
    if (forceReset) {
      const voters = await getVoters(true)
      const tokenSet = new Set(voters.filter((v) => v.class_name !== className).map((v) => v.token))
      const res = await resetClassVotersAndRegenerate(className, count, () => generateUniqueToken(tokenSet))
      return {
        ok: true,
        message: `Kelas ${className}: Kuota ${count} murid berhasil direset & digenerate ulang (Absen 1 s/d ${count}, ${res.created} token).`,
      }
    }

    const voters = await getVoters(true)
    const existingAbsen = new Set(
      voters
        .filter((v) => v.class_name === className && v.attendance_number !== null)
        .map((v) => v.attendance_number!)
    )
    const usedNis = new Set(voters.map((v) => v.nis))
    const tokenSet = new Set(voters.map((v) => v.token))
    const cleanCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase()

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []

    for (let absen = 1; absen <= count; absen++) {
      if (existingAbsen.has(absen)) continue
      let nis = `${cleanCode}-${String(absen).padStart(2, '0')}`
      let suffix = 1
      while (usedNis.has(nis)) {
        nis = `${cleanCode}-${String(absen).padStart(2, '0')}-${suffix++}`
      }
      usedNis.add(nis)

      batch.push({
        nis,
        name: `Siswa ${className} #${absen}`,
        class_name: className,
        attendance_number: absen,
        gender: absen % 2 === 0 ? 'P' : 'L',
        token: generateUniqueToken(tokenSet),
      })
    }

    await createVotersBatch(batch)
    return {
      ok: true,
      message: `Kelas ${className}: Kuota ${count} murid berhasil disetting (Absen 1 s/d ${count} urut, ${batch.length} token baru digenerate)!`,
    }
  }

  if (action === 'generateAllClassQuotas') {
    const incomingQuotas = body?.quotas
    const quotas = incomingQuotas && typeof incomingQuotas === 'object' ? { ...incomingQuotas } : await getClassQuotas()
    const voters = await getVoters(true)

    const existingAbsenByClass = new Map<string, Set<number>>()
    const usedNis = new Set<string>()
    const tokenSet = new Set<string>()
    for (const v of voters) {
      usedNis.add(v.nis)
      tokenSet.add(v.token)
      if (v.attendance_number !== null) {
        const set = existingAbsenByClass.get(v.class_name) || new Set<number>()
        set.add(v.attendance_number)
        existingAbsenByClass.set(v.class_name, set)
      }
    }

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []

    for (const [className, rawTarget] of Object.entries(quotas)) {
      const count = Math.max(1, Math.min(60, Number(rawTarget) || 36))
      quotas[className] = count
      const cleanCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
      const existingSet = existingAbsenByClass.get(className) || new Set<number>()

      for (let absen = 1; absen <= count; absen++) {
        if (existingSet.has(absen)) continue
        let nis = `${cleanCode}-${String(absen).padStart(2, '0')}`
        let suffix = 1
        while (usedNis.has(nis)) {
          nis = `${cleanCode}-${String(absen).padStart(2, '0')}-${suffix++}`
        }
        usedNis.add(nis)

        batch.push({
          nis,
          name: `Siswa ${className} #${absen}`,
          class_name: className,
          attendance_number: absen,
          gender: absen % 2 === 0 ? 'P' : 'L',
          token: generateUniqueToken(tokenSet),
        })
      }
    }

    await createVotersBatch(batch)
    await upsertSettings({ class_quotas: JSON.stringify(quotas) })

    return {
      ok: true,
      created: batch.length,
      message: `Seluruh kelas telah disesuaikan dengan kuota murid masing-masing. Sebanyak ${batch.length} token pemilih baru dengan nomor absen urut berhasil digenerate.`,
    }
  }

  if (action === 'addNewClassToQuota') {
    const className = String(body?.class_name || '').trim()
    const count = Math.max(1, Math.min(60, Number(body?.count) || 36))
    if (className.length < 2 || className.length > 30) {
      throw createError({ statusCode: 422, statusMessage: 'Nama kelas harus 2–30 karakter.' })
    }

    const quotas = await getClassQuotas()
    quotas[className] = count
    await upsertSettings({ class_quotas: JSON.stringify(quotas) })

    const voters = await getVoters(true)
    const existingAbsen = new Set(
      voters
        .filter((v) => v.class_name === className && v.attendance_number !== null)
        .map((v) => v.attendance_number!)
    )
    const usedNis = new Set(voters.map((v) => v.nis))
    const tokenSet = new Set(voters.map((v) => v.token))
    const cleanCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase()

    const batch: Array<{
      nis: string
      name: string
      class_name: string
      attendance_number: number
      gender: 'L' | 'P'
      token: string
    }> = []

    for (let absen = 1; absen <= count; absen++) {
      if (existingAbsen.has(absen)) continue
      let nis = `${cleanCode}-${String(absen).padStart(2, '0')}`
      let suffix = 1
      while (usedNis.has(nis)) {
        nis = `${cleanCode}-${String(absen).padStart(2, '0')}-${suffix++}`
      }
      usedNis.add(nis)
      batch.push({
        nis,
        name: `Siswa ${className} #${absen}`,
        class_name: className,
        attendance_number: absen,
        gender: absen % 2 === 0 ? 'P' : 'L',
        token: generateUniqueToken(tokenSet),
      })
    }

    await createVotersBatch(batch)
    return {
      ok: true,
      message: `Kelas baru ${className} (${count} murid) berhasil ditambahkan dan token urut telah digenerate!`,
    }
  }

  if (action === 'removeClassFromQuota') {
    const className = String(body?.class_name || '').trim()
    const quotas = await getClassQuotas()
    delete quotas[className]
    await upsertSettings({ class_quotas: JSON.stringify(quotas) })
    return { ok: true, message: `Kelas ${className} telah dihapus dari daftar kuota.` }
  }

  throw createError({ statusCode: 422, statusMessage: 'Aksi bulk tidak dikenali.' })
})
