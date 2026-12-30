---
type: ui-chunk:chunk
plugin: openwiki
id: auto-refresh
title: Scheduled wiki refresh
description: Understand the weekly run that collects finished wiki jobs, starts new ones for due repositories, and manages node placement.
timestamp: "2026-11-29T19:40:00Z"
intents: [inspect scheduled wiki refresh, understand automatic regeneration, review daemon wiki refresh, choose weekly wiki refresh node]
surfaces: [page]
operations: [auto-refresh, schedule]
data: ["auto-refresh:/counts/current", "auto-refresh:/counts/refreshed", "auto-refresh:/counts/dispatched"]
---

<section style="border-inline-start:3px solid var(--color-primary,#8d3e10);padding-inline-start:1rem">
  <h2>Scheduled wiki refresh</h2>
  <p><code>auto-refresh</code> runs weekly on the selected node. It collects finished wiki jobs, then starts a background job for each due repository, two at a time.</p>
  <p>Use <code>schedule</code> to inspect or assign the node that executes the weekly refresh, or <code>refresh --json</code> for an operator preview.</p>
</section>