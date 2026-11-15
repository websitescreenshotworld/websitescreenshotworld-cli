import { basename, resolve } from "node:path";
import { parseArgs, type ParseArgsConfig } from "node:util";
import {
  WebsiteScreenshotWorld,
  type Account,
  type CaptureFile,
} from "@websitescreenshotworld/sdk";
import {
  CONTENT_FLAGS,
  IMAGE_FLAGS,
  PDF_FLAGS,
  VIDEO_FLAGS,
  captureOptions,
  timeoutMs,
  type CaptureFlagValues,
} from "./capture-flags.js";
import { HELP } from "./help.js";
import { UsageError, type Io } from "./io.js";
import { RENDER_LINK_FLAGS, renderLink } from "./render-link.js";

type Options = NonNullable<ParseArgsConfig["options"]>;

/** One `wsw` command: its flags, and what it does with them. Returns the exit code. */
interface Command {
  readonly flags: Options;
  run(
    values: Record<string, unknown>,
    positionals: string[],
    io: Io,
  ): Promise<number>;
}

const STANDARD_FLAGS = {
  json: { type: "boolean" },
  help: { type: "boolean", short: "h" },
  timeout: { type: "string" },
} as const;

/** The API's media category and default file extension for each capture command. */
const CAPTURES = {
  screenshot: { mediaCategory: "image", flags: IMAGE_FLAGS, extension: "png" },
  pdf: { mediaCategory: "pdf", flags: PDF_FLAGS, extension: "pdf" },
  video: { mediaCategory: "video", flags: VIDEO_FLAGS, extension: "mp4" },
  markdown: { mediaCategory: "content", flags: CONTENT_FLAGS, extension: "md" },
} as const;

const EXTENSIONS: Record<string, string> = {
  png: "png",
  jpeg: "jpg",
  webp: "webp",
  tiff: "tiff",
  avif: "avif",
  mp4: "mp4",
  webm: "webm",
  mov: "mov",
  gif: "gif",
  image_pdf: "pdf",
  document_pdf: "pdf",
  markdown: "md",
  text: "txt",
};

export const COMMANDS: Record<string, Command> = {
  screenshot: captureCommand("screenshot"),
  pdf: captureCommand("pdf"),
  video: captureCommand("video"),
  markdown: captureCommand("markdown"),

  get: {
    flags: { ...STANDARD_FLAGS, output: { type: "string", short: "o" } },
    async run(values, positionals, io) {
      const id = onePositional(positionals, "a capture id");
      const client = clientFor(io, values);
      const capture = await client.instantSnap.get(id);
      if (typeof values.output !== "string") {
        io.stdout.write(json(capture));
        return 0;
      }
      if (capture.downloadUrl === null) {
        throw new UsageError(
          `Capture ${capture.id} has no file to download (status ${capture.status}).`,
        );
      }
      const path = resolve(io.cwd, values.output);
      await client.instantSnap.download(capture, path);
      io.stdout.write(
        values.json ? json({ ...capture, file: path }) : `${path}\n`,
      );
      return 0;
    },
  },

  trigger: {
    flags: STANDARD_FLAGS,
    async run(values, positionals, io) {
      const webPageId = onePositional(positionals, "a web page id");
      const result = await clientFor(io, values).autoSchedule.triggerNow(
        webPageId,
      );
      io.stdout.write(values.json ? json(result) : `${result.message}\n`);
      return 0;
    },
  },

  account: {
    flags: { ...STANDARD_FLAGS, "auto-schedule": { type: "boolean" } },
    async run(values, positionals, io) {
      noPositionals(positionals);
      const client = clientFor(io, values);
      const account = values["auto-schedule"]
        ? await client.autoSchedule.account()
        : await client.instantSnap.account();
      io.stdout.write(
        values.json ? json(account) : `${describeAccount(account)}\n`,
      );
      return 0;
    },
  },

  devices: {
    flags: STANDARD_FLAGS,
    async run(values, positionals, io) {
      noPositionals(positionals);
      const catalog = await clientFor(io, values).instantSnap.catalog();
      io.stdout.write(
        values.json
          ? json(catalog.emulatedDevices)
          : lines(catalog.emulatedDevices),
      );
      return 0;
    },
  },

  countries: {
    flags: STANDARD_FLAGS,
    async run(values, positionals, io) {
      noPositionals(positionals);
      const catalog = await clientFor(io, values).instantSnap.catalog();
      io.stdout.write(
        values.json
          ? json(catalog.proxyCountries)
          : lines(catalog.proxyCountries),
      );
      return 0;
    },
  },

  "render-link": {
    flags: RENDER_LINK_FLAGS,
    run(values, positionals, io) {
      const url = onePositional(positionals, "a URL");
      const link = renderLink(url, values, io);
      if (values.json) io.stdout.write(json({ url: link }));
      else if (values.html)
        io.stdout.write(
          `<img src="${link.replaceAll("&", "&amp;")}" alt="Screenshot of ${url.replaceAll('"', "&quot;")}">\n`,
        );
      else io.stdout.write(`${link}\n`);
      return Promise.resolve(0);
    },
  },

  defaults: {
    flags: STANDARD_FLAGS,
    async run(values, positionals, io) {
      noPositionals(positionals);
      io.stdout.write(json(await clientFor(io, values).instantSnap.defaults()));
      return 0;
    },
  },
};

/** Parses a command's arguments, with `--help` answered before anything else is checked. */
export function parseCommand(
  name: string,
  command: Command,
  args: string[],
  io: Io,
): { values: Record<string, unknown>; positionals: string[] } | null {
  if (args.includes("--help") || args.includes("-h")) {
    io.stdout.write(HELP[name] ?? HELP.wsw);
    return null;
  }
  try {
    const parsed = parseArgs({
      args,
      options: command.flags,
      allowPositionals: true,
      strict: true,
    });
    return {
      values: parsed.values,
      positionals: parsed.positionals,
    };
  } catch (error) {
    // parseArgs says what was wrong ("Unknown option '--colour'"); keep its words.
    throw new UsageError(
      error instanceof Error ? error.message : String(error),
    );
  }
}

function captureCommand(name: keyof typeof CAPTURES): Command {
  const { mediaCategory, flags, extension } = CAPTURES[name];
  return {
    flags,
    async run(raw, positionals, io) {
      const values = raw as CaptureFlagValues;
      const url = onePositional(positionals, "a URL");
      const options = captureOptions(url, mediaCategory, values);
      const client = clientFor(io, values);
      const started = performance.now();
      const file = await client.instantSnap.captureFile(options);

      // Page text goes to the terminal unless a file was asked for, so it can be piped on.
      if (
        values.output === "-" ||
        (name === "markdown" && values.output === undefined)
      ) {
        io.stdout.write(new Uint8Array(await file.arrayBuffer()));
        return 0;
      }

      const path = resolve(
        io.cwd,
        values.output ?? defaultFileName(file, options.format, extension),
      );
      await file.saveTo(path);
      const seconds = (performance.now() - started) / 1000;
      io.stdout.write(
        values.json ? json({ ...metadata(file), file: path }) : `${path}\n`,
      );
      if (!values.quiet && !values.json)
        io.stderr.write(`${summary(file, seconds)}\n`);
      return 0;
    },
  };
}

function clientFor(io: Io, values: object): WebsiteScreenshotWorld {
  const timeout = timeoutMs(values);
  return new WebsiteScreenshotWorld({
    instantSnapApiKey: setting(io, "WSW_INSTANT_SNAP_API_KEY"),
    autoScheduleApiKey: setting(io, "WSW_AUTO_SCHEDULE_API_KEY"),
    instantSnapBaseUrl: setting(io, "WSW_INSTANT_SNAP_BASE_URL"),
    autoScheduleBaseUrl: setting(io, "WSW_AUTO_SCHEDULE_BASE_URL"),
    ...(timeout === undefined ? {} : { captureTimeout: timeout, timeout }),
    ...(io.fetch === undefined ? {} : { fetch: io.fetch }),
  });
}

function setting(io: Io, name: string): string | undefined {
  const value = io.env[name]?.trim();
  return value === undefined || value === "" ? undefined : value;
}

function onePositional(positionals: string[], what: string): string {
  const [first, ...rest] = positionals;
  if (first === undefined) throw new UsageError(`Give ${what}.`);
  if (rest.length > 0)
    throw new UsageError(
      `Give one ${what.replace(/^an? /, "")}, not ${String(positionals.length)}.`,
    );
  return first;
}

function noPositionals(positionals: string[]): void {
  if (positionals.length > 0)
    throw new UsageError(`Unexpected argument "${positionals[0] ?? ""}".`);
}

/**
 * The name the API suggested, or one made from the capture id. Only the name is taken from the answer,
 * never a directory, so a capture cannot be written outside the folder it was asked for in.
 */
function defaultFileName(
  file: CaptureFile,
  format: string | undefined,
  fallback: string,
): string {
  const suggested =
    file.filename === null ? "" : basename(file.filename.replaceAll("\\", "/"));
  if (suggested !== "" && suggested !== "." && suggested !== "..")
    return suggested;
  const extension =
    (format === undefined ? undefined : EXTENSIONS[format]) ?? fallback;
  return `capture-${file.id || "file"}.${extension}`;
}

function metadata(file: CaptureFile) {
  return {
    id: file.id,
    status: file.status,
    contentType: file.contentType,
    width: file.width,
    height: file.height,
    sizeBytes: file.sizeBytes,
    durationMs: file.durationMs,
    pageHttpStatus: file.pageHttpStatus,
    finalUrl: file.finalUrl,
    sha256: file.sha256,
    capturedAt: file.capturedAt,
  };
}

function summary(file: CaptureFile, seconds: number): string {
  const parts: string[] = [];
  if (file.width !== null && file.height !== null)
    parts.push(`${String(file.width)} × ${String(file.height)}`);
  if (file.sizeBytes !== null) parts.push(size(file.sizeBytes));
  parts.push(`${seconds.toFixed(1)} s`);
  if (file.pageHttpStatus !== null && file.pageHttpStatus >= 400) {
    parts.push(`the page answered ${String(file.pageHttpStatus)}`);
  }
  return `Captured ${parts.join(", ")}.`;
}

function size(bytes: number): string {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function describeAccount(account: Account): string {
  const product =
    account.product === "auto_schedule" ? "Auto Schedule" : "Instant Snap";
  const name =
    account.keyName === null ? "with no name" : `"${account.keyName}"`;
  const owner =
    account.email === null
      ? "created by someone who is no longer a member"
      : `created by ${account.email}`;
  return `${product} key ${name} (prefix ${account.keyPrefix}), ${owner}.`;
}

function json(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function lines(values: string[]): string {
  return values.length === 0 ? "" : `${values.join("\n")}\n`;
}
