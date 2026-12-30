---
type: ui-chunk:chunk
plugin: openwiki
id: generator-settings
title: Wiki job settings and exclusions
description: Review the wiki job timeout and excluded repositories; Metaharness chooses the harness and model.
timestamp: "2026-11-29T19:40:00Z"
intents: [inspect OpenWiki configuration, review wiki job timeout, change wiki job settings, exclude repositories from wiki refresh]
surfaces: [page, right]
operations: [config, exclude]
data: ["config:/config/timeout_ms"]
---

<section>
  <h2>Wiki job settings and exclusions</h2>
  <p>Run <code>config show --json</code> to read how long one wiki job may run. <code>config set timeout_ms &lt;ms&gt;</code> changes it, up to 90 minutes, and <code>exclude</code> lists, adds, or removes clones, forks, and backups that generation and refresh skip.</p>
  <p>Metaharness chooses the harness and model for every wiki job; OpenWiki names none.</p>
</section>