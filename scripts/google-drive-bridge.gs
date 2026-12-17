/**
 * Google Apps Script Web App Bridge untuk upload & hapus foto paslon
 * langsung ke folder PILKETOS_MEDIA di My Drive akun pemilik.
 *
 * Cara Deploy (1x saja):
 * 1. Buka https://script.google.com menggunakan akun Google pemilik folder PILKETOS_MEDIA.
 * 2. Klik "New project", hapus kode bawaan, lalu tempel seluruh isi file ini.
 * 3. Isi BRIDGE_SECRET sama persis dengan GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET di file .env.
 * 4. Klik "Deploy" -> "New deployment" -> pilih type "Web app":
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Klik "Deploy" -> izinkan akses Google Drive -> salin "Web app URL" (.../exec).
 * 6. Tempel URL tersebut ke GOOGLE_DRIVE_UPLOAD_BRIDGE_URL di .env (dan di Vercel Env Vars).
 */

const BRIDGE_SECRET = 'PASTE_GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET_DARI_ENV'
const DEFAULT_FOLDER_ID = '1RhDZVTIM3ncR6hbucwePxNAHTcvdb6Wr'

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  )
}

function doGet() {
  return jsonOut({ ok: true, service: 'PILKETOS Drive Upload Bridge' })
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}'
    const payload = JSON.parse(raw)

    if (!BRIDGE_SECRET || BRIDGE_SECRET === 'PASTE_GOOGLE_DRIVE_UPLOAD_BRIDGE_SECRET_DARI_ENV') {
      return jsonOut({
        ok: false,
        error: 'BRIDGE_SECRET di Google Apps Script belum diisi.',
      })
    }

    if (payload.secret !== BRIDGE_SECRET) {
      return jsonOut({ ok: false, error: 'Unauthorized: secret bridge tidak cocok.' })
    }

    const action = payload.action || 'upload'

    if (action === 'delete') {
      const targetId = String(payload.fileId || '').trim()
      if (targetId) {
        try {
          DriveApp.getFileById(targetId).setTrashed(true)
        } catch (err) {
          // Abaikan jika file sudah terhapus atau tidak ditemukan
        }
      }
      return jsonOut({ ok: true })
    }

    const folderId = String(payload.folderId || DEFAULT_FOLDER_ID).trim()
    const filename = String(payload.filename || 'paslon-' + Date.now() + '.jpg')
    const mimeType = String(payload.mimeType || 'image/jpeg')
    const base64 = String(payload.base64 || '')

    if (!base64) {
      return jsonOut({ ok: false, error: 'Data gambar kosong.' })
    }

    const bytes = Utilities.base64Decode(base64)
    const blob = Utilities.newBlob(bytes, mimeType, filename)
    const folder = DriveApp.getFolderById(folderId)
    const file = folder.createFile(blob)

    const oldFileId = String(payload.oldFileId || '').trim()
    if (oldFileId && oldFileId !== file.getId()) {
      try {
        DriveApp.getFileById(oldFileId).setTrashed(true)
      } catch (err) {
        // Abaikan jika file lama sudah tidak ada
      }
    }

    return jsonOut({ ok: true, fileId: file.getId() })
  } catch (err) {
    return jsonOut({
      ok: false,
      error: String(err && err.message ? err.message : err),
    })
  }
}
