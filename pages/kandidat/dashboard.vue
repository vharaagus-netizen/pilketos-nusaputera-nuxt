<script setup lang="ts">
import type { CandidatePublic, CandidateQuestionItem } from '~/types/pilketos'

interface CandidateDashboardResponse {
  candidate: CandidatePublic
  questions: CandidateQuestionItem[]
  school_name: string
  period: string
}

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast } = useFeedback()

useHead({ title: 'Dashboard Paslon - PILKETOS SMA Nusaputera' })

const loading = ref(true)
const activeTab = ref<'editor' | 'preview' | 'questions' | 'security'>('editor')
const candidate = ref<CandidatePublic | null>(null)
const questions = ref<CandidateQuestionItem[]>([])

const profileForm = reactive({
  chairman_name: '',
  vice_chairman_name: '',
  slogan: '',
  motto: '',
  vision: '',
  mission: '',
  programs: '',
  color: '#3B82F6',
  video_url: '',
  instagram: '',
  photo_drive_input: '',
})

const selectedPhotoFile = ref<File | null>(null)
const photoPreviewUrl = ref('')
const isSavingProfile = ref(false)

const answeringQuestionId = ref<number | null>(null)
const candidateAnswer = ref('')
const isSavingAnswer = ref(false)

const passwordForm = reactive({
  current_password: '',
  new_password: '',
  new_password_confirmation: '',
})
const isSavingPassword = ref(false)

async function loadDashboard() {
  try {
    const res = await $fetch<CandidateDashboardResponse>('/api/candidate/dashboard')
    candidate.value = res.candidate
    questions.value = res.questions
    profileForm.chairman_name = res.candidate.chairman_name
    profileForm.vice_chairman_name = res.candidate.vice_chairman_name
    profileForm.slogan = res.candidate.slogan
    profileForm.motto = res.candidate.motto
    profileForm.vision = res.candidate.vision
    profileForm.mission = res.candidate.mission
    profileForm.programs = res.candidate.programs
    profileForm.color = res.candidate.color || '#3B82F6'
    profileForm.video_url = res.candidate.video_url
    profileForm.instagram = res.candidate.instagram
    profileForm.photo_drive_input = ''
    photoPreviewUrl.value = res.candidate.photo_url
  } catch {
    await router.replace('/kandidat/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)

async function onPhotoChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const compressed = await compressImageFile(file, 900, 900, 0.85)
    selectedPhotoFile.value = compressed.file
    photoPreviewUrl.value = compressed.previewUrl
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal memproses foto.'), false)
  }
}

async function saveProfile() {
  if (isSavingProfile.value) return
  isSavingProfile.value = true
  try {
    const fd = new FormData()
    Object.entries(profileForm).forEach(([k, v]) => fd.append(k, v))
    if (selectedPhotoFile.value) {
      fd.append('photo', selectedPhotoFile.value)
    }

    const res = await $fetch<{ ok: boolean; candidate: CandidatePublic; message: string }>(
      '/api/candidate/profile',
      {
        method: 'POST',
        body: fd,
      }
    )
    candidate.value = res.candidate
    selectedPhotoFile.value = null
    profileForm.photo_drive_input = ''
    photoPreviewUrl.value = res.candidate.photo_url
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan profil paslon.'), false)
  } finally {
    isSavingProfile.value = false
  }
}

function startAnswering(q: CandidateQuestionItem) {
  answeringQuestionId.value = q.id
  candidateAnswer.value = q.answer || ''
}

function cancelAnswering() {
  answeringQuestionId.value = null
  candidateAnswer.value = ''
}

async function submitAnswer(q: CandidateQuestionItem) {
  if (isSavingAnswer.value) return
  isSavingAnswer.value = true
  try {
    const res = await $fetch<{ ok: boolean; question: CandidateQuestionItem; message: string }>(
      `/api/candidate/questions/${q.id}/answer`,
      {
        method: 'POST',
        body: { answer: candidateAnswer.value },
      }
    )
    const idx = questions.value.findIndex((item) => item.id === q.id)
    if (idx >= 0) questions.value[idx] = res.question
    cancelAnswering()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengirim jawaban.'), false)
  } finally {
    isSavingAnswer.value = false
  }
}

async function updatePassword() {
  if (isSavingPassword.value) return
  isSavingPassword.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/candidate/password', {
      method: 'POST',
      body: passwordForm,
    })
    passwordForm.current_password = ''
    passwordForm.new_password = ''
    passwordForm.new_password_confirmation = ''
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal memperbarui password.'), false)
  } finally {
    isSavingPassword.value = false
  }
}

async function handleLogout() {
  await $fetch('/api/candidate/logout', { method: 'POST' })
  await refreshConfig()
  showToast('info', 'Anda telah keluar dari portal paslon.', false)
  await router.push('/kandidat/login')
}
</script>

<template>
  <div class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
    <div v-if="loading" class="py-20 text-center text-sm text-slate-400">Memuat portal paslon...</div>

    <template v-else-if="candidate">
      <!-- Top Bar -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div class="flex items-center gap-4">
          <span
            class="w-14 h-14 rounded-2xl text-white font-black text-2xl flex items-center justify-center shadow-md shrink-0"
            :style="{ background: profileForm.color }"
          >
            0{{ candidate.candidate_number }}
          </span>
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-purple-600">
              Portal Pasangan Calon • @{{ candidate.username }}
            </div>
            <h1 class="text-xl font-black text-slate-900">
              {{ profileForm.chairman_name }} &amp; {{ profileForm.vice_chairman_name }}
            </h1>
          </div>
        </div>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer self-start sm:self-auto"
          @click="handleLogout"
        >
          Keluar Portal
        </button>
      </div>

      <!-- Tabs -->
      <div class="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="activeTab === 'editor' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'editor'"
        >
          ✏️ Editor Profil &amp; Kampanye
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="activeTab === 'preview' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'preview'"
        >
          👁️ Pratinjau Kartu
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="activeTab === 'questions' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'questions'"
        >
          💬 Tanya Jawab Siswa ({{ questions.length }})
        </button>
        <button
          type="button"
          class="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
          :class="activeTab === 'security' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeTab = 'security'"
        >
          🔒 Ubah Password
        </button>
      </div>

      <!-- Tab 1: Editor -->
      <form
        v-if="activeTab === 'editor'"
        class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6"
        @submit.prevent="saveProfile"
      >
        <div class="flex flex-col sm:flex-row items-center gap-6 p-4 rounded-2xl bg-slate-50 border border-slate-200">
          <CandidateAvatar
            :photo-url="photoPreviewUrl"
            :chairman-name="profileForm.chairman_name"
            :vice-chairman-name="profileForm.vice_chairman_name"
            :color="profileForm.color"
            img-class="w-24 h-24 rounded-2xl object-cover border-2 border-white shadow-md"
            fallback-class="w-24 h-24 rounded-2xl border-2 border-white shadow-md flex items-center justify-center text-white font-black text-2xl"
          />
          <div class="space-y-2 flex-1 text-center sm:text-left">
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Foto Resmi Paslon (Disimpan ke Google Drive)
            </label>
            <input
              type="file"
              accept="image/*"
              class="block w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
              @change="onPhotoChange"
            />
            <input
              v-model="profileForm.photo_drive_input"
              type="text"
              placeholder="Atau tempel Link / File ID Google Drive (opsional)"
              class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <p class="text-[11px] text-slate-400">
              Foto otomatis dikompresi di browser agar cepat diunggah dan tampil tajam di seluruh HP.
            </p>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Nama Calon Ketua OSIS *
            </label>
            <input
              v-model="profileForm.chairman_name"
              type="text"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
              required
            />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Nama Calon Wakil Ketua OSIS
            </label>
            <input
              v-model="profileForm.vice_chairman_name"
              type="text"
              class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold"
            />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Motto</label>
            <input v-model="profileForm.motto" type="text" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Slogan</label>
            <input v-model="profileForm.slogan" type="text" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm" />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Link Video Kampanye (YouTube / Vimeo)
            </label>
            <input
              v-model="profileForm.video_url"
              type="url"
              placeholder="https://www.youtube.com/watch?v=..."
              class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
            />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Instagram</label>
              <input
                v-model="profileForm.instagram"
                type="text"
                placeholder="@paslon1"
                class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Warna Tema</label>
              <input
                v-model="profileForm.color"
                type="color"
                class="w-full h-[42px] px-1.5 py-1 rounded-xl border border-slate-300 cursor-pointer"
              />
            </div>
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Visi *</label>
          <textarea
            v-model="profileForm.vision"
            rows="3"
            class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
            required
          />
        </div>

        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Misi *</label>
          <textarea
            v-model="profileForm.mission"
            rows="4"
            class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
            required
          />
        </div>

        <div>
          <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Program Kerja Unggulan</label>
          <textarea
            v-model="profileForm.programs"
            rows="4"
            class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm"
          />
        </div>

        <div class="flex justify-end">
          <button
            type="submit"
            :disabled="isSavingProfile"
            class="px-6 py-3 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md cursor-pointer disabled:opacity-60"
          >
            {{ isSavingProfile ? 'Menyimpan...' : '💾 Simpan Perubahan Profil' }}
          </button>
        </div>
      </form>

      <!-- Tab 2: Preview -->
      <div v-else-if="activeTab === 'preview'" class="max-w-md mx-auto">
        <div class="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden flex flex-col">
          <div class="p-6 text-center text-white" :style="{ background: `linear-gradient(135deg, ${profileForm.color}, #1e1b4b)` }">
            <span class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/20 border border-white/30 font-black text-2xl mb-2">
              0{{ candidate.candidate_number }}
            </span>
            <div class="text-xs uppercase font-semibold text-white/80">Pratinjau Kartu Paslon</div>
          </div>
          <div class="p-6 text-center space-y-3">
            <div class="-mt-12 flex justify-center">
              <CandidateAvatar
                :photo-url="photoPreviewUrl"
                :chairman-name="profileForm.chairman_name"
                :vice-chairman-name="profileForm.vice_chairman_name"
                :color="profileForm.color"
                img-class="w-28 h-28 rounded-2xl object-cover border-4 border-white shadow-xl"
                fallback-class="w-28 h-28 rounded-2xl border-4 border-white shadow-xl flex items-center justify-center text-white font-black text-2xl"
              />
            </div>
            <h3 class="text-lg font-black text-slate-900">{{ profileForm.chairman_name }}</h3>
            <p class="text-sm font-bold text-slate-600">&amp; {{ profileForm.vice_chairman_name }}</p>
            <div v-if="profileForm.motto" class="text-xs italic bg-purple-50 text-purple-800 p-2.5 rounded-xl border border-purple-100">
              "{{ profileForm.motto }}"
            </div>
            <div class="text-left text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
              <strong>Visi:</strong> {{ profileForm.vision }}
            </div>
          </div>
        </div>
      </div>

      <!-- Tab 3: Questions -->
      <div v-else-if="activeTab === 'questions'" class="space-y-4">
        <div
          v-if="questions.length === 0"
          class="bg-white rounded-3xl p-10 text-center border border-slate-200 text-slate-500 text-sm"
        >
          Belum ada pertanyaan siswa yang masuk untuk paslon Anda.
        </div>

        <div
          v-for="q in questions"
          :key="q.id"
          class="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs space-y-3"
        >
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-slate-700">{{ q.student_name }} ({{ q.student_class }})</span>
            <span
              class="px-2.5 py-0.5 rounded-full font-bold text-[10px]"
              :class="q.answer ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
            >
              {{ q.answer ? '✓ Terjawab' : 'Menunggu Jawaban' }}
            </span>
          </div>

          <p class="text-sm font-bold text-slate-900">"{{ q.question }}"</p>

          <div v-if="q.answer && answeringQuestionId !== q.id" class="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-700 whitespace-pre-line">
            <strong class="text-purple-700 block mb-1">Jawaban Anda:</strong>
            {{ q.answer }}
          </div>

          <div v-if="answeringQuestionId === q.id" class="space-y-2.5">
            <textarea
              v-model="candidateAnswer"
              rows="3"
              placeholder="Tuliskan jawaban resmi paslon Anda..."
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
            />
            <div class="flex justify-end gap-2">
              <button
                type="button"
                class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 cursor-pointer"
                @click="cancelAnswering"
              >
                Batal
              </button>
              <button
                type="button"
                :disabled="isSavingAnswer"
                class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
                @click="submitAnswer(q)"
              >
                {{ isSavingAnswer ? 'Menyimpan...' : 'Publikasikan Jawaban' }}
              </button>
            </div>
          </div>

          <div v-else class="flex justify-end">
            <button
              type="button"
              class="px-3.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 cursor-pointer"
              @click="startAnswering(q)"
            >
              {{ q.answer ? '✏️ Edit Jawaban' : '💬 Jawab Pertanyaan' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Tab 4: Password -->
      <form
        v-else-if="activeTab === 'security'"
        class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm max-w-lg space-y-4"
        @submit.prevent="updatePassword"
      >
        <h3 class="text-base font-black text-slate-900">Ubah Password Akun Paslon</h3>
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Password Saat Ini</label>
          <input v-model="passwordForm.current_password" type="password" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm" required />
        </div>
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Password Baru (min. 6 karakter)</label>
          <input v-model="passwordForm.new_password" type="password" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm" required />
        </div>
        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Konfirmasi Password Baru</label>
          <input v-model="passwordForm.new_password_confirmation" type="password" class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm" required />
        </div>
        <button
          type="submit"
          :disabled="isSavingPassword"
          class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
        >
          {{ isSavingPassword ? 'Menyimpan...' : 'Perbarui Password' }}
        </button>
      </form>
    </template>
  </div>
</template>
