<script setup lang="ts">
import type { CandidatePublic } from '~/types/pilketos'

interface BoothResponse {
  voter: {
    id: number
    nis: string
    name: string
    class_name: string
    attendance_number: number | null
    has_voted: boolean
    voted_at: string
    receipt_hash: string
  }
  candidates: CandidatePublic[]
  school_name: string
  period: string
}

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast, showAlert, confirmDialog, fireConfetti, playUiSound } = useFeedback()

useHead({ title: 'Bilik Suara Digital - PILKETOS SMA Nusaputera' })

const loading = ref(true)
const voter = ref<BoothResponse['voter'] | null>(null)
const candidates = ref<CandidatePublic[]>([])
const schoolName = ref('SMA Nusaputera Semarang')
const period = ref('2026/2027')

const hasJustVoted = ref(false)
const receiptHash = ref('')
const voteTimeFormatted = ref('')

// Detail Modal
const modalCandidate = ref<CandidatePublic | null>(null)
const showModal = ref(false)

// Voting State
const isVoting = ref(false)

// Wish Form
const studentWish = ref('')
const wishSubmitted = ref(false)
const isSubmittingWish = ref(false)

function formatDateTime(iso: string) {
  const d = iso ? new Date(iso) : new Date()
  if (Number.isNaN(d.getTime())) return '-'
  return d.toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }) + ' WIB'
}

onMounted(async () => {
  try {
    const res = await $fetch<BoothResponse>('/api/voter/booth')
    voter.value = res.voter
    candidates.value = res.candidates
    schoolName.value = res.school_name
    period.value = res.period

    if (res.voter.has_voted) {
      hasJustVoted.value = true
      receiptHash.value = res.voter.receipt_hash || `VOTE-REC-${res.voter.id}`
      voteTimeFormatted.value = formatDateTime(res.voter.voted_at)
    }
  } catch (err) {
    const msg = extractApiError(err, 'Silakan masuk menggunakan token pemilih Anda.')
    await refreshConfig()
    showToast('warning', msg, false)
    await router.replace('/masuk')
  } finally {
    loading.value = false
  }
})

function openDetail(cand: CandidatePublic) {
  modalCandidate.value = cand
  showModal.value = true
}

function closeModal() {
  showModal.value = false
  modalCandidate.value = null
}

async function promptVote(cand: CandidatePublic) {
  if (!voter.value || voter.value.has_voted || hasJustVoted.value || isVoting.value) {
    showToast('warning', 'Anda telah menyalurkan hak suara Anda.', false)
    return
  }

  const confirmed = await confirmDialog({
    title: `Coblos Paslon No. 0${cand.candidate_number}?`,
    text: `Anda akan memilih ${cand.chairman_name} & ${cand.vice_chairman_name}. Pilihan tidak dapat diubah setelah dicoblos.`,
    type: 'question',
    confirmText: 'Ya, Coblos Sekarang!',
    confirmColor: '#10B981',
    cancelText: 'Periksa Lagi',
  })

  if (!confirmed) return

  isVoting.value = true
  try {
    const res = await $fetch<{
      ok: boolean
      receipt_hash: string
      vote_time: string
      message: string
    }>('/api/voter/vote', {
      method: 'POST',
      body: { candidate_id: cand.id },
    })

    hasJustVoted.value = true
    if (voter.value) voter.value.has_voted = true
    receiptHash.value = res.receipt_hash
    voteTimeFormatted.value = formatDateTime(res.vote_time)

    fireConfetti('cannon')
    playUiSound('celebration')
    await showAlert('success', 'Suara Berhasil Dicoblos!', res.message, false)
  } catch (err) {
    const msg = extractApiError(err, 'Gagal mencatat suara Anda.')
    await showAlert('error', 'Gagal', msg, false)
    if (msg.toLowerCase().includes('sudah digunakan')) {
      hasJustVoted.value = true
    }
  } finally {
    isVoting.value = false
  }
}

async function submitWish() {
  if (isSubmittingWish.value) return
  if (studentWish.value.trim().length < 3) {
    showToast('error', 'Harapan minimal terdiri dari 3 karakter.', false)
    return
  }

  isSubmittingWish.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/voter/wish', {
      method: 'POST',
      body: { wish: studentWish.value.trim() },
    })
    wishSubmitted.value = true
    studentWish.value = ''
    await refreshConfig()
    showToast('success', res.message)
    await router.push('/')
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengirim harapan.'), false)
  } finally {
    isSubmittingWish.value = false
  }
}

async function logoutVoter() {
  try {
    await $fetch('/api/voter/logout', { method: 'POST' })
  } finally {
    await refreshConfig()
    showToast('info', 'Sesi bilik suara selesai. Terima kasih atas partisipasinya!', false)
    await router.push('/')
  }
}
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
    <div v-if="loading" class="py-20 text-center text-sm text-slate-400">Menyiapkan bilik suara digital...</div>

    <!-- SUCCESS / VOTING RECEIPT CARD -->
    <div v-else-if="hasJustVoted && voter" class="max-w-xl mx-auto my-6 animate-slide-fade">
      <div class="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        <!-- Header Receipt -->
        <div class="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white text-center">
          <div class="w-16 h-16 mx-auto rounded-full bg-white/20 flex items-center justify-center text-white mb-3">
            <svg class="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <span class="inline-block px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-white/20 text-white mb-2">
            Surat Suara Sah
          </span>
          <h2 class="text-2xl font-black tracking-tight">Pencoblosan Berhasil!</h2>
          <p class="text-xs text-emerald-100 mt-1">Hak suara Anda telah tersimpan ke dalam kotak suara digital.</p>
        </div>

        <!-- Receipt Body -->
        <div class="p-6 sm:p-8 space-y-5">
          <div class="text-center border-b border-dashed border-slate-200 pb-4">
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Tanda Bukti Pemilih</div>
            <div class="text-base font-extrabold text-slate-800">{{ schoolName }}</div>
            <div class="text-xs text-slate-500">Pilketos Periode {{ period }}</div>
          </div>

          <div class="bg-slate-50 rounded-2xl p-4 space-y-2 text-sm border border-slate-100">
            <div class="flex justify-between items-center text-slate-600">
              <span class="text-xs text-slate-400 uppercase font-semibold">Nama Pemilih:</span>
              <span class="font-bold text-slate-800">{{ voter.name }}</span>
            </div>
            <div class="flex justify-between items-center text-slate-600">
              <span class="text-xs text-slate-400 uppercase font-semibold">NIS:</span>
              <span class="font-mono font-bold text-slate-800">{{ voter.nis }}</span>
            </div>
            <div class="flex justify-between items-center text-slate-600">
              <span class="text-xs text-slate-400 uppercase font-semibold">Kelas:</span>
              <span class="font-semibold text-slate-800">{{ voter.class_name }} (Absen: {{ voter.attendance_number ?? '-' }})</span>
            </div>
            <div class="flex justify-between items-center text-slate-600">
              <span class="text-xs text-slate-400 uppercase font-semibold">Waktu Memilih:</span>
              <span class="font-semibold text-slate-800">{{ voteTimeFormatted }}</span>
            </div>
            <div class="flex flex-col pt-2 border-t border-slate-200">
              <span class="text-[11px] text-slate-400 uppercase font-semibold">Kode Verifikasi Suara (Hash):</span>
              <span class="font-mono text-xs font-bold text-emerald-700 break-all select-all">{{ receiptHash }}</span>
            </div>
          </div>

          <div class="rounded-xl bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200/80 flex items-start gap-2">
            <span class="text-base">🔒</span>
            <span>
              Sesuai asas <strong>LUBER JURDIL</strong>, suara Anda masuk secara rahasia ke kotak suara dan tidak ditampilkan di layar tanda bukti ini.
            </span>
          </div>

          <!-- Kotak Harapan Siswa -->
          <div class="rounded-2xl bg-indigo-50/80 p-5 border border-indigo-100 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-sm font-extrabold text-indigo-950 flex items-center gap-2">
                <span>💌</span> Pohon Harapan untuk OSIS Baru:
              </span>
              <span class="text-[11px] font-bold text-indigo-600 bg-white px-2.5 py-0.5 rounded-full border border-indigo-200 shadow-xs">
                Opsional
              </span>
            </div>
            <p class="text-xs text-slate-500 leading-relaxed">
              Tuliskan aspirasi, kritik membangun, atau harapanmu. Pesan akan langsung tayang di layar Pohon Harapan Quick Count setelah dikirim.
            </p>

            <form v-if="!wishSubmitted" class="space-y-2.5" @submit.prevent="submitWish">
              <textarea
                v-model="studentWish"
                rows="2"
                placeholder="Contoh: Semoga pengurus OSIS periode ini amanah dan adakan pentas seni seru!"
                class="w-full px-3.5 py-2.5 rounded-xl border border-indigo-200 text-xs text-slate-800 bg-white focus:ring-2 focus:ring-indigo-500 placeholder-slate-400 resize-none shadow-xs"
              />
              <button
                type="submit"
                :disabled="isSubmittingWish"
                class="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:scale-95 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
              >
                <span>{{ isSubmittingWish ? 'Mengirim Harapan...' : 'Kirim Harapan & Selesai Memilih' }}</span>
              </button>
            </form>

            <div v-else class="p-3 bg-emerald-100/80 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
              <span>✓</span>
              <span>Terima kasih! Harapanmu sudah terkirim ke Pohon Harapan Siswa.</span>
            </div>
          </div>

          <div class="pt-2 space-y-2">
            <button
              type="button"
              class="w-full py-3 px-4 rounded-xl font-bold text-xs text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-800 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-200"
              @click="logoutVoter"
            >
              <span>Lewati Menulis Harapan &amp; Langsung Keluar</span>
            </button>
            <p class="text-center text-[11px] text-slate-400">
              Silakan klik tombol di atas untuk mengosongkan bilik suara bagi pemilih berikutnya.
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- ACTIVE VOTING BOOTH -->
    <div v-else-if="voter" class="space-y-8 animate-slide-fade">
      <!-- Voter Welcome Strip -->
      <div class="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-3.5">
          <div class="w-12 h-12 rounded-2xl bg-indigo-600 text-white font-bold flex items-center justify-center text-lg shadow-sm">
            {{ voter.name.charAt(0).toUpperCase() }}
          </div>
          <div>
            <div class="text-xs text-slate-400 font-semibold uppercase tracking-wider">Pemilih Terverifikasi</div>
            <h2 class="text-lg font-extrabold text-slate-900">{{ voter.name }}</h2>
            <div class="text-xs text-slate-500 font-medium">
              NIS: <span class="font-semibold text-slate-700">{{ voter.nis }}</span> • Kelas:
              <span class="font-semibold text-slate-700">{{ voter.class_name }}</span> • No. Absen:
              <span class="font-bold text-indigo-700">#{{ voter.attendance_number ?? '-' }}</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 w-full sm:w-auto justify-end">
          <span class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            Bilik Suara Aktif
          </span>

          <button
            type="button"
            class="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            @click="logoutVoter"
          >
            Batal &amp; Keluar
          </button>
        </div>
      </div>

      <!-- Ballot Header -->
      <div class="text-center max-w-2xl mx-auto space-y-2">
        <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/60 text-xs font-bold text-blue-800">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-4 h-4 object-contain" />
          <span>PILKETOS RESMI SMA NUSAPUTERA</span>
        </div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Surat Suara Digital</h1>
        <p class="text-xs sm:text-sm text-slate-500 font-medium">
          Gunakan hak pilih Anda dengan menekan tombol <strong>"COBLOS PASLON"</strong> pada kandidat pilihan Anda.
        </p>
      </div>

      <!-- Ballot Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <div
          v-for="cand in candidates"
          :key="cand.id"
          class="interactive-card bg-white rounded-3xl border-2 border-slate-200 hover:border-indigo-400 shadow-md hover:shadow-2xl transition-all duration-300 flex flex-col overflow-hidden relative group"
        >
          <div
            class="p-4 text-center border-b border-slate-100 flex items-center justify-between"
            :style="{ background: `linear-gradient(135deg, ${cand.color || '#3b82f6'}18, transparent)` }"
          >
            <span class="text-xs font-bold uppercase tracking-wider text-slate-600">Surat Suara</span>
            <span
              class="w-12 h-12 rounded-2xl text-white font-black text-xl flex items-center justify-center shadow-md shadow-indigo-500/20"
              :style="{ background: cand.color || '#3b82f6' }"
            >
              0{{ cand.candidate_number }}
            </span>
          </div>

          <div class="p-6 flex-1 flex flex-col items-center text-center">
            <div class="mb-5">
              <CandidateAvatar
                :photo-url="cand.photo_url"
                :chairman-name="cand.chairman_name"
                :vice-chairman-name="cand.vice_chairman_name"
                :color="cand.color"
                img-class="w-32 h-32 rounded-2xl object-cover border-4 border-slate-100 shadow-lg group-hover:scale-105 transition-transform duration-200"
                fallback-class="w-32 h-32 rounded-2xl border-4 border-slate-100 shadow-lg flex items-center justify-center text-white font-black text-3xl group-hover:scale-105 transition-transform duration-200"
              />
            </div>

            <div class="space-y-1 mb-4 w-full">
              <div class="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Calon Ketua OSIS</div>
              <h3 class="text-lg font-black text-slate-900 leading-snug">{{ cand.chairman_name }}</h3>
              <div class="text-[11px] font-bold uppercase tracking-wider text-sky-600 pt-2">Calon Wakil Ketua OSIS</div>
              <h4 class="text-base font-bold text-slate-700 leading-snug">{{ cand.vice_chairman_name }}</h4>
            </div>

            <div
              v-if="cand.motto"
              class="text-[11px] italic font-semibold text-purple-800 bg-purple-50/90 px-3 py-1.5 rounded-xl border border-purple-200/70 mb-3 w-full"
            >
              <span class="not-italic text-[9px] uppercase font-bold text-purple-600 block">Motto:</span>
              "{{ cand.motto }}"
            </div>
            <p
              v-else-if="cand.slogan"
              class="text-[11px] italic font-semibold text-indigo-800 bg-indigo-50 px-3 py-1 rounded-xl border border-indigo-100 mb-3 w-full"
            >
              "{{ cand.slogan }}"
            </p>

            <div class="w-full bg-slate-50 rounded-xl p-3 text-xs text-slate-600 text-left mb-6 border border-slate-100 line-clamp-2">
              <span class="font-bold text-slate-700">Visi:</span> {{ cand.vision }}
            </div>

            <div class="w-full mt-auto space-y-2.5">
              <button
                type="button"
                class="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                @click="openDetail(cand)"
              >
                <span>Pelajari Visi &amp; Misi</span>
              </button>

              <button
                type="button"
                :disabled="isVoting"
                class="btn-tactile w-full py-3.5 px-4 rounded-xl font-black text-sm text-white shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed"
                :style="{ background: `linear-gradient(135deg, ${cand.color || '#3b82f6'}, #1e1b4b)` }"
                @click="promptVote(cand)"
              >
                <span>{{ isVoting ? 'MENYIMPAN SUARA...' : `COBLOS PASLON 0${cand.candidate_number}` }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Detail Modal -->
      <div
        v-if="showModal && modalCandidate"
        class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
        @click.self="closeModal"
      >
        <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
          <div
            class="p-6 text-white relative"
            :style="{ background: `linear-gradient(135deg, ${modalCandidate.color || '#3b82f6'}, #1e1b4b)` }"
          >
            <button
              type="button"
              class="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center cursor-pointer"
              @click="closeModal"
            >
              ✕
            </button>
            <div class="flex items-center gap-4">
              <span class="w-14 h-14 rounded-2xl bg-white/20 border border-white/30 text-white font-black text-2xl flex items-center justify-center">
                0{{ modalCandidate.candidate_number }}
              </span>
              <div>
                <div class="text-xs uppercase font-semibold text-white/80">Visi &amp; Misi Paslon</div>
                <h3 class="text-xl font-extrabold text-white">{{ modalCandidate.chairman_name }}</h3>
                <h4 class="text-sm font-semibold text-white/90">&amp; {{ modalCandidate.vice_chairman_name }}</h4>
              </div>
            </div>
          </div>

          <div class="p-6 space-y-6 text-slate-700">
            <div v-if="modalCandidate.motto || modalCandidate.slogan" class="space-y-1.5">
              <h4 class="text-xs font-bold uppercase tracking-wider text-purple-700">Motto &amp; Slogan Paslon:</h4>
              <div class="bg-purple-50/70 p-3.5 rounded-2xl border border-purple-100 text-xs italic font-semibold text-purple-950">
                <p v-if="modalCandidate.motto" class="text-sm">"{{ modalCandidate.motto }}"</p>
                <p
                  v-if="modalCandidate.slogan && modalCandidate.slogan !== modalCandidate.motto"
                  class="text-[11px] text-purple-700 mt-1 not-italic font-normal"
                >
                  <span class="font-bold">Slogan:</span> {{ modalCandidate.slogan }}
                </p>
              </div>
            </div>

            <div class="space-y-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-indigo-700">Visi:</h4>
              <p class="bg-indigo-50/70 p-4 rounded-2xl text-sm leading-relaxed border border-indigo-100 font-medium">
                {{ modalCandidate.vision }}
              </p>
            </div>

            <div class="space-y-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-emerald-700">Misi:</h4>
              <div class="bg-slate-50 p-4 rounded-2xl text-sm leading-relaxed border border-slate-200 whitespace-pre-line">
                {{ modalCandidate.mission }}
              </div>
            </div>

            <div v-if="modalCandidate.programs" class="space-y-2">
              <h4 class="text-xs font-bold uppercase tracking-wider text-amber-700">Program Kerja:</h4>
              <div class="bg-amber-50/60 p-4 rounded-2xl text-sm leading-relaxed border border-amber-200/60 whitespace-pre-line">
                {{ modalCandidate.programs }}
              </div>
            </div>
          </div>

          <div class="p-6 border-t border-slate-100 flex items-center justify-end gap-3 bg-slate-50 rounded-b-3xl">
            <button
              type="button"
              class="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200 cursor-pointer"
              @click="closeModal"
            >
              Tutup
            </button>
            <button
              type="button"
              :disabled="isVoting"
              class="px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-md cursor-pointer"
              :style="{ background: modalCandidate.color || '#3b82f6' }"
              @click="() => { const c = modalCandidate!; closeModal(); promptVote(c) }"
            >
              Coblos Paslon Ini
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
