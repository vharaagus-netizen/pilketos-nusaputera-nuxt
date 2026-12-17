<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    photoUrl?: string
    chairmanName: string
    viceChairmanName?: string
    color?: string
    imgClass?: string
    fallbackClass?: string
  }>(),
  {
    photoUrl: '',
    viceChairmanName: '',
    color: '#4f46e5',
    imgClass: 'w-32 h-32 rounded-2xl object-cover',
    fallbackClass: 'w-32 h-32 rounded-2xl flex items-center justify-center text-white font-black text-2xl',
  }
)

const imgError = ref(false)
watch(
  () => props.photoUrl,
  () => {
    imgError.value = false
  }
)

const initials = computed(() => {
  const c1 = (props.chairmanName || 'P').trim().charAt(0).toUpperCase()
  const c2 = (props.viceChairmanName || '').trim().charAt(0).toUpperCase()
  return c2 ? `${c1}${c2}` : c1
})
</script>

<template>
  <img
    v-if="photoUrl && !imgError"
    :src="photoUrl"
    :alt="chairmanName"
    :class="imgClass"
    loading="lazy"
    @error="imgError = true"
  />
  <div
    v-else
    :class="fallbackClass"
    :style="{ background: `linear-gradient(135deg, ${color}, #1e1b4b)` }"
  >
    {{ initials }}
  </div>
</template>
