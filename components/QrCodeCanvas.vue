<script setup lang="ts">
import QRCode from 'qrcode'

const props = withDefaults(
  defineProps<{
    value: string
    size?: number
  }>(),
  { size: 84 }
)

const dataUrl = ref('')

async function renderQr() {
  if (!import.meta.client || !props.value) return
  try {
    dataUrl.value = await QRCode.toDataURL(props.value, {
      width: props.size * 2,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
  } catch {
    dataUrl.value = ''
  }
}

onMounted(renderQr)
watch(() => props.value, renderQr)
</script>

<template>
  <img
    v-if="dataUrl"
    :src="dataUrl"
    alt="QR Token"
    :style="{ width: `${size}px`, height: `${size}px` }"
    class="rounded-lg border border-slate-200 bg-white p-0.5 object-contain"
  />
  <div
    v-else
    :style="{ width: `${size}px`, height: `${size}px` }"
    class="rounded-lg border border-slate-200 bg-slate-100 flex items-center justify-center text-[9px] text-slate-400 font-mono"
  >
    QR
  </div>
</template>
