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
        connects the selected item, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undoes, and
        <kbd>Ctrl</kbd>/<kbd>⌘</kbd> with an arrow key adds a connected box on that side.
      </li>
      <li>Components, cloud services and stages can be added from the search (<kbd>/</kbd>) without a pointer, and boxes beside a selected item with the arrow keys.</li>
      <li>
        Arrows can be drawn without dragging: the Connect list (<kbd>c</kbd>) names every item on the page and says
        what an arrow to it would mean.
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
        <strong>Drawing needs a pointer.</strong> Freehand lines, and shapes at a chosen place and size, cannot be made
        with the keyboard alone. They are decoration unless a box goes into the plan, and a component does the same job there.
      </li>
      <li>
        Arranging cards on the canvas is designed for a pointer. Positions do not change how the
        design behaves; they only affect where cards appear, including in the plan's diagram.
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
