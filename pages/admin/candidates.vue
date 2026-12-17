<script setup lang="ts">
import type { CandidatePublic } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Kelola Pasangan Calon - PILKETOS' })

const router = useRouter()
const { showToast, confirmDialog } = useFeedback()

const loading = ref(true)
const candidates = ref<CandidatePublic[]>([])

const showModal = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)

const form = reactive({
  candidate_number: 1,
  username: '',
  password: '',
  chairman_name: '',
  vice_chairman_name: '',
  motto: '',
  slogan: '',
  video_url: '',
  instagram: '',
  vision: '',
  mission: '',
  programs: '',
  color: '#3B82F6',
  photo_drive_input: '',
})

const selectedPhotoFile = ref<File | null>(null)
const photoPreviewUrl = ref('')

async function loadCandidates() {
  try {
    const res = await $fetch<{ candidates: CandidatePublic[] }>('/api/admin/candidates')
    candidates.value = res.candidates
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadCandidates)

function openCreate() {
  editingId.value = null
  const maxNum = candidates.value.reduce((acc, c) => Math.max(acc, c.candidate_number), 0)
  form.candidate_number = maxNum + 1
  form.username = `paslon${form.candidate_number}`
  form.password = 'paslon123'
  form.chairman_name = ''
  form.vice_chairman_name = ''
  form.motto = ''
  form.slogan = ''
  form.video_url = ''
  form.instagram = ''
  form.vision = ''
  form.mission = ''
  form.programs = ''
  form.color = '#3B82F6'
  form.photo_drive_input = ''
  selectedPhotoFile.value = null
  photoPreviewUrl.value = ''
  showModal.value = true
}

function openEdit(c: CandidatePublic) {
  editingId.value = c.id
  form.candidate_number = c.candidate_number
  form.username = c.username || `paslon${c.candidate_number}`
  form.password = ''
  form.chairman_name = c.chairman_name
  form.vice_chairman_name = c.vice_chairman_name
  form.motto = c.motto
  form.slogan = c.slogan
  form.video_url = c.video_url
  form.instagram = c.instagram
  form.vision = c.vision
  form.mission = c.mission
  form.programs = c.programs
  form.color = c.color || '#3B82F6'
  form.photo_drive_input = ''
  selectedPhotoFile.value = null
  photoPreviewUrl.value = c.photo_url
  showModal.value = true
}

async function onPhotoChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const compressed = await compressImageFile(file, 900, 900, 0.85)
    selectedPhotoFile.value = compressed.file
    photoPreviewUrl.value = compressed.previewUrl
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal memproses gambar.'), false)
  }
}

async function saveCandidate() {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const fd = new FormData()
    fd.append('candidate_number', String(form.candidate_number))
    fd.append('username', form.username)
    if (form.password) fd.append('password', form.password)
    fd.append('chairman_name', form.chairman_name)
    fd.append('vice_chairman_name', form.vice_chairman_name)
    fd.append('motto', form.motto)
    fd.append('slogan', form.slogan)
    fd.append('video_url', form.video_url)
    fd.append('instagram', form.instagram)
    fd.append('vision', form.vision)
    fd.append('mission', form.mission)
    fd.append('programs', form.programs)
    fd.append('color', form.color)
    if (form.photo_drive_input.trim()) {
      fd.append('photo_drive_input', form.photo_drive_input.trim())
    }
    if (selectedPhotoFile.value) {
      fd.append('photo', selectedPhotoFile.value)
    }

    const url = editingId.value ? `/api/admin/candidates/${editingId.value}` : '/api/admin/candidates'
    const method = editingId.value ? 'PUT' : 'POST'
    const res = await $fetch<{ ok: boolean; message: string }>(url, { method, body: fd })

    showModal.value = false
    await loadCandidates()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan pasangan calon.'), false)
  } finally {
    isSaving.value = false
  }
}

async function promptDelete(c: CandidatePublic) {
  const ok = await confirmDialog({
    title: `Hapus Paslon No. 0${c.candidate_number}?`,
    text: `Data paslon ${c.chairman_name} & ${c.vice_chairman_name} akan dihapus permanen.`,
    confirmText: 'Ya, Hapus Paslon',
    confirmColor: '#ef4444',
  })
  if (!ok) return

  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/candidates/${c.id}`, {
      method: 'DELETE',
    })
    await loadCandidates()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus paslon.'), false)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 class="text-lg font-black text-slate-900">Daftar Pasangan Calon</h3>
        <p class="text-xs text-slate-500 mt-0.5">Foto paslon diunggah langsung ke folder Google Drive sekolah.</p>
      </div>
      <button
        type="button"
        class="px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-white bg-indigo-600 hover:bg-indigo-700 shadow-md cursor-pointer self-start sm:self-auto"
        @click="openCreate"
      >
        + Tambah Paslon
      </button>
    </div>

    <div v-if="loading" class="py-12 text-center text-sm text-slate-400">Memuat data kandidat...</div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div
        v-for="c in candidates"
        :key="c.id"
        class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col"
      >
        <div class="p-5 text-white flex items-center justify-between" :style="{ background: `linear-gradient(135deg, ${c.color}, #1e1b4b)` }">
          <span class="w-11 h-11 rounded-2xl bg-white/20 font-black text-lg flex items-center justify-center">
            0{{ c.candidate_number }}
          </span>
          <span class="px-3 py-1 rounded-full text-xs font-bold bg-white/20">
            {{ c.votes_count || 0 }} Suara
          </span>
        </div>

        <div class="p-5 flex-1 flex flex-col space-y-3">
          <div class="flex items-center gap-3.5">
            <CandidateAvatar
              :photo-url="c.photo_url"
              :chairman-name="c.chairman_name"
              :vice-chairman-name="c.vice_chairman_name"
              :color="c.color"
              img-class="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
              fallback-class="w-16 h-16 rounded-2xl flex items-center justify-center text-white font-black text-lg shrink-0"
            />
            <div class="min-w-0">
              <div class="font-black text-sm text-slate-900 truncate">{{ c.chairman_name }}</div>
              <div class="text-xs font-semibold text-slate-500 truncate">&amp; {{ c.vice_chairman_name }}</div>
              <div class="text-[11px] font-mono text-indigo-600 mt-0.5">@{{ c.username }}</div>
            </div>
          </div>

          <p class="text-xs text-slate-600 line-clamp-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
            <strong>Visi:</strong> {{ c.vision }}
          </p>

          <div class="pt-2 mt-auto flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              class="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              @click="openEdit(c)"
            >
              ✏️ Edit
            </button>
            <button
              type="button"
              class="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
              @click="promptDelete(c)"
            >
              🗑️ Hapus
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal Form -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="showModal = false"
    >
      <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div class="p-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
          <h3 class="text-base font-black text-slate-900">
            {{ editingId ? 'Edit Pasangan Calon' : 'Tambah Pasangan Calon Baru' }}
          </h3>
          <button type="button" class="text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showModal = false">
            ✕
          </button>
        </div>

        <form class="p-6 space-y-4" @submit.prevent="saveCandidate">
          <div class="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <CandidateAvatar
              :photo-url="photoPreviewUrl"
              :chairman-name="form.chairman_name || 'P'"
              :vice-chairman-name="form.vice_chairman_name"
              :color="form.color"
              img-class="w-16 h-16 rounded-xl object-cover"
              fallback-class="w-16 h-16 rounded-xl flex items-center justify-center text-white font-black"
            />
            <div class="flex-1 space-y-2">
              <label class="block text-xs font-bold text-slate-700">Foto Paslon (Upload ke Google Drive)</label>
              <input type="file" accept="image/*" class="text-xs text-slate-500 w-full cursor-pointer" @change="onPhotoChange" />
              <input
                v-model="form.photo_drive_input"
                type="text"
                placeholder="Atau tempel Link / ID file Google Drive (opsional)"
                class="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-[11px]"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">No. Urut *</label>
              <input v-model.number="form.candidate_number" type="number" min="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" required />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Username Portal</label>
              <input v-model="form.username" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">
                {{ editingId ? 'Password Baru (Opsional)' : 'Password Portal' }}
              </label>
              <input v-model="form.password" type="password" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Calon Ketua *</label>
              <input v-model="form.chairman_name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Calon Wakil *</label>
              <input v-model="form.vice_chairman_name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Motto</label>
              <input v-model="form.motto" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Slogan</label>
              <input v-model="form.slogan" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">URL Video (YouTube / Vimeo)</label>
              <input v-model="form.video_url" type="url" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div class="grid grid-cols-2 gap-2">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Instagram</label>
                <input v-model="form.instagram" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              </div>
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Warna</label>
                <input v-model="form.color" type="color" class="w-full h-[34px] px-1 rounded-xl border border-slate-300 cursor-pointer" />
              </div>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Visi *</label>
            <textarea v-model="form.vision" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Misi *</label>
            <textarea v-model="form.mission" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Program Kerja</label>
            <textarea v-model="form.programs" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>

          <div class="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showModal = false">
              Batal
            </button>
            <button
              type="submit"
              :disabled="isSaving"
              class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
            >
              {{ isSaving ? 'Menyimpan...' : 'Simpan Paslon' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
