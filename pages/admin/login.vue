<script setup lang="ts">
const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast } = useFeedback()

useHead({ title: 'Login Panitia & Admin - PILKETOS SMA Nusaputera' })

const login = ref('')
const password = ref('')
const remember = ref(false)
const isSubmitting = ref(false)

onMounted(async () => {
  const cfg = await refreshConfig()
  if (cfg.has_admin_session) {
    await router.replace('/admin/dashboard')
  }
})

async function handleLogin() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/admin/login', {
      method: 'POST',
      body: { login: login.value, password: password.value, remember: remember.value },
    })
    await refreshConfig()
    showToast('success', res.message)
    await router.push('/admin/dashboard')
  } catch (err) {
    showToast('error', extractApiError(err, 'Kredensial login tidak cocok.'), false)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-[82vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
    <div class="max-w-md w-full space-y-8 animate-slide-fade">
      <div class="text-center space-y-2">
        <div class="inline-flex items-center justify-center w-20 h-20 mb-1">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-lg" />
        </div>
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
          <span>🛡️</span> PORTAL PANITIA &amp; ADMIN KPO
        </div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Login Panel Admin</h1>
        <p class="text-xs sm:text-sm text-slate-500 font-medium">
          Masuk untuk mengelola pasangan calon, DPT, token pemilih, pengawasan suara, dan berita acara.
        </p>
      </div>

      <div class="interactive-card bg-white rounded-3xl border border-slate-200/90 shadow-xl p-7 sm:p-8 space-y-6">
        <form class="space-y-4" @submit.prevent="handleLogin">
          <div>
            <label for="login" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Username atau Email
            </label>
            <input
              id="login"
              v-model="login"
              type="text"
              placeholder="Contoh: admin atau panitia"
              class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm font-semibold text-slate-900 bg-slate-50/50"
              required
            />
          </div>

          <div>
            <label for="password" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Password
            </label>
            <input
              id="password"
              v-model="password"
              type="password"
              placeholder="••••••••"
              class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-indigo-500 text-sm font-semibold text-slate-900 bg-slate-50/50"
              required
            />
          </div>

          <label class="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input v-model="remember" type="checkbox" class="rounded border-slate-300 text-indigo-600" />
            <span>Ingat sesi login (7 hari)</span>
          </label>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-slate-900 hover:bg-slate-800 active:scale-[0.98] transition-all shadow-lg cursor-pointer disabled:opacity-60"
          >
            {{ isSubmitting ? 'Memverifikasi...' : 'Masuk Panel Panitia' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
