<script setup lang="ts">
import type { VoterPublic } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Daftar Pemilih Tetap (DPT) - PILKETOS' })

interface VotersResponse {
  items: VoterPublic[]
  all_print_voters: VoterPublic[]
  pagination: { page: number; per_page: number; total: number; last_page: number }
  stats: { total: number; voted: number; unvoted: number; banned: number }
  allow_registration: boolean
  school_name: string
  period: string
  classes: string[]
  class_quotas: Record<string, number>
  class_stats: Record<
    string,
    { current: number; target: number; min_absen: number | null; max_absen: number | null; is_complete: boolean }
  >
}

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast, showAlert, confirmDialog } = useFeedback()

const loading = ref(true)
const search = ref('')
const filterClass = ref('')
const filterStatus = ref('')
const page = ref(1)
const showPrintModal = ref(false)

const data = ref<VotersResponse | null>(null)
const origin = ref('')

// Form Modal
const showFormModal = ref(false)
const editingVoterId = ref<number | null>(null)
const isSavingVoter = ref(false)
const voterForm = reactive({
  nis: '',
  name: '',
  class_name: 'X-1',
  attendance_number: '' as string | number,
  gender: 'L' as 'L' | 'P',
  token: '',
})

// Import Modal
const showImportModal = ref(false)
const importTab = ref<'file' | 'paste' | 'batch'>('file')
const importFile = ref<File | null>(null)
const pasteText = ref('')
const batchClass = ref('X-1')
const batchCount = ref(36)
const isImporting = ref(false)

// Class Quota Modal
const showClassQuotaModal = ref(false)
const localQuotas = ref<Record<string, number>>({})
const newClassName = ref('')
const newClassCount = ref(36)
const isBusyBulk = ref(false)

let searchDebounce: ReturnType<typeof setTimeout> | null = null

async function loadVoters(forcePrint = false) {
  try {
    const res = await $fetch<VotersResponse>('/api/admin/voters', {
      query: {
        search: search.value,
        class: filterClass.value,
        status: filterStatus.value,
        page: page.value,
        print: forcePrint || showPrintModal.value ? '1' : '0',
      },
    })
    data.value = res
    localQuotas.value = { ...res.class_quotas }
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  origin.value = window.location.origin
  loadVoters()
})

watch(search, () => {
  if (searchDebounce) clearTimeout(searchDebounce)
  searchDebounce = setTimeout(() => {
    page.value = 1
    loadVoters()
  }, 300)
})

watch([filterClass, filterStatus], () => {
  page.value = 1
  loadVoters()
})

const exportXlsxUrl = computed(() => {
  const params = new URLSearchParams({
    format: 'xlsx',
    class: filterClass.value,
    status: filterStatus.value,
    search: search.value,
  })
  return `/api/admin/voters/export?${params.toString()}`
})

function generateRandomTokenClient(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const seg = () =>
    Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
  return `${seg()}-${seg()}-${seg()}-${seg()}`
}

function openCreateModal() {
  editingVoterId.value = null
  voterForm.nis = ''
  voterForm.name = ''
  voterForm.class_name = data.value?.classes[0] || 'X-1'
  voterForm.attendance_number = ''
  voterForm.gender = 'L'
  voterForm.token = generateRandomTokenClient()
  showFormModal.value = true
}

function openEditModal(v: VoterPublic) {
  editingVoterId.value = v.id
  voterForm.nis = v.nis
  voterForm.name = v.name
  voterForm.class_name = v.class_name
  voterForm.attendance_number = v.attendance_number ?? ''
  voterForm.gender = v.gender
  voterForm.token = v.token
  showFormModal.value = true
}

async function saveVoter() {
  if (isSavingVoter.value) return
  isSavingVoter.value = true
  try {
    const payload = {
      nis: voterForm.nis,
      name: voterForm.name,
      class_name: voterForm.class_name,
      attendance_number: voterForm.attendance_number === '' ? null : Number(voterForm.attendance_number),
      gender: voterForm.gender,
      token: voterForm.token,
    }
    const url = editingVoterId.value ? `/api/admin/voters/${editingVoterId.value}` : '/api/admin/voters'
    const method = editingVoterId.value ? 'PUT' : 'POST'
    const res = await $fetch<{ ok: boolean; message: string }>(url, { method, body: payload })
    showFormModal.value = false
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan data pemilih.'), false)
  } finally {
    isSavingVoter.value = false
  }
}

async function voterAction(
  v: VoterPublic,
  action: 'regenerateToken' | 'ban' | 'unban' | 'annulVote' | 'resetVoteStatus'
) {
  if (action === 'ban') {
    const extra = v.has_voted
      ? ' Pemilih ini SUDAH MEMILIH. Memblokir akun juga akan otomatis MEMBATALKAN SUARANYA!'
      : ' Pemilih ini akan dicegah login ke bilik suara.'
    const ok = await confirmDialog({
      title: `Blokir / Ban Pemilih ${v.name}?`,
      text: `NIS: ${v.nis} - Kelas: ${v.class_name}.${extra}`,
      confirmText: 'Ya, Ban Pemilih!',
      confirmColor: '#dc2626',
    })
    if (!ok) return
  } else if (action === 'annulVote') {
    const ok = await confirmDialog({
      title: `Batalkan Suara ${v.name}?`,
      text: 'Suara pemilih ini akan DIHAPUS dari perolehan paslon dan status dikembalikan ke Belum Memilih.',
      confirmText: 'Ya, Batalkan Suara Ini',
      confirmColor: '#ef4444',
    })
    if (!ok) return
  } else if (action === 'resetVoteStatus') {
    const ok = await confirmDialog({
      title: `Reset Status Pemilih ${v.name}?`,
      text: "Status akan diubah menjadi 'Belum Memilih'. Token pemilih dapat digunakan kembali.",
      confirmText: 'Ya, Reset Status',
      confirmColor: '#f59e0b',
    })
    if (!ok) return
  }

  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/voters/${v.id}`, {
      method: 'PUT',
      body: { action },
    })
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Aksi gagal dijalankan.'), false)
  }
}

async function deleteVoter(v: VoterPublic) {
  const ok = await confirmDialog({
    title: `Hapus Pemilih ${v.name}?`,
    text: `NIS: ${v.nis} - Kelas: ${v.class_name} akan dihapus dari DPT. Jika sudah memilih, suaranya juga akan dianulir.`,
    confirmText: 'Ya, Hapus',
    confirmColor: '#ef4444',
  })
  if (!ok) return
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/voters/${v.id}`, {
      method: 'DELETE',
    })
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus pemilih.'), false)
  }
}

async function generate100Tokens() {
  const ok = await confirmDialog({
    title: 'Generate 100 Token Pemilih?',
    text: 'Sistem akan membuat 100 data pemilih baru dengan Token Panjang 16-Karakter (XXXX-XXXX-XXXX-XXXX) yang tersebar merata di seluruh kelas.',
    type: 'question',
    confirmText: 'Ya, Generate 100 Token!',
    confirmColor: '#4f46e5',
  })
  if (!ok) return
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'generate100' },
    })
    await loadVoters()
    await showAlert('success', '100 Token Berhasil Dibuat!', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal generate 100 token.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function generateSample20() {
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'sample20' },
    })
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal membuat contoh pemilih.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function resetAllVoters() {
  const ok = await confirmDialog({
    title: 'Hapus Semua Data Pemilih & Suara?',
    text: 'PERINGATAN: Semua data pemilih (DPT), surat suara yang telah masuk, dan perolehan suara kandidat akan direset total ke 0!',
    confirmText: 'Ya, Reset Bersih Semua!',
    confirmColor: '#dc2626',
  })
  if (!ok) return
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'resetAll' },
    })
    page.value = 1
    await loadVoters()
    await showAlert('success', 'Data Direset Bersih', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mereset data.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function toggleRegistration() {
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/settings/toggle', {
      method: 'POST',
      body: { key: 'allow_registration' },
    })
    await Promise.all([loadVoters(), refreshConfig()])
    showToast('success', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengubah toggle pendaftaran.'), false)
  }
}

async function openPrintModal() {
  showPrintModal.value = true
  await loadVoters(true)
}

async function submitFileImport() {
  if (!importFile.value || isImporting.value) {
    showToast('error', 'Pilih file .xlsx atau .csv terlebih dahulu.', false)
    return
  }
  isImporting.value = true
  try {
    const fd = new FormData()
    fd.append('file', importFile.value)
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/import', {
      method: 'POST',
      body: fd,
    })
    showImportModal.value = false
    importFile.value = null
    await loadVoters()
    await showAlert('success', 'Hasil Impor Data', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengimpor file.'), false)
  } finally {
    isImporting.value = false
  }
}

async function submitPasteImport() {
  if (!pasteText.value.trim() || isImporting.value) return
  isImporting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/import', {
      method: 'POST',
      body: { paste_text: pasteText.value },
    })
    showImportModal.value = false
    pasteText.value = ''
    await loadVoters()
    await showAlert('success', 'Hasil Impor Data', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengimpor data teks.'), false)
  } finally {
    isImporting.value = false
  }
}

async function submitBatchByClass() {
  if (isImporting.value) return
  isImporting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'batchClass', class_name: batchClass.value, count: batchCount.value },
    })
    showImportModal.value = false
    await loadVoters()
    await showAlert('success', 'Generator Kelas Berhasil', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal membuat pemilih kelas.'), false)
  } finally {
    isImporting.value = false
  }
}

async function generateClassTokens(className: string, forceReset = false) {
  if (forceReset) {
    const ok = await confirmDialog({
      title: `Reset & Urutkan Ulang Kelas ${className}?`,
      text: `Mengurutkan ulang kelas ${className} dari absen 1 akan mengganti seluruh token pemilih di kelas ini.`,
      confirmText: 'Ya, Reset 1..N',
      confirmColor: '#d97706',
    })
    if (!ok) return
  }
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: {
        action: 'generateClassTokens',
        class_name: className,
        count: localQuotas.value[className] ?? 36,
        force_reset: forceReset,
      },
    })
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal memproses kuota kelas.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function generateAllClassQuotas() {
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'generateAllClassQuotas', quotas: localQuotas.value },
    })
    await loadVoters()
    await showAlert('success', 'Semua Kelas Berhasil Disinkronkan!', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyinkronkan semua kelas.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function addNewClassToQuota() {
  if (!newClassName.value.trim()) {
    showToast('error', 'Nama kelas wajib diisi.', false)
    return
  }
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: {
        action: 'addNewClassToQuota',
        class_name: newClassName.value.trim(),
        count: newClassCount.value,
      },
    })
    newClassName.value = ''
    newClassCount.value = 36
    await loadVoters()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menambah kelas.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

async function removeClassFromQuota(className: string) {
  isBusyBulk.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/voters/bulk', {
      method: 'POST',
      body: { action: 'removeClassFromQuota', class_name: className },
    })
    await loadVoters()
    showToast('info', res.message, false)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus kelas.'), false)
  } finally {
    isBusyBulk.value = false
  }
}

function triggerWindowPrint() {
  if (import.meta.client) window.print()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header & Action Buttons (Hidden on Print) -->
    <div class="print:hidden flex flex-col gap-4 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 class="text-xl font-black text-slate-900 tracking-tight">Daftar Pemilih Tetap (DPT)</h3>
          <p class="text-xs text-slate-500 mt-0.5">Kelola data siswa, kode token suara, kuota kelas, dan status pencoblosan</p>
        </div>

        <button
          type="button"
          class="px-3.5 py-2.5 rounded-xl font-bold text-xs transition-all flex items-center gap-2 cursor-pointer border shadow-2xs self-start md:self-auto"
          :class="
            data?.allow_registration
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
              : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
          "
          @click="toggleRegistration"
        >
          <span>Pendaftaran Siswa (/daftar):</span>
          <span
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
            :class="data?.allow_registration ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'"
          >
            {{ data?.allow_registration ? 'ON' : 'OFF' }}
          </span>
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <a
          :href="exportXlsxUrl"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 transition-colors flex items-center gap-1.5"
        >
          <span>📥 Ekspor Excel (.XLSX)</span>
        </a>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-md cursor-pointer"
          @click="showClassQuotaModal = true"
        >
          🏫 Atur Kuota Kelas &amp; Token Urut
        </button>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-md cursor-pointer"
          @click="showImportModal = true"
        >
          ⬆️ Impor Excel / Input Banyak
        </button>

        <button
          type="button"
          :disabled="isBusyBulk"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-md cursor-pointer disabled:opacity-60"
          @click="generate100Tokens"
        >
          🔑 Generate 100 Token
        </button>

        <button
          type="button"
          :disabled="isBusyBulk"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 cursor-pointer disabled:opacity-60"
          @click="generateSample20"
        >
          ⚡ +20 DPT Contoh
        </button>

        <button
          type="button"
          :disabled="isBusyBulk"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 cursor-pointer disabled:opacity-60"
          @click="resetAllVoters"
        >
          🗑️ Reset Total
        </button>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl font-bold text-xs bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
          @click="openPrintModal"
        >
          🖨️ Cetak Kartu Token
        </button>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider text-white bg-indigo-600 hover:bg-indigo-700 shadow-md cursor-pointer"
          @click="openCreateModal"
        >
          + Tambah Pemilih
        </button>
      </div>
    </div>

    <!-- Search & Filter Toolbar (Hidden on Print) -->
    <div class="print:hidden bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
      <div class="flex-1 w-full relative">
        <input
          v-model="search"
          type="text"
          placeholder="Cari nama pemilih, NIS, atau kode token..."
          class="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 bg-slate-50/50 focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div class="flex flex-wrap items-center gap-3 w-full md:w-auto justify-end">
        <select v-model="filterClass" class="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-slate-50/50">
          <option value="">Semua Kelas</option>
          <option v-for="c in data?.classes || []" :key="c" :value="c">{{ c }}</option>
        </select>

        <select v-model="filterStatus" class="px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 bg-slate-50/50">
          <option value="">Semua Status ({{ data?.stats.total || 0 }})</option>
          <option value="voted">Sudah Memilih ({{ data?.stats.voted || 0 }})</option>
          <option value="unvoted">Belum Memilih ({{ data?.stats.unvoted || 0 }})</option>
          <option value="banned">🚫 Diblokir / Ban ({{ data?.stats.banned || 0 }})</option>
        </select>
      </div>
    </div>

    <!-- Voters Table (Hidden on Print when Print Modal is open) -->
    <div class="print:hidden bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
      <div v-if="loading" class="py-12 text-center text-sm text-slate-400">Memuat data DPT...</div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-xs text-slate-700">
          <thead class="bg-slate-50 text-slate-400 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
            <tr>
              <th class="py-3.5 px-4">NIS</th>
              <th class="py-3.5 px-4">Nama Pemilih</th>
              <th class="py-3.5 px-4">Kelas</th>
              <th class="py-3.5 px-4 text-center">Absen</th>
              <th class="py-3.5 px-4">L/P</th>
              <th class="py-3.5 px-4">Kode Token</th>
              <th class="py-3.5 px-4">Status</th>
              <th class="py-3.5 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 font-medium">
            <tr v-for="v in data?.items || []" :key="v.id" class="hover:bg-slate-50/80 transition-colors">
              <td class="py-3 px-4 font-mono font-bold text-slate-900">{{ v.nis }}</td>
              <td class="py-3 px-4 font-bold text-slate-900">{{ v.name }}</td>
              <td class="py-3 px-4">
                <span class="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold">
                  {{ v.class_name }}
                </span>
              </td>
              <td class="py-3 px-4 text-center font-bold">{{ v.attendance_number ? `#${v.attendance_number}` : '-' }}</td>
              <td class="py-3 px-4 font-bold" :class="v.gender === 'L' ? 'text-blue-600' : 'text-pink-600'">
                {{ v.gender }}
              </td>
              <td class="py-3 px-4 font-mono font-bold text-indigo-700 select-all">{{ v.token }}</td>
              <td class="py-3 px-4">
                <span
                  v-if="v.is_banned"
                  class="px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-50 text-rose-700 border border-rose-200"
                >
                  🚫 DIBLOKIR
                </span>
                <span
                  v-else-if="v.has_voted"
                  class="px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200"
                >
                  ✓ Sudah Memilih
                </span>
                <span
                  v-else
                  class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
                >
                  Belum Memilih
                </span>
              </td>
              <td class="py-3 px-4 text-right whitespace-nowrap space-x-1">
                <button
                  type="button"
                  title="Edit Data"
                  class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold cursor-pointer"
                  @click="openEditModal(v)"
                >
                  ✏️
                </button>
                <button
                  type="button"
                  title="Acak Token Baru"
                  class="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[11px] font-bold cursor-pointer"
                  @click="voterAction(v, 'regenerateToken')"
                >
                  🎲
                </button>
                <button
                  v-if="v.has_voted"
                  type="button"
                  title="Anulir / Batalkan Suara"
                  class="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 text-[11px] font-bold cursor-pointer"
                  @click="voterAction(v, 'annulVote')"
                >
                  ↩️ Anulir
                </button>
                <button
                  v-if="v.is_banned"
                  type="button"
                  title="Buka Blokir"
                  class="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold cursor-pointer"
                  @click="voterAction(v, 'unban')"
                >
                  Unban
                </button>
                <button
                  v-else
                  type="button"
                  title="Blokir / Ban Pemilih"
                  class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                  @click="voterAction(v, 'ban')"
                >
                  🚫
                </button>
                <button
                  type="button"
                  title="Hapus dari DPT"
                  class="px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold cursor-pointer"
                  @click="deleteVoter(v)"
                >
                  🗑️
                </button>
              </td>
            </tr>
            <tr v-if="(data?.items || []).length === 0">
              <td colspan="8" class="py-10 text-center text-slate-400">Tidak ada data pemilih yang cocok.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div
        v-if="(data?.pagination.last_page || 1) > 1"
        class="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between text-xs"
      >
        <span class="text-slate-500">
          Halaman {{ data?.pagination.page }} dari {{ data?.pagination.last_page }} (Total {{ data?.pagination.total }} data)
        </span>
        <div class="flex items-center gap-2">
          <button
            type="button"
            :disabled="page <= 1"
            class="px-3 py-1.5 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
            @click="() => { page--; loadVoters() }"
          >
            ← Prev
          </button>
          <button
            type="button"
            :disabled="page >= (data?.pagination.last_page || 1)"
            class="px-3 py-1.5 rounded-lg border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
            @click="() => { page++; loadVoters() }"
          >
            Next →
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL: ADD / EDIT VOTER -->
    <div
      v-if="showFormModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
      @click.self="showFormModal = false"
    >
      <div class="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div class="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-base font-black text-slate-900">
            {{ editingVoterId ? 'Edit Data Pemilih' : 'Tambah Pemilih Baru' }}
          </h3>
          <button type="button" class="text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showFormModal = false">
            ✕
          </button>
        </div>
        <form class="p-6 space-y-4" @submit.prevent="saveVoter">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">NIS *</label>
              <input v-model="voterForm.nis" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono" required />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Siswa *</label>
              <input v-model="voterForm.name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
            </div>
          </div>

          <div class="grid grid-cols-3 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Kelas *</label>
              <input v-model="voterForm.class_name" type="text" list="voterClassOptions" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" required />
              <datalist id="voterClassOptions">
                <option v-for="cls in Object.keys(localQuotas)" :key="cls" :value="cls" />
              </datalist>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">No. Absen</label>
              <input v-model="voterForm.attendance_number" type="number" min="1" max="60" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Gender</label>
              <select v-model="voterForm.gender" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
                <option value="L">Laki-Laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Kode Token Unik *</label>
            <div class="flex items-center gap-2">
              <input
                v-model="voterForm.token"
                type="text"
                class="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono font-bold uppercase"
                required
              />
              <button
                type="button"
                class="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer"
                title="Acak Token"
                @click="voterForm.token = generateRandomTokenClient()"
              >
                🎲
              </button>
            </div>
          </div>

          <div class="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showFormModal = false">
              Batal
            </button>
            <button type="submit" :disabled="isSavingVoter" class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer">
              {{ isSavingVoter ? 'Menyimpan...' : 'Simpan Pemilih' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: PRINT TOKEN CARDS (Local QR Code, Zero External Requests) -->
    <div
      v-if="showPrintModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 print:static print:bg-white print:p-0 print:block"
      @click.self="showPrintModal = false"
    >
      <div class="bg-white rounded-3xl max-w-5xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col print:max-h-none print:shadow-none print:border-none print:max-w-none">
        <div class="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 sticky top-0 z-10 rounded-t-3xl print:hidden">
          <div>
            <h3 class="text-base font-black text-slate-900">Preview Kartu Pemilih &amp; QR Code Lokal</h3>
            <p class="text-xs text-slate-500">Total {{ (data?.all_print_voters || []).length }} kartu siap cetak (QR di-render lokal tanpa server luar)</p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
              @click="triggerWindowPrint"
            >
              🖨️ Cetak Sekarang (Print)
            </button>
            <button type="button" class="p-2 text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showPrintModal = false">
              ✕
            </button>
          </div>
        </div>

        <div class="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 print:grid-cols-3 print:gap-3 print:p-0">
          <div
            v-for="pv in data?.all_print_voters || []"
            :key="pv.id"
            class="border-2 border-dashed border-slate-300 rounded-2xl p-4 bg-white space-y-2 text-xs flex flex-col justify-between break-inside-avoid"
          >
            <div class="flex items-center justify-between border-b border-slate-100 pb-2">
              <div class="flex items-center gap-1.5 min-w-0">
                <img src="/images/logo-nusaputera.png" alt="Logo" class="w-4 h-4 object-contain shrink-0" />
                <span class="font-extrabold text-slate-900 truncate text-[11px]">SMA NUSAPUTERA</span>
              </div>
              <span class="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-black text-[9px] shrink-0 border border-blue-200/50">
                PILKETOS {{ data?.period }}
              </span>
            </div>

            <div class="grid grid-cols-12 gap-2 items-center">
              <div class="col-span-8 space-y-1">
                <div class="text-[9px] text-slate-400 uppercase font-semibold">Nama Pemilih:</div>
                <div class="font-extrabold text-slate-900 truncate text-xs">{{ pv.name }}</div>
                <div class="text-[10px] text-slate-600">
                  Kelas: <strong class="text-slate-900">{{ pv.class_name }}</strong> (Absen: {{ pv.attendance_number ?? '-' }})
                </div>
                <div class="text-[10px] text-slate-500 font-mono">NIS: {{ pv.nis }}</div>
              </div>
              <div class="col-span-4 flex justify-end">
                <QrCodeCanvas :value="`${origin}/masuk/qr/${pv.token}`" :size="72" />
              </div>
            </div>

            <div class="pt-2 border-t border-slate-100 bg-slate-50 rounded-xl p-2 text-center">
              <div class="text-[9px] uppercase text-slate-400 font-bold">Token Rahasia (1x Pakai)</div>
              <div class="font-mono text-[11px] font-black text-indigo-700 tracking-wider select-all">{{ pv.token }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- MODAL: IMPORT / BATCH -->
    <div
      v-if="showImportModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
      @click.self="showImportModal = false"
    >
      <div class="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200">
        <div class="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-base font-black text-slate-900">Impor DPT &amp; Input Massal Pemilih</h3>
          <button type="button" class="text-slate-400 hover:text-slate-600 font-bold cursor-pointer" @click="showImportModal = false">
            ✕
          </button>
        </div>

        <div class="p-5 border-b border-slate-100 flex gap-2 bg-slate-50">
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            :class="importTab === 'file' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'"
            @click="importTab = 'file'"
          >
            📄 Upload .XLSX / .CSV
          </button>
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            :class="importTab === 'paste' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'"
            @click="importTab = 'paste'"
          >
            📋 Copy-Paste Excel
          </button>
          <button
            type="button"
            class="px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
            :class="importTab === 'batch' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'"
            @click="importTab = 'batch'"
          >
            ⚡ Generator Per Kelas
          </button>
        </div>

        <!-- Tab File -->
        <form v-if="importTab === 'file'" class="p-6 space-y-4" @submit.prevent="submitFileImport">
          <div class="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
            <span class="font-bold text-slate-700">Unduh Format Template Resmi:</span>
            <div class="flex items-center gap-2">
              <a
                href="/api/admin/voters/export?format=template-xlsx"
                class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold text-[11px]"
              >
                ⬇ Template .XLSX
              </a>
              <a
                href="/api/admin/voters/export?format=template-csv"
                class="px-3 py-1.5 rounded-xl bg-white text-slate-700 border border-slate-300 font-bold text-[11px]"
              >
                ⬇ Template .CSV
              </a>
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1.5">Pilih File Excel (.xlsx) atau CSV (.csv)</label>
            <input
              type="file"
              accept=".xlsx,.csv,.txt"
              class="block w-full text-xs text-slate-600 border border-slate-300 rounded-xl p-2.5 cursor-pointer"
              @change="(e) => { importFile = (e.target as HTMLInputElement).files?.[0] || null }"
            />
          </div>

          <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showImportModal = false">
              Batal
            </button>
            <button type="submit" :disabled="isImporting" class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer">
              {{ isImporting ? 'Memproses...' : 'Mulai Impor File Excel' }}
            </button>
          </div>
        </form>

        <!-- Tab Paste -->
        <form v-else-if="importTab === 'paste'" class="p-6 space-y-4" @submit.prevent="submitPasteImport">
          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1.5">
              Tempelkan Baris Tabel dari Excel / Google Sheets (Kelas, No_Absen, Nama_Siswa, NIS, Gender)
            </label>
            <textarea
              v-model="pasteText"
              rows="7"
              placeholder="Kelas&#9;No_Absen&#9;Nama_Siswa&#10;X-1&#9;1&#9;Ahmad Pratama"
              class="w-full px-4 py-3 rounded-2xl border border-slate-300 text-xs font-mono"
              required
            />
          </div>
          <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showImportModal = false">
              Batal
            </button>
            <button type="submit" :disabled="isImporting" class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer">
              {{ isImporting ? 'Memproses...' : 'Impor Data Teks' }}
            </button>
          </div>
        </form>

        <!-- Tab Batch -->
        <form v-else class="p-6 space-y-4" @submit.prevent="submitBatchByClass">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">Pilih Kelas</label>
              <select v-model="batchClass" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold">
                <option v-for="cls in Object.keys(localQuotas)" :key="cls" :value="cls">{{ cls }}</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">Jumlah Siswa (Maks 60)</label>
              <input v-model.number="batchCount" type="number" min="1" max="60" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-bold" />
            </div>
          </div>
          <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer" @click="showImportModal = false">
              Batal
            </button>
            <button type="submit" :disabled="isImporting" class="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer">
              {{ isImporting ? 'Membuat...' : 'Generate Pemilih Kelas Ini' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL: CLASS QUOTAS -->
    <div
      v-if="showClassQuotaModal"
      class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 print:hidden"
      @click.self="showClassQuotaModal = false"
    >
      <div class="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div class="px-6 py-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div>
            <h3 class="text-base font-extrabold">🏫 Pengaturan Kuota Murid &amp; Generator Token Per Kelas</h3>
            <p class="text-xs text-indigo-200">Atur jumlah murid per kelas dan generate token rahasia dengan nomor absen urut.</p>
          </div>
          <button type="button" class="text-slate-300 hover:text-white font-bold cursor-pointer" @click="showClassQuotaModal = false">
            ✕
          </button>
        </div>

        <div class="p-6 overflow-y-auto space-y-5 flex-1">
          <div class="bg-indigo-50/80 rounded-2xl p-4 border border-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div class="text-xs text-indigo-900">
              <strong>💡 Tips:</strong> Sesuaikan target jumlah murid tiap kelas, lalu klik <strong>Generate Semua Kelas</strong> untuk mengisi absen yang kurang dalam 1 batch!
            </div>
            <button
              type="button"
              :disabled="isBusyBulk"
              class="px-4 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white shrink-0 cursor-pointer disabled:opacity-60"
              @click="generateAllClassQuotas"
            >
              🚀 Generate Semua Kelas
            </button>
          </div>

          <div class="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-3">
            <input
              v-model="newClassName"
              type="text"
              placeholder="Nama Kelas Baru (contoh: X-3)"
              class="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
            />
            <input
              v-model.number="newClassCount"
              type="number"
              min="1"
              max="60"
              class="w-full sm:w-28 px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-center bg-white"
            />
            <button
              type="button"
              :disabled="isBusyBulk"
              class="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
              @click="addNewClassToQuota"
            >
              + Tambah &amp; Generate
            </button>
          </div>

          <div class="rounded-2xl border border-slate-200 overflow-hidden">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-100 text-slate-500 font-bold uppercase text-[11px] border-b border-slate-200">
                <tr>
                  <th class="py-3 px-4">Kelas</th>
                  <th class="py-3 px-4">Terdaftar</th>
                  <th class="py-3 px-4 text-center">Target Kuota</th>
                  <th class="py-3 px-4">Status</th>
                  <th class="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr v-for="(stat, cls) in data?.class_stats || {}" :key="cls">
                  <td class="py-3 px-4 font-bold text-indigo-700">{{ cls }}</td>
                  <td class="py-3 px-4">
                    <div class="font-bold">{{ stat.current }} Murid</div>
                    <div v-if="stat.current > 0" class="text-[10px] text-slate-400">
                      Absen {{ stat.min_absen ?? 1 }}–{{ stat.max_absen ?? stat.current }}
                    </div>
                  </td>
                  <td class="py-3 px-4 text-center">
                    <input
                      v-model.number="localQuotas[cls]"
                      type="number"
                      min="1"
                      max="60"
                      class="w-20 px-2 py-1.5 rounded-lg border border-slate-300 font-black text-center text-xs text-indigo-700"
                    />
                  </td>
                  <td class="py-3 px-4">
                    <span
                      v-if="stat.is_complete"
                      class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"
                    >
                      ✓ Absen 1–{{ stat.target }} Urut
                    </span>
                    <span
                      v-else-if="stat.current < stat.target"
                      class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
                    >
                      ⚠ Kurang {{ stat.target - stat.current }}
                    </span>
                    <span v-else class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700">
                      ℹ {{ stat.current }} Terdaftar
                    </span>
                  </td>
                  <td class="py-3 px-4 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      :disabled="isBusyBulk"
                      class="px-2.5 py-1.5 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
                      @click="generateClassTokens(String(cls), false)"
                    >
                      ⚡ Generate Urut
                    </button>
                    <button
                      type="button"
                      :disabled="isBusyBulk"
                      class="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 cursor-pointer"
                      @click="generateClassTokens(String(cls), true)"
                    >
                      🔄 Reset 1..N
                    </button>
                    <button
                      type="button"
                      :disabled="isBusyBulk"
                      class="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                      @click="removeClassFromQuota(String(cls))"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <span class="text-xs text-slate-500">
            Total Target: <strong class="text-indigo-600">{{ Object.values(localQuotas).reduce((a, b) => a + (Number(b) || 0), 0) }} Murid</strong>
          </span>
          <button
            type="button"
            class="px-5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white cursor-pointer"
            @click="showClassQuotaModal = false"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
