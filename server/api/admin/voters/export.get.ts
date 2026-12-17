import {
  exportVotersXlsxBuffer,
  generateXlsxBuffer,
  getDefaultVoterTemplateData,
} from '~/server/utils/excel'
import { requireAdminSession } from '~/server/utils/session'
import { getVoters } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)

  const q = getQuery(event)
  const format = String(q.format || 'xlsx')

  if (format === 'template-csv') {
    const bom = '\uFEFF'
    const csv =
      bom +
      'sep=,\n' +
      'Kelas,No_Absen,Nama_Siswa,NIS,Gender\n' +
      'X-1,1,Ahmad Pratama,1001,L\n' +
      'X-1,2,Anisa Rahmawati,1002,P\n' +
      'X-2,1,Budi Santoso,1003,L\n' +
      'X-Excellent,1,Citra Lestari,1004,P\n' +
      'XI-1,1,Dimas Arya Saputra,1005,L\n' +
      'XI-2,1,Eka Wulandari,1006,P\n' +
      'XII-1,1,Fajar Nugroho,1007,L\n' +
      'XII-2,1,Gita Permata,1008,P\n' +
      'XII-Excellent,1,Hadi Kusuma,1009,L\n'

    setResponseHeaders(event, {
      'Content-Type': 'text/csv; charset=UTF-8',
      'Content-Disposition': 'attachment; filename="template_import_pemilih_pilketos.csv"',
    })
    return csv
  }

  if (format === 'template-xlsx') {
    const tpl = getDefaultVoterTemplateData()
    const buf = await generateXlsxBuffer(tpl.headers, tpl.rows)
    setResponseHeaders(event, {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="template_import_pemilih_pilketos.xlsx"',
      'Content-Length': String(buf.length),
      'Cache-Control': 'no-cache, private',
    })
    return buf
  }

  const filterClass = String(q.class || '').trim()
  const filterStatus = String(q.status || '').trim()
  const search = String(q.search || '').trim().toLowerCase()

  let voters = await getVoters()
  if (filterClass) {
    voters = voters.filter((v) => v.class_name === filterClass)
  }
  if (filterStatus === 'voted') {
    voters = voters.filter((v) => v.has_voted)
  } else if (filterStatus === 'unvoted') {
    voters = voters.filter((v) => !v.has_voted && !v.is_banned)
  } else if (filterStatus === 'banned') {
    voters = voters.filter((v) => v.is_banned)
  }
  if (search) {
    voters = voters.filter(
      (v) =>
        v.name.toLowerCase().includes(search) ||
        v.nis.toLowerCase().includes(search) ||
        v.token.toLowerCase().includes(search)
    )
  }

  voters.sort((a, b) => {
    const cCmp = a.class_name.localeCompare(b.class_name)
    if (cCmp !== 0) return cCmp
    const aAtt = a.attendance_number ?? 9999
    const bAtt = b.attendance_number ?? 9999
    if (aAtt !== bAtt) return aAtt - bAtt
    return a.name.localeCompare(b.name)
  })

  const buf = await exportVotersXlsxBuffer(voters)
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)
  setResponseHeaders(event, {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="data_pemilih_pilketos_${stamp}.xlsx"`,
    'Content-Length': String(buf.length),
    'Cache-Control': 'no-cache, private',
  })
  return buf
})
