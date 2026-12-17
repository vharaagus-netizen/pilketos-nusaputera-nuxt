<script setup lang="ts">
import type { CandidatePublic, CandidateQuestionItem } from '~/types/pilketos'

interface LandingResponse {
  candidates: CandidatePublic[]
  total_voters: number
  voted_count: number
  turnout_percent: number
  is_active: boolean
  allow_registration: boolean
  school_name: string
  election_title: string
  period: string
  announcement: string
  answered_questions: CandidateQuestionItem[]
  class_names: string[]
}

const { showToast, showAlert } = useFeedback()

const { config } = useSiteConfig()

const { data, refresh } = await useFetch<LandingResponse>('/api/public/landing')

useHead(() => ({
  title: `Beranda - ${data.value?.school_name || 'SMA Nusaputera Semarang'}`,
}))

const candidates = computed(() => data.value?.candidates || [])
const totalVoters = computed(() => data.value?.total_voters || 0)
const turnoutPercent = computed(() => data.value?.turnout_percent || 0)
const isActive = computed(() => data.value?.is_active ?? true)
const allowRegistration = computed(() => data.value?.allow_registration ?? false)
const electionTitle = computed(() => data.value?.election_title || 'Pemilihan Ketua & Wakil Ketua OSIS')
const period = computed(() => data.value?.period || '2026/2027')
const announcement = computed(() => data.value?.announcement || '')
const answeredQuestions = computed(() => data.value?.answered_questions || [])
const classNames = computed(
  () =>
    data.value?.class_names || [
      'X-1',
      'X-2',
      'X-Excellent',
      'XI-1',
      'XI-2',
      'XII-1',
      'XII-2',
      'XII-Excellent',
    ]
)

// Candidate Detail Modal
const selectedCandidate = ref<CandidatePublic | null>(null)
const showDetailModal = ref(false)

function openDetail(cand: CandidatePublic) {
  selectedCandidate.value = cand
  showDetailModal.value = true
}

function closeDetail() {
  showDetailModal.value = false
  selectedCandidate.value = null
}

// Q&A Modal
const showAskModal = ref(false)
const askCandidateId = ref<number>(0)
const askName = ref('')
const askClass = ref('X-1')
const askQuestion = ref('')
const isSubmittingQuestion = ref(false)

function openAskModal(candidateId?: number) {
  const fallbackId = candidates.value[0]?.id || 0
  askCandidateId.value = candidateId && candidates.value.some((c) => c.id === candidateId) ? candidateId : fallbackId
  if (!classNames.value.includes(askClass.value) && classNames.value[0]) {
    askClass.value = classNames.value[0]
  }
  showAskModal.value = true
}

function closeAskModal() {
  showAskModal.value = false
  askQuestion.value = ''
}

async function submitQuestion() {
  if (isSubmittingQuestion.value) return
  isSubmittingQuestion.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/public/questions', {
      method: 'POST',
      body: {
        candidate_id: askCandidateId.value,
        student_name: askName.value,
        student_class: askClass.value,
        question: askQuestion.value,
      },
    })
    closeAskModal()
    showToast('success', res.message)
    await refresh()
  } catch (err) {
    const msg = extractApiError(err, 'Gagal mengirim pertanyaan.')
    if (msg.toLowerCase().includes('dilarang')) {
      showAlert('error', 'Kata Terlarang Terdeteksi', msg, false)
    } else {
      showToast('error', msg, false)
    }
  } finally {
    isSubmittingQuestion.value = false
  }
}

function formatDateRelative(iso: string) {
  if (!iso) return 'Baru saja'
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (diffSec < 60) return 'Baru saja'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`
  return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}
</script>

<template>
  <div>
    <!-- Hero Section -->
    <section class="relative overflow-hidden bg-gradient-to-b from-blue-950 via-indigo-950 to-slate-900 text-white pt-10 pb-20 px-4 sm:px-6 lg:px-8">
      <div class="absolute top-0 left-1/3 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div class="absolute bottom-0 right-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      <div class="relative max-w-5xl mx-auto text-center space-y-6">
        <!-- School Emblem -->
        <div class="flex justify-center">
          <div class="relative group">
            <div class="absolute -inset-4 bg-gradient-to-r from-blue-500/30 via-sky-400/20 to-amber-400/30 rounded-full blur-2xl opacity-75 group-hover:opacity-100 transition duration-300" />
            <div class="relative w-28 h-28 sm:w-32 sm:h-32 flex items-center justify-center transform group-hover:scale-105 transition-transform duration-200 animate-float">
              <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-2xl" />
            </div>
          </div>
        </div>

        <!-- Status Pill -->
        <div
          class="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide uppercase shadow-lg"
          :class="isActive ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-rose-500/20 text-rose-300 border border-rose-400/30'"
        >
          <span class="w-2 h-2 rounded-full" :class="isActive ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'" />
          <span>{{ isActive ? 'Pemilihan Sedang Berlangsung' : 'Pemilihan Ditutup' }}</span>
        </div>

        <!-- Title & School -->
        <div class="space-y-3">
          <div class="inline-flex items-center gap-2 px-4 py-1 rounded-full text-xs font-extrabold uppercase tracking-widest text-sky-300 bg-sky-950/60 border border-sky-400/30">
            <span>★</span>
            <span>PORTAL E-VOTING RESMI PILKETOS {{ period }}</span>
            <span>★</span>
          </div>
          <h1 class="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
            {{ electionTitle }}
          </h1>
          <div class="inline-flex items-center gap-2 px-5 py-2 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-lg sm:text-xl font-black text-amber-300 tracking-wide shadow-lg">
            <span>🏛️</span>
            <span>SMA NUSAPUTERA SEMARANG</span>
          </div>
        </div>

        <p
          v-if="announcement"
          class="max-w-2xl mx-auto text-sm sm:text-base text-slate-300 bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl px-5 py-3 shadow-inner"
        >
          💡 {{ announcement }}
        </p>

        <!-- Quick Action Buttons -->
        <div class="pt-4 flex flex-wrap items-center justify-center gap-4">
          <NuxtLink
            v-if="isActive"
            :to="config.has_voter_session ? '/bilik-suara' : '/masuk'"
            class="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl font-bold text-base bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 text-white shadow-xl shadow-indigo-600/40 hover:from-blue-700 hover:to-indigo-700 hover:scale-105 active:scale-95 transition-all duration-150"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{{ config.has_voter_session ? 'Lanjut ke Bilik Suara' : 'Masuk ke Bilik Suara' }}</span>
          </NuxtLink>
          <button
            v-else
            type="button"
            disabled
            class="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-base bg-slate-700 text-slate-400 cursor-not-allowed"
          >
            <span>Pemilihan Telah Ditutup</span>
          </button>

          <NuxtLink
            v-if="allowRegistration && !config.has_voter_session"
            to="/daftar"
            class="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-base bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-lg shadow-emerald-600/25 active:scale-95 transition-all duration-150"
          >
            <span>✍️</span>
            <span>Daftar Pemilih Baru</span>
          </NuxtLink>

          <NuxtLink
            to="/rekomendasi"
            class="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-bold text-base bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 shadow-lg shadow-orange-500/25 active:scale-95 transition-all duration-150"
          >
            <span>🎯</span>
            <span>Kuis Rekomendasi Paslon</span>
          </NuxtLink>

          <NuxtLink
            to="/quick-count"
            class="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl font-semibold text-base bg-white/10 text-white hover:bg-white/20 border border-white/15 backdrop-blur-sm transition-all duration-150"
          >
            <svg class="w-5 h-5 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
            <span>Pantau Hasil Quick Count</span>
          </NuxtLink>
        </div>

        <!-- Stats Bar -->
        <div class="pt-8 grid grid-cols-3 max-w-xl mx-auto gap-4 text-center">
          <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 transition-transform hover:scale-105">
            <div class="text-2xl sm:text-3xl font-extrabold text-white">{{ candidates.length }}</div>
            <div class="text-xs text-indigo-200 mt-1">Pasangan Calon</div>
          </div>
          <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 transition-transform hover:scale-105">
            <div class="text-2xl sm:text-3xl font-extrabold text-white">{{ totalVoters.toLocaleString('id-ID') }}</div>
            <div class="text-xs text-indigo-200 mt-1">Daftar Pemilih (DPT)</div>
          </div>
          <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3 border border-white/10 transition-transform hover:scale-105">
            <div class="text-2xl sm:text-3xl font-extrabold text-emerald-400">{{ turnoutPercent }}%</div>
            <div class="text-xs text-indigo-200 mt-1">Partisipasi Suara</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Quiz Recommendation Teaser Banner -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8 relative z-20">
      <div class="interactive-card bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-orange-500/20 flex flex-col md:flex-row items-center justify-between gap-6 border border-amber-300/40 transition-all duration-300">
        <div class="space-y-2 text-center md:text-left">
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-white/20 backdrop-blur-md">
            <span>✨</span> Fitur Rekomendasi Siswa
          </div>
          <h3 class="text-xl sm:text-2xl font-black tracking-tight">
            Masih Ragu Memilih? Coba Kuis Rekomendasi Paslon!
          </h3>
          <p class="text-xs sm:text-sm text-amber-100 max-w-xl">
            Jawab 5 pertanyaan santai mengenai prioritas kegiatan sekolah impianmu, dan temukan pasangan calon yang paling cocok dengan aspirasimu.
          </p>
        </div>

        <NuxtLink
          to="/rekomendasi"
          class="px-6 py-3.5 rounded-2xl font-black text-sm text-slate-900 bg-white hover:bg-amber-50 active:scale-95 transition-all shadow-lg shadow-black/10 shrink-0 flex items-center gap-2 group cursor-pointer"
        >
          <span>Mulai Kuis Sekarang</span>
          <span class="group-hover:translate-x-1.5 transition-transform duration-200">→</span>
        </NuxtLink>
      </div>
    </section>

    <!-- Candidates Section -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div class="text-center max-w-2xl mx-auto mb-10 space-y-2">
        <span class="text-xs font-bold tracking-widest uppercase text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200/50">
          Profil Pasangan Calon
        </span>
        <h2 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Kenali Kandidat Pemimpin OSIS Anda
        </h2>
        <p class="text-slate-500 text-sm sm:text-base">
          Pilihlah berdasarkan visi, misi, rekam jejak, dan program kerja yang membawa kebaikan bagi sekolah.
        </p>
      </div>

      <div v-if="candidates.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <div
          v-for="cand in candidates"
          :key="cand.id"
          class="interactive-card bg-white rounded-3xl border border-slate-200 shadow-md hover:shadow-2xl transition-all duration-300 flex flex-col overflow-hidden group"
        >
          <!-- Card Header -->
          <div class="relative p-6 text-center text-white" :style="{ background: `linear-gradient(135deg, ${cand.color || '#3b82f6'}, #1e1b4b)` }">
            <span class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 text-white font-black text-2xl shadow-inner mb-3">
              0{{ cand.candidate_number }}
            </span>
            <div class="text-xs uppercase tracking-wider font-semibold text-white/80">
              Pasangan Calon No. Urut {{ cand.candidate_number }}
            </div>
          </div>

          <!-- Card Body -->
          <div class="p-6 flex-1 flex flex-col items-center text-center">
            <div class="-mt-12 mb-4 relative z-10">
              <CandidateAvatar
                :photo-url="cand.photo_url"
                :chairman-name="cand.chairman_name"
                :vice-chairman-name="cand.vice_chairman_name"
                :color="cand.color"
                img-class="w-28 h-28 rounded-2xl object-cover border-4 border-white shadow-xl group-hover:scale-105 transition-transform duration-200"
                fallback-class="w-28 h-28 rounded-2xl border-4 border-white shadow-xl flex items-center justify-center text-white font-black text-2xl group-hover:scale-105 transition-transform duration-200"
              />
            </div>

            <div class="space-y-1 mb-3 w-full">
              <div class="text-[11px] font-bold uppercase tracking-wider text-indigo-600">Calon Ketua OSIS</div>
              <h3 class="text-lg font-black text-slate-900 leading-snug">{{ cand.chairman_name }}</h3>
              <div class="text-[11px] font-bold uppercase tracking-wider text-sky-600 pt-1">Calon Wakil Ketua OSIS</div>
              <h4 class="text-sm font-bold text-slate-700 leading-snug">{{ cand.vice_chairman_name }}</h4>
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

            <div class="w-full bg-slate-50 rounded-xl p-3.5 text-xs text-slate-600 text-left mb-5 border border-slate-100 line-clamp-3">
              <span class="font-bold text-slate-800">Visi:</span> {{ cand.vision }}
            </div>

            <div class="w-full mt-auto space-y-2">
              <button
                type="button"
                class="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                :style="{ background: cand.color || '#3b82f6' }"
                @click="openDetail(cand)"
              >
                <span>📄</span>
                <span>Lihat Visi, Misi &amp; Video</span>
              </button>

              <button
                type="button"
                class="w-full py-2 px-4 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200/70 transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                @click="openAskModal(cand.id)"
              >
                <span>💬</span>
                <span>Tanya Paslon #0{{ cand.candidate_number }}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="p-10 text-center bg-white rounded-3xl border border-slate-200 text-slate-500 text-sm">
        Belum ada pasangan calon terdaftar saat ini.
      </div>
    </section>

    <!-- Q&A Forum Section -->
    <section class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
        <div>
          <span class="text-[11px] font-black uppercase tracking-widest text-purple-600">Forum Interaktif</span>
          <h2 class="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">Tanya Jawab Paslon</h2>
          <p class="text-xs text-slate-500 mt-0.5">Ajukan pertanyaan langsung untuk mengetahui komitmen dan program kandidat.</p>
        </div>

        <button
          v-if="candidates.length > 0"
          type="button"
          class="px-5 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 active:scale-95 shadow-md shadow-purple-600/25 flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-auto"
          @click="openAskModal()"
        >
          <span>💬 Ajukan Pertanyaan ke Paslon</span>
        </button>
      </div>

      <div v-if="answeredQuestions.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div
          v-for="q in answeredQuestions"
          :key="q.id"
          class="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs space-y-4 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div class="space-y-3">
            <div class="flex items-center justify-between">
              <span
                class="px-2.5 py-0.5 rounded-lg text-[10px] font-black uppercase text-white shadow-2xs"
                :style="{ background: q.candidate_color || '#3b82f6' }"
              >
                Paslon #0{{ q.candidate_number }}
              </span>
              <span class="text-[10px] text-slate-400 font-medium">
                {{ formatDateRelative(q.answered_at || q.created_at) }}
              </span>
            </div>

            <div class="space-y-1">
              <div class="text-[10px] text-slate-400 font-bold uppercase">
                Ditanyakan oleh: {{ q.student_name }} ({{ q.student_class || '-' }})
              </div>
              <h4 class="font-extrabold text-sm text-slate-900 leading-snug">"{{ q.question }}"</h4>
            </div>

            <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-1 text-xs">
              <div class="font-bold text-purple-700 text-[10px] uppercase flex items-center gap-1">
                <span>👑</span> Jawaban {{ q.chairman_name }}:
              </div>
              <p class="text-slate-700 leading-relaxed whitespace-pre-line">{{ q.answer }}</p>
            </div>
          </div>

          <div class="text-[10px] text-slate-400 border-t border-slate-100 pt-2 flex items-center justify-between">
            <span>OSIS Interaktif</span>
            <span class="text-emerald-600 font-bold">✓ Terjawab</span>
          </div>
        </div>
      </div>

      <div v-else class="p-8 text-center bg-white rounded-3xl border border-dashed border-slate-200 text-slate-500 text-xs">
        Belum ada pertanyaan yang dijawab. Jadilah yang pertama mengajukan pertanyaan ke pasangan calon favoritmu!
      </div>
    </section>

    <!-- Modal: Tanya Paslon -->
    <div
      v-if="showAskModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="closeAskModal"
    >
      <div class="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden animate-slide-fade">
        <div class="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 class="text-base font-black text-slate-900 flex items-center gap-1.5">
              <span>💬</span> Tanya Paslon
            </h3>
            <p class="text-xs text-slate-500">Pertanyaan akan langsung masuk ke Dashboard Paslon tujuan</p>
          </div>
          <button type="button" class="p-1 text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="closeAskModal">
            ✕
          </button>
        </div>

        <form class="p-6 space-y-4" @submit.prevent="submitQuestion">
          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Pilih Paslon Tujuan
            </label>
            <select
              v-model="askCandidateId"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 bg-slate-50/50 focus:ring-2 focus:ring-purple-500"
              required
            >
              <option v-for="c in candidates" :key="c.id" :value="c.id">
                Paslon No. 0{{ c.candidate_number }} - {{ c.chairman_name }}
              </option>
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Nama Anda (Opsional)
              </label>
              <input
                v-model="askName"
                type="text"
                placeholder="Contoh: Budi Pratama"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-slate-50/50 focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">Kelas</label>
              <select
                v-model="askClass"
                class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-slate-50/50 focus:ring-2 focus:ring-purple-500"
              >
                <option v-for="cls in classNames" :key="cls" :value="cls">{{ cls }}</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Pertanyaan Anda <span class="text-rose-500">*</span>
            </label>
            <textarea
              v-model="askQuestion"
              rows="4"
              placeholder="Tuliskan pertanyaanmu secara santun dan jelas..."
              class="w-full px-3.5 py-2.5 rounded-2xl border border-slate-300 text-xs text-slate-900 bg-slate-50/50 focus:ring-2 focus:ring-purple-500"
              required
            />
          </div>

          <div class="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
              @click="closeAskModal"
            >
              Batal
            </button>
            <button
              type="submit"
              :disabled="isSubmittingQuestion"
              class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:scale-95 shadow-md shadow-purple-600/30 cursor-pointer disabled:opacity-60"
            >
              {{ isSubmittingQuestion ? 'Mengirim...' : 'Kirim Pertanyaan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Modal: Detail Paslon -->
    <div
      v-if="showDetailModal && selectedCandidate"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="closeDetail"
    >
      <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 animate-slide-fade">
        <div
          class="p-6 text-white relative"
          :style="{ background: `linear-gradient(135deg, ${selectedCandidate.color || '#3b82f6'}, #1e1b4b)` }"
        >
          <button
            type="button"
            class="absolute top-5 right-5 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
            @click="closeDetail"
          >
            ✕
          </button>
          <div class="flex items-center gap-4">
            <span class="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 text-white font-black text-2xl flex items-center justify-center shrink-0">
              0{{ selectedCandidate.candidate_number }}
            </span>
            <div>
              <div class="text-xs uppercase tracking-wider font-semibold text-white/80">Pasangan Calon</div>
              <h3 class="text-xl font-extrabold leading-tight text-white">{{ selectedCandidate.chairman_name }}</h3>
              <h4 class="text-sm font-semibold text-white/90">&amp; {{ selectedCandidate.vice_chairman_name }}</h4>
              <div v-if="selectedCandidate.instagram" class="text-xs text-white/80 mt-1">
                📱 {{ selectedCandidate.instagram }}
              </div>
            </div>
          </div>
        </div>

        <div class="p-6 space-y-6 text-slate-700">
          <!-- Safe Video Embed -->
          <div v-if="selectedCandidate.video_embed_url" class="space-y-2">
            <h4 class="text-sm font-bold uppercase tracking-wider text-rose-700 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-rose-600" />
              Video Kampanye Paslon
            </h4>
            <div class="aspect-video w-full rounded-2xl overflow-hidden border border-slate-200 bg-black shadow-md">
              <iframe
                :src="selectedCandidate.video_embed_url"
                title="Video Kampanye"
                class="w-full h-full"
                frameborder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowfullscreen
              />
            </div>
          </div>

          <div v-if="selectedCandidate.motto || selectedCandidate.slogan" class="space-y-2">
            <h4 class="text-sm font-bold uppercase tracking-wider text-purple-700 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-purple-600" />
              Motto &amp; Slogan Paslon
            </h4>
            <div class="bg-purple-50/70 p-4 rounded-2xl border border-purple-100 text-sm italic font-semibold text-purple-950">
              <p v-if="selectedCandidate.motto" class="text-sm">"{{ selectedCandidate.motto }}"</p>
              <p
                v-if="selectedCandidate.slogan && selectedCandidate.slogan !== selectedCandidate.motto"
                class="text-xs text-purple-700 mt-1.5 not-italic font-normal"
              >
                <span class="font-bold">Slogan:</span> {{ selectedCandidate.slogan }}
              </p>
            </div>
          </div>

          <div class="space-y-2">
            <h4 class="text-sm font-bold uppercase tracking-wider text-indigo-700 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-indigo-600" />
              Visi
            </h4>
            <p class="bg-indigo-50/70 p-4 rounded-2xl text-sm leading-relaxed border border-indigo-100/80 font-medium text-slate-800">
              {{ selectedCandidate.vision }}
            </p>
          </div>

          <div class="space-y-2">
            <h4 class="text-sm font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              Misi
            </h4>
            <div class="bg-slate-50 p-4 rounded-2xl text-sm leading-relaxed border border-slate-200 whitespace-pre-line text-slate-700 font-normal">
              {{ selectedCandidate.mission }}
            </div>
          </div>

          <div v-if="selectedCandidate.programs" class="space-y-2">
            <h4 class="text-sm font-bold uppercase tracking-wider text-amber-700 flex items-center gap-2">
              <span class="w-2.5 h-2.5 rounded-full bg-amber-600" />
              Program Kerja Unggulan
            </h4>
            <div class="bg-amber-50/60 p-4 rounded-2xl text-sm leading-relaxed border border-amber-200/60 whitespace-pre-line text-slate-800">
              {{ selectedCandidate.programs }}
            </div>
          </div>
        </div>

        <div class="p-6 border-t border-slate-100 flex items-center justify-end gap-3 bg-slate-50 rounded-b-3xl">
          <button
            type="button"
            class="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
            @click="closeDetail"
          >
            Tutup
          </button>
          <NuxtLink
            v-if="isActive"
            :to="config.has_voter_session ? '/bilik-suara' : '/masuk'"
            class="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md transition-colors"
          >
            Buka Bilik Suara
          </NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
