<script setup lang="ts">
// Static illustration of an event-driven architecture in the studio's visual language. It is a
// picture, not live data: no status is animated, and the text alternative describes the topology.
const nodes = [
  { x: 150, y: 16, w: 180, title: 'API Gateway', sub: 'HTTP · Routing', color: 'var(--cascade-text-muted)' },
  { x: 150, y: 112, w: 180, title: 'Order Service', sub: '2 virtual replicas', color: 'var(--cascade-mint)' },
  { x: 0, y: 112, w: 120, title: 'PostgreSQL', sub: 'Orders DB', color: 'var(--cascade-storage)' },
  { x: 150, y: 208, w: 180, title: 'Message broker', sub: 'order.events', color: 'var(--cascade-messaging)' },
  { x: 40, y: 316, w: 170, title: 'Payment Service', sub: 'Consumer', color: 'var(--cascade-mint)' },
  { x: 270, y: 316, w: 170, title: 'Inventory Service', sub: 'Consumer', color: 'var(--cascade-mint)' },
]
const edges = ['M240 68V112', 'M150 139H120', 'M240 164V208', 'M240 260V288H125V316', 'M240 288H355V316']
</script>

<template>
  <figure class="rounded-xl border border-line bg-panel bg-dot-grid p-6">
    <svg
      viewBox="0 0 440 380"
      role="img"
      aria-labelledby="architecture-illustration-title"
      class="h-auto w-full"
      font-family="var(--font-sans)"
    >
      <title id="architecture-illustration-title">
        Example architecture: an API gateway routes HTTP to an order service, which stores orders in
        PostgreSQL and publishes events to a message broker consumed by payment and inventory services.
      </title>
      <defs>
        <marker
          id="arrow"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path
            d="M0 0 8 4 0 8z"
            fill="var(--cascade-text-muted)"
          />
        </marker>
      </defs>
      <path
        v-for="edge in edges"
        :key="edge"
        :d="edge"
        fill="none"
        stroke="var(--cascade-text-muted)"
        stroke-width="1.5"
        marker-end="url(#arrow)"
      />
      <g
        v-for="node in nodes"
        :key="node.title"
      >
        <rect
          :x="node.x"
          :y="node.y"
          :width="node.w"
          height="52"
          rx="8"
          fill="var(--cascade-node)"
          :stroke="node.color"
          stroke-width="1.5"
        />
        <text
          :x="node.x + 14"
          :y="node.y + 22"
          font-size="14"
          font-weight="600"
          fill="var(--cascade-text)"
        >{{ node.title }}</text>
        <text
          :x="node.x + 14"
          :y="node.y + 40"
          font-size="12"
          fill="var(--cascade-text-muted)"
        >{{ node.sub }}</text>
      </g>
    </svg>
  </figure>
</template>
