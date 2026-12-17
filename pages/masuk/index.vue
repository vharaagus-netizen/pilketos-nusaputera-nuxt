<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const { config, refreshConfig } = useSiteConfig()
const { showToast, showAlert } = useFeedback()

useHead({ title: 'Masuk Pemilih - PILKETOS SMA Nusaputera' })

const token = ref('')
const isSubmitting = ref(false)

onMounted(async () => {
  const errParam = route.query.error
  if (typeof errParam === 'string' && errParam) {
    showAlert('error', 'Akses Ditolak', errParam, false)
  }

  const cfg = await refreshConfig()
  if (!cfg.is_active) {
    showToast('warning', 'Akses masuk pemilih saat ini sedang ditutup oleh panitia.', false)
    await router.replace('/')
    return
  }
  if (cfg.has_voter_session) {
    await router.replace('/bilik-suara')
  }
})

async function handleLogin() {
  if (isSubmitting.value) return
  if (!token.value.trim()) {
    showToast('error', 'Silakan masukkan kode token pemilih Anda.', false)
    return
  }
  isSubmitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/voter/login', {
      method: 'POST',
      body: { token: token.value.trim() },
    })
    await refreshConfig()
    showToast('success', res.message)
    await router.push('/bilik-suara')
  } catch (err) {
    const msg = extractApiError(err, 'Token tidak valid atau tidak terdaftar.')
    showAlert('error', 'Autentikasi Gagal', msg, false)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-[82vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
    <div class="max-w-md w-full space-y-8 animate-slide-fade">
      <!-- Header -->
      <div class="text-center space-y-2">
        <div class="inline-flex items-center justify-center w-20 h-20 mb-1">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-lg" />
        </div>
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-indigo-50 text-indigo-700 border border-indigo-200/70">
          <span>🏛️</span> SMA NUSAPUTERA SEMARANG
        </div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Masuk ke Bilik Suara</h1>
        <p class="text-xs sm:text-sm text-slate-500 font-medium">
          Masukkan <strong>Kode Token Pemilih</strong> 16-karakter dari kartu suara Anda untuk mulai memilih.
        </p>
      </div>

      <!-- Login Card -->
      <div class="interactive-card bg-white rounded-3xl border border-slate-200/90 shadow-xl p-7 sm:p-8 space-y-6">
        <form class="space-y-5" @submit.prevent="handleLogin">
          <div>
            <label for="token" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
              Kode Token Pemilih <span class="text-rose-500">*</span>
            </label>
            <div class="relative rounded-xl shadow-xs">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    stroke-width="2"
                    d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                  />
                </svg>
              </div>
              <input
                id="token"
                v-model="token"
                type="text"
                placeholder="Contoh: VOTE-1001-NUSA-0001"
                class="block w-full pl-11 pr-4 py-3.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm sm:text-base font-mono font-bold uppercase tracking-wider text-slate-900 placeholder-slate-400 bg-slate-50/50"
                autocomplete="off"
                autofocus
                required
              />
            </div>
            <p class="mt-2 text-[11px] text-slate-400">
              Anda juga dapat langsung memindai <strong>QR Code</strong> pada kartu suara Anda menggunakan kamera HP.
            </p>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="btn-tactile w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
              />
            </svg>
            <span>{{ isSubmitting ? 'Memverifikasi Token...' : 'Verifikasi & Masuk Bilik Suara' }}</span>
          </button>
        </form>

        <div v-if="config.allow_registration" class="pt-4 border-t border-slate-100 text-center">
          <p class="text-xs text-slate-500">
            Belum terdaftar di DPT atau belum punya token?
            <NuxtLink to="/daftar" class="font-bold text-emerald-600 hover:text-emerald-800 underline ml-1">
              Daftar Pemilih Baru →
            </NuxtLink>
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
