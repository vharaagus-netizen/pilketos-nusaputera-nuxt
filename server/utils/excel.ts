import ExcelJS from 'exceljs'
import type { VoterPublic } from '~/types/pilketos'

export function getDefaultVoterTemplateData(): { headers: string[]; rows: Array<(string | number)[]> } {
  return {
    headers: ['Kelas', 'No_Absen', 'Nama_Siswa', 'NIS', 'Gender'],
    rows: [
      ['X-1', 1, 'Ahmad Pratama', '1001', 'L'],
      ['X-1', 2, 'Anisa Rahmawati', '1002', 'P'],
      ['X-2', 1, 'Budi Santoso', '1003', 'L'],
      ['X-Excellent', 1, 'Citra Lestari', '1004', 'P'],
      ['XI-1', 1, 'Dimas Arya Saputra', '1005', 'L'],
      ['XI-2', 1, 'Eka Wulandari', '1006', 'P'],
      ['XII-1', 1, 'Fajar Nugroho', '1007', 'L'],
      ['XII-2', 1, 'Gita Permata', '1008', 'P'],
      ['XII-Excellent', 1, 'Hadi Kusuma', '1009', 'L'],
    ],
  }
}

export async function generateXlsxBuffer(
  headers: string[],
  rows: Array<Array<string | number>>
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Daftar Pemilih')

  sheet.columns = headers.map((h, idx) => {
    const lower = h.toLowerCase()
    let width = 18
    if (idx === 0 && h.length <= 3) width = 8
    else if (lower.includes('nama')) width = 32
    else if (lower.includes('waktu') || lower.includes('tanggal')) width = 22
    else if (lower.includes('token')) width = 24
    else if (lower.includes('status')) width = 18
    else if (lower.includes('gender') || lower.includes('absen')) width = 12
    return { header: h, width }
  })

  const headerRow = sheet.getRow(1)
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, name: 'Calibri', size: 11, color: { argb: 'FF000000' } }
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE2E8F0' },
    }
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' },
    }
  })

  for (const row of rows) {
    sheet.addRow(row)
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(arrayBuffer)
}

export async function exportVotersXlsxBuffer(voters: VoterPublic[]): Promise<Buffer> {
  const headers = [
    'No',
    'Kelas',
    'No_Absen',
    'Nama_Siswa',
    'NIS',
    'Gender',
    'Token_Pemilih',
    'Status_Suara',
    'Waktu_Memilih',
  ]

  const rows: Array<Array<string | number>> = voters.map((voter, idx) => {
    let status = 'Belum Memilih'
    if (voter.is_banned) status = 'DIBLOKIR / BAN'
    else if (voter.has_voted) status = 'Sudah Memilih'

    let waktu = '-'
    if (voter.voted_at) {
      const d = new Date(voter.voted_at)
      if (!Number.isNaN(d.getTime())) {
        waktu =
          d.toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }) + ' WIB'
      }
    }

    return [
      idx + 1,
      voter.class_name,
      voter.attendance_number ?? '-',
      voter.name,
      voter.nis,
      voter.gender || 'L',
      voter.token,
      status,
      waktu,
    ]
  })

  return generateXlsxBuffer(headers, rows)
}

export async function parseXlsxRows(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook()
  const arrayBuf = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer
  await workbook.xlsx.load(arrayBuf)
  const sheet = workbook.worksheets[0]
  if (!sheet) return []

  const rows: string[][] = []
  sheet.eachRow({ includeEmpty: false }, (row) => {
    const vals: string[] = []
    const colCount = Math.max(row.cellCount, 5)
    for (let c = 1; c <= colCount; c++) {
      const cell = row.getCell(c)
      const val = cell.text ?? (cell.value !== null && cell.value !== undefined ? String(cell.value) : '')
      vals.push(String(val).trim())
    }
    // Keep row if at least one cell is non-empty (preserving "0")
    if (vals.some((v) => v !== '')) {
      rows.push(vals)
    }
  })

  return rows
}

function parseCsvLine(line: string, delim: string): string[] {
  const out: string[] = []
  let current = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"'
        i++
      } else {
        inQuotes = !inQuotes
      }
    } else if (ch === delim && !inQuotes) {
      out.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  out.push(current.trim())
  return out
}

export function parseCsvOrTextRows(rawText: string): string[][] {
  const cleaned = rawText.replace(/^\uFEFF/, '')
  const lines = cleaned.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const rows: string[][] = []

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line || line.toLowerCase().startsWith('sep=')) continue

    let cols: string[]
    if (line.includes('\t')) {
      cols = line.split('\t').map((c) => c.trim())
    } else if ((line.match(/;/g) || []).length > (line.match(/,/g) || []).length) {
      cols = parseCsvLine(line, ';')
    } else if (line.includes(',')) {
      cols = parseCsvLine(line, ',')
    } else if (line.includes('|')) {
      cols = line.split('|').map((c) => c.trim())
    } else {
      cols = line.split(/\s{2,}/).map((c) => c.trim())
    }

    if (cols.some((c) => c !== '')) {
      rows.push(cols)
    }
  }

  return rows
}

export interface ParsedVoterImportCandidate {
  class_name: string
  attendance_number: number
  name: string
  nis: string
  gender: 'L' | 'P'
  rowNumber: number
}

export function extractVoterImportRows(
  rows: string[][],
  existingClassAbsenKeys: Set<string>,
  existingNisSet: Set<string>
): {
  ready: ParsedVoterImportCandidate[]
  skipped: number
  errors: string[]
} {
  if (rows.length === 0) {
    return {
      ready: [],
      skipped: 0,
      errors: ['Tidak ada data yang ditemukan dalam file/teks.'],
    }
  }

  const firstRow = rows[0]!
  let hasHeader = false
  let classIdx: number | null = null
  let absenIdx: number | null = null
  let nameIdx: number | null = null
  let nisIdx: number | null = null
  let genderIdx: number | null = null

  firstRow.forEach((cell, idx) => {
    const h = cell.toLowerCase().trim().replace(/[^a-z0-9]/g, '')
    if (['kelas', 'class', 'rombel', 'ruang'].includes(h)) {
      classIdx = idx
      hasHeader = true
    } else if (['absen', 'noabsen', 'nomorabsen', 'no', 'urut'].includes(h)) {
      absenIdx = idx
      hasHeader = true
    } else if (['nama', 'namasiswa', 'name', 'namalengkap', 'fullname'].includes(h)) {
      nameIdx = idx
      hasHeader = true
    } else if (['nis', 'nisn', 'nomorinduk', 'id'].includes(h)) {
      nisIdx = idx
      hasHeader = true
    } else if (['gender', 'jk', 'jeniskelamin', 'sex'].includes(h)) {
      genderIdx = idx
      hasHeader = true
    }
  })

  const startIndex = hasHeader ? 1 : 0
  const ready: ParsedVoterImportCandidate[] = []
  let skipped = 0
  const errors: string[] = []

  for (let i = startIndex; i < rows.length; i++) {
    const row = rows[i]!
    if (!row.some((c) => c !== '')) continue

    const rawClass = hasHeader ? (classIdx !== null ? row[classIdx] || '' : '') : row[0] || ''
    const rawAbsen = hasHeader ? (absenIdx !== null ? row[absenIdx] || '' : '') : row[1] || ''
    const rawName = hasHeader ? (nameIdx !== null ? row[nameIdx] || '' : '') : row[2] || ''
    const rawNis = hasHeader ? (nisIdx !== null ? row[nisIdx] || '' : '') : row[3] || ''
    const rawGender = hasHeader ? (genderIdx !== null ? row[genderIdx] || '' : '') : row[4] || 'L'

    const className = rawClass.trim()
    const attNum = /^\d+$/.test(rawAbsen.trim()) ? Number.parseInt(rawAbsen.trim(), 10) : NaN
    let name = rawName.trim()
    let nis = rawNis.trim()
    const gNorm = rawGender.trim().toUpperCase()
    const gender: 'L' | 'P' = gNorm === 'P' || gNorm === 'F' ? 'P' : 'L'

    if (!className || !Number.isFinite(attNum) || attNum <= 0) {
      skipped++
      errors.push(`Baris ${i + 1}: Kelas atau Nomor Absen tidak valid.`)
      continue
    }

    const classAbsenKey = `${className.toLowerCase()}::${attNum}`
    if (existingClassAbsenKeys.has(classAbsenKey)) {
      skipped++
      errors.push(`Baris ${i + 1}: Kelas ${className} No. Absen ${attNum} sudah ada (dilewati).`)
      continue
    }

    if (nis === '') {
      const classCode = className.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6)
      const baseNis = `${classCode}-${String(attNum).padStart(2, '0')}`
      nis = baseNis
      let suffix = 1
      while (existingNisSet.has(nis)) {
        nis = `${baseNis}-${suffix++}`
      }
    } else if (existingNisSet.has(nis)) {
      skipped++
      errors.push(`Baris ${i + 1}: NIS ${nis} sudah dipakai siswa lain (dilewati).`)
      continue
    }

    if (name === '') {
      name = `Siswa ${className} #${attNum}`
    }

    existingClassAbsenKeys.add(classAbsenKey)
    existingNisSet.add(nis)

    ready.push({
      class_name: className,
      attendance_number: attNum,
      name,
      nis,
      gender,
      rowNumber: i + 1,
    })
  }

  return { ready, skipped, errors }
}
