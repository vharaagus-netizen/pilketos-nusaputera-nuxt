import bcrypt from 'bcryptjs'
import { enforceRateLimit } from '~/server/utils/security'
import { setAdminSession } from '~/server/utils/session'
import { getAdmins } from '~/server/utils/sheets-db'

export default defineEventHandler(async (event) => {
  enforceRateLimit(event, 'admin-login', 10, 60_000)

  const body = await readBody<{
    login?: string
    password?: string
    remember?: boolean
  }>(event)

  const login = String(body?.login || '').trim()
  const password = String(body?.password || '')
  const remember = Boolean(body?.remember)

  if (!login || !password) {
    throw createError({
      statusCode: 422,
      statusMessage: 'Username/Email dan Password wajib diisi.',
    })
  }

  const admins = await getAdmins(true)
  const isEmail = login.includes('@')
  const admin = admins.find((a) =>
    isEmail ? a.email.toLowerCase() === login.toLowerCase() : a.username.toLowerCase() === login.toLowerCase()
  )

  if (!admin || !admin.password_hash || !bcrypt.compareSync(password, admin.password_hash)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Username/Email atau Password salah.',
    })
  }

  setAdminSession(
    event,
    {
      adminId: admin.id,
      username: admin.username,
      name: admin.name,
      role: admin.role,
    },
    remember
  )

  return {
    ok: true,
    admin: {
      id: admin.id,
      name: admin.name,
      username: admin.username,
      role: admin.role,
    },
    message: `Selamat datang kembali, ${admin.name}!`,
  }
})
