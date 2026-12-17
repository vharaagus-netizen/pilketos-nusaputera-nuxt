<script setup lang="ts">
import Chart from 'chart.js/auto'
import type { CandidatePublic, ClassLeaderboardItem, VoterWishItem } from '~/types/pilketos'

interface QuickCountResponse {
  hidden: boolean
  school_name: string
  period: string
  is_active: boolean
  show_quick_count: boolean
  show_wishes: boolean
  total_voters: number
  voted_count: number
  unvoted_count: number
  turnout_percent: number
  candidates: CandidatePublic[]
  leader: CandidatePublic | null
  leaderboard: ClassLeaderboardItem[]
  wishes: VoterWishItem[]
}

const { playUiSound, fireConfetti, showToast } = useFeedback()

const { data, refresh } = await useFetch<QuickCountResponse>('/api/public/quick-count')

useHead(() => ({
  title: `Quick Count - ${data.value?.school_name || 'SMA Nusaputera Semarang'}`,
}))

const remainingSeconds = ref(300)
const isRefreshing = ref(false)
const showWinnerModal = ref(false)
const barCanvas = ref<HTMLCanvasElement | null>(null)
const donutCanvas = ref<HTMLCanvasElement | null>(null)
let barChart: Chart | null = null
let donutChart: Chart | null = null
let timerHandle: ReturnType<typeof setInterval> | null = null

const isHidden = computed(() => Boolean(data.value?.hidden))
const isActive = computed(() => data.value?.is_active ?? true)
const showWishes = computed(() => data.value?.show_wishes ?? true)
const period = computed(() => data.value?.period || '2026/2027')
const totalVoters = computed(() => data.value?.total_voters || 0)
const votedCount = computed(() => data.value?.voted_count || 0)
const unvotedCount = computed(() => data.value?.unvoted_count || 0)
const turnoutPercent = computed(() => data.value?.turnout_percent || 0)
const candidates = computed(() => data.value?.candidates || [])
const sortedCandidates = computed(() =>
  [...candidates.value].sort((a, b) => (b.votes_count || 0) - (a.votes_count || 0))
)
const leader = computed(() => data.value?.leader || null)
const leaderboard = computed(() => data.value?.leaderboard || [])
const wishes = computed(() => data.value?.wishes || [])

const formattedCountdown = computed(() => {
  const m = String(Math.floor(remainingSeconds.value / 60)).padStart(2, '0')
  const s = String(remainingSeconds.value % 60).padStart(2, '0')
  return `${m}:${s}`
})

async function manualRefresh() {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await refresh()
    remainingSeconds.value = 300
    updateCharts()
  } finally {
    isRefreshing.value = false
  }
}

function toggleWinnerModal() {
  showWinnerModal.value = !showWinnerModal.value
  if (showWinnerModal.value) {
    fireConfetti('cannon')
    playUiSound('celebration')
  }
}

function toggleFullScreen() {
  if (!import.meta.client) return
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {})
  } else {
    document.exitFullscreen?.().catch(() => {})
  }
}

const likingWishId = ref<number | null>(null)
async function likeWish(wish: VoterWishItem) {
  if (likingWishId.value === wish.id) return
  likingWishId.value = wish.id
  try {
    const res = await $fetch<{ ok: boolean; likes_count: number }>(`/api/public/wishes/${wish.id}/like`, {
      method: 'POST',
    })
    wish.likes_count = res.likes_count
    playUiSound('click')
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyukai harapan.'), false)
  } finally {
    likingWishId.value = null
  }
}

function wishCardClass(tag: VoterWishItem['color_tag']) {
  const map: Record<VoterWishItem['color_tag'], string> = {
    amber: 'bg-amber-50 border-amber-200 text-amber-950',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    sky: 'bg-sky-50 border-sky-200 text-sky-950',
    purple: 'bg-purple-50 border-purple-200 text-purple-950',
    rose: 'bg-rose-50 border-rose-200 text-rose-950',
  }
  return map[tag] || map.amber
}

function renderCharts() {
  if (!import.meta.client || isHidden.value) return
  const labels = candidates.value.map((c) => `0${c.candidate_number}. ${c.chairman_name}`)
  const counts = candidates.value.map((c) => c.votes_count || 0)
  const colors = candidates.value.map((c) => c.color || '#3B82F6')

  if (barCanvas.value && !barChart) {
    barChart = new Chart(barCanvas.value, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Perolehan Suara',
            data: counts,
            backgroundColor: colors,
            borderRadius: 12,
            borderSkipped: false,
            maxBarThickness: 64,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, ticks: { precision: 0 } },
          x: { grid: { display: false } },
        },
      },
    })
  }

  if (donutCanvas.value && !donutChart) {
    donutChart = new Chart(donutCanvas.value, {
      type: 'doughnut',
      data: {
        labels: ['Sudah Memilih', 'Belum Memilih'],
        datasets: [
          {
            data: [votedCount.value, unvotedCount.value],
            backgroundColor: ['#10b981', '#e2e8f0'],
            borderWidth: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: { legend: { display: false } },
      },
    })
  }
}

function updateCharts() {
  if (!import.meta.client || isHidden.value) return
  if (!barChart || !donutChart) {
    renderCharts()
    return
  }
  barChart.data.labels = candidates.value.map((c) => `0${c.candidate_number}. ${c.chairman_name}`)
  barChart.data.datasets[0]!.data = candidates.value.map((c) => c.votes_count || 0)
  barChart.data.datasets[0]!.backgroundColor = candidates.value.map((c) => c.color || '#3B82F6')
  barChart.update()

  donutChart.data.datasets[0]!.data = [votedCount.value, unvotedCount.value]
  donutChart.update()
}

onMounted(() => {
  nextTick(() => renderCharts())
  timerHandle = setInterval(() => {
    if (remainingSeconds.value > 1) {
      remainingSeconds.value--
    } else {
      manualRefresh()
    }
  }, 1000)
})

watch(data, () => {
  nextTick(() => updateCharts())
})

onUnmounted(() => {
  if (timerHandle) clearInterval(timerHandle)
  barChart?.destroy()
  donutChart?.destroy()
})
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
    <!-- Header Bar -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
      <div class="flex items-center gap-4">
        <div class="w-14 h-14 shrink-0 hidden sm:flex items-center justify-center">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-md" />
        </div>
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase"
              :class="isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'"
            >
              <span v-if="isActive" class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{{ isActive ? 'LIVE QUICK COUNT' : 'PEMILIHAN SELESAI' }}</span>
            </span>
            <span class="inline-flex items-center gap-1.5 text-xs text-slate-600 font-semibold bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
              <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Auto update: <strong>5 Menit</strong></span>
              <span class="text-indigo-600 font-mono font-bold">({{ formattedCountdown }})</span>
            </span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Hasil Perolehan Suara Sementara</h1>
          <p class="text-xs sm:text-sm text-slate-500 font-medium">SMA NUSAPUTERA SEMARANG • Pilketos Periode {{ period }}</p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          v-if="!isHidden && !isActive && leader && (leader.votes_count || 0) > 0"
          type="button"
          class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white shadow-lg shadow-orange-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer animate-pulse"
          @click="toggleWinnerModal"
        >
          <span>🏆</span>
          <span>Pengumuman Pemenang Resmi</span>
        </button>

        <button
          type="button"
          :disabled="isRefreshing"
          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 hover:text-indigo-600 active:scale-95 transition-all shadow-xs cursor-pointer group"
          @click="manualRefresh"
        >
          <svg
            class="w-4 h-4 text-slate-500 group-hover:text-indigo-600 transition-transform duration-500"
            :class="isRefreshing ? 'animate-spin text-indigo-600' : 'group-hover:rotate-180'"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <span>{{ isRefreshing ? 'Memuat...' : 'Segarkan' }}</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 active:scale-95 transition-all shadow-sm cursor-pointer"
          @click="toggleFullScreen"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"
            />
          </svg>
          <span>Layar Penuh (Projector)</span>
        </button>
      </div>
    </div>

    <!-- Hidden Notice -->
    <div v-if="isHidden" class="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-xl mx-auto shadow-sm space-y-4">
      <div class="w-16 h-16 mx-auto rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center">
        <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            stroke-width="2"
            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
          />
        </svg>
      </div>
      <h3 class="text-xl font-bold text-slate-900">Hasil Sementara Dirahasiakan</h3>
      <p class="text-sm text-slate-500">
        Panitia pemilihan mengatur agar hasil perolehan suara dibuka untuk umum setelah seluruh bilik suara resmi ditutup demi menjaga kondusivitas pemilihan.
      </p>
    </div>

    <template v-else>
      <!-- Metric Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div class="interactive-card bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Total DPT</div>
            <div class="text-2xl font-black text-slate-900">{{ totalVoters.toLocaleString('id-ID') }}</div>
            <div class="text-[11px] text-slate-500">Pemilih Terdaftar</div>
          </div>
        </div>

        <div class="interactive-card bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Suara Masuk</div>
            <div class="text-2xl font-black text-emerald-600">{{ votedCount.toLocaleString('id-ID') }}</div>
            <div class="text-[11px] text-emerald-600 font-semibold">{{ turnoutPercent }}% Dari Total</div>
          </div>
        </div>

        <div class="interactive-card bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Belum Memilih</div>
            <div class="text-2xl font-black text-amber-600">{{ unvotedCount.toLocaleString('id-ID') }}</div>
            <div class="text-[11px] text-slate-500">Siswa / Hak Suara</div>
          </div>
        </div>

        <div class="interactive-card bg-white rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center gap-4">
          <div class="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <div>
            <div class="text-xs font-bold uppercase tracking-wider text-slate-400">Partisipasi</div>
            <div class="text-2xl font-black text-indigo-600">{{ turnoutPercent }}%</div>
            <div class="text-[11px] text-slate-500">Tingkat Kehadiran</div>
          </div>
        </div>
      </div>

      <!-- Charts -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div class="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-indigo-600" />
                Diagram Perolehan Suara Paslon
              </h3>
              <span class="text-xs text-slate-400 font-semibold">Grafik Batang</span>
            </div>
            <div class="relative h-72 sm:h-80 w-full">
              <canvas ref="barCanvas" />
            </div>
          </div>
        </div>

        <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-base font-bold text-slate-900 flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Tingkat Partisipasi
              </h3>
              <span class="text-xs text-slate-400 font-semibold">Doughnut</span>
            </div>
            <div class="relative h-60 w-full flex items-center justify-center">
              <canvas ref="donutCanvas" />
            </div>
          </div>
          <div class="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 text-center text-xs">
            <div>
              <span class="text-emerald-600 font-bold block text-sm">{{ votedCount }}</span>
              <span class="text-slate-400">Sudah Memilih</span>
            </div>
            <div>
              <span class="text-amber-600 font-bold block text-sm">{{ unvotedCount }}</span>
              <span class="text-slate-400">Belum Memilih</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Klasemen Paslon -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div class="flex items-center justify-between">
          <h3 class="text-lg font-black text-slate-900 tracking-tight">Klasemen Perolehan Suara</h3>
          <span class="text-xs text-slate-400 font-medium">Berdasarkan total suara masuk</span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div
            v-for="cand in sortedCandidates"
            :key="cand.id"
            class="interactive-card bg-slate-50/70 hover:bg-slate-100/80 rounded-2xl p-5 border border-slate-200/90 flex flex-col justify-between"
          >
            <div class="flex items-center justify-between mb-4">
              <span
                class="w-10 h-10 rounded-xl text-white font-black text-base flex items-center justify-center shadow-xs"
                :style="{ background: cand.color || '#3b82f6' }"
              >
                0{{ cand.candidate_number }}
              </span>
              <div class="text-right">
                <div class="text-xl font-black text-slate-900">
                  {{ (cand.votes_count || 0).toLocaleString('id-ID') }}
                  <span class="text-xs font-semibold text-slate-400">suara</span>
                </div>
                <div class="text-xs font-bold text-indigo-600">{{ cand.percentage || 0 }}%</div>
              </div>
            </div>

            <div class="space-y-1 mb-4">
              <div class="text-sm font-extrabold text-slate-900 leading-tight">{{ cand.chairman_name }}</div>
              <div class="text-xs font-semibold text-slate-500 leading-tight">&amp; {{ cand.vice_chairman_name }}</div>
            </div>

            <div class="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                class="h-2.5 rounded-full transition-all duration-500"
                :style="{ width: `${cand.percentage || 0}%`, background: cand.color || '#3b82f6' }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Leaderboard Partisipasi Kelas -->
      <div class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h3 class="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>🏆</span> Leaderboard Partisipasi Kelas Teraktif
            </h3>
            <p class="text-xs text-slate-500">Persentase kehadiran suara per kelas dari tertinggi ke terendah</p>
          </div>
          <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <span>⚡</span> Live Update
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            v-for="(item, idx) in leaderboard"
            :key="item.class_name"
            class="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 space-y-3 transition-all hover:shadow-xs"
          >
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <span v-if="idx < 3" class="text-xl">{{ ['🥇', '🥈', '🥉'][idx] }}</span>
                <span
                  v-else
                  class="w-6 h-6 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center"
                >
                  #{{ idx + 1 }}
                </span>
                <span class="font-black text-sm text-slate-900">{{ item.class_name }}</span>
              </div>
              <span class="font-black text-sm" :class="item.percent >= 100 ? 'text-emerald-600' : 'text-slate-800'">
                {{ item.percent }}%
              </span>
            </div>

            <div class="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
              <div
                class="h-2 rounded-full transition-all duration-500"
                :class="
                  item.percent >= 100
                    ? 'bg-emerald-500'
                    : item.percent >= 75
                    ? 'bg-indigo-600'
                    : item.percent >= 50
                    ? 'bg-amber-500'
                    : 'bg-slate-400'
                "
                :style="{ width: `${item.percent}%` }"
              />
            </div>

            <div class="flex justify-between items-center text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
              <span>Sudah Memilih: <strong class="text-slate-800">{{ item.voted }}</strong></span>
              <span>Total DPT: <strong class="text-slate-800">{{ item.total }}</strong></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Pohon Harapan Siswa -->
      <div v-if="showWishes" class="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h3 class="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>💌</span> Pohon Harapan Siswa (Pesan untuk OSIS Baru)
            </h3>
            <p class="text-xs text-slate-500">Aspirasi dan harapan nyata yang dititipkan siswa sesaat setelah mencoblos</p>
          </div>
          <div class="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
            {{ wishes.length }} Harapan Terkirim
          </div>
        </div>

        <div v-if="wishes.length > 0" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div
            v-for="w in wishes"
            :key="w.id"
            :class="wishCardClass(w.color_tag)"
            class="interactive-card rounded-2xl p-4 border shadow-2xs flex flex-col justify-between space-y-3"
          >
            <p class="text-xs font-medium leading-relaxed italic">"{{ w.wish }}"</p>

            <div class="flex items-center justify-between pt-2 border-t border-black/5 text-[10px]">
              <span class="font-bold opacity-75">
                {{ w.student_name }} <template v-if="w.student_class">({{ w.student_class }})</template>
              </span>

              <button
                type="button"
                class="inline-flex items-center gap-1 font-bold text-rose-600 hover:scale-110 transition-transform cursor-pointer"
                title="Dukung harapan ini"
                @click="likeWish(w)"
              >
                <span>❤️</span>
                <span>{{ w.likes_count }}</span>
              </button>
            </div>
          </div>
        </div>

        <div v-else class="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
          Belum ada pesan harapan yang masuk. Siswa dapat menuliskan harapan setelah mencoblos di bilik suara.
        </div>
      </div>
    </template>

    <!-- Winner Reveal Modal -->
    <div
      v-if="showWinnerModal && leader"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
      @click.self="toggleWinnerModal"
    >
      <div class="bg-white rounded-3xl max-w-lg w-full shadow-2xl border-2 border-amber-400 text-center relative overflow-hidden animate-slide-fade">
        <div class="bg-gradient-to-r from-amber-500 via-yellow-400 to-orange-500 p-8 text-white relative">
          <button
            type="button"
            class="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 text-white font-bold flex items-center justify-center transition-colors cursor-pointer"
            @click="toggleWinnerModal"
          >
            ✕
          </button>

          <div class="text-5xl mb-2 animate-pulse">🏆</div>
          <span class="inline-block px-3 py-1 rounded-full text-xs font-black uppercase tracking-widest bg-white/30 text-white mb-2 shadow-inner">
            Hasil Resmi Pilketos
          </span>
          <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">SELAMAT KEPADA PASLON PEMENANG!</h2>
          <p class="text-xs text-amber-100 mt-1">Periode Kepengurusan OSIS {{ period }}</p>
        </div>

        <div class="p-6 sm:p-8 space-y-6">
          <div class="flex flex-col items-center">
            <span
              class="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-white font-black text-2xl shadow-lg mb-3"
              :style="{ background: leader.color || '#3b82f6' }"
            >
              0{{ leader.candidate_number }}
            </span>
            <div class="text-xs uppercase tracking-widest font-bold text-amber-600">
              Pasangan Calon No. Urut {{ leader.candidate_number }}
            </div>
            <h3 class="text-2xl font-black text-slate-900 mt-1">{{ leader.chairman_name }}</h3>
            <p class="text-base font-bold text-slate-600">&amp; {{ leader.vice_chairman_name }}</p>
          </div>

          <div class="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 grid grid-cols-2 gap-3 text-center">
            <div>
              <div class="text-[10px] text-amber-800 uppercase font-bold">Total Perolehan:</div>
              <div class="text-xl font-black text-amber-950 font-mono">{{ (leader.votes_count || 0).toLocaleString('id-ID') }} Suara</div>
            </div>
            <div>
              <div class="text-[10px] text-amber-800 uppercase font-bold">Persentase Kemenangan:</div>
              <div class="text-xl font-black text-emerald-700 font-mono">{{ leader.percentage || 0 }}%</div>
            </div>
          </div>

          <button
            type="button"
            class="w-full py-3 rounded-xl font-bold text-sm text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
            @click="toggleWinnerModal"
          >
            Tutup Pengumuman
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
