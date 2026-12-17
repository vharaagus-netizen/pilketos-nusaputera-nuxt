<script setup lang="ts">
const router = useRouter()
const { refreshConfig } = useSiteConfig()
const { showToast } = useFeedback()

useHead({ title: 'Login Portal Paslon - PILKETOS SMA Nusaputera' })

const identifier = ref('')
const password = ref('')
const isSubmitting = ref(false)

onMounted(async () => {
  const cfg = await refreshConfig()
  if (cfg.has_candidate_session) {
    await router.replace('/kandidat/dashboard')
  }
})

async function handleLogin() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/candidate/login', {
      method: 'POST',
      body: { identifier: identifier.value, password: password.value },
    })
    await refreshConfig()
    showToast('success', res.message)
    await router.push('/kandidat/dashboard')
  } catch (err) {
    showToast('error', extractApiError(err, 'Gagal login ke portal paslon.'), false)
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
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200/70">
          <span>👑</span> PORTAL MANDIRI PASANGAN CALON
        </div>
        <h1 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Login Pasangan Calon</h1>
        <p class="text-xs sm:text-sm text-slate-500 font-medium">
          Masuk untuk memperbarui profil, foto, link video kampanye, visi-misi, dan menjawab pertanyaan siswa.
        </p>
      </div>

      <div class="interactive-card bg-white rounded-3xl border border-slate-200/90 shadow-xl p-7 sm:p-8 space-y-6">
        <form class="space-y-4" @submit.prevent="handleLogin">
          <div>
            <label for="identifier" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Nomor Urut atau Username Paslon
            </label>
            <input
              id="identifier"
              v-model="identifier"
              type="text"
              placeholder="Contoh: 1 atau paslon1"
              class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-purple-500 text-sm font-semibold text-slate-900 bg-slate-50/50"
              required
            />
          </div>

          <div>
            <label for="password" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Password Paslon
            </label>
            <input
              id="password"
              v-model="password"
              type="password"
              placeholder="••••••••"
              class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-purple-500 text-sm font-semibold text-slate-900 bg-slate-50/50"
              required
            />
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 active:scale-[0.98] transition-all shadow-lg shadow-purple-600/30 cursor-pointer disabled:opacity-60"
          >
            {{ isSubmitting ? 'Memverifikasi...' : 'Masuk Portal Paslon' }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
