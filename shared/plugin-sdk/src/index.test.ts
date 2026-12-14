import { describe, it, expect, vi, afterEach } from "vitest";
import {
  mountRfmPlugin,
  RFM_PLUGIN_PROTOCOL,
  type RfmRenderPayload,
} from "./index";

describe("@rfm-plugins/sdk", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends ready handshake, dispatches render payload, and syncs theme changes", async () => {
    const postSpy = vi.spyOn(window.parent, "postMessage").mockImplementation(() => {});
    const onRender = vi.fn();
    const onThemeChange = vi.fn();

    const unmount = mountRfmPlugin({ onRender, onThemeChange });

    expect(postSpy).toHaveBeenCalledWith(
      { protocol: RFM_PLUGIN_PROTOCOL, type: "ready" },
      "*"
    );

    const payload: RfmRenderPayload = {
      protocol: RFM_PLUGIN_PROTOCOL,
      type: "render",
      sessionId: "sess-1",
      file: {
        name: "sample.docx",
        extension: "docx",
        size: 16,
        modifiedMs: 1_700_000_000_000,
      },
      buffer: new Uint8Array([1, 2, 3, 4]).buffer,
      theme: "light",
      language: "zh-TW",
    };

    window.dispatchEvent(
      new MessageEvent("message", {
        source: window.parent,
        data: payload,
      })
    );

    expect(onRender).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.theme).toBe("light");

    const [, hostBridge] = onRender.mock.calls[0];
    hostBridge.notify("Copied");
    hostBridge.openExternal();
    expect(postSpy).toHaveBeenCalledWith(
      { protocol: RFM_PLUGIN_PROTOCOL, type: "notify", message: "Copied" },
      "*"
    );
    expect(postSpy).toHaveBeenCalledWith(
      { protocol: RFM_PLUGIN_PROTOCOL, type: "open-external" },
      "*"
    );

    window.dispatchEvent(
      new MessageEvent("message", {
        source: window.parent,
        data: {
          protocol: RFM_PLUGIN_PROTOCOL,
          type: "theme-change",
          theme: "dark",
          language: "en",
        },
      })
    );

    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(onThemeChange).toHaveBeenCalledWith("dark", "en");

    unmount();
  });
});
