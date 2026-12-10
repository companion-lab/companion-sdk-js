// @companion/plugin — authoring SDK for companion-tauri plugin frontends.
//
// A plugin bundle exports `activate(ctx)` (or uses definePlugin below). The
// host imports the bundle as a module, calls activate with a scoped
// PluginContext, and the registrations stream into the app's contribution
// registry.
//
// ```tsx
// import { definePlugin } from "@companion/plugin";
// import { useState } from "react"; // aliased to the host's React at build time
//
// export default definePlugin((ctx) => {
//   ctx.settings.registerTab({
//     id: "notes",
//     label: "Notes",
//     group: "Plugins",
//     desc: "My plugin tab",
//     component: NotesTab,
//   });
//   ctx.tools.register({
//     name: "save_note",
//     description: "Save a note for the user",
//     inputSchema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
//     execute: async (args) => {
//       await ctx.backend.call("notes.add", args);
//       return "saved";
//     },
//   });
// });
// ```

/** Read/write settings-page state (settings window only). */
export function useSettingsState() {
  const host = globalThis.__companion_host__;
  if (!host || !host.settings || !host.settings.useSettingsState) {
    throw new Error(
      "useSettingsState is only available inside the settings window",
    );
  }
  return host.settings.useSettingsState();
}

/** Wrap an activation function; also usable as the default export shape. */
export function definePlugin(
  activate: (ctx: PluginContext) => void | Promise<void>,
): { activate: (ctx: PluginContext) => void | Promise<void> } {
  return { activate };
}

// ---------------------------------------------------------------------------
// Context types (mirror of the host's src/plugins/types.ts)
// ---------------------------------------------------------------------------

import type { ComponentType, ReactNode } from "react";

export type SettingsTabContribution = {
  id: string;
  label: string;
  group: string;
  desc: string;
  icon?: (props: { className?: string }) => ReactNode;
  order?: number;
  component?: ComponentType;
};

export type SectionContribution = {
  id: string;
  tabId: string;
  slot: "top" | "bottom";
  order?: number;
  component: ComponentType;
};

/** `main.backdrop` widgets render behind the core interaction canvas:
 *  non-interactive pixel layers (the avatar engine's WebGL canvas). */
export type MainSlot = "main.backdrop" | "main.top" | "main.bottom" | "main.overlay";

export type WidgetContribution = {
  slot: MainSlot;
  order?: number;
  component: ComponentType;
};

export type WidgetTargetId = "chatPanel" | "alarmBanner" | "errorOverlay";

export type ContextMenuItemContribution = {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  order?: number;
  onSelect: () => void;
};

export type ToolContribution = {
  name: string;
  description: string;
  inputSchema?: Record<string, unknown>;
  execute: (args: unknown, signal?: AbortSignal) => Promise<string> | string;
};

/** Instruction text a plugin contributes to the chat system prompt. */
export type SystemPromptContribution = {
  /** Stable id within the plugin — re-registering replaces the fragment. */
  id: string;
  text: string;
  /** Sort weight among all plugin fragments (lower comes earlier). */
  order?: number;
};

/** Structured-reply contract a plugin contributes to the chat loop. The chat
 *  plugin merges `prompt` into its system message, offers the schema as the
 *  reply carrier (forced function tool / structured output), and forwards
 *  every parsed reply to `apply`. The contributing plugin owns what the
 *  fields mean (e.g. the avatar engine owning emotion/motion). */
export type ReplyContribution = {
  /** Stable id within the plugin — re-registering replaces. */
  id: string;
  /** System-prompt fragment describing the fields and how to choose them. */
  prompt: string;
  /** JSON Schema of the reply object. Must allow `{ text: string }`; every
   *  other top-level property becomes an inline `<<name:value>>` tag kind. */
  schema: Record<string, unknown>;
  /** Function-tool name providers force on the final turn.
   *  Defaults to "avatar_response". */
  toolName?: string;
  /** Receives each parsed reply (the `text` field plus every extra field).
   *  May fire mid-stream as inline tags resolve; the final call carries the
   *  complete object. */
  apply: (reply: Record<string, unknown>) => void;
};

// ---------------------------------------------------------------------------
// Avatar & service surfaces (host ABI-2 capabilities)
// ---------------------------------------------------------------------------

export type MotionDef = {
  name: string;
  pose: unknown;
  duration: number;
  hipsPos?: unknown;
  version?: number;
  description?: string;
};

export type EmotionDef = {
  name: string;
  preset: string;
  resetMs: number;
};

export type AvatarCapabilities = {
  emotions: string[];
  motions: string[];
};

export type AvatarSurface = {
  setEmotion: (name: string) => void;
  triggerMotion: (name: string) => void;
  setViseme: (name: string, weight?: number) => void;
  registerMotion: (def: MotionDef) => void;
  registerEmotion: (def: EmotionDef) => void;
  loadModel: (source: { id?: string; base64?: string }) => Promise<void>;
  loadVrmaBase64: (
    data: string,
    name: string,
  ) => Promise<{
    name: string;
    duration: number;
    pose: unknown;
    hipsPos?: unknown;
    version: number;
    expressions: Array<{ preset: string }>;
  }>;
  reloadLibrary: (
    motions: Array<{
      name: string;
      pose: unknown;
      duration: number;
      hipsPos?: unknown;
      version?: number;
      description?: string;
    }>,
    emotions: Array<{ name: string; preset: string; resetMs: number }>,
  ) => void;
  describeCapabilities: () => AvatarCapabilities;
  /**
   * Install the live avatar handlers (the engine side of the bus). The
   * provider is whatever plugin owns the avatar runtime (currently the vrm
   * plugin); last install wins, missing entries stay no-ops, and calls made
   * before any install are queued and replayed on install.
   */
  provide: (handlers: AvatarEngineHandlers) => void;
};

/** Handler set the avatar engine provider installs via `avatar.provide`. */
export type AvatarEngineHandlers = {
  setEmotion?: (name: string) => void;
  triggerMotion?: (name: string) => void;
  setViseme?: (name: string, weight?: number) => void;
  registerMotion?: (def: MotionDef) => void;
  registerEmotion?: (def: EmotionDef) => void;
  loadModel?: (source: { id?: string; base64?: string }) => Promise<void>;
  loadVrmaBase64?: (
    data: string,
    name: string,
  ) => Promise<{
    name: string;
    duration: number;
    pose: unknown;
    hipsPos?: unknown;
    version: number;
    expressions: Array<{ preset: string }>;
  }>;
  reloadLibrary?: (
    motions: Array<{
      name: string;
      pose: unknown;
      duration: number;
      hipsPos?: unknown;
      version?: number;
      description?: string;
    }>,
    emotions: Array<{ name: string; preset: string; resetMs: number }>,
  ) => void;
  describeCapabilities?: () => AvatarCapabilities;
  pixelAlphaAt?: (cssX: number, cssY: number) => number | null;
  /** Carry reaction while the window is dragged: normalized lean target
   *  (+x = screen right, +y = screen down), or null on release (settle back).
   *  Streamed per window-move event; the engine smooths per frame. */
  setCarry?: (lean: { x: number; y: number } | null) => void;
};

export type TtsStream = {
  push: (token: string) => void;
  flush: () => void;
  stop: () => void;
};

export type TtsSettingsLike = Record<string, unknown> & {
  volume?: number;
  ttsProvider?: string;
};

export type TtsProvider = {
  id: string;
  speak: (
    text: string,
    settings: TtsSettingsLike,
    onViseme: (name: string, weight?: number) => void,
    onEnd: () => void,
    opts?: { noFallback?: boolean },
  ) => Promise<void>;
  speakLoop: (
    text: string,
    settings: TtsSettingsLike,
    onViseme: (name: string, weight?: number) => void,
    onEnd: () => void,
  ) => Promise<void>;
  createStream: (
    settings: TtsSettingsLike,
    onViseme: (name: string, weight?: number) => void,
    onAllDone: () => void,
    onSpeakingChange?: (speaking: boolean) => void,
  ) => TtsStream;
  /** Rewrite voice-emotion tags written in a mis-bracketed form into this
   *  engine's canonical syntax (e.g. the sakura voice turning a model's
   *  "<<sad1>>" or "[sad1]" into "【sad1】"). Optional — engines whose tag
   *  syntax needs no normalization may omit it; callers must check before
   *  use. Chat runs it on the final reply text before display/storage; the
   *  provider is expected to apply the same rewrite to its own speak paths. */
  normalizeVoiceTags?: (text: string) => string;
  stop: () => void;
  setVolume: (v: number) => void;
};

export type SttEngineKind = "local" | "cloud";

export type SttEngine = {
  start: () => Promise<void>;
  stop: () => Promise<unknown>;
  setBargeInListener: (fn: ((energy: number) => void) | null) => void;
  discardPending: () => void;
  shouldSend: (text: string) => boolean;
};

/** Raw microphone capture for speech-to-speech engines (e.g. Gemini Live):
 *  mono float samples in [-1, 1] at the reported sample rate. */
export type RawCapture = {
  start: () => Promise<void>;
  /** Next queued chunk; empty samples when nothing new arrived. */
  take: () => Promise<{ samples: number[]; sample_rate: number }>;
  stop: () => Promise<void>;
};

export type SttProvider = {
  id: string;
  createEngine: (
    kind: SttEngineKind,
    onLiveText: (text: string) => void,
    onSpeechEnd: (text: string) => void,
    onError?: (err: string) => void,
  ) => SttEngine;
  setSuppress: (suppress: boolean) => void | Promise<void>;
  micEnergy: () => Promise<number>;
  /** Optional (host feature): raw mic PCM capture for speech-to-speech
   *  engines. Probe before use on older STT plugins. */
  createRawCapture?: () => RawCapture | null;
};

export type ServicesSurface = {
  /** Publish the TTS provider. Registering null hands a previously taken
   *  slot back to the provider underneath (takeover stack). */
  registerTts: (provider: TtsProvider | null) => void;
  registerStt: (provider: SttProvider) => void;
  tts: () => TtsProvider;
  stt: () => SttProvider | null;
  /** Subscribe to provider registrations/removals (takeover stack changes
   *  included). Returns the unsubscribe function. */
  onProvidersChanged: (listener: () => void) => () => void;
};

// ---------------------------------------------------------------------------
// Plugin-to-plugin capabilities (host feature — probe on older hosts)
// ---------------------------------------------------------------------------

/** Method set of a published capability. */
export type CapabilityMethods = Record<string, (payload?: unknown) => Promise<unknown>>;

/** A named capability a plugin publishes for other plugins to consume
 *  (e.g. a vision plugin's `vision.capture`). Generic: consumers decide the
 *  method shapes they expect and cast accordingly. */
export type CapabilityProvider = {
  /** Human-readable summary shown by discovery surfaces. */
  description?: string;
  methods: CapabilityMethods;
};

/**
 * Plugin-to-plugin capability registry access (requires the
 * `"capabilities"` manifest permission — methods throw without it). Publish
 * named providers others can call, discover what is available, and consume
 * other plugins' capabilities. Names are namespaced by the owning plugin id
 * (`"<pluginId>.<name>"`, enforced) so a plugin cannot spoof another's
 * capability; consumers should still treat results as coming from another
 * plugin.
 */
export type CapabilitiesSurface = {
  /** Publish a capability under `"<pluginId>.<name>"` (prefix enforced).
   *  Registering null unregisters. */
  provide: (name: string, provider: CapabilityProvider | null) => void;
  /** The live provider registered under `name`, or null when absent. */
  consume: <M extends CapabilityMethods = CapabilityMethods>(
    name: string,
  ) => { pluginId: string; description?: string; methods: M } | null;
  /** Every currently registered capability, with its owning plugin. */
  list: () => Array<{ name: string; pluginId: string; description?: string }>;
  /** Subscribe to registrations/removals. Returns the unsubscribe function. */
  onChanged: (listener: () => void) => () => void;
  /** Optional (host feature): call a capability method — in-process for a
   *  frontend-published provider, otherwise through the host to a
   *  backend-owned provider (which answers `handle("capability_call", …)`).
   *  Probe with `typeof ctx.capabilities?.callCapability === "function"` on
   *  hosts older than this feature. */
  callCapability?: <T = unknown>(name: string, method: string, payload?: unknown) => Promise<T>;
  /** Optional (host feature): backend-published capabilities (the host
   *  registry), as `{name, pluginId}` pairs. */
  listRemote?: () => Promise<Array<{ name: string; pluginId: string }>>;
};

export type SecretsSurface = {
  set: (name: string, value: string) => Promise<void>;
  get: (name: string) => Promise<string | null>;
  remove: (name: string) => Promise<void>;
};

// ---------------------------------------------------------------------------
// Window surface (requires the "window" manifest permission)
// ---------------------------------------------------------------------------

/** Position or size in logical (CSS) pixels. */
export type LogicalPoint = { x: number; y: number };
export type LogicalSizeLike = { width: number; height: number };

/** Corner snap presets; `center` centers on the current monitor's work area. */
export type WindowAnchor =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "center";

/**
 * Control of the companion (main) window. Every method routes to the main
 * window even when called from the settings window. Changes are
 * runtime-only: the user's General-tab preferences win at the next startup.
 * Requires the `"window"` permission in manifest.json — without it every
 * method throws.
 */
export type WindowSurface = {
  /** Logical size of the companion window. */
  getSize: () => Promise<LogicalSizeLike>;
  /** Resize the companion window (logical px; clamped by its min size). */
  setSize: (size: LogicalSizeLike) => Promise<void>;
  /** Logical top-left of the companion window (global coordinates). */
  getPosition: () => Promise<LogicalPoint>;
  /** Move the companion window: absolute logical coordinates or a preset
   *  anchor on the current monitor's work area. */
  setPosition: (pos: LogicalPoint | WindowAnchor) => Promise<void>;
  /** Keep the companion above other windows. */
  setAlwaysOnTop: (on: boolean) => Promise<void>;
  /** Temporarily toggle cursor pass-through over transparent pixels
   *  (runtime-only). */
  setClickThrough: (on: boolean) => void;
  /** Observe the companion window moving (logical px). */
  onMoved: (cb: (pos: LogicalPoint) => void) => () => void;
  /** Observe the companion window resizing (logical px). */
  onResized: (cb: (size: LogicalSizeLike) => void) => () => void;
};

export interface PluginContext {
  readonly id: string;
  readonly log: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
  readonly settings: {
    registerTab: (tab: SettingsTabContribution) => void;
    overrideTab: (id: string, component: ComponentType) => void;
    registerSection: (section: SectionContribution) => void;
    replaceSection: (id: string, component: ComponentType) => void;
  };
  readonly main: {
    registerWidget: (widget: WidgetContribution) => void;
    overrideWidget: (targetId: WidgetTargetId, component: ComponentType) => void;
    registerContextMenuItem: (item: ContextMenuItemContribution) => void;
    /** Optional (added 0.5.0): persist the host ui-prefs blob, apply it to
     *  this context immediately (no event-echo wait), and broadcast
     *  "ui-prefs-changed" so other windows/tabs follow. Probe with
     *  `typeof ctx.main.setUiPrefs === "function"` on older hosts. */
    setUiPrefs?: (next: {
      hideChat?: boolean;
      micShortcut?: string;
      bargeIn?: boolean;
    }) => void;
  };
  readonly tools: {
    register: (tool: ToolContribution) => void;
  };
  /** Contribute instruction text to the chat system prompt (live across turns
   *  while the plugin is enabled). */
  readonly systemPrompt: {
    register: (fragment: SystemPromptContribution) => void;
  };
  /** Contribute a structured-reply contract to the chat loop (live while the
   *  plugin is enabled; the last registration wins). */
  readonly reply: {
    register: (contribution: ReplyContribution) => void;
  };
  readonly backend: {
    call: <T = unknown>(method: string, payload?: unknown) => Promise<T>;
  };
  readonly events: {
    on: (event: string, cb: (payload: unknown) => void) => () => void;
    emit: (event: string, payload?: unknown) => void;
  };
  readonly storage: {
    get: <T = unknown>(key: string) => Promise<T | null>;
    set: (key: string, value: unknown) => Promise<void>;
    remove: (key: string) => Promise<void>;
  };
  /** Control of the companion window (position, size, behavior). Gated by
   *  the `"window"` manifest permission — methods throw without it. */
  readonly window: WindowSurface;
  /** Live avatar control (no-op outside the main window). */
  readonly avatar: AvatarSurface;
  /** Publish/consume capability providers (TTS, STT). */
  readonly services: ServicesSurface;
  /** Optional (host feature): plugin-to-plugin capability registry. Probe
   *  with `ctx.capabilities` before use on hosts older than the
   *  `"capabilities"` permission. */
  readonly capabilities?: CapabilitiesSurface;
  /** OS keychain scoped to this plugin. */
  readonly secrets: SecretsSurface;
  /** Shared UI kit of the host app (Button, FormField, SectionCard, …). */
  readonly ui: Record<string, any>;
}

// Module augmentation so `globalThis.__companion_host__` is typed.
declare global {
  // eslint-disable-next-line no-var
  var __companion_host__:
    | {
        React: unknown;
        ReactDOMClient: unknown;
        settings?: { useSettingsState?: () => any };
        ui: Record<string, unknown>;
        /** Frontend tool registry (host bundle only): qualified
         * `{pluginId}__{name}` → the registered contribution. */
        tools?: {
          get?: () => Map<string, ToolContribution>;
        };
        systemPrompts?: {
          get?: () => string[];
        };
      }
    | undefined;
}
