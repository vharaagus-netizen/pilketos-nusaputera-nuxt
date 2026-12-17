<script setup lang="ts">
const router = useRouter()
const { config, refreshConfig } = useSiteConfig()
const { showToast, showAlert } = useFeedback()

useHead({ title: 'Pendaftaran Pemilih - PILKETOS SMA Nusaputera' })

const form = reactive({
  name: '',
  class_name: '',
  attendance_number: '' as string | number,
  nis: '',
  gender: 'L' as 'L' | 'P',
})

const isSubmitting = ref(false)
const checkedGuard = ref(false)

onMounted(async () => {
  const cfg = await refreshConfig()
  if (!cfg.allow_registration) {
    showToast('info', 'Pendaftaran pemilih mandiri sedang ditutup oleh panitia.', false)
    await router.replace('/masuk')
    return
  }
  if (cfg.has_voter_session) {
    await router.replace('/bilik-suara')
    return
  }
  checkedGuard.value = true
})

async function handleRegister() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  try {
    const res = await $fetch<{ ok: boolean; message: string }>('/api/voter/register', {
      method: 'POST',
      body: {
        name: form.name,
        class_name: form.class_name,
        attendance_number: Number(form.attendance_number),
        nis: form.nis,
        gender: form.gender,
      },
    })
    await refreshConfig()
    showToast('success', res.message)
    await router.push('/bilik-suara')
  } catch (err) {
    const msg = extractApiError(err, 'Gagal mendaftar pemilih.')
    showAlert('error', 'Pendaftaran Gagal', msg, false)
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="min-h-[85vh] flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12">
    <div v-if="checkedGuard" class="max-w-md w-full space-y-6 animate-slide-fade">
      <!-- Header -->
      <div class="text-center space-y-2">
        <div class="inline-flex items-center justify-center w-20 h-20 mb-1">
          <img src="/images/logo-nusaputera.png" alt="Logo SMA Nusaputera" class="w-full h-full object-contain drop-shadow-lg" />
        </div>
        <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/70">
          <span>🏛️</span> SMA NUSAPUTERA SEMARANG
        </div>
        <h2 class="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Pendaftaran Pemilih Siswa</h2>
        <p class="text-xs sm:text-sm text-slate-500 font-medium">
          Isi data diri, pilih <strong>Kelas</strong>, dan masukkan <strong>Nomor Absen</strong> Anda untuk mendapatkan token &amp; hak suara resmi.
        </p>
      </div>

      <!-- Existing Token Notice -->
      <div class="rounded-2xl bg-indigo-50 border border-indigo-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-indigo-950">
        <div class="flex items-center gap-2.5">
          <span class="text-xl">🔑</span>
          <div>
            <span class="font-bold block">Sudah memiliki Kode Token dari Panitia?</span>
            <span class="text-slate-600 text-[11px]">Anda tidak perlu mendaftar ulang. Cukup masukkan token untuk langsung memilih.</span>
          </div>
        </div>
        <NuxtLink
          to="/masuk"
          class="shrink-0 px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition-colors text-center shadow-xs"
        >
          Masuk via Token →
        </NuxtLink>
      </div>

      <!-- Form Card -->
      <div class="interactive-card bg-white rounded-3xl border border-slate-200/90 shadow-xl p-7 sm:p-8 space-y-6">
        <form class="space-y-4" @submit.prevent="handleRegister">
          <div>
            <label for="name" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
              Nama Lengkap Siswa <span class="text-rose-500">*</span>
            </label>
            <input
              id="name"
              v-model="form.name"
              type="text"
              placeholder="Contoh: Muhammad Rizky Pratama"
              class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 text-sm font-semibold text-slate-900 placeholder-slate-400 bg-slate-50/50"
              required
            />
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="class_name" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Kelas <span class="text-rose-500">*</span>
              </label>
              <select
                id="class_name"
                v-model="form.class_name"
                class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 text-sm font-bold text-slate-900 bg-slate-50/50 cursor-pointer"
                required
              >
                <option value="">-- Pilih Kelas --</option>
                <option v-for="cls in config.class_names" :key="cls" :value="cls">{{ cls }}</option>
              </select>
            </div>

            <div>
              <label for="attendance_number" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                No. Absen <span class="text-rose-500">*</span>
              </label>
              <input
                id="attendance_number"
                v-model="form.attendance_number"
                type="number"
                min="1"
                max="60"
                placeholder="Contoh: 14"
                class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 text-base font-black text-slate-900 placeholder-slate-400 bg-slate-50/50"
                required
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label for="gender" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Jenis Kelamin <span class="text-rose-500">*</span>
              </label>
              <select
                id="gender"
                v-model="form.gender"
                class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 text-sm font-semibold text-slate-900 bg-slate-50/50"
              >
                <option value="L">Laki-Laki (L)</option>
                <option value="P">Perempuan (P)</option>
              </select>
            </div>

            <div>
              <label for="nis" class="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                NIS (Opsional)
              </label>
              <input
                id="nis"
                v-model="form.nis"
                type="text"
                placeholder="Kosongkan jika otomatis"
                class="block w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-emerald-500 text-sm font-semibold text-slate-900 placeholder-slate-400 bg-slate-50/50"
              />
            </div>
          </div>

          <div class="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 text-xs text-slate-500 flex items-start gap-2">
            <span class="text-emerald-600 text-base">🔒</span>
            <span>
              <strong>Asas Rahasia (LUBER JURDIL):</strong> Data diri hanya digunakan untuk verifikasi DPT &amp; kehadiran. Pilihan paslon Anda tetap dirahasiakan dan setiap nomor absen hanya dapat memilih 1 kali.
            </span>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98] transition-all shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
          >
            <span>{{ isSubmitting ? 'Menyiapkan Bilik Suara...' : 'Masuk & Coblos di Bilik Suara' }}</span>
          </button>
        </form>
      </div>
    </div>

    <div v-else class="text-sm text-slate-400">Memeriksa akses pendaftaran...</div>
  </div>
</template>
