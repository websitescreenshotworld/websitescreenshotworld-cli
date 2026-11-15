import type { CaptureFileOptions } from "@websitescreenshotworld/sdk";
import { UsageError } from "./io.js";

// The flags every capture command takes. Each command adds the ones that suit its media, so `wsw markdown`
// does not offer a watermark the API would refuse.
export const COMMON_CAPTURE_FLAGS = {
  output: { type: "string", short: "o" },
  json: { type: "boolean" },
  quiet: { type: "boolean", short: "q" },
  help: { type: "boolean", short: "h" },
  timeout: { type: "string" },
  width: { type: "string" },
  height: { type: "string" },
  mobile: { type: "boolean" },
  device: { type: "string" },
  zoom: { type: "string" },
  "allow-ads": { type: "boolean" },
  "allow-pop-ups": { type: "boolean" },
  "press-escape": { type: "boolean" },
  click: { type: "string" },
  country: { type: "string" },
  locale: { type: "string" },
  "time-zone": { type: "string" },
  "user-agent": { type: "string" },
  header: { type: "string", multiple: true },
  cookie: { type: "string", multiple: true },
  "page-timeout": { type: "string" },
} as const;

export const IMAGE_FLAGS = {
  ...COMMON_CAPTURE_FLAGS,
  format: { type: "string", short: "f" },
  "full-page": { type: "boolean" },
  scale: { type: "string" },
  "max-height": { type: "string" },
  hide: { type: "string" },
  hover: { type: "string" },
  element: { type: "string" },
  "scroll-delay": { type: "string" },
  watermark: { type: "string" },
} as const;

export const PDF_FLAGS = {
  ...COMMON_CAPTURE_FLAGS,
  format: { type: "string", short: "f" },
  scale: { type: "string" },
  hide: { type: "string" },
  hover: { type: "string" },
  watermark: { type: "string" },
} as const;

export const VIDEO_FLAGS = {
  ...COMMON_CAPTURE_FLAGS,
  format: { type: "string", short: "f" },
  scale: { type: "string" },
  hide: { type: "string" },
  hover: { type: "string" },
  "scroll-delay": { type: "string" },
} as const;

export const CONTENT_FLAGS = {
  ...COMMON_CAPTURE_FLAGS,
  text: { type: "boolean" },
} as const;

/** The parsed values of any capture command; each command's own flags are a subset. */
export interface CaptureFlagValues {
  output?: string;
  json?: boolean;
  quiet?: boolean;
  timeout?: string;
  width?: string;
  height?: string;
  mobile?: boolean;
  device?: string;
  zoom?: string;
  "allow-ads"?: boolean;
  "allow-pop-ups"?: boolean;
  "press-escape"?: boolean;
  click?: string;
  country?: string;
  locale?: string;
  "time-zone"?: string;
  "user-agent"?: string;
  header?: string[];
  cookie?: string[];
  "page-timeout"?: string;
  format?: string;
  "full-page"?: boolean;
  scale?: string;
  "max-height"?: string;
  hide?: string;
  hover?: string;
  element?: string;
  "scroll-delay"?: string;
  watermark?: string;
  text?: boolean;
}

/**
 * Turns the flags into the SDK's capture options. Only what was given is set, so the API applies its own
 * default to the rest; values are checked by the API, which says what it accepts.
 */
export function captureOptions(
  url: string,
  mediaCategory: string,
  flags: CaptureFlagValues,
): CaptureFileOptions {
  const options: CaptureFileOptions = { url, mediaCategory };

  if (flags.format !== undefined) options.format = flags.format;
  if (flags.text) options.format = "text";

  const width = number(flags, "width");
  const height = number(flags, "height");
  const scale = number(flags, "scale");
  if (width !== undefined || height !== undefined || scale !== undefined) {
    options.viewport = {};
    if (width !== undefined) options.viewport.width = width;
    if (height !== undefined) options.viewport.height = height;
    if (scale !== undefined) options.viewport.deviceScaleFactor = scale;
  }

  if (flags.mobile || flags.device !== undefined)
    options.deviceCategory = "mobile";
  if (flags.device !== undefined) options.emulatedDevice = flags.device;
  if (flags["full-page"]) options.scrollMode = "scroll";

  const zoom = number(flags, "zoom");
  if (zoom !== undefined) options.zoom = zoom;
  const maxHeight = number(flags, "max-height");
  if (maxHeight !== undefined) options.maxHeight = maxHeight;
  const pageTimeout = number(flags, "page-timeout");
  if (pageTimeout !== undefined)
    options.pageTimeoutMs = Math.round(pageTimeout * 1000);
  const scrollDelay = number(flags, "scroll-delay");
  if (scrollDelay !== undefined) options.scrollingDelayMs = scrollDelay;

  if (flags["allow-ads"]) options.blockAds = false;
  if (flags["allow-pop-ups"]) options.blockPopUps = false;
  if (flags["press-escape"]) options.pressEscape = true;

  if (flags.locale !== undefined) options.locale = flags.locale;
  if (flags["time-zone"] !== undefined) options.timeZone = flags["time-zone"];
  if (flags["user-agent"] !== undefined)
    options.userAgent = flags["user-agent"];
  if (flags.country !== undefined) options.proxy = { country: flags.country };

  if (flags.header?.length)
    options.headers = pairs(flags.header, ":", "--header", "Name: value");
  if (flags.cookie?.length)
    options.cookies = pairs(flags.cookie, "=", "--cookie", "name=value");

  if (
    flags.click !== undefined ||
    flags.hide !== undefined ||
    flags.hover !== undefined ||
    flags.element !== undefined
  ) {
    options.selectors = {};
    if (flags.click !== undefined) options.selectors.click = flags.click;
    if (flags.hide !== undefined) options.selectors.hide = flags.hide;
    if (flags.hover !== undefined) options.selectors.hover = flags.hover;
    if (flags.element !== undefined) options.selectors.xpath = flags.element;
  }

  if (flags.watermark !== undefined) {
    if (flags.watermark !== "top" && flags.watermark !== "bottom") {
      throw new UsageError(
        `--watermark takes top or bottom, not "${flags.watermark}".`,
      );
    }
    options.timestampWatermark = { location: flags.watermark };
  }

  return options;
}

/** `--timeout` in seconds, as milliseconds for the client. */
export function timeoutMs(flags: object): number | undefined {
  const seconds = number(flags, "timeout");
  return seconds === undefined ? undefined : Math.round(seconds * 1000);
}

function number(flags: object, name: string): number | undefined {
  const value: unknown = (flags as Record<string, unknown>)[name];
  if (value === undefined) return undefined;
  const parsed =
    typeof value === "string" && value.trim() !== ""
      ? Number(value)
      : Number.NaN;
  if (!Number.isFinite(parsed)) {
    throw new UsageError(
      `--${name} takes a number, not "${typeof value === "string" ? value : JSON.stringify(value)}".`,
    );
  }
  return parsed;
}

function pairs(
  values: string[],
  separator: string,
  flag: string,
  shape: string,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const value of values) {
    const at = value.indexOf(separator);
    const name = at > 0 ? value.slice(0, at).trim() : "";
    if (name === "")
      throw new UsageError(`${flag} takes "${shape}", not "${value}".`);
    result[name] = value.slice(at + 1).trim();
  }
  return result;
}
