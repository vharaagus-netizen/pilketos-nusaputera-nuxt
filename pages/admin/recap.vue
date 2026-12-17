<script setup lang="ts">
import type { CandidatePublic } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Berita Acara Rekapitulasi - PILKETOS' })

interface RecapSettings {
  org_name: string
  school_name: string
  school_address: string
  school_contact: string
  doc_number: string
  doc_title: string
  event_date: string
  event_location: string
  period: string
  election_title: string
  opening_text: string
  closing_text: string
  notes: string
  sign_chairman: string
  sign_chairman_id: string
  sign_secretary: string
  sign_secretary_id: string
  sign_advisor: string
  sign_advisor_id: string
  sign_principal: string
  sign_principal_id: string
}

interface RecapResponse {
  recap: RecapSettings
  total_voters: number
  voted_count: number
  unvoted_count: number
  turnout_percent: number
  candidates: CandidatePublic[]
  winner: CandidatePublic | null
}

const router = useRouter()
const { showToast, confirmDialog } = useFeedback()

const loading = ref(true)
const loadError = ref('')
const isEditing = ref(false)
const activeEditTab = ref<'kop' | 'info' | 'signers' | 'notes'>('kop')
const isSaving = ref(false)

const stats = ref({
  total_voters: 0,
  voted_count: 0,
  unvoted_count: 0,
  turnout_percent: 0,
})
const candidates = ref<CandidatePublic[]>([])
const winner = ref<CandidatePublic | null>(null)

const recap = reactive<RecapSettings>({
  org_name: '',
  school_name: '',
  school_address: '',
  school_contact: '',
  doc_number: '',
  doc_title: '',
  event_date: '',
  event_location: '',
  period: '',
  election_title: '',
  opening_text: '',
  closing_text: '',
  notes: '',
  sign_chairman: '',
  sign_chairman_id: '',
  sign_secretary: '',
  sign_secretary_id: '',
  sign_advisor: '',
  sign_advisor_id: '',
  sign_principal: '',
  sign_principal_id: '',
})

async function loadRecap() {
  loading.value = true
  loadError.value = ''
  try {
    const res = await $fetch<RecapResponse>('/api/admin/recap')
    Object.assign(recap, res.recap)
    stats.value = {
      total_voters: res.total_voters,
      voted_count: res.voted_count,
      unvoted_count: res.unvoted_count,
      turnout_percent: res.turnout_percent,
    }
    candidates.value = res.candidates
    winner.value = res.winner
  } catch (err: unknown) {
    const status = (err as { statusCode?: number; response?: { status?: number } })?.statusCode
      ?? (err as { response?: { status?: number } })?.response?.status
    if (status === 401 || status === 403) {
      await router.replace('/admin/login')
      return
    }
    loadError.value = extractApiError(err, 'Gagal memuat data Berita Acara.')
  } finally {
    loading.value = false
  }
}

onMounted(loadRecap)

async function saveRecap() {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/recap', {
      method: 'PUT',
      body: recap,
    })
    isEditing.value = false
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan Berita Acara.'), false)
  } finally {
    isSaving.value = false
  }
}

async function resetDefault() {
  const ok = await confirmDialog({
    title: 'Reset Format Berita Acara?',
    text: 'Apakah Anda yakin ingin mengembalikan seluruh format teks Berita Acara ke setelan default sistem?',
    confirmText: 'Ya, Reset Default',
  })
  if (!ok) return
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/recap/reset', {
      method: 'POST',
    })
    await loadRecap()
    showToast('info', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mereset Berita Acara.'), false)
  }
}

async function triggerPrint() {
  if (!import.meta.client || loading.value) return
  if (isEditing.value) {
    isEditing.value = false
    await nextTick()
  }
  window.print()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Action Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-5 border border-slate-200 shadow-xs print:hidden">
      <div>
        <div class="flex items-center gap-2">
          <h3 class="text-lg font-black text-slate-900 tracking-tight">Berita Acara &amp; Rekapitulasi Hasil</h3>
          <span class="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
            Bisa Diedit
          </span>
        </div>
        <p class="text-xs text-slate-500 mt-0.5">Format resmi Berita Acara Pemilihan OSIS siap cetak atau ekspor ke PDF</p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          :class="isEditing ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-indigo-600 hover:bg-indigo-700 text-white'"
          @click="isEditing = !isEditing"
        >
          <span>{{ isEditing ? '✕ Tutup Editor' : '✏️ Edit Isi Berita Acara' }}</span>
        </button>

        <button
          type="button"
          class="px-3.5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
          @click="resetDefault"
        >
          🔄 Reset Default
        </button>

        <button
          type="button"
          :disabled="loading"
          class="px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          @click="triggerPrint"
        >
          🖨️ Cetak / PDF
        </button>
      </div>
    </div>

    <!-- Live Editor Panel -->
    <div v-if="isEditing" class="bg-white rounded-3xl p-6 sm:p-8 border-2 border-indigo-500/40 shadow-xl space-y-6 print:hidden">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h4 class="text-base font-black text-slate-900">✏️ Editor Berita Acara &amp; Rekapitulasi</h4>
          <p class="text-xs text-slate-500">Perubahan langsung terlihat pada pratinjau dokumen di bawah.</p>
        </div>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="isSaving"
            class="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
            @click="saveRecap"
          >
            {{ isSaving ? 'Menyimpan...' : '✓ Simpan Perubahan' }}
          </button>
          <button type="button" class="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 cursor-pointer" @click="isEditing = false">
            Batal
          </button>
        </div>
      </div>

      <div class="flex border-b border-slate-200 gap-2 overflow-x-auto pb-2">
        <button
          type="button"
          class="py-2 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
          :class="activeEditTab === 'kop' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeEditTab = 'kop'"
        >
          1. Kop Surat &amp; Lembaga
        </button>
        <button
          type="button"
          class="py-2 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
          :class="activeEditTab === 'info' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeEditTab = 'info'"
        >
          2. Nomor Surat &amp; Narasi
        </button>
        <button
          type="button"
          class="py-2 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
          :class="activeEditTab === 'signers' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeEditTab = 'signers'"
        >
          3. Pejabat Penandatangan
        </button>
        <button
          type="button"
          class="py-2 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer"
          :class="activeEditTab === 'notes' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'"
          @click="activeEditTab = 'notes'"
        >
          4. Catatan Pelaksanaan
        </button>
      </div>

      <div v-if="activeEditTab === 'kop'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Organisasi / Panitia</label>
          <input v-model="recap.org_name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Nama Sekolah</label>
          <input v-model="recap.school_name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Alamat Sekolah</label>
          <input v-model="recap.school_address" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Kontak / Telepon / Email</label>
          <input v-model="recap.school_contact" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
      </div>

      <div v-else-if="activeEditTab === 'info'" class="space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Judul Berita Acara</label>
            <input v-model="recap.doc_title" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Nomor Surat</label>
            <input v-model="recap.doc_number" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Hari &amp; Tanggal Rapat</label>
            <input v-model="recap.event_date" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Tempat Pelaksanaan</label>
            <input v-model="recap.event_location" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Judul Agenda</label>
            <input v-model="recap.election_title" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Periode Kepengurusan</label>
            <input v-model="recap.period" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Paragraf Pembuka</label>
          <textarea v-model="recap.opening_text" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
        <div>
          <label class="block text-xs font-bold text-slate-700 mb-1">Paragraf Penutup</label>
          <textarea v-model="recap.closing_text" rows="2" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
        </div>
      </div>

      <div v-else-if="activeEditTab === 'signers'" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <span class="text-xs font-extrabold text-indigo-700 uppercase">1. Ketua Panitia</span>
          <input v-model="recap.sign_chairman" type="text" placeholder="Nama Ketua Panitia" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
          <input v-model="recap.sign_chairman_id" type="text" placeholder="NIS / NIP" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
        </div>
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <span class="text-xs font-extrabold text-indigo-700 uppercase">2. Sekretaris Panitia</span>
          <input v-model="recap.sign_secretary" type="text" placeholder="Nama Sekretaris" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
          <input v-model="recap.sign_secretary_id" type="text" placeholder="NIS / NIP" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
        </div>
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <span class="text-xs font-extrabold text-indigo-700 uppercase">3. Pembina OSIS</span>
          <input v-model="recap.sign_advisor" type="text" placeholder="Nama Pembina OSIS" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
          <input v-model="recap.sign_advisor_id" type="text" placeholder="NIP" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
        </div>
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
          <span class="text-xs font-extrabold text-indigo-700 uppercase">4. Kepala Sekolah</span>
          <input v-model="recap.sign_principal" type="text" placeholder="Nama Kepala Sekolah" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
          <input v-model="recap.sign_principal_id" type="text" placeholder="NIP" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white" />
        </div>
      </div>

      <div v-else class="space-y-2">
        <label class="block text-xs font-bold text-slate-700">Catatan Khusus Pelaksanaan / Keberatan Saksi</label>
        <textarea v-model="recap.notes" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
      </div>
    </div>

    <!-- Printable Document Paper -->
    <div v-if="loading" class="py-12 text-center text-sm text-slate-400">Menyiapkan berita acara...</div>

    <div
      v-else-if="loadError"
      class="bg-white rounded-3xl p-8 border border-rose-200 text-center space-y-3 max-w-xl mx-auto"
    >
      <p class="text-sm font-bold text-rose-600">{{ loadError }}</p>
      <button
        type="button"
        class="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
        @click="loadRecap"
      >
        Muat Ulang Berita Acara
      </button>
    </div>

    <div
      v-else
      class="bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-sm max-w-4xl mx-auto text-slate-900 print:shadow-none print:border-none print:p-0 print:m-0 print:max-w-none"
    >
      <!-- Kop Surat -->
      <div class="text-center border-b-4 border-double border-slate-900 pb-5 mb-8">
        <h3 class="text-xs font-bold uppercase tracking-widest text-slate-700">{{ recap.org_name }}</h3>
        <h1 class="text-xl sm:text-2xl font-black uppercase tracking-tight text-slate-900 mt-0.5">{{ recap.school_name }}</h1>
        <p class="text-xs text-slate-600 mt-1">{{ recap.school_address }}</p>
        <p v-if="recap.school_contact" class="text-[11px] text-slate-500 mt-0.5 font-medium">{{ recap.school_contact }}</p>
      </div>

      <!-- Document Title -->
      <div class="text-center space-y-1 mb-6">
        <h2 class="text-base sm:text-lg font-black uppercase tracking-wide underline underline-offset-4">
          {{ recap.doc_title }}
        </h2>
        <p class="text-xs font-semibold text-slate-700">Nomor: {{ recap.doc_number }}</p>
      </div>

      <!-- Opening Statement -->
      <div class="text-xs sm:text-sm leading-relaxed text-slate-800 space-y-3 mb-6">
        <p>
          Pada hari ini, <strong>{{ recap.event_date }}</strong>, bertempat di <strong>{{ recap.event_location }}</strong>, telah diselenggarakan rapat pleno rekapitulasi hasil penghitungan suara secara elektronik (E-Voting) dalam rangka <strong>{{ recap.election_title }}</strong> Periode Kepengurusan <strong>{{ recap.period }}</strong>.
        </p>
        <p v-if="recap.opening_text">{{ recap.opening_text }}</p>
      </div>

      <!-- Table 1 -->
      <div class="mb-6 space-y-2">
        <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-800">I. DATA DAFTAR PEMILIH DAN PARTISIPASI SUARA</h4>
        <table class="w-full text-xs border border-slate-300">
          <tbody class="divide-y divide-slate-200">
            <tr class="bg-slate-50">
              <td class="p-2.5 font-semibold text-slate-700 w-2/3">A. Jumlah Pemilih Terdaftar dalam DPT</td>
              <td class="p-2.5 font-bold text-right text-slate-900">{{ stats.total_voters.toLocaleString('id-ID') }} Pemilih</td>
            </tr>
            <tr>
              <td class="p-2.5 font-semibold text-slate-700">B. Jumlah Surat Suara Sah (Suara Masuk)</td>
              <td class="p-2.5 font-bold text-right text-emerald-700">{{ stats.voted_count.toLocaleString('id-ID') }} Suara</td>
            </tr>
            <tr class="bg-slate-50">
              <td class="p-2.5 font-semibold text-slate-700">C. Jumlah Pemilih Tidak Menggunakan Hak Suara (Golput)</td>
              <td class="p-2.5 font-bold text-right text-amber-700">{{ stats.unvoted_count.toLocaleString('id-ID') }} Pemilih</td>
            </tr>
            <tr class="bg-indigo-50/50">
              <td class="p-2.5 font-black text-slate-900">D. Tingkat Partisipasi Pemilih (Kehadiran)</td>
              <td class="p-2.5 font-black text-right text-indigo-700">{{ stats.turnout_percent }}%</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Table 2 -->
      <div class="mb-6 space-y-2">
        <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-800">
          II. PEROLEHAN SUARA PASANGAN CALON KETUA &amp; WAKIL KETUA OSIS
        </h4>
        <table class="w-full text-xs border border-slate-300 text-left">
          <thead class="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase tracking-wider">
            <tr>
              <th class="p-2.5 text-center w-12">No.</th>
              <th class="p-2.5">Pasangan Calon (Ketua &amp; Wakil)</th>
              <th class="p-2.5 text-right w-28">Perolehan Suara</th>
              <th class="p-2.5 text-right w-24">Persentase</th>
              <th class="p-2.5 text-center w-32">Keterangan</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200">
            <tr
              v-for="cand in candidates"
              :key="cand.id"
              :class="stats.voted_count > 0 && winner && winner.id === cand.id ? 'bg-emerald-50/40 font-semibold' : ''"
            >
              <td class="p-2.5 text-center font-bold">0{{ cand.candidate_number }}</td>
              <td class="p-2.5">
                <div class="font-extrabold text-slate-900">{{ cand.chairman_name }}</div>
                <div class="text-[11px] text-slate-500">&amp; {{ cand.vice_chairman_name }}</div>
              </td>
              <td class="p-2.5 text-right font-black text-slate-900">{{ (cand.votes_count || 0).toLocaleString('id-ID') }}</td>
              <td class="p-2.5 text-right font-bold text-slate-800">{{ cand.percentage || 0 }}%</td>
              <td class="p-2.5 text-center">
                <span
                  v-if="stats.voted_count > 0 && winner && winner.id === cand.id"
                  class="inline-block px-2 py-0.5 rounded font-black text-[10px] uppercase bg-emerald-600 text-white"
                >
                  TERPILIH
                </span>
                <span v-else class="text-slate-400 text-[11px]">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Notes -->
      <div v-if="recap.notes" class="mb-6 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
        <strong class="text-slate-900 block mb-0.5">Catatan Khusus Pelaksanaan:</strong>
        <span>{{ recap.notes }}</span>
      </div>

      <!-- Closing -->
      <p class="text-xs leading-relaxed text-slate-700 mb-10">{{ recap.closing_text }}</p>

      <!-- Official Signatures -->
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-8 text-center text-xs pt-4 border-t border-slate-200 break-inside-avoid">
        <div class="space-y-16">
          <div class="font-semibold text-slate-700">Ketua Panitia Pemilihan,</div>
          <div>
            <div class="font-black text-slate-900 border-b border-slate-900 pb-0.5 inline-block min-w-[150px]">
              {{ recap.sign_chairman || '( ..................................... )' }}
            </div>
            <div v-if="recap.sign_chairman_id" class="text-[11px] text-slate-600 mt-0.5">{{ recap.sign_chairman_id }}</div>
          </div>
        </div>

        <div class="space-y-16">
          <div class="font-semibold text-slate-700">Sekretaris Panitia,</div>
          <div>
            <div class="font-black text-slate-900 border-b border-slate-900 pb-0.5 inline-block min-w-[150px]">
              {{ recap.sign_secretary || '( ..................................... )' }}
            </div>
            <div v-if="recap.sign_secretary_id" class="text-[11px] text-slate-600 mt-0.5">{{ recap.sign_secretary_id }}</div>
          </div>
        </div>

        <div class="space-y-16">
          <div class="font-semibold text-slate-700">Pembina OSIS,</div>
          <div>
            <div class="font-black text-slate-900 border-b border-slate-900 pb-0.5 inline-block min-w-[150px]">
              {{ recap.sign_advisor || '( ..................................... )' }}
            </div>
            <div v-if="recap.sign_advisor_id" class="text-[11px] text-slate-600 mt-0.5">{{ recap.sign_advisor_id }}</div>
          </div>
        </div>
      </div>

      <div class="text-center text-xs mt-12 pt-6">
        <div class="space-y-16 max-w-xs mx-auto">
          <div class="font-semibold text-slate-700">
            Mengetahui,<br /><strong class="uppercase text-slate-900">Kepala Sekolah {{ recap.school_name }}</strong>
          </div>
          <div>
            <div class="font-black text-slate-900 border-b border-slate-900 pb-0.5 inline-block min-w-[200px]">
              {{ recap.sign_principal || '( .................................................... )' }}
            </div>
            <div v-if="recap.sign_principal_id" class="text-[11px] text-slate-600 mt-0.5">{{ recap.sign_principal_id }}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
