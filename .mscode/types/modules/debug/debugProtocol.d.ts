// types/modules/debug/debugProtocol.d.ts

declare module '@mscode/api' {
  export interface DebugProtocolMessage {
    seq: number;
    type: 'request' | 'response' | 'event' | string;
  }

  export interface DebugProtocolRequest extends DebugProtocolMessage {
    type: 'request';
    command: string;
    arguments?: Record<string, unknown>;
  }

  export interface DebugProtocolResponse extends DebugProtocolMessage {
    type: 'response';
    request_seq: number;
    success: boolean;
    command: string;
    message?: string;
    body?: Record<string, unknown>;
  }

  export interface DebugProtocolEvent extends DebugProtocolMessage {
    type: 'event';
    event: string;
    body?: Record<string, unknown>;
  }

  export interface DebugAdapter {
    onDidSendMessage(listener: (message: DebugProtocolMessage) => void): Disposable;
    handleMessage(message: DebugProtocolMessage): void;
    dispose(): void;
  }
}
