<script setup lang="ts">
import type { StandItem } from '~/types/pilketos'

interface StandReceipt {
  stand_id: number
  stand_number: number
  stand_name: string
  voted_at: string
  vote_code: string
}

interface StandsResponse {
  school_name: string
  period: string
  stand_voting_active: boolean
  show_stand_ranking: boolean
  stands: StandItem[]
  already_voted: StandReceipt | null
}

const { confirmDialog, showToast, playUiSound, fireConfetti } = useFeedback()
const { refreshConfig } = useSiteConfig()

const { data, refresh } = await useFetch<StandsResponse>('/api/public/stands')

const cleanSchoolName = computed(() =>
  (data.value?.school_name || 'Nusaputera Semarang').replace(/^SMA\s+/i, '')
)

useSeoMeta({
  title: () => `Vote Stand Terbaik - ${cleanSchoolName.value}`,
  ogTitle: () => `Vote Stand Terbaik - ${cleanSchoolName.value}`,
  ogSiteName: () => cleanSchoolName.value,
  description: 'Pilih 1 stand pameran terfavoritmu di acara pameran Nusaputera Semarang.',
  ogDescription: 'Pilih 1 stand pameran terfavoritmu di acara pameran Nusaputera Semarang.',
})

const receipt = ref<StandReceipt | null>(data.value?.already_voted || null)
const submittingStandId = ref<number | null>(null)

watch(
  () => data.value?.already_voted,
  (val) => {
    if (val) receipt.value = val
  }
)

const standVotingActive = computed(() => data.value?.stand_voting_active ?? true)
const showStandRanking = computed(() => data.value?.show_stand_ranking ?? true)
const stands = computed(() => data.value?.stands || [])

function formatStandNumber(num: number): string {
  return num < 10 ? `0${num}` : String(num)
}

function formatVotedTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

async function voteForStand(stand: StandItem) {
  if (submittingStandId.value !== null || receipt.value) return
  playUiSound('click')

  const confirmed = await confirmDialog({
    title: `Pilih Stand #${formatStandNumber(stand.stand_number)}?`,
    text: `Anda akan memberikan suara untuk "${stand.name}". Maksimal 1 vote per pengunjung dan pilihan tidak dapat diubah.`,
    confirmText: 'Ya, Vote Stand Ini',
    confirmColor: stand.color || '#4F46E5',
    type: 'question',
  })

  if (!confirmed) return

  submittingStandId.value = stand.id
  try {
    const res = await $fetch<{ ok: boolean; receipt: StandReceipt; message: string }>(
      '/api/public/stand-vote',
      {
        method: 'POST',
        body: { stand_id: stand.id },
      }
    )
    receipt.value = res.receipt
    await refresh()
    await refreshConfig()
    fireConfetti('burst')
    playUiSound('celebration')
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mencatat suara stand.'), false)
  } finally {
    submittingStandId.value = null
  }
}
</script>

<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
    <!-- Hero Header -->
    <div class="text-center max-w-2xl mx-auto space-y-3">
      <div class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-50 border border-indigo-200/70 text-xs font-black uppercase tracking-wider text-indigo-700">
        <span>🏪</span>
        <span>Pameran Sekolah • Vote Stand Terbaik</span>
      </div>
      <h1 class="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
        Pilih Stand Pameran Terfavoritmu
      </h1>
      <p class="text-xs sm:text-sm text-slate-500 font-medium">
        Scan, pilih <strong>1 stand terbaik</strong> versimu tanpa perlu login DPT. Suara Anda langsung masuk ke papan peringkat pameran!
      </p>
      <div v-if="showStandRanking" class="pt-1">
        <NuxtLink
          to="/peringkat-stand"
          class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
        >
          <span>🏆</span>
          <span>Lihat Peringkat Stand Terbaik →</span>
        </NuxtLink>
      </div>
    </div>

    <!-- Voting Receipt / Already Voted State -->
    <div v-if="receipt" class="max-w-lg mx-auto animate-slide-fade">
      <div class="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
        <div class="bg-gradient-to-r from-emerald-600 to-teal-600 p-6 text-white text-center space-y-2">
          <div class="w-14 h-14 mx-auto rounded-full bg-white/20 flex items-center justify-center text-3xl">
            🎉
          </div>
          <span class="inline-block px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-white/20">
            Vote Stand Tercatat
          </span>
          <h2 class="text-xl sm:text-2xl font-black">Terima Kasih Atas Partisipasinya!</h2>
          <p class="text-xs text-emerald-100">Hak pilih Anda (maksimal 1 vote per pengunjung) sudah tercatat sah.</p>
        </div>

        <div class="p-6 space-y-5">
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">Stand Pilihan Anda</span>
              <span class="font-black text-slate-900">
                #{{ formatStandNumber(receipt.stand_number) }} — {{ receipt.stand_name }}
              </span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">Waktu Tercatat</span>
              <span class="font-semibold text-slate-700">{{ formatVotedTime(receipt.voted_at) }}</span>
            </div>
            <div class="flex items-center justify-between">
              <span class="text-slate-500 font-medium">Kode Bukti</span>
              <span class="font-mono font-bold text-indigo-700">{{ receipt.vote_code }}</span>
            </div>
          </div>

          <div class="space-y-2.5">
            <NuxtLink
              v-if="showStandRanking"
              to="/peringkat-stand"
              class="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider text-white bg-indigo-600 hover:bg-indigo-700 shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <span>🏆</span>
              <span>Lihat Hasil Peringkat Stand Terbaik</span>
            </NuxtLink>

            <div class="pt-3 border-t border-slate-100 text-center space-y-2">
              <p class="text-[11px] text-slate-400">Tertarik mencoba sistem pemilihan digital kami secara langsung?</p>
              <NuxtLink
                to="/"
                class="w-full py-3 px-4 rounded-xl font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 flex items-center justify-center gap-2 transition-all"
              >
                <span>🗳️</span>
                <span>Coba Simulasi E-Voting OSIS di Stand SMA NUSAPUTERA</span>
              </NuxtLink>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Closed State -->
    <div
      v-else-if="!standVotingActive"
      class="max-w-lg mx-auto bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4"
    >
      <div class="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-2xl">
        🔒
      </div>
      <h2 class="text-xl font-black text-slate-900">Voting Stand Terbaik Ditutup</h2>
      <p class="text-xs sm:text-sm text-slate-500">
        Saat ini panitia belum membuka atau sudah menutup sesi voting stand terbaik.
      </p>
      <div class="flex flex-col gap-2 pt-2">
        <NuxtLink
          v-if="showStandRanking"
          to="/peringkat-stand"
          class="py-3 px-4 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-700"
        >
          🏆 Lihat Hasil Peringkat Stand Terbaik
        </NuxtLink>
        <NuxtLink
          to="/"
          class="py-3 px-4 rounded-xl font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
        >
          🗳️ Coba Simulasi E-Voting OSIS di Stand SMA NUSAPUTERA
        </NuxtLink>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="stands.length === 0"
      class="max-w-lg mx-auto bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-3"
    >
      <div class="text-4xl">🏪</div>
      <h2 class="text-lg font-black text-slate-900">Daftar Stand Belum Tersedia</h2>
      <p class="text-xs text-slate-500">Panitia belum menambahkan daftar stand pameran yang dapat dipilih.</p>
    </div>

    <!-- Active Stand Cards Grid -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      <div
        v-for="stand in stands"
        :key="stand.id"
        class="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between interactive-card"
      >
        <div>
          <div class="h-2.5 w-full" :style="{ backgroundColor: stand.color || '#4F46E5' }" />
          <div class="p-5 sm:p-6 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div
                class="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 border"
                :style="{
                  backgroundColor: `${stand.color || '#4F46E5'}15`,
                  borderColor: `${stand.color || '#4F46E5'}35`,
                }"
              >
                {{ stand.icon || '🏪' }}
              </div>
              <div class="flex flex-col items-end gap-1">
                <span
                  class="px-2.5 py-1 rounded-full text-[11px] font-black text-white shadow-xs"
                  :style="{ backgroundColor: stand.color || '#4F46E5' }"
                >
                  STAND #{{ formatStandNumber(stand.stand_number) }}
                </span>
                <span
                  v-if="stand.category"
                  class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600"
                >
                  {{ stand.category }}
                </span>
              </div>
            </div>

            <div class="space-y-1">
              <h2 class="text-lg font-black text-slate-900 leading-snug">{{ stand.name }}</h2>
              <p v-if="stand.team_or_class" class="text-xs font-bold text-indigo-600">
                {{ stand.team_or_class }}
              </p>
            </div>

            <p v-if="stand.description" class="text-xs text-slate-500 leading-relaxed">
              {{ stand.description }}
            </p>
          </div>
        </div>

        <div class="px-5 pb-5 sm:px-6 sm:pb-6 pt-1">
          <button
            type="button"
            :disabled="submittingStandId !== null"
            class="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider text-white shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 btn-tactile"
            :style="{ backgroundColor: stand.color || '#4F46E5' }"
            @click="voteForStand(stand)"
          >
            <span>🗳️</span>
            <span>{{ submittingStandId === stand.id ? 'Menyimpan...' : 'Vote Stand Ini' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Subtle Footer CTA when browsing stand list -->
    <div v-if="!receipt && standVotingActive" class="pt-4">
      <div class="max-w-xl mx-auto bg-white rounded-2xl p-4 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="text-xs text-slate-500 text-center sm:text-left">
          Ingin mencoba langsung demo sistem E-Voting OSIS kami?
        </div>
        <NuxtLink
          to="/"
          class="px-4 py-2 rounded-xl font-bold text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-center transition-colors"
        >
          🗳️ Coba Simulasi E-Voting OSIS di Stand SMA NUSAPUTERA
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
