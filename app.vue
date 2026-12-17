<script setup lang="ts">
const { playUiSound } = useFeedback()

function onDocumentClick(e: MouseEvent) {
  const el = e.target as HTMLElement | null
  const target = el?.closest(
    'button, [role="button"], a.btn, input[type="submit"], input[type="checkbox"], input[type="radio"], summary'
  ) as HTMLElement | null
  if (!target || target.dataset.noSound !== undefined) return
  if (target.tagName === 'INPUT') {
    const inp = target as HTMLInputElement
    if (inp.type === 'checkbox' || inp.type === 'radio') {
      playUiSound('select')
      return
    }
  }
  playUiSound('click')
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick, { passive: true })
})

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener('click', onDocumentClick)
  }
})
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
