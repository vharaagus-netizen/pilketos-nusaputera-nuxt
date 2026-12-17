<script setup lang="ts">
const route = useRoute()
const { config, refreshConfig } = useSiteConfig()

onMounted(() => {
  refreshConfig()
})

watch(
  () => route.path,
  () => {
    refreshConfig()
  }
)

const isBoothPage = computed(() => route.path.startsWith('/bilik-suara'))
const mobileMenuOpen = ref(false)
const currentYear = new Date().getFullYear()

watch(
  () => route.path,
  () => {
    mobileMenuOpen.value = false
  }
)
</script>

<template>
  <div class="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0c111d] text-slate-800 dark:text-slate-200 antialiased selection:bg-indigo-500 selection:text-white transition-colors duration-150">
    <!-- Top Navigation Bar -->
    <header class="bg-white/90 backdrop-blur-md sticky top-0 z-40 border-b border-slate-200/80 shadow-xs">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div class="flex items-center justify-between h-16">
          <!-- Brand / Logo -->
          <NuxtLink to="/" class="flex items-center gap-3 group">
            <div class="w-10 h-10 group-hover:scale-105 transition-transform duration-200 flex items-center justify-center shrink-0">
              <img
                src="/images/logo-nusaputera.png"
                alt="Logo SMA Nusaputera"
                class="w-full h-full object-contain drop-shadow-sm"
              />
            </div>
            <div class="min-w-0">
              <div class="font-black text-slate-900 tracking-tight leading-tight flex items-center gap-1.5 text-sm sm:text-base">
                <span class="text-blue-600">SMA</span>
                <span class="truncate">NUSAPUTERA</span>
                <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/80 hidden sm:inline-block">
                  PILKETOS
                </span>
              </div>
              <div class="text-[11px] text-slate-500 font-medium truncate max-w-[155px] sm:max-w-xs flex items-center gap-1">
                <span>Semarang</span>
                <span>•</span>
                <span class="text-indigo-600 font-semibold truncate">Periode {{ config.period }}</span>
              </div>
            </div>
          </NuxtLink>

          <!-- Desktop Nav Links -->
          <nav class="hidden md:flex items-center gap-2 lg:gap-3">
            <NuxtLink
              v-if="!isBoothPage"
              to="/rekomendasi"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-150"
              :class="
                route.path === '/rekomendasi'
                  ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
              "
            >
              <span>🎯</span>
              <span>Kuis Rekomendasi</span>
            </NuxtLink>

            <NuxtLink
              v-if="config.allow_registration && !config.has_voter_session"
              to="/daftar"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-150"
              :class="
                route.path === '/daftar'
                  ? 'bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
              "
            >
              <span>✍️</span>
              <span>Daftar Pemilih</span>
            </NuxtLink>

            <NuxtLink
              v-if="!isBoothPage"
              to="/stand-vote"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-150"
              :class="
                route.path === '/stand-vote' || route.path === '/peringkat-stand'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800'
              "
            >
              <span>🏪</span>
              <span>Vote Stand</span>
            </NuxtLink>

            <NuxtLink
              to="/quick-count"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-150"
              :class="
                route.path === '/quick-count'
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              "
            >
              <svg class="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
              <span>Quick Count</span>
            </NuxtLink>

            <NuxtLink
              v-if="config.has_voter_session"
              to="/bilik-suara"
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all duration-150"
              :class="
                isBoothPage
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              "
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                />
              </svg>
              <span>Bilik Suara</span>
            </NuxtLink>
            <NuxtLink
              v-else-if="config.is_active"
              to="/masuk"
              class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold bg-indigo-600 text-white shadow-xs hover:bg-indigo-700 active:scale-95 transition-all duration-150"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                />
              </svg>
              <span>Masuk Pemilih</span>
            </NuxtLink>
            <button
              v-else
              type="button"
              disabled
              class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed border border-slate-300/60 dark:border-slate-700 select-none opacity-80"
              title="Akses masuk pemilih saat ini ditutup oleh panitia"
            >
              <span>🔒 Ditutup</span>
            </button>

            <ThemeToggle />

            <NuxtLink
              to="/admin/dashboard"
              title="Portal Admin / Panitia"
              class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  stroke-width="2"
                  d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                />
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </NuxtLink>
          </nav>

          <!-- Mobile Actions -->
          <div class="flex md:hidden items-center gap-1.5 shrink-0">
            <NuxtLink
              v-if="config.has_voter_session"
              to="/bilik-suara"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white shadow-xs"
            >
              <span>🗳️</span>
              <span>Bilik</span>
            </NuxtLink>
            <NuxtLink
              v-else-if="config.is_active"
              to="/masuk"
              class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 text-white shadow-xs"
            >
              <span>Masuk</span>
            </NuxtLink>

            <ThemeToggle />

            <button
              type="button"
              aria-label="Menu Navigasi"
              class="p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              @click="mobileMenuOpen = !mobileMenuOpen"
            >
              <svg v-if="!mobileMenuOpen" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <svg v-else class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Mobile Dropdown Drawer -->
        <div
          v-if="mobileMenuOpen"
          class="md:hidden pb-4 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-1.5"
        >
          <NuxtLink
            v-if="!isBoothPage"
            to="/"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>🏛️</span>
            <span>Beranda Pilketos</span>
          </NuxtLink>
          <NuxtLink
            v-if="!isBoothPage"
            to="/rekomendasi"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <span>🎯</span>
            <span>Kuis Rekomendasi Paslon</span>
          </NuxtLink>
          <NuxtLink
            v-if="config.allow_registration && !config.has_voter_session"
            to="/daftar"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-slate-800"
          >
            <span>✍️</span>
            <span>Daftar Pemilih Mandiri</span>
          </NuxtLink>
          <NuxtLink
            v-if="!isBoothPage"
            to="/stand-vote"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-slate-800"
          >
            <span>🏪</span>
            <span>Vote Stand Terbaik</span>
          </NuxtLink>
          <NuxtLink
            v-if="!isBoothPage"
            to="/peringkat-stand"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-slate-800"
          >
            <span>🏆</span>
            <span>Peringkat Stand Terbaik</span>
          </NuxtLink>
          <NuxtLink
            to="/quick-count"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800"
          >
            <span>📊</span>
            <span>Quick Count Pilketos</span>
          </NuxtLink>
          <NuxtLink
            to="/admin/dashboard"
            class="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <span>⚙️</span>
            <span>Panel Admin / Panitia</span>
          </NuxtLink>
        </div>
      </div>
    </header>

    <!-- Main Content -->
    <main class="flex-1">
      <slot />
    </main>

    <!-- Footer -->
    <footer class="bg-white border-t border-slate-200 mt-12 py-6 text-center text-xs text-slate-500">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-2.5">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-6 h-6 object-contain" />
          <div>© {{ currentYear }} <strong>SMA NUSAPUTERA SEMARANG</strong>. Hak Cipta Dilindungi.</div>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-4 text-slate-400">
          <NuxtLink
            to="/stand-vote"
            class="font-semibold text-emerald-600 hover:text-emerald-700 transition-colors inline-flex items-center gap-1"
          >
            <span>🏪</span>
            <span>Vote Stand Terbaik</span>
          </NuxtLink>
          <span>•</span>
          <NuxtLink
            to="/peringkat-stand"
            class="font-semibold text-amber-600 hover:text-amber-700 transition-colors inline-flex items-center gap-1"
          >
            <span>🏆</span>
            <span>Peringkat Stand</span>
          </NuxtLink>
          <span>•</span>
          <NuxtLink
            to="/kandidat/login"
            class="font-bold text-purple-600 hover:text-purple-800 transition-colors inline-flex items-center gap-1"
          >
            <span>👑</span>
            <span>Portal Login Paslon</span>
          </NuxtLink>
          <span>•</span>
          <NuxtLink to="/admin/login" class="text-slate-500 hover:text-slate-800 transition-colors">
            Login Panitia
          </NuxtLink>
          <span>•</span>
          <span class="inline-flex items-center gap-1.5">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Sistem E-Voting Terverifikasi
          </span>
          <span>•</span>
          <span class="font-medium text-slate-600">LUBER &amp; JURDIL</span>
        </div>
      </div>
    </footer>
  </div>
</template>
