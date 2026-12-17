<script setup lang="ts">
import Chart from 'chart.js/auto'
import type { StandItem } from '~/types/pilketos'

interface StandRankingResponse {
  school_name: string
  period: string
  stand_voting_active: boolean
  show_stand_ranking: boolean
  is_admin: boolean
  hidden: boolean
  total_votes: number
  stands: StandItem[]
}

const { data, refresh } = await useFetch<StandRankingResponse>('/api/public/stand-ranking')

useHead(() => ({
  title: `Peringkat Stand Terbaik - ${data.value?.school_name || 'SMA Nusaputera Semarang'}`,
}))

const isRefreshing = ref(false)
const remainingSeconds = ref(30)
const barCanvas = ref<HTMLCanvasElement | null>(null)
let barChart: Chart | null = null
let timerHandle: ReturnType<typeof setInterval> | null = null

const isHidden = computed(() => Boolean(data.value?.hidden))
const standVotingActive = computed(() => data.value?.stand_voting_active ?? true)
const totalVotes = computed(() => data.value?.total_votes || 0)
const stands = computed(() => data.value?.stands || [])
const topThree = computed(() => stands.value.slice(0, 3))

function formatStandNumber(num: number): string {
  return num < 10 ? `0${num}` : String(num)
}

function renderChart() {
  if (!import.meta.client || isHidden.value || stands.value.length === 0 || !barCanvas.value) return
  const labels = stands.value.map((s) => `#${formatStandNumber(s.stand_number)} ${s.name}`)
  const counts = stands.value.map((s) => s.votes_count || 0)
  const colors = stands.value.map((s) => s.color || '#4F46E5')

  if (!barChart) {
    barChart = new Chart(barCanvas.value, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Perolehan Suara Stand',
            data: counts,
            backgroundColor: colors,
            borderRadius: 10,
            borderSkipped: false,
            maxBarThickness: 56,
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
  } else {
    barChart.data.labels = labels
    barChart.data.datasets[0]!.data = counts
    barChart.data.datasets[0]!.backgroundColor = colors
    barChart.update()
  }
}

async function manualRefresh() {
  if (isRefreshing.value) return
  isRefreshing.value = true
  try {
    await refresh()
    remainingSeconds.value = 30
    await nextTick()
    renderChart()
  } finally {
    isRefreshing.value = false
  }
}

onMounted(() => {
  renderChart()
  timerHandle = setInterval(async () => {
    remainingSeconds.value -= 1
    if (remainingSeconds.value <= 0) {
      await manualRefresh()
    }
  }, 1000)
})

onBeforeUnmount(() => {
  if (timerHandle) clearInterval(timerHandle)
  if (barChart) {
    barChart.destroy()
    barChart = null
  }
})
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
    <!-- Header -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs">
      <div class="space-y-1">
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200">
          <span>🏆</span>
          <span>Hasil Peringkat Stand Pameran Terbaik</span>
        </div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Leaderboard Stand Terfavorit
        </h1>
        <p class="text-xs text-slate-500">
          Pembaruan otomatis setiap {{ remainingSeconds }} detik • Total suara masuk:
          <strong class="text-slate-800">{{ totalVotes.toLocaleString('id-ID') }} suara</strong>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <span
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border"
          :class="
            standVotingActive
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-rose-50 text-rose-700 border-rose-200'
          "
        >
          <span
            class="w-2 h-2 rounded-full"
            :class="standVotingActive ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'"
          />
          <span>{{ standVotingActive ? 'VOTING DIBUKA' : 'VOTING DITUTUP' }}</span>
        </span>

        <button
          type="button"
          :disabled="isRefreshing"
          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer disabled:opacity-50"
          @click="manualRefresh"
        >
          {{ isRefreshing ? 'Memuat...' : '🔄 Refresh' }}
        </button>

        <NuxtLink
          v-if="standVotingActive"
          to="/stand-vote"
          class="px-4 py-2 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 shadow-xs"
        >
          🗳️ Vote Stand
        </NuxtLink>
      </div>
    </div>

    <!-- Hidden State -->
    <div
      v-if="isHidden"
      class="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-4 max-w-xl mx-auto"
    >
      <div class="text-4xl">🙈</div>
      <h2 class="text-xl font-black text-slate-900">Peringkat Sementara Disembunyikan</h2>
      <p class="text-xs sm:text-sm text-slate-500">
        Panitia menyembunyikan hasil peringkat stand terbaik sementara waktu hingga pengumuman pemenang.
      </p>
      <div class="flex flex-col sm:flex-row justify-center gap-2.5 pt-2">
        <NuxtLink
          v-if="standVotingActive"
          to="/stand-vote"
          class="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700"
        >
          🗳️ Vote Stand Sekarang
        </NuxtLink>
        <NuxtLink
          to="/"
          class="px-5 py-2.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
        >
          🗳️ Coba Simulasi E-Voting OSIS di Stand SMA NUSAPUTERA
        </NuxtLink>
      </div>
    </div>

    <template v-else>
      <div
        v-if="stands.length === 0"
        class="bg-white rounded-3xl p-10 border border-slate-200 text-center text-sm text-slate-500"
      >
        Belum ada stand pameran yang terdaftar.
      </div>

      <template v-else>
        <!-- Top 3 Podium Cards -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
          <div
            v-for="(stand, idx) in topThree"
            :key="stand.id"
            class="bg-white rounded-3xl border shadow-sm p-6 space-y-4 relative overflow-hidden"
            :class="[
              idx === 0 ? 'md:order-2 border-amber-300 shadow-lg ring-2 ring-amber-400/20' : '',
              idx === 1 ? 'md:order-1 border-slate-200' : '',
              idx === 2 ? 'md:order-3 border-slate-200' : '',
            ]"
          >
            <div class="flex items-center justify-between">
              <span
                class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase"
                :class="
                  idx === 0
                    ? 'bg-amber-100 text-amber-800 border border-amber-300'
                    : idx === 1
                      ? 'bg-slate-100 text-slate-700 border border-slate-300'
                      : 'bg-orange-50 text-orange-800 border border-orange-200'
                "
              >
                <span>{{ idx === 0 ? '🥇 Peringkat #1' : idx === 1 ? '🥈 Peringkat #2' : '🥉 Peringkat #3' }}</span>
              </span>
              <span class="text-xs font-black text-slate-400">
                STAND #{{ formatStandNumber(stand.stand_number) }}
              </span>
            </div>

            <div class="flex items-center gap-3.5">
              <div
                class="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 border"
                :style="{
                  backgroundColor: `${stand.color || '#4F46E5'}15`,
                  borderColor: `${stand.color || '#4F46E5'}35`,
                }"
              >
                {{ stand.icon || '🏪' }}
              </div>
              <div class="min-w-0">
                <h2 class="text-lg font-black text-slate-900 truncate">{{ stand.name }}</h2>
                <p class="text-xs text-slate-500 truncate">{{ stand.team_or_class || stand.category || 'Stand Pameran' }}</p>
              </div>
            </div>

            <div class="pt-3 border-t border-slate-100 flex items-baseline justify-between">
              <div>
                <span class="text-2xl font-black text-slate-900">{{ (stand.votes_count || 0).toLocaleString('id-ID') }}</span>
                <span class="text-xs text-slate-500 font-semibold ml-1">suara</span>
              </div>
              <span class="text-sm font-black" :style="{ color: stand.color || '#4F46E5' }">
                {{ stand.percentage || 0 }}%
              </span>
            </div>
          </div>
        </div>

        <!-- Bar Chart -->
        <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-black text-slate-900">Grafik Perolehan Suara Stand</h3>
            <span class="text-xs text-slate-400">{{ stands.length }} stand aktif</span>
          </div>
          <div class="h-72">
            <canvas ref="barCanvas" />
          </div>
        </div>

        <!-- Complete Ranking Table -->
        <div class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="p-5 border-b border-slate-100 flex items-center justify-between">
            <h3 class="text-base font-black text-slate-900">Tabel Peringkat Lengkap</h3>
            <span class="text-xs text-slate-500">Diurutkan dari suara terbanyak</span>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-bold">
                <tr>
                  <th class="px-5 py-3.5 w-20 text-center">Peringkat</th>
                  <th class="px-5 py-3.5 w-24">No. Stand</th>
                  <th class="px-5 py-3.5">Nama Stand</th>
                  <th class="px-5 py-3.5 text-right w-28">Suara</th>
                  <th class="px-5 py-3.5 w-48">Persentase</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr v-for="(stand, idx) in stands" :key="stand.id" class="hover:bg-slate-50/70">
                  <td class="px-5 py-3.5 text-center font-black">
                    <span v-if="idx === 0">🥇 #1</span>
                    <span v-else-if="idx === 1">🥈 #2</span>
                    <span v-else-if="idx === 2">🥉 #3</span>
                    <span v-else class="text-slate-500">#{{ idx + 1 }}</span>
                  </td>
                  <td class="px-5 py-3.5 font-mono font-bold text-slate-700">
                    #{{ formatStandNumber(stand.stand_number) }}
                  </td>
                  <td class="px-5 py-3.5">
                    <div class="flex items-center gap-2.5">
                      <span class="text-xl">{{ stand.icon || '🏪' }}</span>
                      <div>
                        <div class="font-bold text-slate-900">{{ stand.name }}</div>
                        <div class="text-[11px] text-slate-500">
                          {{ stand.team_or_class }}{{ stand.team_or_class && stand.category ? ' • ' : '' }}{{ stand.category }}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td class="px-5 py-3.5 text-right font-black text-slate-900">
                    {{ (stand.votes_count || 0).toLocaleString('id-ID') }}
                  </td>
                  <td class="px-5 py-3.5">
                    <div class="flex items-center gap-2">
                      <div class="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          class="h-2 rounded-full transition-all duration-300"
                          :style="{
                            width: `${stand.percentage || 0}%`,
                            backgroundColor: stand.color || '#4F46E5',
                          }"
                        />
                      </div>
                      <span class="font-bold text-slate-700 w-11 text-right">{{ stand.percentage || 0 }}%</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </template>

    <!-- Bottom Invitation CTA -->
    <div class="max-w-xl mx-auto bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
      <span class="text-xs text-slate-500 text-center sm:text-left">
        Sudah berkeliling pameran? Jangan lupa mampir ke booth kami!
      </span>
      <NuxtLink
        to="/"
        class="px-4 py-2 rounded-xl font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 whitespace-nowrap transition-colors"
      >
        🗳️ Coba Simulasi E-Voting OSIS di Stand SMA NUSAPUTERA
      </NuxtLink>
    </div>
  </div>
</template>
