import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, test } from "node:test";
import { main } from "../src/main.js";
import type { Io } from "../src/io.js";

const INSTANT_SNAP_KEY =
  "wsw_api_000000000000_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const AUTO_SCHEDULE_KEY =
  "wsw_autoapi_000000000000_BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB";

interface SentRequest {
  method: string;
  url: string;
  headers: Headers;
  body: unknown;
}

/** A fake API: answers each request with the next queued response and records what was sent. */
function fakeApi(...responses: Response[]) {
  const sent: SentRequest[] = [];
  const fetchStub = async (
    input: string | URL | Request,
    init?: RequestInit,
  ) => {
    const request = new Request(input, init);
    const text = await request.text();
    sent.push({
      method: request.method,
      url: request.url,
      headers: request.headers,
      body: text === "" ? null : JSON.parse(text),
    });
    const response = responses.shift();
    if (response === undefined)
      throw new Error(`No response queued for ${request.url}`);
    return response;
  };
  return { sent, fetch: fetchStub };
}

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function fileResponse(
  body: string,
  contentType: string,
  filename: string | null,
): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      ...(filename === null
        ? {}
        : { "Content-Disposition": `attachment; filename="${filename}"` }),
      "X-InstantSnap-Id": "3f2a5c1e-0000-4000-8000-000000000001",
      "X-InstantSnap-Status": "delivered",
      "X-InstantSnap-Width": "1920",
      "X-InstantSnap-Height": "1080",
      "X-InstantSnap-Size-Bytes": String(body.length),
      "X-InstantSnap-Page-Http-Status": "200",
    },
  });
}

let folder: string;
let out: string[];
let err: string[];

function io(fetchStub: typeof fetch, env: Record<string, string> = {}): Io {
  return {
    env: {
      WSW_INSTANT_SNAP_API_KEY: INSTANT_SNAP_KEY,
      WSW_AUTO_SCHEDULE_API_KEY: AUTO_SCHEDULE_KEY,
      WSW_INSTANT_SNAP_BASE_URL: "https://instant.test",
      WSW_AUTO_SCHEDULE_BASE_URL: "https://auto.test",
      ...env,
    },
    cwd: folder,
    stdout: {
      write: (chunk) =>
        out.push(
          typeof chunk === "string" ? chunk : Buffer.from(chunk).toString(),
        ),
    },
    stderr: { write: (chunk) => err.push(chunk) },
    fetch: fetchStub,
  };
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "wsw-cli-"));
  out = [];
  err = [];
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("screenshot", () => {
  test("saves the file under the name the API suggests and prints its path", async () => {
    const api = fakeApi(
      fileResponse("PNGDATA", "image/png", "example-com.png"),
    );

    const code = await main(
      ["screenshot", "https://example.com"],
      io(api.fetch),
    );

    assert.equal(code, 0);
    const path = join(folder, "example-com.png");
    assert.equal(out.join(""), `${path}\n`);
    assert.equal(await readFile(path, "utf8"), "PNGDATA");
    assert.match(err.join(""), /^Captured 1920 × 1080, 7 B, \d+\.\d s\.\n$/);

    const [request] = api.sent;
    assert.ok(request);
    assert.equal(request.method, "POST");
    assert.equal(request.url, "https://instant.test/instant-snap/v1/captures");
    assert.equal(request.headers.get("x-api-key"), INSTANT_SNAP_KEY);
    assert.deepEqual(request.body, {
      url: "https://example.com",
      media_category: "image",
      response_type: "by_format",
    });
  });

  test("sends every flag as the matching capture option", async () => {
    const api = fakeApi(fileResponse("X", "image/webp", null));

    const code = await main(
      [
        "screenshot",
        "https://example.com",
        "--format=webp",
        "--full-page",
        "--width",
        "1280",
        "--height",
        "800",
        "--scale",
        "2",
        "--device",
        "Pixel 7",
        "--zoom",
        "90",
        "--max-height",
        "5000",
        "--allow-ads",
        "--allow-pop-ups",
        "--press-escape",
        "--click",
        "#accept",
        "--hide",
        ".banner,.chat",
        "--hover",
        "nav",
        "--element",
        "//main",
        "--country",
        "gb",
        "--locale",
        "en-GB",
        "--time-zone",
        "Europe/London",
        "--user-agent",
        "Bot/1",
        "--header",
        "X-Test: one: two",
        "--header",
        "Accept-Language: en",
        "--cookie",
        "session=abc=def",
        "--page-timeout",
        "45",
        "--scroll-delay",
        "800",
        "--watermark",
        "bottom",
        "-o",
        "shot.webp",
      ],
      io(api.fetch),
    );

    assert.equal(code, 0, err.join(""));
    assert.deepEqual(api.sent[0]?.body, {
      url: "https://example.com",
      media_category: "image",
      format: "webp",
      viewport: { width: 1280, height: 800, device_scale_factor: 2 },
      device_category: "mobile",
      emulated_device: "Pixel 7",
      scroll_mode: "scroll",
      zoom: 90,
      max_height: 5000,
      page_timeout_ms: 45000,
      scrolling_delay_ms: 800,
      block_ads: false,
      block_pop_ups: false,
      press_escape: true,
      locale: "en-GB",
      time_zone: "Europe/London",
      user_agent: "Bot/1",
      proxy: { country: "gb" },
      headers: { "X-Test": "one: two", "Accept-Language": "en" },
      cookies: { session: "abc=def" },
      selectors: {
        click: "#accept",
        hide: ".banner,.chat",
        hover: "nav",
        xpath: "//main",
      },
      timestamp_watermark: { location: "bottom" },
      response_type: "by_format",
    });
    assert.equal(await readFile(join(folder, "shot.webp"), "utf8"), "X");
  });

  test("names the file from the capture id when the API suggests none", async () => {
    const api = fakeApi(fileResponse("X", "image/jpeg", null));

    await main(
      ["screenshot", "https://example.com", "-f", "jpeg", "-q"],
      io(api.fetch),
    );

    assert.equal(
      out.join(""),
      `${join(folder, "capture-3f2a5c1e-0000-4000-8000-000000000001.jpg")}\n`,
    );
    assert.deepEqual(err, []);
  });

  test("never writes outside the folder, whatever name the API suggests", async () => {
    const api = fakeApi(fileResponse("X", "image/png", "../../etc/evil.png"));

    await main(["screenshot", "https://example.com"], io(api.fetch));

    assert.equal(out.join(""), `${join(folder, "evil.png")}\n`);
  });

  test("--json prints the capture's details with the file's path", async () => {
    const api = fakeApi(fileResponse("PNGDATA", "image/png", "a.png"));

    await main(["screenshot", "https://example.com", "--json"], io(api.fetch));

    const printed = JSON.parse(out.join("")) as Record<string, unknown>;
    assert.equal(printed.id, "3f2a5c1e-0000-4000-8000-000000000001");
    assert.equal(printed.width, 1920);
    assert.equal(printed.file, join(folder, "a.png"));
    assert.deepEqual(err, []);
  });

  test('"-o -" writes the file to standard output', async () => {
    const api = fakeApi(fileResponse("PNGDATA", "image/png", "a.png"));

    await main(["screenshot", "https://example.com", "-o", "-"], io(api.fetch));

    assert.equal(out.join(""), "PNGDATA");
  });
});

describe("pdf, video and markdown", () => {
  test("pdf asks for the pdf media category", async () => {
    const api = fakeApi(fileResponse("%PDF", "application/pdf", "a.pdf"));

    await main(
      ["pdf", "https://example.com", "--format", "document_pdf"],
      io(api.fetch),
    );

    assert.deepEqual(api.sent[0]?.body, {
      url: "https://example.com",
      media_category: "pdf",
      format: "document_pdf",
      response_type: "by_format",
    });
  });

  test("video asks for the video media category", async () => {
    const api = fakeApi(fileResponse("GIF", "image/gif", "a.gif"));

    await main(["video", "https://example.com", "-f", "gif"], io(api.fetch));

    assert.equal(
      (api.sent[0]?.body as Record<string, unknown>).media_category,
      "video",
    );
  });

  test("markdown prints the page text", async () => {
    const api = fakeApi(
      fileResponse("# Example\n", "text/markdown; charset=utf-8", "a.md"),
    );

    const code = await main(["markdown", "https://example.com"], io(api.fetch));

    assert.equal(code, 0);
    assert.equal(out.join(""), "# Example\n");
    assert.deepEqual(api.sent[0]?.body, {
      url: "https://example.com",
      media_category: "content",
      response_type: "by_format",
    });
  });

  test("markdown --text asks for plain text and saves it with --output", async () => {
    const api = fakeApi(
      fileResponse("Example", "text/plain; charset=utf-8", "a.txt"),
    );

    await main(
      ["markdown", "https://example.com", "--text", "-o", "page.txt"],
      io(api.fetch),
    );

    assert.equal((api.sent[0]?.body as Record<string, unknown>).format, "text");
    assert.equal(await readFile(join(folder, "page.txt"), "utf8"), "Example");
  });

  test("markdown does not offer flags the API refuses for text", async () => {
    const api = fakeApi();

    const code = await main(
      ["markdown", "https://example.com", "--watermark", "top"],
      io(api.fetch),
    );

    assert.equal(code, 2);
    assert.match(err.join(""), /Unknown option '--watermark'/);
    assert.equal(api.sent.length, 0);
  });
});

describe("render-link", () => {
  const SECRET = "wsw_rsk_fixture-secret-not-for-production-000000000000";

  test("prints a signed link for the key in the environment and sends nothing", async () => {
    const api = fakeApi();

    const code = await main(
      [
        "render-link",
        "https://example.com",
        "--format",
        "webp",
        "--full-page",
        "--allow-ads",
        "--page-timeout",
        "20",
        "--thumb-width",
        "400",
        "--ttl",
        "3600",
      ],
      io(api.fetch, { WSW_RENDER_SECRET: SECRET }),
    );

    assert.equal(code, 0);
    assert.equal(api.sent.length, 0);
    const link = out.join("").trim();
    assert.ok(
      link.startsWith(
        "https://instant.test/instant-snap/v1/render/000000000000/webp?block_ads=false&page_timeout_ms=20000&scroll_mode=scroll&thumb_width=400&ttl=3600&url=https%3A%2F%2Fexample.com&sig=",
      ),
      link,
    );
    assert.match(link, /&sig=[0-9a-f]{64}$/);
  });

  test("--html prints an image tag and --key-prefix names another key", async () => {
    await main(
      [
        "render-link",
        "https://example.com",
        "--html",
        "--key-prefix",
        "abcdefabcdef",
      ],
      io(fakeApi().fetch, { WSW_RENDER_SECRET: SECRET }),
    );

    assert.match(
      out.join(""),
      /^<img src="https:\/\/instant\.test\/instant-snap\/v1\/render\/abcdefabcdef\/png\?url=https%3A%2F%2Fexample\.com&amp;sig=[0-9a-f]{64}" alt="Screenshot of https:\/\/example\.com">\n$/,
    );
  });

  test("refuses without a render secret or with a format a link cannot have", async () => {
    assert.equal(
      await main(["render-link", "https://example.com"], io(fakeApi().fetch)),
      2,
    );
    assert.match(err.join(""), /WSW_RENDER_SECRET/);

    assert.equal(
      await main(
        ["render-link", "https://example.com", "--format", "pdf"],
        io(fakeApi().fetch, { WSW_RENDER_SECRET: SECRET }),
      ),
      2,
    );
    assert.match(err.join(""), /--format takes png, jpeg or webp/);
  });
});

describe("other commands", () => {
  test("account describes the key without showing it", async () => {
    const api = fakeApi(
      jsonResponse(200, {
        success: true,
        key_name: "Zapier",
        key_prefix: "000000000000",
        product: "instant_snap",
        email: "you@example.com",
      }),
    );

    const code = await main(["account"], io(api.fetch));

    assert.equal(code, 0);
    assert.equal(
      out.join(""),
      'Instant Snap key "Zapier" (prefix 000000000000), created by you@example.com.\n',
    );
    assert.equal(
      api.sent[0]?.url,
      "https://instant.test/instant-snap/v1/account",
    );
  });

  test("account --auto-schedule uses the Auto Schedule key and says when names are missing", async () => {
    const api = fakeApi(
      jsonResponse(200, {
        success: true,
        key_name: null,
        key_prefix: "000000000000",
        product: "auto_schedule",
        email: null,
      }),
    );

    await main(["account", "--auto-schedule"], io(api.fetch));

    assert.equal(
      api.sent[0]?.url,
      "https://auto.test/auto-schedule/v1/account",
    );
    assert.equal(api.sent[0].headers.get("x-api-key"), AUTO_SCHEDULE_KEY);
    assert.equal(
      out.join(""),
      "Auto Schedule key with no name (prefix 000000000000), created by someone who is no longer a member.\n",
    );
  });

  test("trigger prints the API's sentence", async () => {
    const api = fakeApi(
      jsonResponse(200, {
        success: true,
        status: "triggered",
        web_page_id: "7d4e2b1a-6c5f-4a3e-9d8c-2b1a0f9e8d7c",
        triggered_by: "api",
        triggered_at: "2026-11-15T10:00:00Z",
        message: "Capture queued.",
      }),
    );

    const code = await main(
      ["trigger", "7d4e2b1a-6c5f-4a3e-9d8c-2b1a0f9e8d7c"],
      io(api.fetch),
    );

    assert.equal(code, 0);
    assert.equal(out.join(""), "Capture queued.\n");
    assert.equal(
      api.sent[0]?.url,
      "https://auto.test/auto-schedule/v1/web-pages/7d4e2b1a-6c5f-4a3e-9d8c-2b1a0f9e8d7c/trigger-now",
    );
  });

  test("devices and countries list one per line", async () => {
    const catalog = {
      success: true,
      emulated_devices: ["iPhone 13", "Pixel 7"],
      proxy_countries: ["gb", "us"],
    };
    const api = fakeApi(jsonResponse(200, catalog), jsonResponse(200, catalog));

    await main(["devices"], io(api.fetch));
    await main(["countries"], io(api.fetch));

    assert.equal(out.join(""), "iPhone 13\nPixel 7\ngb\nus\n");
  });

  test("get prints the capture as JSON", async () => {
    const api = fakeApi(
      jsonResponse(200, {
        success: true,
        id: "3f2a5c1e-0000-4000-8000-000000000001",
        url: "https://example.com",
        status: "succeeded",
        response_type: "json",
        media_category: "image",
        format: "png",
        download_url: null,
        spec_version: "v1",
      }),
    );

    await main(["get", "3f2a5c1e-0000-4000-8000-000000000001"], io(api.fetch));

    const printed = JSON.parse(out.join("")) as Record<string, unknown>;
    assert.equal(printed.status, "succeeded");
    assert.equal(printed.url, "https://example.com");
  });
});

describe("errors", () => {
  test("an API refusal prints the message and code and exits 1", async () => {
    const api = fakeApi(
      jsonResponse(402, {
        success: false,
        error_code: "quota_exhausted",
        message: "Your plan has no captures left this month.",
      }),
    );

    const code = await main(
      ["screenshot", "https://example.com"],
      io(api.fetch),
    );

    assert.equal(code, 1);
    assert.equal(out.join(""), "");
    assert.match(err.join(""), /^wsw screenshot: .+ \(quota_exhausted\)\n$/);
  });

  test("a missing key fails before anything is sent", async () => {
    const api = fakeApi();

    const code = await main(
      ["account"],
      io(api.fetch, { WSW_INSTANT_SNAP_API_KEY: "" }),
    );

    assert.equal(code, 1);
    assert.match(err.join(""), /no API key\. Set WSW_INSTANT_SNAP_API_KEY/);
    assert.equal(api.sent.length, 0);
  });

  test("a missing Auto Schedule key names its own variable", async () => {
    const api = fakeApi();

    const code = await main(
      ["trigger", "7d4e2b1a-6c5f-4a3e-9d8c-2b1a0f9e8d7c"],
      io(api.fetch, { WSW_AUTO_SCHEDULE_API_KEY: "" }),
    );

    assert.equal(code, 1);
    assert.match(err.join(""), /Set WSW_AUTO_SCHEDULE_API_KEY/);
    assert.equal(api.sent.length, 0);
  });

  test("a wrong command line exits 2 without calling the API", async () => {
    const api = fakeApi();

    assert.equal(await main(["screenshot"], io(api.fetch)), 2);
    assert.equal(
      await main(
        ["screenshot", "https://a.test", "https://b.test"],
        io(api.fetch),
      ),
      2,
    );
    assert.equal(
      await main(
        ["screenshot", "https://a.test", "--width", "wide"],
        io(api.fetch),
      ),
      2,
    );
    assert.equal(
      await main(
        ["screenshot", "https://a.test", "--watermark", "left"],
        io(api.fetch),
      ),
      2,
    );
    assert.equal(
      await main(
        ["screenshot", "https://a.test", "--header", "nocolon"],
        io(api.fetch),
      ),
      2,
    );
    assert.equal(await main(["frobnicate"], io(api.fetch)), 2);
    assert.equal(api.sent.length, 0);
    assert.match(err.join(""), /--width takes a number, not "wide"\./);
    assert.match(err.join(""), /there is no command "frobnicate"/);
  });

  test("help and version answer without a key", async () => {
    const api = fakeApi();
    const bare = io(api.fetch, {
      WSW_INSTANT_SNAP_API_KEY: "",
      WSW_AUTO_SCHEDULE_API_KEY: "",
    });

    assert.equal(await main([], bare), 0);
    assert.equal(await main(["help", "pdf"], bare), 0);
    assert.equal(await main(["screenshot", "--help"], bare), 0);
    assert.equal(await main(["--version"], bare), 0);
    const printed = out.join("");
    assert.match(printed, /Usage: wsw <command>/);
    assert.match(printed, /Usage: wsw pdf <url>/);
    assert.match(printed, /Usage: wsw screenshot <url>/);
    assert.match(printed, /^0\.2\.2$/m);
  });
});
