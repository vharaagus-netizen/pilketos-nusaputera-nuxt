<script setup lang="ts">
import type { CandidatePublic } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Dashboard Panitia - PILKETOS' })

interface DashboardData {
  admin: { name: string; username: string; role: string }
  is_active: boolean
  allow_registration: boolean
  school_name: string
  period: string
  total_candidates: number
  total_voters: number
  voted_count: number
  unvoted_count: number
  turnout_percent: number
  wishes_count: number
  candidates: CandidatePublic[]
  recent_voters: Array<{ id: number; name: string; class_name: string; nis: string; voted_at: string }>
  class_leaderboard: Array<{ class_name: string; total: number; voted: number; percent: number }>
}

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast } = useFeedback()

const loading = ref(true)
const dash = ref<DashboardData | null>(null)
const toggling = ref<string | null>(null)

async function loadDashboard() {
  try {
    dash.value = await $fetch<DashboardData>('/api/admin/dashboard')
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadDashboard)

async function toggleSetting(key: 'is_active' | 'allow_registration') {
  if (toggling.value) return
  toggling.value = key
  try {
    const res = await $fetch<{ ok: boolean; value: boolean; message: string }>(
      '/api/admin/settings/toggle',
      {
        method: 'POST',
        body: { key },
      }
    )
    await Promise.all([loadDashboard(), refreshConfig()])
    showToast(res.value ? 'success' : 'warning', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengubah status.'), false)
  } finally {
    toggling.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <div v-if="loading" class="py-16 text-center text-sm text-slate-400">Memuat ringkasan dashboard...</div>

    <template v-else-if="dash">
      <!-- Quick Control Banner -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 class="text-lg font-black text-slate-900">Kontrol Cepat Pemilihan ({{ dash.period }})</h3>
          <p class="text-xs text-slate-500 mt-0.5">
            Aktifkan/nonaktifkan bilik suara serta pendaftaran mandiri pengunjung secara instan.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <button
            type="button"
            :disabled="toggling !== null"
            class="px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-2"
            :class="
              dash.is_active
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
            "
            @click="toggleSetting('is_active')"
          >
            <span class="w-2 h-2 rounded-full" :class="dash.is_active ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'" />
            <span>Pemilihan: {{ dash.is_active ? 'DIBUKA (Aktif)' : 'DITUTUP' }}</span>
          </button>

          <button
            type="button"
            :disabled="toggling !== null"
            class="px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-2"
            :class="
              dash.allow_registration
                ? 'bg-indigo-50 text-indigo-800 border-indigo-300 hover:bg-indigo-100'
                : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
            "
            @click="toggleSetting('allow_registration')"
          >
            <span>✍️ Daftar Mandiri (/daftar): {{ dash.allow_registration ? 'ON' : 'OFF' }}</span>
          </button>
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="metric-card bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div class="text-xs font-bold uppercase text-slate-400">Pasangan Calon</div>
          <div class="text-3xl font-black text-slate-900 mt-1">{{ dash.total_candidates }}</div>
          <div class="text-xs text-slate-500 mt-1">Kandidat terdaftar</div>
        </div>

        <div class="metric-card bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div class="text-xs font-bold uppercase text-slate-400">Total DPT</div>
          <div class="text-3xl font-black text-indigo-600 mt-1">{{ dash.total_voters.toLocaleString('id-ID') }}</div>
          <div class="text-xs text-slate-500 mt-1">Belum memilih: {{ dash.unvoted_count }}</div>
        </div>

        <div class="metric-card bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div class="text-xs font-bold uppercase text-slate-400">Suara Masuk</div>
          <div class="text-3xl font-black text-emerald-600 mt-1">{{ dash.voted_count.toLocaleString('id-ID') }}</div>
          <div class="text-xs text-emerald-600 font-semibold mt-1">Dari kotak suara digital</div>
        </div>

        <div class="metric-card bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div class="text-xs font-bold uppercase text-slate-400">Partisipasi</div>
          <div class="text-3xl font-black text-amber-600 mt-1">{{ dash.turnout_percent }}%</div>
          <div class="text-xs text-slate-500 mt-1">Tingkat kehadiran pemilih</div>
        </div>
      </div>

      <!-- Candidate Tallies & Recent Voters -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div class="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
          <h4 class="text-base font-black text-slate-900">Perolehan Suara Pasangan Calon</h4>
          <div class="space-y-4">
            <div v-for="c in dash.candidates" :key="c.id" class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <span
                    class="w-9 h-9 rounded-xl text-white font-black text-sm flex items-center justify-center"
                    :style="{ background: c.color }"
                  >
                    0{{ c.candidate_number }}
                  </span>
                  <div>
                    <div class="text-sm font-extrabold text-slate-900">{{ c.chairman_name }}</div>
                    <div class="text-xs text-slate-500">&amp; {{ c.vice_chairman_name }}</div>
                  </div>
                </div>
                <div class="text-right">
                  <div class="text-lg font-black text-slate-900">{{ c.votes_count || 0 }} suara</div>
                  <div class="text-xs font-bold text-indigo-600">{{ c.percentage || 0 }}%</div>
                </div>
              </div>
              <div class="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                <div
                  class="h-2.5 rounded-full transition-all duration-500"
                  :style="{ width: `${c.percentage || 0}%`, background: c.color }"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
          <h4 class="text-base font-black text-slate-900">Pemilih Terbaru</h4>
          <div v-if="dash.recent_voters.length > 0" class="divide-y divide-slate-100">
            <div v-for="rv in dash.recent_voters" :key="rv.id" class="py-2.5 flex items-center justify-between text-xs">
              <div>
                <div class="font-bold text-slate-900">{{ rv.name }}</div>
                <div class="text-[11px] text-slate-400">{{ rv.class_name }} • NIS {{ rv.nis }}</div>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">✓ Sah</span>
            </div>
          </div>
          <div v-else class="py-8 text-center text-xs text-slate-400">Belum ada suara yang masuk.</div>
        </div>
      </div>

      <!-- Class Turnout -->
      <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
        <h4 class="text-base font-black text-slate-900">Partisipasi Per Kelas</h4>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div
            v-for="cl in dash.class_leaderboard"
            :key="cl.class_name"
            class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
          >
            <div class="flex items-center justify-between text-xs">
              <span class="font-black text-slate-900">{{ cl.class_name }}</span>
              <span class="font-bold text-indigo-600">{{ cl.percent }}%</span>
            </div>
            <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div class="h-1.5 bg-indigo-600 rounded-full" :style="{ width: `${cl.percent}%` }" />
            </div>
            <div class="text-[11px] text-slate-500">{{ cl.voted }} / {{ cl.total }} pemilih</div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
