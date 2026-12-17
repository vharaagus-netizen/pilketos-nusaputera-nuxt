import { isValidOptionalVideoUrl, sanitizeHexColor } from '~/server/utils/security'
import { requireCandidateSession } from '~/server/utils/session'
import { formatCandidatePublic, getCandidatesRaw, updateCandidateById } from '~/server/utils/sheets-db'
import { parseFormOrJsonWithPhoto, resolveCandidatePhotoDriveId } from '~/server/utils/upload'

export default defineEventHandler(async (event) => {
  const session = requireCandidateSession(event)
  const { fields, file: uploadedFile } = await parseFormOrJsonWithPhoto(
    event,
    `paslon-${session.candidateNumber}.jpg`
  )

  const chairman_name = (fields.chairman_name || '').trim()
  const vice_chairman_name = (fields.vice_chairman_name || '').trim()
  const slogan = (fields.slogan || '').trim()
  const motto = (fields.motto || '').trim()
  const vision = (fields.vision || '').trim()
  const mission = (fields.mission || '').trim()
  const programs = (fields.programs || '').trim()
  const color = sanitizeHexColor(fields.color, '#3B82F6')
  const video_url = (fields.video_url || '').trim()
  const instagram = (fields.instagram || '').trim()

  if (!chairman_name || chairman_name.length > 255) {
    throw createError({ statusCode: 422, statusMessage: 'Nama Calon Ketua OSIS wajib diisi.' })
  }
  if (vision.length < 10) {
    throw createError({ statusCode: 422, statusMessage: 'Visi paslon minimal 10 karakter.' })
  }
  if (mission.length < 10) {
    throw createError({ statusCode: 422, statusMessage: 'Misi paslon minimal 10 karakter.' })
  }
  if (video_url && !isValidOptionalVideoUrl(video_url)) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Link video harus berupa URL YouTube atau Vimeo yang valid (https://...).',
    })
  }

  const existing = (await getCandidatesRaw(true)).find((c) => c.id === session.candidateId)
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'Akun paslon tidak ditemukan.' })
  }

  const photoDriveId = await resolveCandidatePhotoDriveId({
    uploadedFile,
    manualDriveInput: fields.photo_drive_input,
    clearPhoto: fields.clear_photo === '1',
    currentDriveId: existing.photo_drive_id,
    candidateNumber: existing.candidate_number,
  })

  const updated = await updateCandidateById(session.candidateId, {
    chairman_name,
    vice_chairman_name,
    slogan,
    motto,
    vision,
    mission,
    programs,
    color,
    video_url,
    instagram,
    photo_drive_id: photoDriveId,
  })

  return {
    ok: true,
    candidate: formatCandidatePublic(updated),
    message: 'Profil, visi-misi, foto, dan video paslon berhasil disimpan!',
  }
})
