<script setup lang="ts">
import type { CandidatePublic } from '~/types/pilketos'

interface QuizQuestion {
  id: number
  category: string
  icon: string
  title: string
  description: string
  options: Array<{
    target_candidate: number
    badge: string
    text: string
    subtext: string
    color: string
  }>
}

interface RecommendationResponse {
  school_name: string
  period: string
  is_active: boolean
  candidates: CandidatePublic[]
  questions: QuizQuestion[]
}

const { playUiSound, fireConfetti } = useFeedback()
const { config } = useSiteConfig()

const { data } = await useFetch<RecommendationResponse>('/api/public/recommendation')

useHead(() => ({
  title: `Kuis Rekomendasi Paslon - ${data.value?.school_name || 'SMA Nusaputera Semarang'}`,
}))

const shuffledQuestions = ref<QuizQuestion[] | null>(null)
const questions = computed(() => shuffledQuestions.value || data.value?.questions || [])
const candidates = computed(() => data.value?.candidates || [])

function shuffleOptions() {
  const source = data.value?.questions || []
  shuffledQuestions.value = source.map((q) => {
    const opts = [...q.options]
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[opts[i], opts[j]] = [opts[j]!, opts[i]!]
    }
    return {
      ...q,
      options: opts.map((opt, idx) => ({
        ...opt,
        badge: `Opsi ${String.fromCharCode(65 + idx)}`,
      })),
    }
  })
}

onMounted(() => {
  shuffleOptions()
})

const currentStep = ref(0)
const answers = ref<Record<number, number>>({})
const isFinished = ref(false)

function firstPoint(text?: string, limit = 120): string {
  if (!text) return ''
  const line = text.trim().split(/[\r\n]+/)[0] || ''
  const clean = line.replace(/^(\d+[.)]|[-*])\s*/, '').trim()
  const chosen = clean || text.trim()
  return chosen.length <= limit ? chosen : chosen.slice(0, limit - 3).trimEnd() + '...'
}

function limitStr(text?: string, limit = 110): string {
  const s = (text || '').trim()
  return s.length <= limit ? s : s.slice(0, limit - 3).trimEnd() + '...'
}

const results = computed(() => {
  if (!isFinished.value || candidates.value.length === 0) return []
  const scores: Record<number, number> = {}
  for (const c of candidates.value) scores[c.candidate_number] = 0
  const totalAnswers = Object.keys(answers.value).length || 1
  for (const val of Object.values(answers.value)) {
    if (val in scores) scores[val]! += 1
  }

  return candidates.value
    .map((c) => {
      const votes = scores[c.candidate_number] || 0
      const percentage = votes === totalAnswers ? 98 : Math.round(28 + (votes / totalAnswers) * 65)
      const highlights: string[] = []
      if (c.motto) highlights.push(`Motto: "${limitStr(c.motto, 100)}"`)
      if (c.slogan && c.slogan !== c.motto) highlights.push(`Slogan: "${limitStr(c.slogan, 100)}"`)
      if (c.vision) highlights.push(`Visi Selaras: ${limitStr(c.vision, 120)}`)
      if (c.mission) highlights.push(`Misi Prioritas: ${firstPoint(c.mission, 120)}`)
      if (c.programs) highlights.push(`Program Kerja: ${firstPoint(c.programs, 120)}`)
      if (highlights.length === 0) {
        highlights.push('Visi dan program kerja paslon ini sesuai dengan opsi yang kamu pilih pada kuis.')
      }

      return {
        candidate_number: c.candidate_number,
        candidate: c,
        percentage,
        score: votes,
        tagline:
          c.motto ||
          c.slogan ||
          (c.vision ? limitStr(c.vision, 80) : `Pilihan Paslon No. Urut 0${c.candidate_number}`),
        highlights,
      }
    })
    .sort((a, b) => b.percentage - a.percentage)
})

const currentQuestion = computed(() => questions.value[currentStep.value] || null)
const progressPercent = computed(() =>
  questions.value.length > 0 ? Math.round(((currentStep.value + 1) / questions.value.length) * 100) : 0
)

function selectOption(candidateNum: number) {
  answers.value[currentStep.value] = candidateNum
  if (currentStep.value < questions.value.length - 1) {
    currentStep.value++
    playUiSound('select')
  } else {
    isFinished.value = true
    fireConfetti('cannon')
    playUiSound('celebration')
  }
}

function previousStep() {
  if (currentStep.value > 0) {
    currentStep.value--
    playUiSound('click')
  }
}

function restartQuiz() {
  currentStep.value = 0
  answers.value = {}
  isFinished.value = false
  shuffleOptions()
  playUiSound('click')
}
</script>

<template>
  <div class="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
    <!-- Header -->
    <div class="text-center space-y-3">
      <div class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
        <span>🎯</span>
        <span>Kuis Kecocokan Paslon Pilketos {{ data?.period || '2026/2027' }}</span>
      </div>
      <h1 class="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
        Temukan Paslon Yang Paling Cocok Denganmu
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
        Jawab 5 pertanyaan singkat berdasarkan visi, misi, motto, dan program kerja nyata para kandidat di {{ data?.school_name || 'SMA Nusaputera Semarang' }}.
      </p>
    </div>

    <div v-if="questions.length === 0" class="bg-white rounded-3xl p-10 text-center border border-slate-200 text-slate-500 text-sm">
      Kuis rekomendasi belum tersedia karena belum ada pasangan calon di database.
    </div>

    <!-- Active Question Card -->
    <div
      v-else-if="!isFinished && currentQuestion"
      class="bg-white rounded-3xl border border-slate-200 shadow-xl p-6 sm:p-8 space-y-6 animate-slide-fade"
    >
      <!-- Progress -->
      <div class="space-y-2">
        <div class="flex items-center justify-between text-xs font-bold">
          <span class="text-indigo-600 uppercase tracking-wider">
            {{ currentQuestion.icon }} {{ currentQuestion.category }}
          </span>
          <span class="text-slate-500">Pertanyaan {{ currentStep + 1 }} / {{ questions.length }}</span>
        </div>
        <div class="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            class="h-2.5 bg-gradient-to-r from-amber-500 to-indigo-600 rounded-full transition-all duration-300"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>

      <div class="space-y-2">
        <h2 class="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
          {{ currentQuestion.title }}
        </h2>
        <p class="text-xs sm:text-sm text-slate-500">{{ currentQuestion.description }}</p>
      </div>

      <!-- Options -->
      <div class="space-y-3">
        <button
          v-for="opt in currentQuestion.options"
          :key="opt.target_candidate"
          type="button"
          class="w-full text-left p-4 sm:p-5 rounded-2xl border-2 transition-all duration-150 cursor-pointer hover:shadow-md active:scale-[0.99] flex flex-col gap-1.5"
          :class="
            answers[currentStep] === opt.target_candidate
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-200 hover:border-indigo-300 bg-slate-50/40'
          "
          @click="selectOption(opt.target_candidate)"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-700 text-white">
              {{ opt.badge }}
            </span>
            <span class="text-xs font-bold text-indigo-600">Pilih →</span>
          </div>
          <div class="text-sm font-bold text-slate-900 leading-relaxed">{{ opt.text }}</div>
          <div v-if="opt.subtext" class="text-[11px] text-slate-500">{{ opt.subtext }}</div>
        </button>
      </div>

      <div class="flex items-center justify-between pt-4 border-t border-slate-100">
        <button
          v-if="currentStep > 0"
          type="button"
          class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
          @click="previousStep"
        >
          ← Sebelumnya
        </button>
        <NuxtLink
          v-else
          to="/"
          class="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800"
        >
          ← Kembali ke Beranda
        </NuxtLink>

        <span class="text-[11px] text-slate-400">Pilihan Anda tidak dicatat ke kotak suara</span>
      </div>
    </div>

    <!-- Results Card -->
    <div v-else-if="isFinished" class="space-y-6 animate-slide-fade">
      <div
        v-if="results[0]"
        class="bg-gradient-to-br from-indigo-600 via-blue-700 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-2xl space-y-5"
      >
        <div class="flex flex-col sm:flex-row items-center gap-6">
          <CandidateAvatar
            :photo-url="results[0].candidate.photo_url"
            :chairman-name="results[0].candidate.chairman_name"
            :vice-chairman-name="results[0].candidate.vice_chairman_name"
            :color="results[0].candidate.color"
            img-class="w-28 h-28 rounded-2xl object-cover border-4 border-white/30 shadow-xl shrink-0"
            fallback-class="w-28 h-28 rounded-2xl border-4 border-white/30 shadow-xl flex items-center justify-center text-white font-black text-2xl shrink-0"
          />
          <div class="space-y-2 text-center sm:text-left flex-1">
            <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-amber-400 text-slate-950">
              <span>✨</span> Rekomendasi Teratas ({{ results[0].percentage }}% Cocok)
            </div>
            <h2 class="text-2xl sm:text-3xl font-black">
              Paslon #0{{ results[0].candidate_number }} — {{ results[0].candidate.chairman_name }}
            </h2>
            <p class="text-sm font-semibold text-indigo-100">&amp; {{ results[0].candidate.vice_chairman_name }}</p>
            <p class="text-xs italic text-indigo-200">"{{ results[0].tagline }}"</p>
          </div>
        </div>

        <div class="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/15 space-y-1.5 text-xs">
          <div class="font-extrabold uppercase tracking-wider text-amber-300">Alasan Kecocokan:</div>
          <ul class="space-y-1 text-indigo-50 list-disc list-inside">
            <li v-for="(hl, idx) in results[0].highlights" :key="idx">{{ hl }}</li>
          </ul>
        </div>
      </div>

      <!-- All Candidates Match Ranking -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 class="text-base font-black text-slate-900">Peringkat Kecocokan Lengkap</h3>
        <div class="space-y-3">
          <div
            v-for="r in results"
            :key="r.candidate_number"
            class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-3">
                <span
                  class="w-9 h-9 rounded-xl text-white font-black text-sm flex items-center justify-center"
                  :style="{ background: r.candidate.color || '#3b82f6' }"
                >
                  0{{ r.candidate_number }}
                </span>
                <div>
                  <div class="text-sm font-extrabold text-slate-900">{{ r.candidate.chairman_name }}</div>
                  <div class="text-xs text-slate-500">&amp; {{ r.candidate.vice_chairman_name }}</div>
                </div>
              </div>
              <div class="text-lg font-black text-indigo-600">{{ r.percentage }}%</div>
            </div>
            <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                class="h-2 rounded-full transition-all duration-500"
                :style="{ width: `${r.percentage}%`, background: r.candidate.color || '#3b82f6' }"
              />
            </div>
          </div>
        </div>

        <div class="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
          <button
            type="button"
            class="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            @click="restartQuiz"
          >
            🔄 Ulangi Kuis
          </button>

          <div class="flex items-center gap-2.5">
            <NuxtLink to="/" class="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100">
              Lihat Profil Paslon
            </NuxtLink>
            <NuxtLink
              v-if="data?.is_active"
              :to="config.has_voter_session ? '/bilik-suara' : '/masuk'"
              class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-md"
            >
              Lanjut Mencoblos →
            </NuxtLink>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
