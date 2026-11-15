const KEYS = `Keys are read from the environment:
  WSW_INSTANT_SNAP_API_KEY    captures, get, account, devices, countries
  WSW_AUTO_SCHEDULE_API_KEY   trigger, account --auto-schedule
Create them in the dashboard, Developer Tools, API Keys.`;

const PAGE_FLAGS = `Page:
  --width <px>, --height <px>    The browser window. Default 1920 × 1080.
  --mobile                       Emulate a phone (iPhone 13 unless --device says otherwise).
  --device <name>                A phone or tablet from "wsw devices", such as "Pixel 7".
  --zoom <percent>               50 to 100.
  --allow-ads                    Do not block ads.
  --allow-pop-ups                Do not close cookie banners and pop-ups.
  --press-escape                 Press Escape before the capture, for a modal that closes on it.
  --click <css>                  Click an element first.
  --country <code>               Capture from another country, such as gb ("wsw countries").
  --locale <tag>                 Such as en-GB.
  --time-zone <zone>             Such as Europe/London.
  --user-agent <text>
  --header "Name: value"         Send a request header. Repeat for more.
  --cookie "name=value"          Set a cookie. Repeat for more.
  --page-timeout <seconds>       How long the page may take to load, 1 to 60. Default 30.`;

const OUTPUT_FLAGS = `Output:
  -o, --output <path>            Where to save the file. "-" writes it to standard output.
                                 Default: the name the API suggests, in this folder.
  --json                         Print the capture's details as JSON instead of the path.
  -q, --quiet                    Leave out the summary line.
  --timeout <seconds>            How long to wait for the answer, retries included. Default 180.`;

export const HELP: Record<string, string> & { wsw: string } = {
  wsw: `wsw: Website Screenshot World from the command line

Usage: wsw <command> [options]

Captures (Instant Snap):
  screenshot <url>     Save an image of a page (PNG unless --format says otherwise)
  pdf <url>            Save a page as a PDF
  video <url>          Save a scrolling video of a page
  markdown <url>       Print a page's readable text as Markdown (--text for plain text)

Other:
  get <capture-id>     Show a capture as JSON, or download its file with --output
  trigger <page-id>    Capture an Auto Schedule web page now
  account              Show whose key this is (--auto-schedule for the Auto Schedule key)
  render-link <url>    Print a signed render link: a URL that is itself a screenshot
  devices              List the phones and tablets --device accepts
  countries            List the countries --country accepts
  defaults             Show the defaults and limits captures use

Run "wsw <command> --help" for its options, "wsw --version" for the version.

${KEYS}

Every capture counts toward your plan's allowance. Docs: https://www.websitescreenshotworld.com/api-documentation
`,

  screenshot: `Usage: wsw screenshot <url> [options]

Saves an image of the page and prints where it went.

  wsw screenshot https://example.com
  wsw screenshot https://example.com --full-page --format webp -o example.webp
  wsw screenshot https://example.com --mobile --device "Pixel 7"

Image:
  -f, --format <format>          png (default), jpeg, webp or tiff.
  --full-page                    The whole page, not only the window.
  --scale <ratio>                Device pixel ratio, 1 to 3. 2 gives a retina image.
  --max-height <px>              Stop a full-page capture at this height.
  --element <xpath>              Capture only this element.
  --hide <css>                   Hide elements: comma-separated CSS selectors.
  --hover <css>                  Hover over an element first.
  --scroll-delay <ms>            The pause after each scroll step of a full-page capture.
  --watermark <top|bottom>       Add a strip with the capture time and URL.

${PAGE_FLAGS}

${OUTPUT_FLAGS}
`,

  pdf: `Usage: wsw pdf <url> [options]

Saves the page as a PDF and prints where it went.

  wsw pdf https://example.com -o example.pdf
  wsw pdf https://example.com --format image_pdf

PDF:
  -f, --format <format>          image_pdf (default, a picture of the page) or document_pdf
                                 (selectable text).
  --scale <ratio>                Device pixel ratio, 1 to 3.
  --hide <css>                   Hide elements: comma-separated CSS selectors.
  --hover <css>                  Hover over an element first.
  --watermark <top|bottom>       Add a strip with the capture time and URL.

${PAGE_FLAGS}

${OUTPUT_FLAGS}
`,

  video: `Usage: wsw video <url> [options]

Saves a video of the page scrolling from top to bottom and prints where it went. Video needs a plan
that includes it.

  wsw video https://example.com
  wsw video https://example.com --format gif -o example.gif

Video:
  -f, --format <format>          mp4 (default), webm, mov or gif.
  --scale <ratio>                Device pixel ratio, 1 to 3.
  --hide <css>                   Hide elements: comma-separated CSS selectors.
  --hover <css>                  Hover over an element first.
  --scroll-delay <ms>            The pause after each scroll step.

${PAGE_FLAGS}

${OUTPUT_FLAGS}
`,

  markdown: `Usage: wsw markdown <url> [options]

Prints the page's readable text as Markdown, ready to pipe into another tool or an AI model. With
--output it is saved to a file instead.

  wsw markdown https://example.com
  wsw markdown https://example.com --text -o example.txt

Text:
  --text                         Plain text instead of Markdown.

${PAGE_FLAGS}

${OUTPUT_FLAGS}
`,

  get: `Usage: wsw get <capture-id> [options]

Prints a capture as JSON, with a download link valid for 60 minutes. With --output, downloads its file
instead. Files are kept for 24 hours after the capture.

  wsw get 3f2a…
  wsw get 3f2a… -o capture.png

Options:
  -o, --output <path>            Download the capture's file to this path.
  --json                         With --output, print the capture as JSON instead of the path.
  --timeout <seconds>            How long to wait for the answer. Default 30.
`,

  trigger: `Usage: wsw trigger <web-page-id> [options]

Captures a web page set up in Auto Schedule now. The result arrives by webhook and in the dashboard.
Safe to repeat: while a capture is pending, another call starts nothing new.

  wsw trigger 7d4e2b1a-6c5f-4a3e-9d8c-2b1a0f9e8d7c

Options:
  --json                         Print the answer as JSON.
  --timeout <seconds>            How long to wait for the answer. Default 30.

Needs WSW_AUTO_SCHEDULE_API_KEY.
`,

  account: `Usage: wsw account [options]

Shows whose key this is: its name and prefix, its product and who created it. It never shows the key
itself and costs no capture, so it is also a quick check that a key works.

Options:
  --auto-schedule                Check the Auto Schedule key instead of the Instant Snap one.
  --json                         Print the answer as JSON.
  --timeout <seconds>            How long to wait for the answer. Default 30.
`,

  "render-link": `Usage: wsw render-link <url> [options]

Prints a render link: a signed URL that is itself a screenshot, for an <img> tag, an email or a social
preview. It is made here and sends nothing; each view of the link that is not cached makes one capture.

  wsw render-link https://example.com --format webp --thumb-width 400

Needs WSW_RENDER_SECRET, the key's render secret (API Keys, Render links), and the key's prefix: from
--key-prefix, or from WSW_INSTANT_SNAP_API_KEY.

Link:
  --key-prefix <prefix>          The key's 12-character prefix, if WSW_INSTANT_SNAP_API_KEY is not its key.
  --ttl <seconds>                How long a capture of the link is served from cache, 3600 to 2592000.
                                 Default: a day.
  -f, --format <format>          png (default), jpeg or webp.
  --thumb-width <px>             Shrink the image to this width, 16 to 3840.
  --html                         Print an <img> tag instead of the bare link.
  --json                         Print { "url": ... } instead.

Page:
  --width <px>, --height <px>    The browser window. Default 1920 × 1080.
  --scale <factor>               The device scale factor, 1 to 3.
  --mobile, --device <name>      Emulate a phone or tablet ("wsw devices").
  --full-page                    The whole page, not just the window.
  --max-height <px>              The tallest a full-page image may be.
  --zoom <percent>               50 to 100.
  --allow-ads, --allow-pop-ups, --press-escape
  --click <css>, --hide <css>, --hover <css>, --element <xpath>
  --country <code>, --locale <tag>, --time-zone <zone>
  --page-timeout <seconds>, --scroll-delay <ms>
`,

  devices: `Usage: wsw devices [--json]

Lists the phones and tablets "--device" accepts, one per line.
`,

  countries: `Usage: wsw countries [--json]

Lists the countries "--country" accepts, one per line.
`,

  defaults: `Usage: wsw defaults

Prints, as JSON, the value each capture option takes when you leave it out, and the limits. Needs no key.
`,
};
