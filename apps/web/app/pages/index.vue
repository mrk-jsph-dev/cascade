<script setup lang="ts">
// Public landing page, prerendered to static HTML at build time. Every statement describes a
// capability that is usable in this build; planned capabilities are not mentioned here.
// tests/unit/publicCopy.test.ts scans this file for phrases the copy must never use.
//
// The page fills exactly one screen and never scrolls: the introduction beside (below 1024 px,
// above) a framed example of the canvas. The longer explanations live in two
// drawers, How it works and About Cascade. Their text is part of the prerendered HTML and, before
// the script runs or without JavaScript, they are ordinary sections below the canvas, so their
// anchors (#how, #who, #privacy, #limitations) work either way. With the script, an anchor in the address opens the drawer at
// that tab; opening and closing replace the address rather than adding history entries.
import { ArrowRight, Cpu, EyeOff, HardDrive, Info, ShieldCheck, TriangleAlert, Users, Wrench } from '@lucide/vue'
import { useEventListener } from '@vueuse/core'
import { onMounted, ref, watch } from 'vue'
import { Button, buttonVariants } from '~/components/ui/button'
import {
  ABOUT_DRAWER_TITLE, ABOUT_TABS, CANVAS_SENTENCE, CONNECTION_RULE_SENTENCE, DELIVERY_SENTENCE, HOW_DRAWER_TITLE, PLAN_PACKAGE_SENTENCE,
} from '~/utils/publicCopy'

const REPOSITORY_URL = 'https://github.com/mrk-jsph-dev/cascade'

const description = 'Draw your software system freely, say what things are when you know, and download a technical plan for your coding agent. Free and open source, no account, runs in your browser.'
usePageSeo({ title: 'Cascade: draw a software system and get a plan for your coding agent', description })
useStructuredData(webApplication(description, useRuntimeConfig().public.siteUrl))
// `?` lists the current page's shortcuts; this page has none, so the sheet stays closed here.
definePageMeta({ shortcutSheet: false })

// The shipped flow in order. Plain-language title first; the technical term stays visible as a
// secondary label. Every sentence here has an entry in the local copy ledger.
const steps = [
  { id: 'how-place', title: 'Draw it', term: 'Canvas', text: [CANVAS_SENTENCE, 'Pick a tool and drag. Type to label a box, and draw an arrow from one box to another. Arrows stay attached when you move things.'] },
  { id: 'how-detail', title: 'Say what things are', term: 'Components, cloud services and stages', text: [`Turn a box into a component, such as a service, a database, a web app or an AI agent. It keeps its text, place and arrows. ${CONNECTION_RULE_SENTENCE}`, DELIVERY_SENTENCE] },
  { id: 'how-review', title: 'Add what it must do', term: 'Requirements and decisions', text: ['Answer plain questions where they matter, such as how fast it must be, what happens if it fails and who may use it. Decisions you leave open stay marked as open. Review lists errors, warnings and open decisions, many with a one-step fix.'] },
  { id: 'how-plan', title: 'Generate plan', term: 'Technical plan package', text: [PLAN_PACKAGE_SENTENCE] },
]
const howTabs = steps.map((step, index) => ({ id: step.id, label: `${index + 1}. ${step.title}` }))

const audiences = [
  { icon: Wrench, title: 'Engineers and architects', text: 'Record the design and its open decisions, then give the plan package to the coding agent you use, together with your business requirements.' },
  { icon: Users, title: 'Stakeholders', text: 'Review the design on the canvas or as a text outline.' },
]
const aboutTabs = Object.entries(ABOUT_TABS).map(([id, label]) => ({ id, label }))

type DrawerName = 'how' | 'about'
const interactive = ref(false)
const drawer = ref<DrawerName | null>(null)
const howTab = ref(steps[0]!.id)
const aboutTab = ref('who')
let opener: HTMLElement | null = null

function setAddress(hash: string) {
  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`)
}
function openDrawer(name: DrawerName, tab?: string) {
  if (document.activeElement instanceof HTMLElement && !document.activeElement.closest('aside')) opener = document.activeElement
  if (name === 'how' && tab) howTab.value = tab
  if (name === 'about' && tab) aboutTab.value = tab
  drawer.value = name
  setAddress(`#${name === 'how' ? 'how' : aboutTab.value}`)
}
function closeDrawer() {
  drawer.value = null
  setAddress('')
  opener?.focus()
  opener = null
}
const route = useRoute()
function openFromAddress() {
  const hash = decodeURIComponent(location.hash.slice(1))
  if (hash === 'how' || steps.some(step => step.id === hash)) openDrawer('how', hash === 'how' ? undefined : hash)
  else if (hash === 'about' || hash in ABOUT_TABS) openDrawer('about', hash === 'about' ? undefined : hash)
  else return
  // Before the script ran, the browser scrolled to the anchor's static section; the drawer now
  // shows it instead.
  window.scrollTo(0, 0)
}
function onAboutTab(tab: string) {
  aboutTab.value = tab
  setAddress(`#${tab}`)
}

onMounted(() => {
  interactive.value = true
  openFromAddress()
})
// The router restores the address's anchor just after the page mounts, and links from other pages
// (/#who) arrive the same way. The route and the address do not change in the same task, so the
// address is read a frame later; a drawer closed in between is not reopened by a stale route.
watch(() => route.hash, () => requestAnimationFrame(openFromAddress))
useEventListener('hashchange', openFromAddress)
// A press outside the open drawer closes it, except on the control that toggles it.
useEventListener('pointerdown', (event: PointerEvent) => {
  const target = event.target as Element | null
  if (drawer.value && target && !target.closest('aside, [data-drawer-trigger]')) closeDrawer()
})
function toggle(name: DrawerName) {
  if (drawer.value === name) closeDrawer()
  else openDrawer(name)
}
</script>

<template>
  <div class="bg-canvas">
    <!-- Exactly one screen high. With the script the drawers are overlays, so nothing scrolls;
         without it they follow as ordinary sections below. -->
    <div class="flex h-dvh flex-col">
      <SiteHeader>
        <template #actions>
          <!-- The drawer triggers stay plain anchors, so without JavaScript they jump to the static
               sections below the canvas. Below 640 px they move to the footer, so the header fits
               320 px. -->
          <a
            href="#how"
            :class="buttonVariants({ variant: 'ghost', size: 'default' })"
            class="text-sm max-sm:hidden"
            data-drawer-trigger
            :aria-expanded="interactive ? drawer === 'how' : undefined"
            aria-controls="how"
            @click.prevent="toggle('how')"
          >{{ HOW_DRAWER_TITLE }}</a>
          <a
            href="#about"
            :aria-label="ABOUT_DRAWER_TITLE"
            :class="buttonVariants({ variant: 'ghost', size: 'icon' })"
            class="max-sm:hidden"
            data-drawer-trigger
            :aria-expanded="interactive ? drawer === 'about' : undefined"
            aria-controls="about"
            @click.prevent="toggle('about')"
          >
            <Info aria-hidden="true" />
          </a>
        </template>
      </SiteHeader>

      <!-- One inset for every edge (the header's: 12 px, 32 px from 640 px) and one spacing scale.
           From 1024 px the introduction takes a third of the width, centred in its column; between
           640 and 1024 px it is one row above the example (heading left, text and buttons right). -->
      <main
        id="main"
        class="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] gap-4 px-3 py-4 sm:gap-6 sm:px-8 sm:py-6 lg:grid-cols-[minmax(22rem,1fr)_2fr] lg:grid-rows-1 lg:gap-10 short-screen:gap-4 short-screen:py-4"
      >
        <section
          aria-labelledby="landing-title"
          class="grid content-center gap-4 sm:max-lg:grid-cols-[auto_1fr] sm:max-lg:items-end sm:max-lg:gap-x-8 lg:max-w-md lg:gap-6 short-screen:gap-4"
        >
          <h1
            id="landing-title"
            class="text-4xl leading-[1.02] font-bold tracking-tight text-text sm:text-5xl sm:max-lg:row-span-2 xl:text-6xl short-screen:text-5xl"
          >
            Map it before<br>
            you <span class="text-mint">vibe it.</span>
          </h1>
          <!-- Phones have no room for the paragraph below; the shortest ones have none for this line either. -->
          <p class="hidden text-base leading-relaxed text-text-muted [@media(max-width:639px)_and_(min-height:660px)]:block">
            Draw it, then hand your coding agent the plan.
          </p>
          <p class="text-base leading-relaxed text-text-muted max-sm:hidden">
            Draw your system as freely as on a whiteboard. Say what things are, and what they must do,
            when you are ready. Then generate a plan for your coding agent. Cascade runs locally in
            your browser with no account.
          </p>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              size="lg"
              as-child
            >
              <NuxtLink to="/app/sketch">
                Open the canvas <ArrowRight aria-hidden="true" />
              </NuxtLink>
            </Button>
            <!-- On the smallest screens the example needs this line's height; the header links there too. -->
            <NuxtLink
              to="/templates"
              class="flex items-center gap-1.5 text-base font-semibold text-mint hover:underline max-[380px]:hidden"
            >
              Explore templates <ArrowRight
                class="size-4"
                aria-hidden="true"
              />
            </NuxtLink>
          </div>
        </section>
        <LandingCanvas
          class="min-h-0 rounded-2xl border border-line"
        />
      </main>

      <footer class="flex h-10 shrink-0 items-center gap-x-3 overflow-hidden border-t border-line px-3 text-xs whitespace-nowrap text-text-muted sm:gap-x-5 sm:px-8">
        <span class="max-sm:hidden">Cascade · free, MIT licensed</span>
        <a
          href="#how"
          class="hover:text-text sm:hidden"
          data-drawer-trigger
          :aria-expanded="interactive ? drawer === 'how' : undefined"
          aria-controls="how"
          @click.prevent="toggle('how')"
        >{{ HOW_DRAWER_TITLE }}</a>
        <a
          href="#about"
          :aria-label="ABOUT_DRAWER_TITLE"
          class="hover:text-text sm:hidden"
          data-drawer-trigger
          :aria-expanded="interactive ? drawer === 'about' : undefined"
          aria-controls="about"
          @click.prevent="toggle('about')"
        >About</a>
        <a
          :href="REPOSITORY_URL"
          class="hover:text-text"
          rel="noopener"
        >Source code</a>
        <a
          :href="`${REPOSITORY_URL}/security/policy`"
          class="hover:text-text max-[360px]:hidden"
          rel="noopener"
        >Security policy</a>
        <a
          href="/third-party-notices.txt"
          class="hover:text-text max-lg:hidden"
        >Third-party notices</a>
        <span class="ml-auto max-md:hidden">Static site. No cookies, no analytics.</span>
      </footer>
    </div>

    <LandingDrawer
      id="how"
      v-model:active="howTab"
      :title="HOW_DRAWER_TITLE"
      :tabs="howTabs"
      :open="drawer === 'how'"
      :interactive="interactive"
      @close="closeDrawer"
    >
      <template #default="{ panel }">
        <section
          v-for="(step, index) in steps"
          :key="step.id"
          v-bind="panel(step.id)"
          class="grid content-start gap-2"
        >
          <p class="text-xs font-semibold tracking-wide text-text-muted uppercase">
            Step {{ index + 1 }} of {{ steps.length }} · {{ step.term }}
          </p>
          <h3
            :id="`${step.id}-title`"
            class="text-lg font-semibold text-text"
          >
            {{ step.title }}
          </h3>
          <p
            v-for="text in step.text"
            :key="text"
          >
            {{ text }}
          </p>
        </section>
      </template>
    </LandingDrawer>

    <LandingDrawer
      id="about"
      :active="aboutTab"
      :title="ABOUT_DRAWER_TITLE"
      :tabs="aboutTabs"
      :open="drawer === 'about'"
      :interactive="interactive"
      @update:active="onAboutTab"
      @close="closeDrawer"
    >
      <template #default="{ panel }">
        <section
          v-bind="panel('who')"
          class="grid content-start gap-4"
        >
          <h3
            id="who-title"
            class="text-lg font-semibold text-text"
          >
            {{ ABOUT_TABS.who }}
          </h3>
          <ul class="grid gap-4">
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
              <p>
                <strong class="text-text">{{ audience.title }}.</strong> {{ audience.text }}
              </p>
            </li>
          </ul>
          <p class="text-text">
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
          v-bind="panel('privacy')"
          class="grid content-start gap-4"
        >
          <h3
            id="privacy-title"
            class="text-lg font-semibold text-text"
          >
            Private by design
          </h3>
          <ul class="grid gap-4">
            <li class="flex gap-3">
              <Cpu
                class="mt-0.5 size-4 shrink-0 text-mint"
                aria-hidden="true"
              />
              <span><strong class="text-text">Runs in your browser.</strong> Plan generation runs on your device in WebAssembly. There is no backend, and once you have opened a project it also works offline.</span>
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
              <span><strong class="text-text">Your projects stay local.</strong> They are saved in this browser's storage and leave your device only when you export or share them.</span>
            </li>
          </ul>
        </section>
        <section
          v-bind="panel('limitations')"
          class="grid content-start gap-4"
        >
          <h3
            id="limitations-title"
            class="text-lg font-semibold text-text"
          >
            Know the limits
          </h3>
          <ul class="grid gap-4">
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
              <span><strong class="text-text">A plan package records technical decisions.</strong> It does not contain your business requirements and does not decide whether the design fits them. Review it before your coding agent relies on it.</span>
            </li>
          </ul>
        </section>
      </template>
    </LandingDrawer>
  </div>
</template>
