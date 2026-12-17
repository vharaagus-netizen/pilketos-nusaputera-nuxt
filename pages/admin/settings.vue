<script setup lang="ts">
definePageMeta({ layout: 'admin' })
useHead({ title: 'Pengaturan Sistem - PILKETOS' })

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast, showAlert, confirmDialog } = useFeedback()

const loading = ref(true)
const isSaving = ref(false)

const form = reactive({
  election_title: '',
  school_name: '',
  period: '',
  start_time: '',
  end_time: '',
  is_active: '1',
  show_quick_count: '1',
  allow_registration: '0',
  announcement: '',
})

const bannedKeywords = ref<string[]>([])
const newKeyword = ref('')
const isUpdatingKw = ref(false)

async function loadSettings() {
  try {
    const res = await $fetch<typeof form & { banned_keywords: string[] }>('/api/admin/settings')
    form.election_title = res.election_title
    form.school_name = res.school_name
    form.period = res.period
    form.start_time = res.start_time
    form.end_time = res.end_time
    form.is_active = res.is_active
    form.show_quick_count = res.show_quick_count
    form.allow_registration = res.allow_registration
    form.announcement = res.announcement
    bannedKeywords.value = res.banned_keywords || []
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadSettings)

async function saveSettings() {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/settings', {
      method: 'PUT',
      body: { ...form, banned_keywords: bannedKeywords.value },
    })
    await refreshConfig()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan pengaturan.'), false)
  } finally {
    isSaving.value = false
  }
}

async function addKeyword() {
  if (isUpdatingKw.value || !newKeyword.value.trim()) return
  isUpdatingKw.value = true
  try {
    const res = await $fetch<{ ok: boolean; banned_keywords: string[]; message: string }>(
      '/api/admin/settings/keywords',
      {
        method: 'POST',
        body: { action: 'add', keyword: newKeyword.value.trim() },
      }
    )
    bannedKeywords.value = res.banned_keywords
    newKeyword.value = ''
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menambah keyword.'), false)
  } finally {
    isUpdatingKw.value = false
  }
}

async function removeKeyword(idx: number) {
  if (isUpdatingKw.value) return
  isUpdatingKw.value = true
  try {
    const res = await $fetch<{ ok: boolean; banned_keywords: string[]; message: string }>(
      '/api/admin/settings/keywords',
      {
        method: 'POST',
        body: { action: 'remove', index: idx },
      }
    )
    bannedKeywords.value = res.banned_keywords
    showToast('info', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus keyword.'), false)
  } finally {
    isUpdatingKw.value = false
  }
}

async function promptResetVotes() {
  const ok = await confirmDialog({
    title: 'RESET KOTAK SUARA?',
    text: 'Tindakan ini akan MENGHAPUS SEMUA SUARA yang sudah masuk dan mengembalikan status seluruh DPT menjadi Belum Memilih. Lanjutkan?',
    confirmText: 'Ya, Kosongkan Kotak Suara!',
    confirmColor: '#ef4444',
  })
  if (!ok) return

  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/settings/reset-votes', {
      method: 'POST',
    })
    await showAlert('success', 'Kotak Suara Direset!', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mereset kotak suara.'), false)
  }
}
</script>

<template>
  <div class="space-y-6 max-w-4xl">
    <div v-if="loading" class="py-12 text-center text-sm text-slate-400">Memuat pengaturan sistem...</div>

    <template v-else>
      <!-- General Settings -->
      <form class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-5" @submit.prevent="saveSettings">
        <div class="border-b border-slate-100 pb-4">
          <h3 class="text-lg font-black text-slate-900">Konfigurasi Umum Pemilihan</h3>
          <p class="text-xs text-slate-500 mt-0.5">Atur identitas sekolah, periode, pengumuman, dan visibilitas fitur.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Judul Pemilihan *</label>
            <input v-model="form.election_title" type="text" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold" required />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Nama Sekolah *</label>
            <input v-model="form.school_name" type="text" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold" required />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Periode Kepengurusan *</label>
            <input v-model="form.period" type="text" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold" required />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Status Pemilihan</label>
            <select v-model="form.is_active" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold">
              <option value="1">DIBUKA (Pemilih dapat masuk &amp; mencoblos)</option>
              <option value="0">DITUTUP (Bilik suara terkunci)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Tampilkan Quick Count Publik</label>
            <select v-model="form.show_quick_count" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold">
              <option value="1">YA (Tampilkan grafik suara ke publik)</option>
              <option value="0">TIDAK (Sembunyikan angka suara dari publik)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Pendaftaran Pemilih Mandiri (/daftar)</label>
            <select v-model="form.allow_registration" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold">
              <option value="1">ON (Pengunjung bisa daftar mandiri)</option>
              <option value="0">OFF (Hanya gunakan token dari panitia)</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Waktu Mulai</label>
            <input v-model="form.start_time" type="text" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Waktu Selesai</label>
            <input v-model="form.end_time" type="text" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono" />
          </div>
        </div>

        <div>
          <label class="block text-xs font-bold uppercase text-slate-700 mb-1">Teks Pengumuman Beranda</label>
          <textarea v-model="form.announcement" rows="2" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs" />
        </div>

        <div class="flex justify-end pt-2">
          <button
            type="submit"
            :disabled="isSaving"
            class="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md cursor-pointer disabled:opacity-60"
          >
            {{ isSaving ? 'Menyimpan...' : '💾 Simpan Pengaturan' }}
          </button>
        </div>
      </form>

      <!-- Blacklist Keywords -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-4">
        <div>
          <h3 class="text-base font-black text-slate-900">Filter Kata Terlarang (Tanya Jawab Paslon)</h3>
          <p class="text-xs text-slate-500 mt-0.5">Pertanyaan siswa yang mengandung kata berikut akan otomatis ditolak oleh sistem.</p>
        </div>

        <form class="flex gap-2" @submit.prevent="addKeyword">
          <input
            v-model="newKeyword"
            type="text"
            placeholder="Tambah kata terlarang (min. 2 huruf)..."
            class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs"
          />
          <button
            type="submit"
            :disabled="isUpdatingKw"
            class="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
          >
            + Tambah
          </button>
        </form>

        <div class="flex flex-wrap gap-2">
          <span
            v-for="(kw, idx) in bannedKeywords"
            :key="`${kw}-${idx}`"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200"
          >
            <span>{{ kw }}</span>
            <button
              type="button"
              class="text-rose-500 hover:text-rose-900 font-black cursor-pointer"
              @click="removeKeyword(idx)"
            >
              ✕
            </button>
          </span>
          <span v-if="bannedKeywords.length === 0" class="text-xs text-slate-400">Belum ada kata blacklist.</span>
        </div>
      </div>

      <!-- Danger Zone -->
      <div class="bg-rose-50/70 rounded-3xl p-6 sm:p-8 border border-rose-200 space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 class="text-base font-black text-rose-900">Zona Berbahaya: Reset Kotak Suara</h3>
            <p class="text-xs text-rose-700 mt-0.5">
              Mengosongkan seluruh suara masuk dan mereset status seluruh pemilih di DPT menjadi Belum Memilih (cocok untuk mengulang sesi demo pameran).
            </p>
          </div>
          <button
            type="button"
            class="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-rose-600 hover:bg-rose-700 shadow-md cursor-pointer shrink-0"
            @click="promptResetVotes"
          >
            🗑️ Kosongkan Kotak Suara
          </button>
        </div>
      </div>
    </template>
  </div>
</template>
