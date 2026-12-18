# Vue for Mono Studio

Vue Single File Component (`.vue`) language support powered by `@vue/language-server` (Volar) in Alpine/Termux.

## Features
- Stateful SFC syntax highlighting for `<template>` (HTML, Pug, Vue directives, `{{ }}` expressions), `<script>` / `<script setup>` (JavaScript & TypeScript), and `<style>` (CSS, SCSS, Less, Stylus)
- TypeScript-backed diagnostics, IntelliSense, hover documentation, go-to-definition, references, rename, formatting, and code actions via `@vue/language-server`
- Mobile-first resource management: single-server non-hybrid default, `node_modules` / `dist` watcher exclusions, low-memory throttling under tight TypeScript memory budgets, and idle auto-stop when `.vue` tabs close
- Vue 3 Composition API & SFC snippets (`vbase`, `vbase-3`, `vsetup`, `vdefineProps`, `vdefineEmits`, `vdefineModel`, `vref`, `vreactive`, `vcomputed`, `vwatch`, `vonMounted`, `vprovide`, `vinject`)
- Project detection, Vite/Nuxt dev server runner with localhost preview, and `<template>` Emmet expansion
