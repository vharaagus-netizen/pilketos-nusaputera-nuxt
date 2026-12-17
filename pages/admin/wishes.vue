<script setup lang="ts">
import type { VoterWishItem } from '~/types/pilketos'

definePageMeta({ layout: 'admin' })
useHead({ title: 'Moderasi Pohon Harapan - PILKETOS' })

interface WishesResponse {
  items: VoterWishItem[]
  pagination: { page: number; per_page: number; total: number; last_page: number }
  stats: { total: number; visible: number; hidden: number }
  show_global_wishes: boolean
  available_classes: string[]
}

const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast, confirmDialog } = useFeedback()
const wishesCountState = useState<number>('pilketos_admin_wishes_count')

const loading = ref(true)
const search = ref('')
const visibility = ref<'all' | 'visible' | 'hidden'>('all')
const filterClass = ref('')
const page = ref(1)
const data = ref<WishesResponse | null>(null)

const showModal = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const form = reactive({
  student_name: '',
  student_class: '',
  wish: '',
  color_tag: 'amber' as VoterWishItem['color_tag'],
  is_visible: true,
})

let debounceTimer: ReturnType<typeof setTimeout> | null = null

async function loadWishes() {
  try {
    const res = await $fetch<WishesResponse>('/api/admin/wishes', {
      query: {
        search: search.value,
        visibility: visibility.value,
        class: filterClass.value,
        page: page.value,
      },
    })
    data.value = res
    wishesCountState.value = res.stats.total
  } catch {
    await router.replace('/admin/login')
  } finally {
    loading.value = false
  }
}

onMounted(loadWishes)

watch(search, () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => {
    page.value = 1
    loadWishes()
  }, 300)
})

watch([visibility, filterClass], () => {
  page.value = 1
  loadWishes()
})

async function toggleGlobal() {
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/settings/toggle', {
      method: 'POST',
      body: { key: 'show_wishes' },
    })
    await Promise.all([loadWishes(), refreshConfig()])
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengubah pengaturan.'), false)
  }
}

async function toggleItemVisibility(w: VoterWishItem) {
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/wishes/${w.id}`, {
      method: 'PUT',
      body: { action: 'toggleVisibility' },
    })
    await loadWishes()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal mengubah visibilitas.'), false)
  }
}

function openCreate() {
  editingId.value = null
  form.student_name = ''
  form.student_class = ''
  form.wish = ''
  form.color_tag = 'amber'
  form.is_visible = true
  showModal.value = true
}

function openEdit(w: VoterWishItem) {
  editingId.value = w.id
  form.student_name = w.student_name
  form.student_class = w.student_class
  form.wish = w.wish
  form.color_tag = w.color_tag
  form.is_visible = w.is_visible
  showModal.value = true
}

async function saveWish() {
  if (isSaving.value) return
  isSaving.value = true
  try {
    const url = editingId.value ? `/api/admin/wishes/${editingId.value}` : '/api/admin/wishes'
    const method = editingId.value ? 'PUT' : 'POST'
    const res = await $fetch<{ ok: boolean; message: string }>(url, {
      method,
      body: { action: 'update', ...form },
    })
    showModal.value = false
    await loadWishes()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menyimpan pesan harapan.'), false)
  } finally {
    isSaving.value = false
  }
}

async function deleteWish(w: VoterWishItem) {
  const ok = await confirmDialog({
    title: 'Hapus Pesan Harapan?',
    text: `Pesan "${w.wish}" dari ${w.student_name} akan dihapus permanen.`,
    confirmText: 'Ya, Hapus Pesan',
    confirmColor: '#ef4444',
  })
  if (!ok) return
  try {
    const res = await $fetch<{ ok: boolean; message: string }>(`/api/admin/wishes/${w.id}`, {
      method: 'DELETE',
    })
    await loadWishes()
    showToast('success', res.message)
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal menghapus pesan.'), false)
  }
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Header -->
    <div class="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h3 class="text-lg font-black text-slate-900">Moderasi Pohon Harapan Siswa</h3>
        <p class="text-xs text-slate-500 mt-0.5">Kelola pesan harapan yang ditampilkan di layar publik Quick Count.</p>
      </div>

      <div class="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          class="px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer"
          :class="
            data?.show_global_wishes
              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
              : 'bg-slate-100 text-slate-700 border-slate-300'
          "
          @click="toggleGlobal"
        >
          💌 Pohon Harapan Publik: {{ data?.show_global_wishes ? 'TAMPIL' : 'TERSEMBUNYI' }}
        </button>

        <button
          type="button"
          class="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
          @click="openCreate"
        >
          + Tambah Harapan
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-3 gap-4">
      <div class="bg-white rounded-2xl p-4 border border-slate-200">
        <div class="text-xs text-slate-400 font-bold uppercase">Total Pesan</div>
        <div class="text-2xl font-black text-slate-900 mt-1">{{ data?.stats.total || 0 }}</div>
      </div>
      <div class="bg-white rounded-2xl p-4 border border-slate-200">
        <div class="text-xs text-slate-400 font-bold uppercase">Ditampilkan</div>
        <div class="text-2xl font-black text-emerald-600 mt-1">{{ data?.stats.visible || 0 }}</div>
      </div>
      <div class="bg-white rounded-2xl p-4 border border-slate-200">
        <div class="text-xs text-slate-400 font-bold uppercase">Disembunyikan</div>
        <div class="text-2xl font-black text-amber-600 mt-1">{{ data?.stats.hidden || 0 }}</div>
      </div>
    </div>

    <!-- Filters -->
    <div class="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col sm:flex-row gap-3">
      <input
        v-model="search"
        type="text"
        placeholder="Cari isi pesan, nama siswa, atau kelas..."
        class="flex-1 px-4 py-2 rounded-xl border border-slate-300 text-xs"
      />
      <select v-model="visibility" class="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
        <option value="all">Semua Visibilitas</option>
        <option value="visible">Ditampilkan</option>
        <option value="hidden">Disembunyikan</option>
      </select>
      <select v-model="filterClass" class="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold">
        <option value="">Semua Kelas</option>
        <option v-for="c in data?.available_classes || []" :key="c" :value="c">{{ c }}</option>
      </select>
    </div>

    <!-- List -->
    <div v-if="loading" class="py-12 text-center text-sm text-slate-400">Memuat harapan siswa...</div>

    <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="w in data?.items || []"
        :key="w.id"
        class="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs flex flex-col justify-between space-y-4"
      >
        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs">
            <span class="font-bold text-slate-900">
              {{ w.student_name }} <span v-if="w.student_class" class="text-slate-400">({{ w.student_class }})</span>
            </span>
            <span
              class="px-2 py-0.5 rounded-full text-[10px] font-bold"
              :class="w.is_visible ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'"
            >
              {{ w.is_visible ? 'Tampil' : 'Tersembunyi' }}
            </span>
          </div>
          <p class="text-xs italic text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100">"{{ w.wish }}"</p>
        </div>

        <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <span class="text-rose-600 font-bold">❤️ {{ w.likes_count }}</span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold cursor-pointer"
              @click="toggleItemVisibility(w)"
            >
              {{ w.is_visible ? '🙈 Sembunyikan' : '👁️ Tampilkan' }}
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold cursor-pointer"
              @click="openEdit(w)"
            >
              ✏️
            </button>
            <button
              type="button"
              class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold cursor-pointer"
              @click="deleteWish(w)"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>

      <div
        v-if="(data?.items || []).length === 0"
        class="col-span-full py-10 text-center bg-white rounded-3xl border border-slate-200 text-xs text-slate-400"
      >
        Belum ada pesan harapan yang cocok.
      </div>
    </div>

    <!-- Pagination -->
    <div v-if="(data?.pagination.last_page || 1) > 1" class="flex justify-center gap-2 text-xs">
      <button
        type="button"
        :disabled="page <= 1"
        class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
        @click="() => { page--; loadWishes() }"
      >
        ← Prev
      </button>
      <span class="px-3 py-1.5 text-slate-500">Hal {{ data?.pagination.page }} / {{ data?.pagination.last_page }}</span>
      <button
        type="button"
        :disabled="page >= (data?.pagination.last_page || 1)"
        class="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-bold disabled:opacity-40 cursor-pointer"
        @click="() => { page++; loadWishes() }"
      >
        Next →
      </button>
    </div>

    <!-- Modal Form -->
    <div
      v-if="showModal"
      class="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      @click.self="showModal = false"
    >
      <div class="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div class="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 class="text-base font-black text-slate-900">{{ editingId ? 'Edit Pesan Harapan' : 'Tambah Pesan Harapan' }}</h3>
          <button type="button" class="text-slate-400 font-bold cursor-pointer" @click="showModal = false">✕</button>
        </div>
        <form class="p-6 space-y-4" @submit.prevent="saveWish">
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Nama Siswa *</label>
              <input v-model="form.student_name" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">Kelas</label>
              <input v-model="form.student_class" type="text" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Warna Kartu</label>
            <select v-model="form.color_tag" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs">
              <option value="amber">Amber (Kuning)</option>
              <option value="emerald">Emerald (Hijau)</option>
              <option value="sky">Sky (Biru)</option>
              <option value="purple">Purple (Ungu)</option>
              <option value="rose">Rose (Merah Muda)</option>
            </select>
          </div>

          <div>
            <label class="block text-xs font-bold text-slate-700 mb-1">Isi Pesan Harapan *</label>
            <textarea v-model="form.wish" rows="3" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" required />
          </div>

          <label class="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input v-model="form.is_visible" type="checkbox" class="rounded" />
            <span>Tampilkan di layar Quick Count publik</span>
          </label>

          <div class="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button type="button" class="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 cursor-pointer" @click="showModal = false">
              Batal
            </button>
            <button type="submit" :disabled="isSaving" class="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 cursor-pointer">
              {{ isSaving ? 'Menyimpan...' : 'Simpan' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
