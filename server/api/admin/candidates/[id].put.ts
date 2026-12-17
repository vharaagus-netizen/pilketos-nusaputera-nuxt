import bcrypt from 'bcryptjs'
import { isValidOptionalVideoUrl, sanitizeHexColor } from '~/server/utils/security'
import { requireAdminSession } from '~/server/utils/session'
import { formatCandidatePublic, getCandidatesRaw, updateCandidateById } from '~/server/utils/sheets-db'
import { parseFormOrJsonWithPhoto, resolveCandidatePhotoDriveId } from '~/server/utils/upload'

export default defineEventHandler(async (event) => {
  requireAdminSession(event)
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'ID paslon tidak valid.' })
  }

  const existing = (await getCandidatesRaw(true)).find((c) => c.id === id)
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Pasangan calon tidak ditemukan.' })
  }

  const { fields, file: uploadedFile } = await parseFormOrJsonWithPhoto(
    event,
    `paslon-${existing.candidate_number}.jpg`
  )

  const candidate_number = Number(fields.candidate_number)
  const chairman_name = (fields.chairman_name || '').trim()
  const vice_chairman_name = (fields.vice_chairman_name || '').trim()
  const username = (fields.username || '').trim() || `paslon${candidate_number}`
  const password = fields.password ? String(fields.password) : ''
  const motto = (fields.motto || '').trim()
  const slogan = (fields.slogan || '').trim()
  const vision = (fields.vision || '').trim()
  const mission = (fields.mission || '').trim()
  const programs = (fields.programs || '').trim()
  const video_url = fields.video_url !== undefined ? fields.video_url.trim() : existing.video_url
  const instagram = fields.instagram !== undefined ? fields.instagram.trim() : existing.instagram
  const color = sanitizeHexColor(fields.color, existing.color || '#3B82F6')

  if (!Number.isInteger(candidate_number) || candidate_number < 1) {
    throw createError({ statusCode: 422, statusMessage: 'Nomor urut paslon wajib angka minimal 1.' })
  }
  if (!chairman_name || !vice_chairman_name) {
    throw createError({ statusCode: 422, statusMessage: 'Nama Calon Ketua & Wakil wajib diisi.' })
  }
  if (!vision || !mission) {
    throw createError({ statusCode: 422, statusMessage: 'Visi & Misi wajib diisi.' })
  }
  if (password && password.length < 4) {
    throw createError({ statusCode: 422, statusMessage: 'Password baru minimal 4 karakter.' })
  }
  if (video_url && !isValidOptionalVideoUrl(video_url)) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Link video harus berupa URL YouTube atau Vimeo yang valid.',
    })
  }

  const photo_drive_id = await resolveCandidatePhotoDriveId({
    uploadedFile,
    manualDriveInput: fields.photo_drive_input,
    clearPhoto: fields.clear_photo === '1',
    currentDriveId: existing.photo_drive_id,
    candidateNumber: candidate_number,
  })

  const updated = await updateCandidateById(id, {
    candidate_number,
    username,
    ...(password ? { password_hash: bcrypt.hashSync(password, 10) } : {}),
    chairman_name,
    vice_chairman_name,
    slogan,
    motto,
    photo_drive_id,
    video_url,
    instagram,
    vision,
    mission,
    programs,
    color,
  })

  return {
    ok: true,
    candidate: formatCandidatePublic(updated),
    message: 'Data pasangan calon berhasil diperbarui.',
  }
})
