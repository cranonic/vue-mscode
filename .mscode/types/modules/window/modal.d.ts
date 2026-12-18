// types/modules/window/modal.d.ts

declare module '@mscode/api' {
  /**
   * Optional checkbox configuration rendered inside a modal dialog.
   */
  export interface ModalCheckboxOption {
    /** Checkbox label rendered inside the dialog body. */
    label: string;
    /** Whether the checkbox starts checked. Defaults to `false`. */
    defaultChecked?: boolean;
  }

  /**
   * Options blueprint required to spin up a global workflow message prompt.
   */
  export interface ModalOptions {
    /** Title header text shown on the confirmation window framework. */
    title: string;

    /** Contextual body content or descriptive message context. */
    message: string;

    /** Optional icon descriptor from the core glyph registry. */
    iconName?: string;

    /**
     * Action triggers rendered dynamically inside the dialog action frame.
     * @example ['Yes', 'No', 'Cancel']
     */
    buttons?: string[];

    /** Optional checkbox displayed below the message body. */
    checkbox?: ModalCheckboxOption;
  }

  /**
   * Presentation style for a custom sandboxed modal.
   * - `'auto'` — Restores the user's last toggled mode (floating modal by default).
   * - `'modal'` — Centered floating modal dialog (toggleable to full-screen by the user).
   * - `'page'` — Full-screen page presentation (toggleable back to floating modal by the user).
   */
  export type CustomModalPresentation = 'auto' | 'modal' | 'page';

  /**
   * Preferred dialog footprint when presented as a floating modal.
   */
  export type CustomModalSize = 'auto' | 'large' | 'fullscreen';

  /**
   * Reason reported when a custom modal closes.
   */
  export type CustomModalCloseReason = 'user' | 'api' | 'back' | 'extension-disposed';

  /**
   * Optional action button rendered in the custom modal footer bar.
   */
  export interface CustomModalFooterAction {
    /** Unique identifier returned to `onDidClickFooterAction`. */
    id: string;
    /** Visible button label. */
    label: string;
    /** Optional icon name from the Mono Studio icon set. */
    iconName?: string;
    /** Visual button emphasis. */
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | string;
  }

  /**
   * Configuration for `window.showCustomModal()`.
   *
   * Requires `"ui.customModal"` in `manifest.json` `permissions`.
   * Provide either a local loopback `url` (`http://127.0.0.1:<port>/...` or `http://localhost:<port>/...`)
   * or static `html` rendered in a sandboxed `srcdoc` iframe.
   */
  export interface CustomModalOptions {
    /** Optional stable modal ID. Re-opening with the same ID replaces the existing modal. */
    id?: string;
    /** Non-empty user-visible modal header title. */
    title: string;
    /** Optional icon descriptor shown next to the modal title. */
    iconName?: string;
    /** Presentation mode (`'auto' | 'modal' | 'page'`). Defaults to `'auto'`. */
    presentation?: CustomModalPresentation;
    /** Dialog size when shown as a floating modal. Defaults to `'auto'`. */
    size?: CustomModalSize;
    /**
     * Local loopback HTTP URL (`http://127.0.0.1:<port>/...` or `http://localhost:<port>/...`).
     * External hosts, non-HTTP protocols, and embedded credentials are rejected.
     */
    url?: string;
    /** Static HTML content rendered inside a sandboxed `srcdoc` iframe (used when `url` is omitted). */
    html?: string;
    /** Whether clicking outside the modal closes it. Defaults to `false`. */
    closeOnBackdrop?: boolean;
    /** Whether pressing Escape closes the modal. Defaults to `true`. */
    closeOnEscape?: boolean;
    /** Optional footer action buttons forwarded via `onDidClickFooterAction`. */
    footerActions?: CustomModalFooterAction[];
    /** Keep the modal DOM mounted while hidden. */
    keepMounted?: boolean;
  }

  /**
   * Live controller returned by `window.showCustomModal()`.
   */
  export interface CustomModalHandle {
    /** Unique modal identifier. */
    readonly id: string;
    /** Updates the modal title, loopback URL, HTML, presentation, or footer actions live. */
    update(patch: Partial<CustomModalOptions>): void;
    /** Sends a structured message to the sandboxed modal iframe via `postMessage`. */
    postMessage(data: unknown): void;
    /** Subscribes to verified messages sent from the modal iframe to the extension. */
    onDidReceiveMessage(listener: (data: unknown) => void): Disposable;
    /** Subscribes to clicks on buttons configured in `footerActions`. */
    onDidClickFooterAction(listener: (actionId: string) => void): Disposable;
    /** Subscribes to modal closure events (`'user' | 'api' | 'back' | 'extension-disposed'`). */
    onDidClose(listener: (event: { reason: CustomModalCloseReason }) => void): Disposable;
    /** Programmatically closes the modal (fires `onDidClose` with reason `'api'`). */
    close(): void;
  }

  export namespace window {
    /**
     * Displays a modal dialog and returns a promise that resolves when the user interacts with it.
     *
     * @param options Configuration for the modal (title, message, buttons, optional checkbox, etc.).
     * @returns A promise resolving to the string value of the clicked button or `null` if dismissed.
     *
     * @example
     * const response = await window.showModalDialog({
     *   title: "Delete File",
     *   message: "Are you sure you want to permanently delete this file?",
     *   iconName: "warning",
     *   buttons: ["Delete", "Cancel"]
     * });
     *
     * if (response === "Delete") {
     *   // Execute delete logic
     * }
     */
    export function showModalDialog(options: ModalOptions): Promise<string | null>;

    /**
     * Displays a custom sandboxed modal hosting a local loopback HTTP URL or static HTML page.
     *
     * Requires `"permissions": ["ui.customModal"]` in `manifest.json`.
     * At most 1 modal per extension (re-opening replaces the previous one) and 3 total are allowed.
     *
     * @param options Modal title, loopback `url` or `html`, presentation, and optional footer actions.
     * @returns A live `CustomModalHandle` for updating, messaging, and closing the modal.
     *
     * @example
     * const modal = window.showCustomModal({
     *   id: 'my-ext:preview',
     *   title: 'Live Preview',
     *   url: 'http://127.0.0.1:41234/?t=session-token',
     *   presentation: 'auto',
     * });
     * modal.onDidReceiveMessage((msg) => console.log('From iframe:', msg));
     * modal.onDidClose(({ reason }) => console.log('Closed:', reason));
     */
    export function showCustomModal(options: CustomModalOptions): CustomModalHandle;
  }
}