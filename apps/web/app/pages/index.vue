<script setup lang="ts">
// Public landing page, prerendered to static HTML at build time. Statements about the product
// describe what exists; anything not usable yet is labelled "In development" and its entry
// points are disabled with a reason.
import { Code, Cpu, EyeOff, HardDrive, Play, PencilRuler, ShieldCheck, TriangleAlert } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

const REPOSITORY_URL = 'https://github.com/mrk-jsph-dev/cascade'
const STUDIO_UNAVAILABLE = 'The studio is still being built.'

useSeoMeta({
  title: 'Cascade: design, simulate and generate distributed systems',
  description: 'A free, private distributed systems IDE that runs in your browser: design architectures visually, test them with deterministic simulation and failure injection, and generate runnable .NET projects.',
})

const pillars = [
  { icon: PencilRuler, title: 'Design', text: 'Model services, gateways, brokers, databases and caches on a canvas, with typed connections and live validation.' },
  { icon: Play, title: 'Simulate', text: 'Run a seeded discrete-event simulation, inject failures and watch retries, timeouts and circuit breakers respond. The same seed always replays the same run.' },
  { icon: Code, title: 'Generate', text: 'Export a runnable .NET solution built from versions that CI has verified: services, messaging, persistence, Docker Compose and tests.' },
]
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <header class="mx-auto flex max-w-6xl items-center gap-8 px-6 py-5">
      <CascadeLogo />
      <nav
        aria-label="Page sections"
        class="hidden gap-6 text-sm text-text-muted md:flex"
      >
        <a
          href="#how"
          class="hover:text-text"
        >How it works</a>
        <a
          href="#privacy"
          class="hover:text-text"
        >Privacy</a>
        <a
          href="#limitations"
          class="hover:text-text"
        >Limitations</a>
      </nav>
      <div class="ml-auto flex items-center gap-3">
        <a
          :href="REPOSITORY_URL"
          class="text-sm text-text-muted hover:text-text"
          rel="noopener"
        >Source code</a>
        <DisabledReason :reason="STUDIO_UNAVAILABLE">
          <template #default="{ describedBy }">
            <Button
              disabled
              :aria-describedby="describedBy"
            >
              Open studio
            </Button>
          </template>
        </DisabledReason>
      </div>
    </header>

    <main id="main">
      <section class="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-16 pb-20 lg:grid-cols-[1.1fr_1fr]">
        <div class="grid gap-6">
          <Badge
            variant="outline"
            class="text-xs"
          >
            In development · free · no account
          </Badge>
          <h1 class="text-4xl leading-tight font-semibold tracking-tight text-text md:text-5xl">
            Build it visually.<br>
            Break it virtually.<br>
            <span class="text-mint">Generate it for real.</span>
          </h1>
          <p class="max-w-xl text-base text-text-muted">
            Cascade is a distributed systems IDE that runs entirely in your browser. Design an
            architecture, stress it with deterministic simulation and failure injection, then export
            a runnable project. No account, no server and no tracking.
          </p>
          <div class="flex flex-wrap gap-3">
            <DisabledReason :reason="STUDIO_UNAVAILABLE">
              <template #default="{ describedBy }">
                <Button
                  size="lg"
                  disabled
                  :aria-describedby="describedBy"
                >
                  Open studio
                </Button>
              </template>
            </DisabledReason>
            <DisabledReason reason="Templates arrive with the studio.">
              <template #default="{ describedBy }">
                <Button
                  size="lg"
                  variant="outline"
                  disabled
                  :aria-describedby="describedBy"
                >
                  Explore templates
                </Button>
              </template>
            </DisabledReason>
          </div>
        </div>
        <ArchitectureIllustration />
      </section>

      <section
        id="how"
        aria-labelledby="how-title"
        class="border-t border-line bg-panel/40"
      >
        <div class="mx-auto max-w-6xl px-6 py-16">
          <h2
            id="how-title"
            class="mb-8 text-xl font-semibold text-text"
          >
            How it works
          </h2>
          <ul class="grid gap-5 md:grid-cols-3">
            <li
              v-for="pillar in pillars"
              :key="pillar.title"
              class="grid content-start gap-3 rounded-xl border border-line bg-panel p-6"
            >
              <div class="flex items-center gap-3">
                <component
                  :is="pillar.icon"
                  class="size-5 text-mint"
                  aria-hidden="true"
                />
                <h3 class="text-base font-semibold text-text">
                  {{ pillar.title }}
                </h3>
                <Badge
                  variant="secondary"
                  class="ml-auto"
                >
                  In development
                </Badge>
              </div>
              <p class="text-sm text-text-muted">
                {{ pillar.text }}
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section
        id="privacy"
        aria-labelledby="privacy-title"
        class="mx-auto grid max-w-6xl gap-10 px-6 py-16 md:grid-cols-2"
      >
        <div>
          <h2
            id="privacy-title"
            class="mb-4 text-xl font-semibold text-text"
          >
            Private by design
          </h2>
          <ul class="grid gap-4 text-sm text-text-muted">
            <li class="flex gap-3">
              <Cpu
                class="mt-0.5 size-4 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span><strong class="text-text">Runs in your browser.</strong> Simulation and code generation execute on your device in WebAssembly. There is no backend.</span>
            </li>
            <li class="flex gap-3">
              <EyeOff
                class="mt-0.5 size-4 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span><strong class="text-text">No account, no tracking.</strong> No sign-in, no analytics, and no third-party requests; the site's security policy blocks them.</span>
            </li>
            <li class="flex gap-3">
              <HardDrive
                class="mt-0.5 size-4 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span><strong class="text-text">Your projects stay local.</strong> They are saved in this browser's storage and leave your device only when you export them.</span>
            </li>
          </ul>
        </div>
        <div id="limitations">
          <h2 class="mb-4 text-xl font-semibold text-text">
            Know the limits
          </h2>
          <ul class="grid gap-4 text-sm text-text-muted">
            <li class="flex gap-3">
              <TriangleAlert
                class="mt-0.5 size-4 shrink-0 text-messaging"
                aria-hidden="true"
              />
              <span><strong class="text-text">Simulations are models, not benchmarks.</strong> Results come from the parameters you set (latencies, failure rates, capacities) and show relative behaviour, not real-world performance.</span>
            </li>
            <li class="flex gap-3">
              <TriangleAlert
                class="mt-0.5 size-4 shrink-0 text-messaging"
                aria-hidden="true"
              />
              <span><strong class="text-text">Browser storage can be cleared.</strong> Browsers may evict site data, for example Safari after seven days without a visit. Export projects you want to keep.</span>
            </li>
            <li class="flex gap-3">
              <ShieldCheck
                class="mt-0.5 size-4 shrink-0 text-messaging"
                aria-hidden="true"
              />
              <span><strong class="text-text">Generated code is a foundation.</strong> Business logic is placeholder sample code, and only project profiles verified in CI are offered.</span>
            </li>
          </ul>
        </div>
      </section>
    </main>

    <footer class="border-t border-line">
      <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-6 text-xs text-text-muted">
        <span>Cascade · free to use</span>
        <a
          :href="REPOSITORY_URL"
          class="hover:text-text"
          rel="noopener"
        >Source code</a>
        <a
          :href="`${REPOSITORY_URL}/security/policy`"
          class="hover:text-text"
          rel="noopener"
        >Security policy</a>
        <span class="ml-auto">Static site. No cookies, no analytics.</span>
      </div>
    </footer>
  </div>
</template>
