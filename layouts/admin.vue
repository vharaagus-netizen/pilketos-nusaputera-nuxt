<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const { config, refreshConfig } = useSiteConfig()
const { showToast } = useFeedback()

const mobileMenuOpen = ref(false)
const adminUser = useState<{ name: string; username: string; role: string } | null>('pilketos_admin_user', () => null)
const wishesCount = useState<number>('pilketos_admin_wishes_count', () => 0)

const pageMeta = computed(() => {
  if (route.path === '/admin/candidates') {
    return { title: 'Pasangan Calon', subtitle: 'Kelola kandidat Ketua & Wakil Ketua OSIS serta foto Google Drive' }
  }
  if (route.path === '/admin/voters') {
    return { title: 'Daftar Pemilih Tetap (DPT)', subtitle: 'Kelola siswa, kuota kelas, token QR, impor & ekspor Excel' }
  }
  if (route.path === '/admin/wishes') {
    return { title: 'Pohon Harapan Siswa', subtitle: 'Moderasi pesan dan aspirasi siswa pasca pencoblosan' }
  }
  if (route.path === '/admin/stands') {
    return { title: 'Stand Pameran Terbaik', subtitle: 'Kelola daftar stand pameran, QR poster gerbang, dan pengaturan voting stand' }
  }
  if (route.path === '/admin/recap') {
    return { title: 'Berita Acara & Rekapitulasi', subtitle: 'Dokumen resmi hasil penghitungan suara siap cetak / PDF' }
  }
  if (route.path === '/admin/settings') {
    return { title: 'Pengaturan Sistem', subtitle: 'Konfigurasi jadwal, visibilitas Quick Count, blacklist kata & reset suara' }
  }
  return { title: 'Dashboard Panitia', subtitle: 'Panel Kendali Panitia Pemilihan Ketua OSIS' }
})

onMounted(async () => {
  refreshConfig()
  try {
    const dash = await $fetch<{
      admin: { name: string; username: string; role: string }
      wishes_count: number
    }>('/api/admin/dashboard')
    adminUser.value = dash.admin
    wishesCount.value = dash.wishes_count
  } catch {
    // Pages will handle 401 redirect cleanly
  }
})

watch(
  () => route.path,
  () => {
    mobileMenuOpen.value = false
    refreshConfig()
  }
)

async function handleLogout() {
  try {
    await $fetch('/api/admin/logout', { method: 'POST' })
    adminUser.value = null
    showToast('info', 'Berhasil keluar dari panel admin.', false)
    await router.push('/admin/login')
  } catch {
    await router.push('/admin/login')
  }
}
</script>

<template>
  <div class="min-h-screen flex flex-col md:flex-row antialiased bg-slate-100 dark:bg-[#0c111d] text-slate-800 dark:text-slate-200 transition-colors duration-150 print:block print:min-h-0 print:h-auto print:bg-white">
    <!-- Mobile Header -->
    <div class="md:hidden print:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between shadow-md">
      <div class="flex items-center gap-2.5">
        <div class="w-9 h-9 flex items-center justify-center shrink-0">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-md" />
        </div>
        <div>
          <div class="font-black text-sm leading-tight tracking-wide">SMA NUSAPUTERA</div>
          <div class="text-[11px] text-sky-400 font-semibold">Admin Panel PILKETOS</div>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <ThemeToggle />
        <button
          type="button"
          class="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
          @click="mobileMenuOpen = !mobileMenuOpen"
        >
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
    </div>

    <!-- Sidebar Navigation -->
    <aside
      class="md:flex print:hidden w-full md:w-64 bg-slate-900 text-slate-200 flex-col shrink-0 border-r border-slate-800 transition-all duration-200"
      :class="mobileMenuOpen ? 'flex' : 'hidden'"
    >
      <!-- Brand -->
      <div class="p-5 border-b border-slate-800/80 hidden md:flex items-center gap-3">
        <div class="w-12 h-12 flex items-center justify-center shrink-0">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-lg" />
        </div>
        <div>
          <h1 class="font-black text-white text-base tracking-tight leading-tight">SMA NUSAPUTERA</h1>
          <p class="text-xs text-sky-400 font-bold truncate max-w-[150px]">Panel Panitia PILKETOS</p>
        </div>
      </div>

      <!-- Election Status Indicator -->
      <div class="p-4 mx-3 my-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
        <div class="flex items-center justify-between text-xs mb-1.5">
          <span class="text-slate-400 font-medium">Status Pemilihan</span>
          <span
            v-if="config.is_active"
            class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            BERLANGSUNG
          </span>
          <span
            v-else
            class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30"
          >
            DITUTUP
          </span>
        </div>
        <div class="text-[11px] text-slate-400">
          Periode: <strong class="text-white">{{ config.period }}</strong>
        </div>
        <div class="flex items-center justify-between text-xs pt-2 mt-2 border-t border-slate-700/50">
          <span class="text-slate-400 font-medium">Pendaftaran Siswa</span>
          <span
            v-if="config.allow_registration"
            class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            ON (BUKA)
          </span>
          <span
            v-else
            class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-700/80 text-slate-400"
          >
            OFF (TUTUP)
          </span>
        </div>
      </div>

      <!-- Menu Links -->
      <nav class="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        <div class="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Menu Utama</div>

        <NuxtLink
          to="/admin/dashboard"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/dashboard'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
            />
          </svg>
          <span>Dashboard</span>
        </NuxtLink>

        <NuxtLink
          to="/admin/candidates"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/candidates'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
            />
          </svg>
          <span>Pasangan Calon</span>
        </NuxtLink>

        <NuxtLink
          to="/admin/voters"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/voters'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
            />
          </svg>
          <span>Daftar Pemilih (DPT)</span>
        </NuxtLink>

        <NuxtLink
          to="/admin/wishes"
          class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/wishes'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <div class="flex items-center gap-3">
            <span class="text-base shrink-0">💌</span>
            <span>Pohon Harapan</span>
          </div>
          <span
            class="text-[10px] font-bold px-2 py-0.5 rounded-full"
            :class="route.path === '/admin/wishes' ? 'bg-white/20 text-white' : 'bg-slate-800 text-slate-300'"
          >
            {{ wishesCount }}
          </span>
        </NuxtLink>

        <NuxtLink
          to="/admin/stands"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/stands'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <span class="text-base shrink-0">🏪</span>
          <span>Stand Pameran (QR)</span>
        </NuxtLink>

        <NuxtLink
          to="/quick-count"
          target="_blank"
          class="flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
        >
          <div class="flex items-center gap-3">
            <svg class="w-5 h-5 shrink-0 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
              />
            </svg>
            <span>Quick Count Layar</span>
          </div>
          <svg class="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </NuxtLink>

        <div class="pt-4 px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">Administrasi</div>

        <NuxtLink
          to="/admin/recap"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/recap'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
          <span>Berita Acara / Rekap</span>
        </NuxtLink>

        <NuxtLink
          to="/admin/settings"
          class="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors"
          :class="
            route.path === '/admin/settings'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          "
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
            />
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
          <span>Pengaturan Sistem</span>
        </NuxtLink>
      </nav>

      <!-- User / Logout Footer -->
      <div class="p-3 border-t border-slate-800">
        <div class="flex items-center justify-between p-2 rounded-xl bg-slate-800/80">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white text-xs shrink-0">
              {{ (adminUser?.name || 'A').charAt(0).toUpperCase() }}
            </div>
            <div class="truncate">
              <div class="text-xs font-semibold text-white truncate">{{ adminUser?.name || 'Administrator' }}</div>
              <div class="text-[10px] text-slate-400 capitalize">{{ adminUser?.role || 'Admin' }}</div>
            </div>
          </div>
          <button
            type="button"
            title="Keluar"
            class="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            @click="handleLogout"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
              />
            </svg>
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex-1 flex flex-col min-w-0 overflow-y-auto print:block print:overflow-visible print:h-auto">
      <header class="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between print:hidden">
        <div>
          <h2 class="text-xl font-bold text-slate-900 tracking-tight">{{ pageMeta.title }}</h2>
          <p class="text-xs text-slate-500 mt-0.5">{{ pageMeta.subtitle }}</p>
        </div>
        <div class="flex items-center gap-3">
          <ThemeToggle />
          <NuxtLink
            to="/"
            target="_blank"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
            <span>Lihat Web Depan</span>
          </NuxtLink>
        </div>
      </header>

      <main class="flex-1 p-4 sm:p-6 lg:p-8 print:block print:p-0 print:overflow-visible">
        <slot />
      </main>
    </div>
  </div>
</template>
