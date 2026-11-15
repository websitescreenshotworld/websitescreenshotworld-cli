# Website Screenshot World CLI

`wsw` takes screenshots, PDFs, videos and page text with [Website Screenshot World](https://websitescreenshotworld.com),
from your terminal, a script or a CI job.

```sh
wsw screenshot https://example.com --full-page
wsw pdf https://example.com -o example.pdf
wsw markdown https://example.com | head
```

## Install

Node.js 22 or later:

```sh
npm install --global @websitescreenshotworld/cli
```

Or run it without installing:

```sh
npx @websitescreenshotworld/cli screenshot https://example.com
```

## Keys

`wsw` reads your keys from the environment, so they stay out of your shell history and your scripts:

```sh
export WSW_INSTANT_SNAP_API_KEY=wsw_api_...
export WSW_AUTO_SCHEDULE_API_KEY=wsw_autoapi_...   # only for "wsw trigger"
```

Create them in the dashboard, under Developer Tools, API Keys. `wsw account` checks a key without spending a capture:

```sh
$ wsw account
Instant Snap key "Laptop" (prefix 36c913bb136d), created by you@example.com.
```

## Commands

| Command                     | What it does                                                          |
| --------------------------- | --------------------------------------------------------------------- |
| `wsw screenshot <url>`      | Saves an image: PNG, JPEG, WebP or TIFF                               |
| `wsw pdf <url>`             | Saves the page as a PDF, as a picture or with selectable text         |
| `wsw video <url>`           | Saves a video of the page scrolling: MP4, WebM, MOV or GIF            |
| `wsw markdown <url>`        | Prints the page's readable text as Markdown (`--text` for plain text) |
| `wsw get <capture-id>`      | Shows a capture as JSON, or downloads its file with `-o`              |
| `wsw trigger <web-page-id>` | Captures an Auto Schedule web page now                                |
| `wsw account`               | Shows whose key this is (`--auto-schedule` for the Auto Schedule key) |
| `wsw render-link <url>`     | Prints a signed render link: a URL that is itself a screenshot        |
| `wsw devices`               | Lists the phones and tablets `--device` accepts                       |
| `wsw countries`             | Lists the countries `--country` accepts                               |
| `wsw defaults`              | Shows the defaults and limits captures use                            |

`wsw <command> --help` lists every option of a command.

## Captures

A capture is saved under the name the API suggests, in the current folder, and `wsw` prints its path, so a script
can use it:

```sh
file=$(wsw screenshot https://example.com --quiet)
```

The options cover what the API does:

```sh
wsw screenshot https://example.com \
  --format webp --full-page --scale 2 \
  --width 1440 --height 900 \
  --hide ".cookie-banner,.chat-widget" \
  --country gb --locale en-GB --time-zone Europe/London \
  --header "Accept-Language: en-GB" --cookie "consent=yes" \
  -o example.webp

wsw screenshot https://example.com --mobile --device "Pixel 7"
wsw screenshot https://example.com --element "//main" --watermark bottom
wsw video https://example.com --format gif
```

Ads and cookie banners are blocked unless you pass `--allow-ads` or `--allow-pop-ups`. Anything you leave out takes
the API's default, which `wsw defaults` lists.

`-o -` writes the file to standard output, and `--json` prints the capture's details (size, dimensions, the
page's HTTP status, the SHA-256 of the file) instead of the path:

```sh
wsw screenshot https://example.com -o - > example.png
wsw screenshot https://example.com --json
```

### Page text for AI tools

`wsw markdown` prints the page as Markdown, ready to pipe into another tool or a language model:

```sh
wsw markdown https://example.com/pricing > pricing.md
```

Every capture, page text included, counts toward your plan's allowance.

## Scripts and CI

`wsw` exits with 0 when it worked, 1 when the API or the network refused (the reason and its `error_code` go to
standard error), and 2 when the command line itself was wrong, before anything is sent. Messages go to standard
error, so standard output holds only the result.

```sh
if ! wsw screenshot "$URL" -o shot.png --quiet; then
  echo "capture failed" >&2
fi
```

Busy or briefly unavailable answers are retried for you, within `--timeout` (180 seconds for captures, 30 for
everything else).

## Other API hosts

`WSW_INSTANT_SNAP_BASE_URL` and `WSW_AUTO_SCHEDULE_BASE_URL` point `wsw` at another host, such as a local mock
server in your tests.

## Render links

A render link is a signed URL that is itself a screenshot, for an `<img>` tag, an email or a social preview.
`wsw render-link` makes one here and sends nothing; each view of the link that is not cached makes one capture.
It needs the key's render secret (API Keys, Render links in the dashboard) in `WSW_RENDER_SECRET`, and takes the
key's prefix from `WSW_INSTANT_SNAP_API_KEY` or `--key-prefix`:

```sh
export WSW_RENDER_SECRET=wsw_rsk_...
wsw render-link https://example.com --format webp --thumb-width 400 --ttl 86400
wsw render-link https://example.com --html   # an <img> tag
```

## Built on the Node.js client

`wsw` uses [`@websitescreenshotworld/sdk`](https://github.com/websitescreenshotworld/websitescreenshotworld-node).
To call the API from your own code, use that package, or the client for
[your language](https://www.websitescreenshotworld.com/api-documentation/client-libraries).

## License

MIT. See [LICENSE](LICENSE).
