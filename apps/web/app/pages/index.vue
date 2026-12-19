<script setup lang="ts">
// Public landing page, prerendered to static HTML at build time. Every statement describes a
// capability that is usable in this build; planned capabilities are not mentioned here.
import { Code, Cpu, EyeOff, HardDrive, ListChecks, Play, PencilRuler, ShieldCheck, TriangleAlert, Users, Wrench } from '@lucide/vue'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'

const REPOSITORY_URL = 'https://github.com/mrk-jsph-dev/cascade'

useSeoMeta({
  title: 'Cascade: design, simulate and generate distributed systems',
  description: 'A free, private distributed systems IDE that runs in your browser: design architectures visually, test them with deterministic simulation and failure injection, and generate runnable .NET projects.',
})

// Plain-language title first; the technical term stays visible as a secondary label.
const pillars = [
  { icon: PencilRuler, title: 'Design visually', term: 'Architecture modeling', text: 'Place services, gateways, message brokers, databases and caches on a canvas and connect them. Cascade only allows connections that make sense.' },
  { icon: Play, title: 'See how it behaves', term: 'Deterministic simulation', text: 'Send simulated traffic through the design, switch parts off or slow them down, and watch timeouts, retries and circuit breakers respond. The same seed always replays the same run.' },
  { icon: ListChecks, title: 'Catch problems early', term: 'Validation', text: 'Checks run as you edit and point out missing pieces, contradictory settings and patterns that lose data, many with a one-step fix.' },
  { icon: Code, title: 'Generate the foundation', term: 'Verified .NET scaffold', text: 'Export a .NET solution with services, messaging, persistence, Docker Compose and tests, using library combinations that CI builds and runs.' },
]

const audiences = [
  { icon: Wrench, title: 'Engineers and architects', text: 'Design the system, test how it fails, and start the implementation from a generated project instead of an empty folder.' },
  { icon: Users, title: 'Stakeholders', text: 'Review the design on the canvas or as a text outline of every component and connection.' },
]
</script>

<template>
  <div class="min-h-dvh bg-canvas">
    <header class="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-5 lg:gap-8">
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
          href="#who"
          class="hover:text-text"
        >Who it's for</a>
        <a
          href="#privacy"
          class="hover:text-text"
        >Privacy</a>
        <a
          href="#limitations"
          class="hover:text-text"
        >Limitations</a>
        <NuxtLink
          to="/docs"
          class="hover:text-text"
        >
          Docs
        </NuxtLink>
      </nav>
      <div class="ml-auto flex items-center gap-3">
        <a
          :href="REPOSITORY_URL"
          class="hidden text-sm text-text-muted hover:text-text sm:inline"
          rel="noopener"
        >Source code</a>
        <Button as-child>
          <NuxtLink to="/app/sketch">
            Start sketching
          </NuxtLink>
        </Button>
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
          <h1 class="text-4xl leading-tight font-semibold tracking-tight text-text md:text-6xl">
            Architect before<br class="hidden sm:inline">
            you <span class="text-mint">vibe.</span>
          </h1>
          <p class="max-w-xl text-base text-text-muted">
            Sketch a software architecture, refine its connections and explore how it behaves
            when parts fail. Cascade runs locally in your browser with no account.
          </p>
          <div class="flex flex-wrap gap-3">
            <Button
              size="lg"
              as-child
            >
              <NuxtLink to="/app/sketch">
                Start sketching
              </NuxtLink>
            </Button>
            <Button
              size="lg"
              variant="outline"
              as-child
            >
              <NuxtLink to="/templates">
                Explore templates
              </NuxtLink>
            </Button>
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
          <ul class="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            <li
              v-for="pillar in pillars"
              :key="pillar.title"
              class="grid content-start gap-3 rounded-xl border border-line bg-panel p-6"
            >
              <div class="flex items-start gap-3">
                <component
                  :is="pillar.icon"
                  class="mt-0.5 size-5 shrink-0 text-mint"
                  aria-hidden="true"
                />
                <h3 class="text-base font-semibold text-text">
                  {{ pillar.title }}
                </h3>
              </div>
              <p class="text-xs text-text-muted">
                {{ pillar.term }}
              </p>
              <p class="text-sm text-text-muted">
                {{ pillar.text }}
              </p>
            </li>
          </ul>
        </div>
      </section>

      <section
        id="who"
        aria-labelledby="who-title"
        class="mx-auto max-w-6xl px-6 pt-16"
      >
        <h2
          id="who-title"
          class="mb-8 text-xl font-semibold text-text"
        >
          Who it's for
        </h2>
        <ul class="grid gap-5 md:grid-cols-2">
          <li
            v-for="audience in audiences"
            :key="audience.title"
            class="flex gap-3"
          >
            <component
              :is="audience.icon"
              class="mt-0.5 size-5 shrink-0 text-mint"
              aria-hidden="true"
            />
            <p class="text-sm text-text-muted">
              <strong class="text-text">{{ audience.title }}.</strong> {{ audience.text }}
            </p>
          </li>
        </ul>
        <p class="mt-6 text-sm text-text">
          Cascade does not replace engineering review.
          <NuxtLink
            to="/docs/who-reviews-what"
            class="text-mint underline underline-offset-2"
          >
            Who reviews what
          </NuxtLink>
        </p>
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
              <span><strong class="text-text">Runs in your browser.</strong> Simulation and code generation execute on your device in WebAssembly. There is no backend, and once you have opened a project it also works offline.</span>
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
              <span><strong class="text-text">Browser storage can be cleared.</strong> Browsers may evict site data, for example Safari after seven days without a visit. Back up projects you want to keep; Cascade reminds you when changes exist only in this browser.</span>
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
        <NuxtLink
          to="/docs"
          class="hover:text-text"
        >
          Documentation
        </NuxtLink>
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
