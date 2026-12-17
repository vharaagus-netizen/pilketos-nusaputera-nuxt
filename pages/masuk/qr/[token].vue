<script setup lang="ts">
const route = useRoute()
const router = useRouter()
const { refreshConfig } = useSiteConfig()

useHead({ title: 'Verifikasi QR Token - PILKETOS' })

const statusMessage = ref('Memverifikasi QR Code Token Anda...')

onMounted(async () => {
  const tokenParam = String(route.params.token || '').trim()
  if (!tokenParam) {
    await router.replace({ path: '/masuk', query: { error: 'QR Code / Token tidak ditemukan.' } })
    return
  }

  try {
    await $fetch('/api/voter/qr-login', {
      method: 'POST',
      body: { token: tokenParam },
    })
    await refreshConfig()
    statusMessage.value = 'Token terverifikasi! Mengarahkan ke Bilik Suara...'
    await router.replace('/bilik-suara')
  } catch (err) {
    const msg = extractApiError(err, 'QR Code / Token tidak valid atau tidak ditemukan.')
    await router.replace({ path: '/masuk', query: { error: msg } })
  }
})
</script>

<template>
  <div class="min-h-[70vh] flex items-center justify-center px-4">
    <div class="bg-white rounded-3xl border border-slate-200 shadow-xl p-8 max-w-sm w-full text-center space-y-4">
      <div class="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center animate-spin">
        <svg class="w-6 h-6" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
      <h2 class="text-base font-black text-slate-900">Autentikasi QR Pemilih</h2>
      <p class="text-xs text-slate-500">{{ statusMessage }}</p>
    </div>
  </div>
</template>
