import { sanitizeHexColor } from '~/server/utils/security'
import { parseSheetBool } from '~/server/utils/sheets-db'

export interface ValidatedStandPayload {
  stand_number: number
  name: string
  team_or_class: string
  category: string
  description: string
  icon: string
  color: string
  is_active: boolean
}

export function validateStandInput(body: Record<string, unknown> | null | undefined): ValidatedStandPayload {
  const stand_number = Number(body?.stand_number)
  const name = String(body?.name || '').trim()
  const team_or_class = String(body?.team_or_class || '').trim()
  const category = String(body?.category || '').trim()
  const description = String(body?.description || '').trim()
  const icon = String(body?.icon || '').trim().slice(0, 8) || '🏪'
  const color = sanitizeHexColor(String(body?.color || ''), '#4F46E5')
  const is_active = body?.is_active === undefined ? true : parseSheetBool(body.is_active)

  if (!Number.isInteger(stand_number) || stand_number < 1) {
    throw createError({ statusCode: 422, statusMessage: 'Nomor stand wajib berupa angka minimal 1.' })
  }
  if (!name || name.length > 120) {
    throw createError({ statusCode: 422, statusMessage: 'Nama stand wajib diisi (maksimal 120 karakter).' })
  }
  if (description.length > 500) {
    throw createError({ statusCode: 422, statusMessage: 'Deskripsi stand maksimal 500 karakter.' })
  }

  return {
    stand_number,
    name,
    team_or_class,
    category,
    description,
    icon,
    color,
    is_active,
  }
}
