# Contributing

Thanks for helping.

- **The API is called through the Node.js client.** A new API option or field goes into
  [websitescreenshotworld-node](https://github.com/websitescreenshotworld/websitescreenshotworld-node) first; this
  repository then pins the release that has it and adds the flag.
- **The tests use a fake API.** `test/cli.test.ts` runs each command with a `fetch` that records the request and
  answers from a queue, so the tests need no key and no network.

Install and test (Node.js 22 or later):

```sh
git clone https://github.com/websitescreenshotworld/websitescreenshotworld-cli.git
cd websitescreenshotworld-cli
npm ci
npm run lint
npm test
```

Keep pull requests to one change, and add a line to `CHANGELOG.md` under "Unreleased".
