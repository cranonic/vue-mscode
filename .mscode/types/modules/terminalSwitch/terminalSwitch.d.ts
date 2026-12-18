// types/modules/terminalSwitch/terminalSwitch.d.ts

declare module '@mscode/api' {
  export type TerminalBackend = 'native' | 'proot';

  export interface SwitchOptions {
    preferred?: TerminalBackend;
    fallbackOnError?: boolean;
    confirm?: boolean;
    message?: string;
    title?: string;
    forceExclusive?: boolean;
  }

  export interface SwitchResult {
    backend: TerminalBackend;
    switched: boolean;
    setupStarted?: boolean;
  }

  export interface DualBackendOptions {
    /** Supported backends (order ignored). Default: both. */
    backends?: TerminalBackend[];
    /** Optional preferred backend when `preRunOffer` is enabled. */
    preferred?: TerminalBackend;
    /** File extension (e.g. `'.py'`, `'.kt'`, `'.rs'`) used for session-only terminal overrides. */
    fileExtension?: string;
    /**
     * When true and `preferred !== current` on a dual-capable language,
     * show a soft "Use preferred / Continue on current" dialog before running.
     */
    preRunOffer?: boolean;
    /** Legacy remembered backend (honored only when no session extension override exists). */
    remembered?: TerminalBackend | null;
    /** Whether confirmation modals are allowed. Default: true. */
    confirm?: boolean;
    title?: string;
    softMessage?: string;
    hardMessage?: string;
  }

  export interface DualResolveResult {
    backend: TerminalBackend;
    cancelled?: boolean;
    stayedOnCurrent?: boolean;
    switched?: boolean;
    /** True when backend came from an active in-memory session override. */
    fromSessionOverride?: boolean;
    /** True when the alternate terminal was selected for this run without changing global settings. */
    usedAlternateBackend?: boolean;
  }

  export interface FallbackErrorOptions {
    currentBackend: TerminalBackend;
    fileExtension?: string;
    title?: string;
    errorSummary?: string;
  }

  export interface FallbackErrorResult {
    retry: boolean;
    backend: TerminalBackend;
    savedForSession?: boolean;
  }

  export interface RunOnBackendOptions extends SwitchOptions {
    cwd?: string;
    onData?: (data: string) => void;
    backends?: TerminalBackend[];
    fileExtension?: string;
    preRunOffer?: boolean;
  }

  /**
   * Dual terminal backend resolution (Android native Termux vs. Linux Alpine proot).
   */
  export namespace terminalSwitch {
    export function requestBackend(options?: SwitchOptions): Promise<SwitchResult>;
    export function resolveBackend(options?: DualBackendOptions): Promise<DualResolveResult>;
    export function offerFallbackOnError(options: FallbackErrorOptions): Promise<FallbackErrorResult>;
    export function getSessionOverride(ext?: string): TerminalBackend | null;
    export function setSessionOverride(ext: string, backend: TerminalBackend): void;
    export function clearSessionOverride(ext: string): boolean;
    export function clearSessionOverrides(): void;
    export function listSessionOverrides(): Record<string, TerminalBackend>;
    export function run(
      command: string,
      options?: RunOnBackendOptions,
    ): Promise<{ exitCode: number; backend: TerminalBackend }>;
    export function getDefaultBackend(): TerminalBackend;
  }
}
