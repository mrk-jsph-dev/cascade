<script setup lang="ts">
// Development-only page (excluded from production builds) that runs the engine benchmark and
// exposes results on window.__engineBench for the Playwright suite.
const { results, log, run } = useEngineBenchmark()

onMounted(run)
</script>

<template>
  <main class="bench">
    <h1>Engine benchmark</h1>
    <p
      v-for="(line, i) in log"
      :key="i"
    >
      {{ line }}
    </p>
    <pre data-testid="results">{{ results.complete ? JSON.stringify(results, null, 2) : 'running…' }}</pre>
  </main>
</template>

<style scoped>
.bench {
  min-height: 100vh;
  padding: 24px;
  background: #14191d;
  color: #f1f5f9;
  font: 13px ui-monospace, monospace;
}

h1 {
  font-size: 18px;
}
</style>
