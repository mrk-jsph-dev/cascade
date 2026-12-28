<template>
  <DocsArticle path="/docs/accessibility">
    <p>
      Cascade aims to meet WCAG 2.2 level AA. Its main pages are checked automatically with axe in
      browser tests, but it has not had an independent accessibility audit, so it does not claim
      conformance.
    </p>

    <h2>What is supported</h2>
    <ul>
      <li>Controls outside the canvas can be reached with the keyboard and show a visible focus indicator.</li>
      <li>
        Keyboard shortcuts available on a page are listed in a sheet you open with <kbd>?</kbd>, and
        all of them in <NuxtLink to="/app/settings#shortcuts">Settings</NuxtLink>. Examples: <kbd>c</kbd>
        connects the selected component, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes, and in the
        Simulation Lab <kbd>k</kbd> plays or pauses.
      </li>
      <li>Components, cloud services and stages can be added from the palette by activating them, not only by dragging.</li>
      <li>
        Connections can be created without dragging: components through the Connect dialog, which says which
        connection kinds are allowed, and services and stages in their Details.
      </li>
      <li>Status is always shown as text as well as colour.</li>
      <li>
        Unavailable actions stay visible but disabled, and most say why. Zoom and plus or minus
        buttons that have reached their limit do not.
      </li>
      <li>Text meets a contrast ratio of at least 4.5:1, and form-control outlines at least 3:1.</li>
      <li>
        Animations follow your system's reduced-motion setting by default. Settings can reduce motion
        regardless of the system setting, or keep it on.
      </li>
    </ul>

    <h2>Known limitations</h2>
    <ul>
      <li>
        <strong>The canvas is visual.</strong> Its layout and the lines between cards are not
        conveyed to screen readers. The <strong>Outline</strong> view on the Design page lists every
        component, service or stage with its connections as structured text, and the inspectors show and edit
        each one's settings.
      </li>
      <li>
        <strong>Simulation charts are drawn graphics.</strong> Their current values also appear as
        numbers on the metric cards, and every event is listed as text in the event log.
      </li>
      <li>
        Arranging cards on the canvas is designed for a pointer. Positions do not change how the
        design behaves; they only affect where cards appear, including in the plan's diagram.
      </li>
      <li>
        Below 1024 px wide, the Design page stays editable, but editing simulation scenarios needs a
        wider window. Simulations can still be run and watched.
      </li>
    </ul>

    <h2>Report a problem</h2>
    <p>
      If something in Cascade is hard or impossible to use with your setup, open an issue in the
      <a
        href="https://github.com/mrk-jsph-dev/cascade/issues"
        rel="noopener"
      >project's issue tracker</a> and describe the page, your browser and any assistive technology.
    </p>
  </DocsArticle>
</template>
