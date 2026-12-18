// serverConfig.js — Vue SFC (@vue/language-server) configuration & options resolver.

/** Language IDs handled by @vue/language-server (Volar). */
export const VUE_LANGS = ['vue'];

/** Pinned Volar server version installed in Alpine proot / Termux. */
export const VOLAR_VERSION = '2.2.0';

/** Default idle shutdown delay (5 minutes) after closing the last .vue tab. */
export const DEFAULT_IDLE_STOP_MS = 300000;

/** Default TS memory threshold below which Vue heavy features are forced off. */
export const LOW_MEMORY_THRESHOLD_MB = 768;

export const TS_VERSION = '5.8.3';

export const VUE_CHECK_CMD =
  'command -v vue-language-server >/dev/null 2>&1 && ' +
  '(test -f "${PREFIX:-/usr}/lib/node_modules/typescript/lib/tsserver.js" ' +
  '|| test -f "${PREFIX:-/usr}/lib/node_modules/typescript/lib/typescript.js" ' +
  '|| test -f "/usr/lib/node_modules/typescript/lib/tsserver.js" ' +
  '|| test -f "/usr/lib/node_modules/typescript/lib/typescript.js" ' +
  '|| test -f "/usr/local/lib/node_modules/typescript/lib/tsserver.js" ' +
  '|| test -f "${PREFIX:-/usr}/lib/node_modules/@vue/language-server/node_modules/typescript/lib/tsserver.js" ' +
  '|| { G="$(npm root -g 2>/dev/null || true)"; test -n "$G" && (test -f "$G/typescript/lib/tsserver.js" || test -f "$G/typescript/lib/typescript.js"); })';

export const VUE_POST_INSTALL = [
  `VUE_PREFIX="\${PREFIX:-\$(npm prefix -g 2>/dev/null || echo /usr)}" && ` +
    `npm install -g --prefix "\$VUE_PREFIX" "@vue/language-server@${VOLAR_VERSION}" && ` +
    `if [ ! -f "\$VUE_PREFIX/lib/node_modules/typescript/lib/tsserver.js" ] && [ ! -f "\$VUE_PREFIX/lib/node_modules/typescript/lib/typescript.js" ]; then ` +
    `npm install -g --prefix "\$VUE_PREFIX" "typescript@${TS_VERSION}"; fi`,
  VUE_CHECK_CMD,
];

/**
 * Normalize a user-provided `tsdk` path (accepts folder ending in `typescript`, `typescript/lib`, or `tsserver.js` / `typescript.js`).
 */
export function normalizeTsdkPath(raw) {
  let p = String(raw || '').trim();
  if (!p) return '';
  p = p.replace(/\\/g, '/');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  p = p.replace(/\/(?:tsserver|typescript)\.js$/i, '');
  if (/(?:^|\/)typescript$/i.test(p)) p = `${p}/lib`;
  return p;
}

/**
 * Resolve workspace settings into LspService feature gates and Volar initializationOptions.
 */
export function resolveVueOptions(settings) {
  const s = settings || {};
  const get = (key, fallback) => (s[key] !== undefined && s[key] !== null ? s[key] : fallback);

  const rawMaxMem = Number(get('typescript.tsserver.maxTsServerMemory', 1024));
  const maxTsMemory = Number.isFinite(rawMaxMem) && rawMaxMem > 0 ? rawMaxMem : 1024;
  const lowMemory = maxTsMemory < LOW_MEMORY_THRESHOLD_MB;

  const userInlayHints = Boolean(get('vue.inlayHints.enabled', true)) && Boolean(get('lsp.vue.inlayHints', true));
  const inlayHints = !lowMemory && userInlayHints;

  // Keep semantic tokens default off on mobile; also force off under tight memory budgets.
  const userSemanticTokens = Boolean(get('vue.semanticTokens.enabled', false));
  const semanticTokens = !lowMemory && userSemanticTokens;

  const hybridMode = Boolean(get('vue.server.hybridMode', false));
  const codeActions = Boolean(get('vue.codeActions.enabled', true));
  const formatting = Boolean(get('vue.format.enable', true));

  const explicitTsdk = normalizeTsdkPath(get('vue.server.tsdk', '') || get('typescript.tsdk', ''));
  const execMode =
    String(get('terminal.defaultExecMode', 'proot')).toLowerCase() === 'native' ? 'native' : 'proot';
  const fallbackTsdk =
    execMode === 'native'
      ? '/data/user/0/com.editor.mscode/files/usr/lib/node_modules/typescript/lib'
      : '/usr/lib/node_modules/typescript/lib';
  const tsdk = explicitTsdk || fallbackTsdk;

  const initializationOptions = {
    typescript: {
      tsdk,
    },
    vue: {
      hybridMode,
      additionalExtensions: [],
    },
    watcher: {
      exclude: ['**/node_modules/**', '**/dist/**', '**/.mscode/**', '**/.git/**'],
    },
    complete: {
      casing: {
        tags: get('vue.complete.casing.tags', 'autoKebab'),
        props: get('vue.complete.casing.props', 'autoKebab'),
      },
    },
    suggest: {
      componentNameCasing: get('vue.suggest.componentNameCasing', 'preferKebabCase'),
    },
    autoInsert: {
      dotValue: Boolean(get('vue.autoInsert.dotValue', true)),
    },
    inlayHints: {
      destructuredProps: inlayHints,
      missingProps: inlayHints,
      inlineHandlerLeading: inlayHints,
      optionsWrapper: inlayHints,
      vBindShorthand: inlayHints,
    },
  };

  return {
    mode: 'terminal',
    hover: true,
    completion: true,
    linting: true,
    references: true,
    documentHighlight: true,
    documentSymbol: true,
    codeActions,
    formatting,
    inlayHints,
    semanticTokens,
    semanticHighlighting: semanticTokens,
    trace: get('vue.trace.server', 'off'),
    initializationOptions,
  };
}

export function buildServerConfig() {
  return {
    packages: ['nodejs', 'npm'],
    prootPackages: ['nodejs', 'npm'],
    postInstall: [...VUE_POST_INSTALL],
    checkCmd: VUE_CHECK_CMD,
    serverCmd: 'vue-language-server --stdio',
    serverModeSetting: 'vue.server.mode',
    defaultMode: 'terminal',
    installPrompt: {
      title: 'Install Vue Language Server',
      message:
        'Install @vue/language-server (Volar) in terminal for Vue SFC diagnostics, TypeScript IntelliSense, hover, and go-to-definition?',
      confirmLabel: 'Install',
      cancelLabel: 'Skip',
      progressTitle: 'Installing @vue/language-server…',
    },
    resolveOptions: resolveVueOptions,
  };
}
