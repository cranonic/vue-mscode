// main.js — Vue SFC Language Support powered by @vue/language-server (Volar)

import { window, lsp, commands, workspace, tasks } from '@mscode/api';
import {
  VUE_LANGS,
  DEFAULT_IDLE_STOP_MS,
  buildServerConfig,
  resolveVueOptions,
} from './serverConfig.js';

export { VUE_LANGS, buildServerConfig, resolveVueOptions };

const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr',
]);

/**
 * Determine whether `offset` in a Vue SFC string sits inside `<template>` element text
 * (and outside `<script>`, `<style>`, `<!-- -->`, and `<tag ...>` markup).
 */
export function isOffsetInsideVueTemplate(text, offset) {
  const limit = Math.max(0, Math.min(Number(offset) || 0, text.length));
  let i = 0;
  let templateDepth = 0;
  let templateLang = 'html';

  while (i < limit) {
    if (text.startsWith('<!--', i)) {
      const close = text.indexOf('-->', i + 4);
      if (close < 0 || close + 3 > limit) {
        return { insideTemplate: false, templateLang, insideComment: true, insideTag: false };
      }
      i = close + 3;
      continue;
    }

    if (text[i] !== '<' || !/[A-Za-z/!?]/.test(text[i + 1] || '')) {
      i++;
      continue;
    }

    const isClose = text[i + 1] === '/';
    const nameMatch = isClose
      ? /^<\/([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 64))
      : /^<([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 64));
    const tagName = nameMatch ? nameMatch[1].toLowerCase() : '';

    let j = i + 1;
    let quote = '';
    let closed = false;
    while (j < limit) {
      const c = text[j];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") {
        quote = c;
      } else if (c === '>') {
        closed = true;
        break;
      }
      j++;
    }

    if (!closed) {
      return { insideTemplate: false, templateLang, insideComment: false, insideTag: true };
    }

    const tagSource = text.slice(i, j + 1);
    const selfClosed = text[j - 1] === '/';
    i = j + 1;

    if (!isClose && !selfClosed) {
      if (tagName === 'script' || tagName === 'style') {
        const endRe = new RegExp(`</${tagName}\\s*>`, 'i');
        const m = endRe.exec(text.slice(i));
        if (!m || i + m.index >= limit) {
          return { insideTemplate: false, templateLang, insideComment: false, insideTag: false };
        }
        i += m.index + m[0].length;
        continue;
      }

      if (tagName === 'template') {
        if (templateDepth === 0) {
          const langMatch = /\blang\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s/>]+))/i.exec(tagSource);
          templateLang = (langMatch?.[1] || langMatch?.[2] || langMatch?.[3] || 'html').trim().toLowerCase();
          if (templateLang === 'pug' || templateLang === 'jade') {
            const endTpl = /<\/template\s*>/i.exec(text.slice(i));
            if (!endTpl || i + endTpl.index >= limit) {
              return { insideTemplate: false, templateLang, insideComment: false, insideTag: false };
            }
            i += endTpl.index + endTpl[0].length;
            templateLang = 'html';
            continue;
          }
        }
        templateDepth++;
      }
    } else if (isClose && tagName === 'template' && templateDepth > 0) {
      templateDepth--;
      if (templateDepth === 0) templateLang = 'html';
    }
  }

  return {
    insideTemplate: templateDepth > 0 && templateLang !== 'pug' && templateLang !== 'jade',
    templateLang,
    insideComment: false,
    insideTag: false,
  };
}

function renderEmmetNode(segment) {
  const mulMatch = /^(.*?)\*(\d+)$/.exec(segment.trim());
  const raw = mulMatch ? mulMatch[1] : segment.trim();
  const count = mulMatch ? Math.min(20, Math.max(1, Number(mulMatch[2]) || 1)) : 1;

  if (!raw || !/^[A-Za-z.#][\w.:-]*$/.test(raw)) return null;

  let rest = raw;
  let tag = 'div';
  const tagMatch = /^([A-Za-z][A-Za-z0-9:-]*)/.exec(rest);
  if (tagMatch) {
    tag = tagMatch[1];
    rest = rest.slice(tag.length);
  }

  let id = '';
  const classes = [];
  const tokenRe = /([.#])([A-Za-z_-][A-Za-z0-9_-]*)/g;
  let consumed = 0;
  let m;
  while ((m = tokenRe.exec(rest)) !== null) {
    if (m.index !== consumed) return null;
    consumed = tokenRe.lastIndex;
    if (m[1] === '#') id = m[2];
    else classes.push(m[2]);
  }
  if (consumed !== rest.length) return null;

  const attrs = [];
  if (id) attrs.push(`id="${id}"`);
  if (classes.length) attrs.push(`class="${classes.join(' ')}"`);
  const attrStr = attrs.length ? ` ${attrs.join(' ')}` : '';
  const isVoid = VOID_TAGS.has(tag.toLowerCase());

  const makeOne = (inner) => {
    if (isVoid) return `<${tag}${attrStr} />`;
    if (!inner) return `<${tag}${attrStr}></${tag}>`;
    return `<${tag}${attrStr}>\n  ${inner.replace(/\n/g, '\n  ')}\n</${tag}>`;
  };

  return { count, makeOne };
}

/**
 * Lightweight zero-dependency Emmet expander for Vue `<template>` blocks.
 * Supports `tag`, `#id`, `.class`, `>` nesting, and `*N` multipliers.
 */
export function expandSimpleEmmet(abbr) {
  const trimmed = String(abbr || '').trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  const parts = trimmed.split('>').filter(Boolean);
  if (!parts.length) return null;

  let inner = '';
  for (let idx = parts.length - 1; idx >= 0; idx--) {
    const parsed = renderEmmetNode(parts[idx]);
    if (!parsed) return null;
    const lines = [];
    for (let c = 0; c < parsed.count; c++) {
      lines.push(parsed.makeOne(inner));
    }
    inner = lines.join('\n');
  }
  return inner || null;
}

export function activate(context) {
  const config = buildServerConfig();
  const registration = lsp.registerServer(VUE_LANGS, config);
  if (registration && typeof registration.dispose === 'function') {
    context.subscriptions.push(registration);
  } else {
    context.subscriptions.push({
      dispose: () => {
        try {
          lsp.unregisterServer(VUE_LANGS);
        } catch (_) {}
      },
    });
  }

  let activeDevTask = null;
  let lastDevUrl = '';
  let idleTimer = null;
  let serverWasActive = false;
  let lastState = { languageId: 'vue', state: 'ready', detail: '' };
  let lastHybridMode = Boolean(workspace.getConfiguration?.('vue')?.get?.('server.hybridMode', false));

  const getStatusCfg = () => {
    const cfg = workspace.getConfiguration?.('vue');
    return {
      enabled: cfg?.get?.('statusBar.enabled', true) !== false,
      showMode: cfg?.get?.('statusBar.showMode', true) !== false,
      idleStopMs: Number(cfg?.get?.('server.idleStopMs', DEFAULT_IDLE_STOP_MS)),
      mode: cfg?.get?.('server.mode', 'terminal') || 'terminal',
    };
  };

  const initialCfg = getStatusCfg();
  const statusItem = window.statusBar?.registerItem?.({
    id: 'vue-lsp-status',
    alignment: 'right',
    priority: 53,
    icon: 'code',
    label: '{Vue}',
    tooltip: 'Vue Language Server (@vue/language-server)',
    when: "activeTabType == 'code' && editorLangId == 'vue'",
    hidden: !initialCfg.enabled,
    command: 'vue.lspActions',
  });
  if (statusItem) context.subscriptions.push(statusItem);

  const renderStatus = (detail) => {
    if (!statusItem?.update) return;
    const cfg = getStatusCfg();
    if (!cfg.enabled) {
      statusItem.update({ hidden: true });
      return;
    }
    const modeTag = cfg.showMode ? ' Term' : '';
    const state = detail?.state || 'ready';

    if (state === 'starting') {
      statusItem.update({
        hidden: false,
        label: '{Vue} Starting…',
        icon: 'sync',
        spin: true,
        color: undefined,
        tooltip: 'Starting @vue/language-server…',
      });
    } else if (state === 'stopped') {
      statusItem.update({
        hidden: false,
        label: '{Vue} Off',
        icon: 'debug-stop',
        spin: false,
        color: undefined,
        tooltip: 'Vue Language Server Stopped (Click for controls)',
      });
    } else if (state === 'error') {
      statusItem.update({
        hidden: false,
        label: '{Vue} Error',
        icon: 'error',
        spin: false,
        color: 'var(--ms-error, #f14c4c)',
        tooltip: detail?.detail || 'Vue Language Server Error',
      });
    } else {
      statusItem.update({
        hidden: false,
        label: `{Vue${modeTag}}`,
        icon: 'code',
        spin: false,
        color: undefined,
        tooltip: detail?.detail || 'Vue Language Server Ready (@vue/language-server)',
      });
    }
  };

  const clearIdleTimer = () => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  };

  const countOpenVueTabs = () => {
    const groups = window.tabGroups?.all;
    if (!Array.isArray(groups)) return -1;
    let count = 0;
    for (const g of groups) {
      for (const t of g?.tabs || []) {
        const uri = String(t?.input?.uri || '').toLowerCase();
        const lang = String(t?.tab?.languageId || '').toLowerCase();
        const label = String(t?.label || '').toLowerCase();
        if (lang === 'vue' || uri.endsWith('.vue') || label.endsWith('.vue')) {
          count++;
        }
      }
    }
    return count;
  };

  const scheduleIdleCheck = () => {
    clearIdleTimer();
    const openCount = countOpenVueTabs();
    if (openCount < 0) return;
    if (openCount > 0) {
      serverWasActive = true;
      return;
    }
    if (!serverWasActive) return;

    const { idleStopMs } = getStatusCfg();
    const delay = Number.isFinite(idleStopMs) && idleStopMs >= 0 ? idleStopMs : DEFAULT_IDLE_STOP_MS;
    if (delay === 0) return;

    idleTimer = setTimeout(() => {
      idleTimer = null;
      if (countOpenVueTabs() === 0) {
        try {
          lsp.stopServer?.('vue');
          globalThis.window?.dispatchEvent?.(
            new CustomEvent('ms-lsp-stop', { detail: { langs: VUE_LANGS } }),
          );
        } catch (_) {}
        serverWasActive = false;
        renderStatus({ languageId: 'vue', state: 'stopped' });
      }
    }, delay);
  };

  const onLspStatusChanged = (ev) => {
    const detail = ev?.detail;
    if (!detail || !VUE_LANGS.includes(detail.languageId)) return;
    lastState = detail;
    if (detail.state === 'starting' || detail.state === 'ready') {
      serverWasActive = true;
      clearIdleTimer();
    } else if (detail.state === 'stopped') {
      serverWasActive = false;
      clearIdleTimer();
    }
    renderStatus(detail);
  };

  if (typeof globalThis.window !== 'undefined' && typeof globalThis.window.addEventListener === 'function') {
    globalThis.window.addEventListener('ms-lsp-status-changed', onLspStatusChanged);
    context.subscriptions.push({
      dispose: () => globalThis.window.removeEventListener('ms-lsp-status-changed', onLspStatusChanged),
    });
  }

  const tabsSub = window.tabGroups?.onDidChangeTabs?.(() => {
    scheduleIdleCheck();
  });
  if (tabsSub && typeof tabsSub.dispose === 'function') {
    context.subscriptions.push(tabsSub);
  }

  const activeEdSub = window.onDidChangeActiveTextEditor?.((ed) => {
    if (ed?.document?.languageId === 'vue') {
      serverWasActive = true;
      clearIdleTimer();
    } else {
      scheduleIdleCheck();
    }
  });
  if (activeEdSub && typeof activeEdSub.dispose === 'function') {
    context.subscriptions.push(activeEdSub);
  }

  const configSub = workspace.onDidChangeConfiguration?.(() => {
    const cfg = workspace.getConfiguration?.('vue');
    const nextHybrid = Boolean(cfg?.get?.('server.hybridMode', false));
    if (nextHybrid && !lastHybridMode) {
      const tsCfg = workspace.getConfiguration?.('typescript');
      const pluginPaths = tsCfg?.get?.('tsserver.pluginPaths', []);
      if (!Array.isArray(pluginPaths) || pluginPaths.length === 0) {
        window.showWarningMessage?.(
          'Vue Hybrid Mode enabled — Needs TS/JS extension plugin support.',
        );
      }
    }
    lastHybridMode = nextHybrid;
    renderStatus(lastState);
  });
  if (configSub && typeof configSub.dispose === 'function') {
    context.subscriptions.push(configSub);
  }

  // ── Lifecycle Commands ──────────────────────────────────────────────────
  const startCmd = commands.registerCommand('vue.startLanguageServer', async () => {
    clearIdleTimer();
    serverWasActive = true;
    renderStatus({ ...lastState, state: 'starting' });
    const reg = lsp.registerServer(VUE_LANGS, buildServerConfig());
    if (reg && typeof reg.dispose === 'function') context.subscriptions.push(reg);
    try {
      await lsp.startServer?.('vue');
    } catch (_) {}
    try {
      globalThis.window?.dispatchEvent?.(
        new CustomEvent('ms-lsp-start', { detail: { langs: VUE_LANGS } }),
      );
    } catch (_) {}
    window.showInformationMessage?.('Vue language server starting…');
  });

  const stopCmd = commands.registerCommand('vue.stopLanguageServer', () => {
    clearIdleTimer();
    serverWasActive = false;
    try {
      lsp.stopServer?.('vue');
      globalThis.window?.dispatchEvent?.(
        new CustomEvent('ms-lsp-stop', { detail: { langs: VUE_LANGS } }),
      );
    } catch (_) {}
    renderStatus({ ...lastState, state: 'stopped' });
    window.showInformationMessage?.('Vue language server stopped.');
  });

  const restartCmd = commands.registerCommand('vue.restartLanguageServer', () => {
    clearIdleTimer();
    serverWasActive = true;
    renderStatus({ ...lastState, state: 'starting' });
    try {
      lsp.stopServer?.('vue');
      lsp.unregisterServer?.(VUE_LANGS);
    } catch (_) {}

    const reg = lsp.registerServer(VUE_LANGS, buildServerConfig());
    if (reg && typeof reg.dispose === 'function') context.subscriptions.push(reg);

    try {
      globalThis.window?.dispatchEvent?.(
        new CustomEvent('ms-lsp-restart', { detail: { langs: VUE_LANGS } }),
      );
    } catch (_) {}
    window.showInformationMessage?.('Vue language server restarting…');
  });

  const selectModeCmd = commands.registerCommand('vue.selectServerMode', () => {
    window.showInformationMessage?.(
      'Vue language server runs @vue/language-server in Terminal mode (Alpine proot / Termux).',
    );
  });

  const openLogCmd = commands.registerCommand('vue.openServerLog', () => {
    window.showInformationMessage?.(
      'Vue Language Server output is available in Output -> LSP: Vue (enable vue.trace.server for RPC tracing).',
    );
  });

  // ── P1 Project / Dev Server / Template Emmet Commands ──────────────────
  const detectProjectCmd = commands.registerCommand('vue.detectProject', async () => {
    const ws = workspace.workspacePath;
    if (!ws) {
      window.showInformationMessage?.('Open a workspace folder to detect a Vue project.');
      return { detected: false, framework: 'none', files: [] };
    }
    const [viteFiles, nuxtFiles, vueCfgFiles, pkgFiles, vueFiles] = await Promise.all([
      workspace.findFiles?.('vite.config.*', '**/node_modules/**', 3) ?? [],
      workspace.findFiles?.('nuxt.config.*', '**/node_modules/**', 3) ?? [],
      workspace.findFiles?.('vue.config.*', '**/node_modules/**', 3) ?? [],
      workspace.findFiles?.('package.json', '**/node_modules/**', 3) ?? [],
      workspace.findFiles?.('**/*.vue', '**/node_modules/**', 5) ?? [],
    ]);

    const framework = nuxtFiles.length
      ? 'Nuxt'
      : viteFiles.length
        ? 'Vite + Vue'
        : vueCfgFiles.length
          ? 'Vue CLI'
          : vueFiles.length
            ? 'Vue SFC Workspace'
            : 'none';

    if (framework === 'none') {
      window.showInformationMessage?.('No Vue / Vite / Nuxt project files detected in workspace.');
    } else {
      window.showInformationMessage?.(
        `Detected ${framework} project (${vueFiles.length} .vue file(s)${pkgFiles.length ? ', package.json present' : ''}).`,
      );
    }
    return { detected: framework !== 'none', framework, vueFileCount: vueFiles.length };
  });

  const openPreviewCmd = commands.registerCommand('vue.openPreview', async (urlArg) => {
    const targetUrl = typeof urlArg === 'string' && urlArg.trim() ? urlArg.trim() : lastDevUrl || 'http://localhost:5173';
    if (!window.browser?.open) {
      window.showInformationMessage?.(`Dev server URL: ${targetUrl}`);
      return;
    }
    await window.browser.open({ url: targetUrl, title: 'Vue Dev Preview' });
  });

  const runDevServerCmd = commands.registerCommand('vue.runDevServer', async () => {
    const cwd = workspace.workspacePath || '/';
    if (!tasks?.execute) {
      window.showWarningMessage?.('Task runner is unavailable.');
      return;
    }
    if (activeDevTask?.terminate) {
      try {
        activeDevTask.terminate();
      } catch (_) {}
      activeDevTask = null;
    }

    const out = window.createOutputChannel?.('Vue Dev Server');
    out?.show?.(true);
    out?.appendLine?.(`[Vue] Running npm run dev in ${cwd}…`);
    let openedBrowser = false;

    const handle = tasks.execute(
      'npm run dev',
      (chunk) => {
        const text = String(chunk || '');
        out?.append?.(text);
        const match =
          /Local:\s*(https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d+[^\s\x1b]*)/i.exec(text) ||
          /(https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d+[^\s\x1b]*)/i.exec(text);
        if (match && !openedBrowser) {
          openedBrowser = true;
          const rawUrl = match[1].replace('0.0.0.0', 'localhost');
          lastDevUrl = rawUrl;
          void commands.executeCommand('vue.openPreview', rawUrl);
        }
      },
      {
        cwd,
        execType: 'proot',
        reason: 'Start Vue / Vite / Nuxt development server',
        groupKey: 'vue.devServer',
      },
    );
    activeDevTask = handle;
    void handle?.result?.then((res) => {
      if (activeDevTask === handle) activeDevTask = null;
      out?.appendLine?.(`\n[Vue] Dev server exited with code ${res?.exitCode ?? 0}`);
    });
  });

  const createProjectCmd = commands.registerCommand('vue.createProject', async () => {
    const cwd = workspace.workspacePath || '/';
    if (!tasks?.execute) {
      window.showWarningMessage?.('Task runner is unavailable.');
      return;
    }
    const out = window.createOutputChannel?.('Vue Create App');
    out?.show?.(true);
    const handle = tasks.execute(
      'npm create vue@latest',
      (chunk) => out?.append?.(String(chunk || '')),
      {
        cwd,
        execType: 'proot',
        reason: 'Scaffold a new Vue application via create-vue',
        groupKey: 'vue.createProject',
      },
    );
    return handle?.result;
  });

  const expandEmmetCmd = commands.registerCommand('vue.expandEmmet', async () => {
    const editor = window.activeTextEditor;
    if (!editor || editor.document?.languageId !== 'vue') return false;

    const fullText = editor.document.getText();
    const sel = editor.selection;
    const pos = sel?.active ?? {
      line: Math.max(0, (editor.cursor?.line ?? 1) - 1),
      character: Math.max(0, (editor.cursor?.column ?? 1) - 1),
    };
    const offset = editor.document.offsetAt(pos);
    const loc = isOffsetInsideVueTemplate(fullText, offset);
    if (!loc.insideTemplate) return false;

    const lineObj = editor.document.lineAt(pos.line);
    const beforeCursor = lineObj.text.slice(0, pos.character);
    const tokMatch = /([A-Za-z.#][A-Za-z0-9.#>_:-]*(?:\*\d+)?)$/.exec(beforeCursor);
    if (!tokMatch) return false;

    const abbr = tokMatch[1];
    const expanded = expandSimpleEmmet(abbr);
    if (!expanded) return false;

    const startChar = beforeCursor.length - abbr.length;
    return editor.edit((builder) => {
      builder.replace(
        {
          start: { line: pos.line, character: startChar },
          end: { line: pos.line, character: pos.character },
        },
        expanded,
      );
    });
  });

  const lspActionsCmd = commands.registerCommand('vue.lspActions', async () => {
    const picked = await window.showQuickPick?.(
      [
        {
          id: 'restart',
          label: 'Restart Vue Language Server',
          leftIcon: 'refresh',
          description: '@vue/language-server (Terminal)',
        },
        {
          id: 'start',
          label: 'Start Vue Language Server',
          leftIcon: 'play',
          description: 'Boot Volar in terminal',
        },
        {
          id: 'stop',
          label: 'Stop Vue Language Server',
          leftIcon: 'debug-stop',
          description: 'Stop background Node process',
        },
        {
          id: 'detect',
          label: 'Detect Vue / Vite / Nuxt Project',
          leftIcon: 'search',
          description: 'Inspect workspace config files',
        },
        {
          id: 'dev',
          label: 'Run Dev Server (npm run dev)',
          leftIcon: 'play',
          description: 'Start Vite / Nuxt and open localhost preview',
        },
        {
          id: 'preview',
          label: 'Open Localhost Preview',
          leftIcon: 'globe',
          description: lastDevUrl || 'http://localhost:5173',
        },
        {
          id: 'log',
          label: 'Open Vue Server Log',
          leftIcon: 'output',
          description: 'Inspect Output -> LSP: Vue',
        },
        {
          id: 'create',
          label: 'Create New Vue App',
          leftIcon: 'add',
          description: 'Run npm create vue@latest',
        },
      ],
      { placeHolder: 'Vue Language Server & Project Controls' },
    );
    if (!picked) return;
    const cmdMap = {
      restart: 'vue.restartLanguageServer',
      start: 'vue.startLanguageServer',
      stop: 'vue.stopLanguageServer',
      detect: 'vue.detectProject',
      dev: 'vue.runDevServer',
      preview: 'vue.openPreview',
      log: 'vue.openServerLog',
      create: 'vue.createProject',
    };
    const cmdId = cmdMap[picked.id];
    if (cmdId) void commands.executeCommand(cmdId);
  });

  context.subscriptions.push(
    startCmd,
    stopCmd,
    restartCmd,
    selectModeCmd,
    openLogCmd,
    detectProjectCmd,
    openPreviewCmd,
    runDevServerCmd,
    createProjectCmd,
    expandEmmetCmd,
    lspActionsCmd,
    {
      dispose: () => {
        clearIdleTimer();
        if (activeDevTask?.terminate) {
          try {
            activeDevTask.terminate();
          } catch (_) {}
          activeDevTask = null;
        }
      },
    },
  );
}

export function deactivate() {
  try {
    lsp.stopServer?.('vue');
    lsp.unregisterServer?.(VUE_LANGS);
  } catch (_) {}
}
