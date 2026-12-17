<script setup lang="ts">
import type { StandItem } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Kelola Stand Pameran - PILKETOS' })

interface AdminStandsResponse {
  stands: StandItem[]
  total_votes: number
  stand_voting_active: boolean
  show_stand_ranking: boolean
}

const router = useRouter()
const { showToast, confirmDialog } = useFeedback()
const { refreshConfig } = useSiteConfig()

const loading = ref(true)
const stands = ref<StandItem[]>([])
const totalVotes = ref(0)
const standVotingActive = ref(true)
const showStandRanking = ref(true)

const showModal = ref(false)
const showQrModal = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const busyAction = ref<string | null>(null)

const emojiPresets = ['🏪', '🤖', '🎨', '🧪', '🌱', '🎮', '📚', '🎵', '🍳', '🚀']

const form = reactive({
  stand_number: 1,
  name: '',
  team_or_class: '',
  category: '',
  description: '',
  icon: '🏪',
  color: '#4F46E5',
  is_active: true,
})

const standVoteUrl = computed(() => {
  if (!import.meta.client) return '/stand-vote'
  return `${window.location.origin}/stand-vote`
})

async function loadStands() {
  try {
    const res = await $fetch<AdminStandsResponse>('/api/admin/stands')
    stands.value = res.stands
    totalVotes.value = res.total_votes
    standVotingActive.value = res.stand_voting_active
    showStandRanking.value = res.show_stand_ranking
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadStands)

function openCreate() {
  editingId.value = null
  const maxNum = stands.value.reduce((acc, s) => Math.max(acc, s.stand_number), 0)
  form.stand_number = maxNum + 1
  form.name = ''
  form.team_or_class = ''
  form.category = ''
  form.description = ''
  form.icon = emojiPresets[(form.stand_number - 1) % emojiPresets.length] || '🏪'
  form.color = '#4F46E5'
  form.is_active = true
  showModal.value = true
}

function openEdit(s: StandItem) {
  editingId.value = s.id
  form.stand_number = s.stand_number
  form.name = s.name
  form.team_or_class = s.team_or_class
  form.category = s.category
  form.description = s.description
  form.icon = s.icon || '🏪'
  form.color = s.color || '#4F46E5'
  form.is_active = s.is_active
  showModal.value = true
}

async function saveStand() {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const url = editingId.value ? `/api/admin/stands/${editingId.value}` : '/api/admin/stands'
    const method = editingId.value ? 'PUT' : 'POST'
    const res = await $fetch<{ ok: boolean; message: string }>(url, {
      method,
      body: { ...form },
    })
    showModal.value = false
    await loadStands()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan data stand.'), false)
  } finally {
    isSaving.value = false
  }
}

async function quickToggleActive(s: StandItem) {
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/stands/${s.id}`, {
      method: 'PUT',
      body: {
        stand_number: s.stand_number,
        name: s.name,
        team_or_class: s.team_or_class,
        category: s.category,
        description: s.description,
        icon: s.icon,
        color: s.color,
        is_active: !s.is_active,
      },
    })
    await loadStands()
    showToast('info', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengubah status stand.'), false)
  }
}

async function promptDelete(s: StandItem) {
  const ok = await confirmDialog({
    title: `Hapus Stand #0${s.stand_number}?`,
    text: `Stand "${s.name}" akan dihapus dari daftar voting pengunjung.`,
    confirmText: 'Ya, Hapus Stand',
    confirmColor: '#ef4444',
  })
  if (!ok) return

  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/stands/${s.id}`, {
      method: 'DELETE',
    })
    await loadStands()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus stand.'), false)
  }
}

async function runStandAction(
  action: 'toggle_voting' | 'toggle_ranking' | 'reset_votes' | 'clear_device_lock'
) {
  if (busyAction.value) return
  if (action === 'reset_votes') {
    const ok = await confirmDialog({
      title: 'Reset Seluruh Suara Stand?',
      text: 'Seluruh perolehan suara Stand Terbaik akan dikosongkan menjadi 0. Daftar stand dan data suara Pilketos TIDAK terhapus.',
      confirmText: 'Ya, Reset Suara Stand',
      confirmColor: '#ef4444',
    })
    if (!ok) return
  }

  busyAction.value = action
  try {
    const res = await $fetch<{
      ok: boolean
      message: string
      stand_voting_active?: boolean
      show_stand_ranking?: boolean
    }>('/api/admin/stands/settings', {
      method: 'POST',
      body: { action },
    })
    if (res.stand_voting_active !== undefined) standVotingActive.value = res.stand_voting_active
    if (res.show_stand_ranking !== undefined) showStandRanking.value = res.show_stand_ranking
    await refreshConfig()
    if (action === 'reset_votes') await loadStands()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal memproses aksi pengaturan stand.'), false)
  } finally {
    busyAction.value = null
  }
}

async function copyVoteUrl() {
  if (!import.meta.client) return
  try {
    await navigator.clipboard.writeText(standVoteUrl.value)
    showToast('success', 'URL Vote Stand berhasil disalin!')
  } catch {
    showToast('info', standVoteUrl.value, false)
  }
}

function triggerPrintQr() {
  if (import.meta.client) window.print()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Control Strip -->
    <div class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4 print:hidden">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 class="text-lg font-black text-slate-900">Kelola Stand Pameran &amp; Vote QR Gerbang</h3>
          <p class="text-xs text-slate-500 mt-0.5">
            Atur daftar stand peserta (maksimal 1 vote per pengunjung tanpa login DPT). Total suara masuk:
            <strong class="text-indigo-700">{{ totalVotes.toLocaleString('id-ID') }} suara</strong>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
            @click="showQrModal = true"
          >
            📱 QR Poster Gerbang
          </button>

          <NuxtLink
            to="/peringkat-stand"
            target="_blank"
            class="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
          >
            🏆 Peringkat Stand ↗
          </NuxtLink>

          <button
            type="button"
            class="px-4 py-2 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm cursor-pointer"
            @click="openCreate"
          >
            + Tambah Stand
          </button>
        </div>
      </div>

      <!-- Quick Toggles & Maintenance -->
      <div class="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          :disabled="busyAction !== null"
          class="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors"
          :class="
            standVotingActive
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
          "
          @click="runStandAction('toggle_voting')"
        >
          {{ standVotingActive ? '🟢 Voting Stand: DIBUKA (Klik Tutup)' : '🔴 Voting Stand: DITUTUP (Klik Buka)' }}
        </button>

        <button
          type="button"
          :disabled="busyAction !== null"
          class="px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors"
          :class="
            showStandRanking
              ? 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100'
              : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
          "
          @click="runStandAction('toggle_ranking')"
        >
          {{ showStandRanking ? '👁️ Peringkat Publik: TAMPIL' : '🙈 Peringkat Publik: DISEMBUNYIKAN' }}
        </button>

        <button
          type="button"
          :disabled="busyAction !== null"
          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 cursor-pointer"
          @click="runStandAction('clear_device_lock')"
        >
          🔓 Reset Kunci Browser Ini
        </button>

        <button
          type="button"
          :disabled="busyAction !== null"
          class="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer ml-auto"
          @click="runStandAction('reset_votes')"
        >
          🗑️ Reset Suara Stand
        </button>
      </div>
    </div>

    <!-- Stands List -->
    <div v-if="loading" class="py-12 text-center text-sm text-slate-400 print:hidden">Memuat daftar stand...</div>

    <div
      v-else-if="stands.length === 0"
      class="bg-white rounded-3xl p-12 border border-slate-200 text-center space-y-3 print:hidden"
    >
      <div class="text-4xl">🏪</div>
      <h4 class="text-base font-black text-slate-900">Belum Ada Stand Pameran</h4>
      <p class="text-xs text-slate-500 max-w-md mx-auto">
        Tambahkan stand peserta pameran satu per satu supaya langsung muncul saat pengunjung memindai QR Code di gerbang.
      </p>
      <button
        type="button"
        class="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
        @click="openCreate"
      >
        + Tambah Stand Pertama
      </button>
    </div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:hidden">
      <div
        v-for="s in stands"
        :key="s.id"
        class="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between"
        :class="!s.is_active ? 'opacity-65' : ''"
      >
        <div>
          <div class="h-2 w-full" :style="{ backgroundColor: s.color || '#4F46E5' }" />
          <div class="p-5 space-y-3">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border"
                  :style="{
                    backgroundColor: `${s.color || '#4F46E5'}15`,
                    borderColor: `${s.color || '#4F46E5'}35`,
                  }"
                >
                  {{ s.icon || '🏪' }}
                </div>
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span
                      class="px-2 py-0.5 rounded text-[10px] font-black text-white"
                      :style="{ backgroundColor: s.color || '#4F46E5' }"
                    >
                      #0{{ s.stand_number }}
                    </span>
                    <span
                      class="px-2 py-0.5 rounded text-[10px] font-bold"
                      :class="s.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                    >
                      {{ s.is_active ? 'Aktif' : 'Nonaktif' }}
                    </span>
                  </div>
                  <h4 class="font-black text-slate-900 text-sm truncate mt-1">{{ s.name }}</h4>
                </div>
              </div>

              <div class="text-right shrink-0">
                <div class="text-lg font-black text-slate-900">{{ s.votes_count || 0 }}</div>
                <div class="text-[10px] font-bold text-slate-400">{{ s.percentage || 0 }}%</div>
              </div>
            </div>

            <div class="text-xs text-slate-500 space-y-1">
              <div v-if="s.team_or_class" class="font-semibold text-indigo-700">{{ s.team_or_class }}</div>
              <div v-if="s.category" class="text-[11px] font-medium text-slate-400">Kategori: {{ s.category }}</div>
              <p v-if="s.description" class="line-clamp-2 text-[11px]">{{ s.description }}</p>
            </div>
          </div>
        </div>

        <div class="px-5 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
          <button
            type="button"
            class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer"
            :class="
              s.is_active
                ? 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            "
            @click="quickToggleActive(s)"
          >
            {{ s.is_active ? 'Nonaktifkan' : 'Aktifkan' }}
          </button>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
              @click="openEdit(s)"
            >
              ✏️ Edit
            </button>
            <button
              type="button"
              class="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
              @click="promptDelete(s)"
            >
              🗑️ Hapus
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL: CREATE / EDIT STAND -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
      @click.self="showModal = false"
    >
      <div class="bg-white rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div class="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <h3 class="text-base font-black text-slate-900">
            {{ editingId ? '✏️ Edit Stand Pameran' : '➕ Tambah Stand Pameran' }}
          </h3>
          <button type="button" class="text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showModal = false">
            ✕
          </button>
        </div>

        <form class="p-6 space-y-4" @submit.prevent="saveStand">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">No. Stand *</label>
              <input v-model.number="form.stand_number" type="number" min="1" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" required />
            </div>
            <div class="sm:col-span-2">
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Stand *</label>
              <input v-model="form.name" type="text" placeholder="Contoh: Stand Robotik & AI" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Tim / Kelas / Ekskul</label>
              <input v-model="form.team_or_class" type="text" placeholder="Contoh: XII-1 / Ekskul KIR" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Kategori</label>
              <input v-model="form.category" type="text" placeholder="Contoh: Teknologi, Kuliner, Seni" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat Stand</label>
            <textarea v-model="form.description" rows="2" placeholder="Ceritakan daya tarik utama stand ini..." class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Ikon Emoji</label>
              <div class="flex items-center gap-2 mb-2">
                <input v-model="form.icon" type="text" maxlength="8" class="w-16 px-3 py-2 rounded-xl border border-slate-300 text-center text-lg" />
                <div class="flex flex-wrap gap-1">
                  <button
                    v-for="emo in emojiPresets"
                    :key="emo"
                    type="button"
                    class="w-7 h-7 rounded-lg text-sm bg-slate-100 hover:bg-indigo-100 cursor-pointer"
                    @click="form.icon = emo"
                  >
                    {{ emo }}
                  </button>
                </div>
              </div>
            </div>

            <div class="space-y-3">
              <div>
                <label class="block text-xs font-bold text-slate-700 mb-1">Warna Tema Kartu</label>
                <input v-model="form.color" type="color" class="w-full h-10 px-1 rounded-xl border border-slate-300 cursor-pointer" />
              </div>

              <label class="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input v-model="form.is_active" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
                <span>Stand aktif &amp; bisa di-vote pengunjung</span>
              </label>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showModal = false">
              Batal
            </button>
            <button
              type="submit"
              :disabled="isSaving"
              class="px-5 py-2 rounded-xl text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
            >
              {{ isSaving ? 'Menyimpan...' : 'Simpan Stand' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: PRINT QR CODE FOR GATE -->
    <div
      v-if="showQrModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block"
      @click.self="showQrModal = false"
    >
      <div class="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden print:shadow-none print:border-none print:max-w-none">
        <div class="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 print:hidden">
          <h3 class="text-sm font-black text-slate-900">📱 QR Poster Vote Stand (Pintu Gerbang)</h3>
          <button type="button" class="text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showQrModal = false">
            ✕
          </button>
        </div>

        <div class="p-8 text-center space-y-5">
          <div class="space-y-1">
            <span class="inline-block px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200">
              Pameran SMA Nusaputera
            </span>
            <h2 class="text-2xl font-black text-slate-900">VOTE STAND TERBAIK!</h2>
            <p class="text-xs text-slate-500">Scan QR di bawah ini untuk memilih 1 stand favorit Anda (tanpa perlu login).</p>
          </div>

          <div class="inline-block p-4 rounded-2xl bg-white border-2 border-slate-900 shadow-sm">
            <QrCodeCanvas :value="standVoteUrl" :size="220" />
          </div>

          <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-mono text-slate-600 break-all">
            {{ standVoteUrl }}
          </div>

          <div class="flex items-center justify-center gap-2 pt-2 print:hidden">
            <button
              type="button"
              class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              @click="copyVoteUrl"
            >
              📋 Salin URL
            </button>
            <button
              type="button"
              class="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
              @click="triggerPrintQr"
            >
              🖨️ Cetak Poster QR
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
