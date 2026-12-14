export const RFM_PLUGIN_PROTOCOL = "rfm-plugin/v1" as const;

export type RfmTheme = "dark" | "light";
export type RfmLanguage = "en" | "zh-TW";

export interface RfmPluginFileMeta {
  name: string;
  extension: string;
  size: number;
  modifiedMs: number;
}

export interface RfmRenderPayload {
  protocol: typeof RFM_PLUGIN_PROTOCOL;
  type: "render";
  sessionId: string;
  file: RfmPluginFileMeta;
  buffer: ArrayBuffer;
  theme: RfmTheme;
  language: RfmLanguage;
}

export interface RfmThemeChangePayload {
  protocol: typeof RFM_PLUGIN_PROTOCOL;
  type: "theme-change";
  theme: RfmTheme;
  language: RfmLanguage;
}

export type RfmHostMessage = RfmRenderPayload | RfmThemeChangePayload;

export interface RfmPluginHostBridge {
  notify: (message: string) => void;
  openExternal: () => void;
  reportError: (message: string, sessionId?: string) => void;
}

export interface RfmPluginCallbacks {
  onRender: (
    payload: RfmRenderPayload,
    host: RfmPluginHostBridge
  ) => void | Promise<void>;
  onThemeChange?: (theme: RfmTheme, language: RfmLanguage) => void;
}

export function applyDocumentTheme(theme: RfmTheme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  if (theme === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
  }
}

export function mountRfmPlugin(callbacks: RfmPluginCallbacks): () => void {
  let latestSessionId = "";

  const postToHost = (payload: Record<string, unknown>) => {
    window.parent?.postMessage(
      {
        protocol: RFM_PLUGIN_PROTOCOL,
        ...payload,
      },
      "*"
    );
  };

  const hostBridge: RfmPluginHostBridge = {
    notify(message: string) {
      postToHost({ type: "notify", message });
    },
    openExternal() {
      postToHost({ type: "open-external" });
    },
    reportError(message: string, sessionId?: string) {
      postToHost({
        type: "error",
        sessionId: sessionId ?? latestSessionId,
        message,
      });
    },
  };

  const handleMessage = (event: MessageEvent) => {
    if (event.source !== window.parent) {
      return;
    }
    const data = event.data as Partial<RfmHostMessage> | null;
    if (!data || data.protocol !== RFM_PLUGIN_PROTOCOL) {
      return;
    }

    if (data.type === "render" && data.buffer instanceof ArrayBuffer && data.file) {
      const renderPayload = data as RfmRenderPayload;
      latestSessionId = renderPayload.sessionId;
      applyDocumentTheme(renderPayload.theme);
      Promise.resolve(callbacks.onRender(renderPayload, hostBridge)).catch((err) => {
        if (latestSessionId === renderPayload.sessionId) {
          hostBridge.reportError(
            err instanceof Error ? err.message : String(err),
            renderPayload.sessionId
          );
        }
      });
      return;
    }

    if (data.type === "theme-change" && data.theme && data.language) {
      applyDocumentTheme(data.theme);
      callbacks.onThemeChange?.(data.theme, data.language);
    }
  };

  window.addEventListener("message", handleMessage);
  postToHost({ type: "ready" });

  return () => {
    window.removeEventListener("message", handleMessage);
  };
}
