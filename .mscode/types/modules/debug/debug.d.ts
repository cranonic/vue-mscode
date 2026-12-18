// types/modules/debug/debug.d.ts

declare module '@mscode/api' {
  export interface DebugConfiguration {
    type: string;
    name: string;
    request: 'launch' | 'attach' | string;
    preLaunchTask?: string;
    postDebugTask?: string;
    [key: string]: unknown;
  }

  export interface DebugSession {
    readonly id: string;
    readonly type: string;
    readonly name: string;
    readonly workspaceFolder?: string;
    readonly configuration: DebugConfiguration;
    readonly parentSession?: DebugSession;
    customRequest(command: string, args?: Record<string, unknown>): Promise<unknown>;
    getDebugProtocolBreakpoint(breakpoint: Breakpoint): Promise<unknown>;
  }

  export interface DebugSessionCustomEvent {
    readonly session: DebugSession;
    readonly event: string;
    readonly body: unknown;
  }

  export interface DebugAdapterExecutableOptions {
    cwd?: string;
    env?: Record<string, string>;
    execType?: 'native' | 'proot' | 'alpine';
  }

  export class DebugAdapterExecutable {
    readonly command: string;
    readonly args: string[];
    readonly options?: DebugAdapterExecutableOptions;
    constructor(command: string, args?: string[], options?: DebugAdapterExecutableOptions);
  }

  export class DebugAdapterServer {
    readonly port: number;
    readonly host?: string;
    constructor(port: number, host?: string);
  }

  export class DebugAdapterInlineImplementation {
    readonly implementation: DebugAdapter;
    constructor(implementation: DebugAdapter);
  }

  export type DebugAdapterDescriptor =
    | DebugAdapterExecutable
    | DebugAdapterServer
    | DebugAdapterInlineImplementation;

  export interface DebugAdapterDescriptorFactory {
    createDebugAdapterDescriptor(
      session: DebugSession,
      executable?: DebugAdapterExecutable,
    ): DebugAdapterDescriptor | null | undefined | Promise<DebugAdapterDescriptor | null | undefined>;
  }

  export interface DebugConfigurationProvider {
    provideDebugConfigurations?(
      folder: string | undefined,
    ): DebugConfiguration[] | null | undefined | Promise<DebugConfiguration[] | null | undefined>;
    resolveDebugConfiguration?(
      folder: string | undefined,
      debugConfiguration: DebugConfiguration,
    ): DebugConfiguration | null | undefined | Promise<DebugConfiguration | null | undefined>;
    resolveDebugConfigurationWithSubstitutedVariables?(
      folder: string | undefined,
      debugConfiguration: DebugConfiguration,
    ): DebugConfiguration | null | undefined | Promise<DebugConfiguration | null | undefined>;
  }

  export interface DebugAdapterTracker {
    onWillStartSession?(): void;
    onWillReceiveMessage?(message: unknown): void;
    onDidSendMessage?(message: unknown): void;
    onWillStopSession?(): void;
    onError?(error: Error): void;
    onExit?(code: number | undefined, signal: string | undefined): void;
  }

  export interface DebugAdapterTrackerFactory {
    createDebugAdapterTracker(
      session: DebugSession,
    ): DebugAdapterTracker | null | undefined | Promise<DebugAdapterTracker | null | undefined>;
  }

  export interface Breakpoint {
    readonly id: string;
    readonly enabled: boolean;
    readonly condition?: string;
    readonly hitCondition?: string;
    readonly logMessage?: string;
  }

  export class SourceBreakpoint implements Breakpoint {
    readonly id: string;
    readonly enabled: boolean;
    readonly condition?: string;
    readonly hitCondition?: string;
    readonly logMessage?: string;
    readonly location: { uri: string; line: number; column?: number };
    constructor(
      location: { uri: string; line: number; column?: number },
      enabled?: boolean,
      condition?: string,
      hitCondition?: string,
      logMessage?: string,
    );
  }

  export class FunctionBreakpoint implements Breakpoint {
    readonly id: string;
    readonly enabled: boolean;
    readonly condition?: string;
    readonly hitCondition?: string;
    readonly logMessage?: string;
    readonly functionName: string;
    constructor(
      functionName: string,
      enabled?: boolean,
      condition?: string,
      hitCondition?: string,
      logMessage?: string,
    );
  }

  export interface BreakpointsChangeEvent {
    readonly added: readonly Breakpoint[];
    readonly removed: readonly Breakpoint[];
    readonly changed: readonly Breakpoint[];
  }

  export interface DebugConsole {
    append(value: string): void;
    appendLine(value: string): void;
  }

  export interface DebugStackFrame {
    readonly session: DebugSession;
    readonly threadId: number;
    readonly frameId: number;
  }

  export interface DebugThread {
    readonly session: DebugSession;
    readonly threadId: number;
  }

  /**
   * Debug Adapter Protocol (DAP) extension API.
   * Requires `"debug"` in `manifest.json` -> `permissions`.
   */
  export namespace debug {
    export const activeDebugSession: DebugSession | undefined;
    export const activeDebugConsole: DebugConsole;
    export const activeStackItem: DebugStackFrame | DebugThread | undefined;
    export const breakpoints: readonly Breakpoint[];

    export function onDidChangeActiveDebugSession(
      listener: (session: DebugSession | undefined) => void,
    ): Disposable;
    export function onDidStartDebugSession(listener: (session: DebugSession) => void): Disposable;
    export function onDidTerminateDebugSession(
      listener: (session: DebugSession) => void,
    ): Disposable;
    export function onDidReceiveDebugSessionCustomEvent(
      listener: (event: DebugSessionCustomEvent) => void,
    ): Disposable;
    export function onDidChangeBreakpoints(
      listener: (event: BreakpointsChangeEvent) => void,
    ): Disposable;
    export function onDidChangeActiveStackItem(
      listener: (item: DebugStackFrame | DebugThread | undefined) => void,
    ): Disposable;

    export function registerDebugConfigurationProvider(
      debugType: string,
      provider: DebugConfigurationProvider,
    ): Disposable;
    export function registerDebugAdapterDescriptorFactory(
      debugType: string,
      factory: DebugAdapterDescriptorFactory,
    ): Disposable;
    export function registerDebugAdapterTrackerFactory(
      debugType: string,
      factory: DebugAdapterTrackerFactory,
    ): Disposable;

    export function startDebugging(
      folder: string | undefined,
      nameOrConfiguration: string | DebugConfiguration,
      parentSessionOrOptions?: DebugSession | { parentSession?: DebugSession; noDebug?: boolean },
    ): Promise<boolean>;
    export function stopDebugging(session?: DebugSession): Promise<void>;
    export function addBreakpoints(breakpoints: readonly Breakpoint[]): void;
    export function removeBreakpoints(breakpoints: readonly Breakpoint[]): void;
    export function asDebugSourceUri(source: { path?: string; sourceReference?: number; name?: string }, session?: DebugSession): string;
  }
}
