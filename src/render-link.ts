import {
  RenderLink,
  type RenderLinkOptions,
} from "@websitescreenshotworld/sdk";
import { UsageError, type Io } from "./io.js";

/** The flags of `wsw render-link`: the screenshot command's page flags, less what a render link cannot carry. */
export const RENDER_LINK_FLAGS = {
  help: { type: "boolean", short: "h" },
  json: { type: "boolean" },
  html: { type: "boolean" },
  "key-prefix": { type: "string" },
  ttl: { type: "string" },
  "thumb-width": { type: "string" },
  format: { type: "string", short: "f" },
  width: { type: "string" },
  height: { type: "string" },
  scale: { type: "string" },
  mobile: { type: "boolean" },
  device: { type: "string" },
  "full-page": { type: "boolean" },
  "max-height": { type: "string" },
  zoom: { type: "string" },
  "allow-ads": { type: "boolean" },
  "allow-pop-ups": { type: "boolean" },
  "press-escape": { type: "boolean" },
  click: { type: "string" },
  hide: { type: "string" },
  hover: { type: "string" },
  element: { type: "string" },
  country: { type: "string" },
  locale: { type: "string" },
  "time-zone": { type: "string" },
  "page-timeout": { type: "string" },
  "scroll-delay": { type: "string" },
} as const;

const FORMATS = ["png", "jpeg", "webp"];

/**
 * A signed render link for `url`, made locally: nothing is sent. The render secret comes from
 * WSW_RENDER_SECRET; the key prefix from --key-prefix, or else from the Instant Snap key in the environment.
 */
export function renderLink(
  url: string,
  flags: Record<string, unknown>,
  io: Io,
): string {
  const renderSecret = setting(io, "WSW_RENDER_SECRET");
  if (renderSecret === undefined) {
    throw new UsageError(
      "Set WSW_RENDER_SECRET to the key's render secret (API Keys, Render links).",
    );
  }

  const keyPrefix = text(flags, "key-prefix") ?? prefixOf(io);
  if (keyPrefix === undefined) {
    throw new UsageError(
      "Give --key-prefix, or set WSW_INSTANT_SNAP_API_KEY to the key whose render secret this is.",
    );
  }
  if (!/^[0-9a-f]{12}$/.test(keyPrefix)) {
    throw new UsageError(
      `--key-prefix takes the key's 12-character prefix, not "${keyPrefix}".`,
    );
  }

  const format = text(flags, "format") ?? "png";
  if (!FORMATS.includes(format)) {
    throw new UsageError(`--format takes png, jpeg or webp, not "${format}".`);
  }

  const options: RenderLinkOptions = {
    renderSecret,
    keyPrefix,
    url,
    format: format as RenderLinkOptions["format"],
  };
  const baseUrl = setting(io, "WSW_INSTANT_SNAP_BASE_URL");
  if (baseUrl !== undefined) options.baseUrl = baseUrl;

  const ttl = whole(flags, "ttl");
  if (ttl !== undefined) options.ttl = ttl;
  const thumbWidth = whole(flags, "thumb-width");
  if (thumbWidth !== undefined) options.thumbWidth = thumbWidth;
  const width = whole(flags, "width");
  if (width !== undefined) options.width = width;
  const height = whole(flags, "height");
  if (height !== undefined) options.height = height;
  const scale = number(flags, "scale");
  if (scale !== undefined) options.deviceScaleFactor = scale;
  if (flags.mobile === true || flags.device !== undefined)
    options.deviceCategory = "mobile";
  const device = text(flags, "device");
  if (device !== undefined) options.emulatedDevice = device;
  if (flags["full-page"] === true) options.scrollMode = "scroll";
  const maxHeight = whole(flags, "max-height");
  if (maxHeight !== undefined) options.maxHeight = maxHeight;
  const zoom = whole(flags, "zoom");
  if (zoom !== undefined) options.zoom = zoom;
  if (flags["allow-ads"] === true) options.blockAds = false;
  if (flags["allow-pop-ups"] === true) options.blockPopUps = false;
  if (flags["press-escape"] === true) options.pressEscape = true;
  const pageTimeout = number(flags, "page-timeout");
  if (pageTimeout !== undefined)
    options.pageTimeoutMs = Math.round(pageTimeout * 1000);
  const scrollDelay = whole(flags, "scroll-delay");
  if (scrollDelay !== undefined) options.scrollingDelayMs = scrollDelay;

  const click = text(flags, "click");
  if (click !== undefined) options.click = click;
  const hide = text(flags, "hide");
  if (hide !== undefined) options.hide = hide;
  const hover = text(flags, "hover");
  if (hover !== undefined) options.hover = hover;
  const element = text(flags, "element");
  if (element !== undefined) options.xpath = element;
  const country = text(flags, "country");
  if (country !== undefined) options.country = country;
  const locale = text(flags, "locale");
  if (locale !== undefined) options.locale = locale;
  const timeZone = text(flags, "time-zone");
  if (timeZone !== undefined) options.timeZone = timeZone;

  return RenderLink.build(options);
}

/** The prefix of a `wsw_api_<prefix>_<secret>` key, or undefined for anything else. */
function prefixOf(io: Io): string | undefined {
  const key = setting(io, "WSW_INSTANT_SNAP_API_KEY");
  return key === undefined
    ? undefined
    : /^wsw_api_([0-9a-f]{12})_/.exec(key)?.[1];
}

function setting(io: Io, name: string): string | undefined {
  const value = io.env[name]?.trim();
  return value === undefined || value === "" ? undefined : value;
}

function text(
  flags: Record<string, unknown>,
  name: string,
): string | undefined {
  const value = flags[name];
  return typeof value === "string" ? value : undefined;
}

function number(
  flags: Record<string, unknown>,
  name: string,
): number | undefined {
  const value = text(flags, name);
  if (value === undefined) return undefined;
  const parsed = value.trim() === "" ? Number.NaN : Number(value);
  if (!Number.isFinite(parsed)) {
    throw new UsageError(`--${name} takes a number, not "${value}".`);
  }
  return parsed;
}

function whole(
  flags: Record<string, unknown>,
  name: string,
): number | undefined {
  const parsed = number(flags, name);
  if (parsed !== undefined && !Number.isInteger(parsed)) {
    throw new UsageError(
      `--${name} takes a whole number, not "${String(flags[name])}".`,
    );
  }
  return parsed;
}
