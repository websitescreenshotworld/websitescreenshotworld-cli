# Releasing

1. Move the "Unreleased" section of `CHANGELOG.md` under the new version and date.
2. Set the version in `package.json` (and `src/version.ts`, which `wsw --version` prints), then run `npm install`
   so `package-lock.json` follows.
3. Commit, then tag that commit `v<version>`, such as `v0.1.1`, and push the tag.
4. The tag's workflow runs the tests again and publishes `@websitescreenshotworld/cli` to npm through trusted
   publishing, with a provenance statement. No token is stored anywhere.

The command line has its own version. When `@websitescreenshotworld/sdk` releases, pin the new version exactly in
`package.json` and release the command line too if it changes anything a user sees.

## The first release

npm only lets you set up trusted publishing for a package that already exists, and it refused a `0.0.0-stage`
placeholder, so 0.1.0 was published by hand (without a provenance statement); the tag's workflow then finds it on
npm and skips publishing. Before the next release, add the trusted publisher on npmjs.com (`@websitescreenshotworld/cli`,
Settings, Trusted Publisher, GitHub Actions: organization `websitescreenshotworld`, repository
`websitescreenshotworld-cli`, workflow `ci.yml`, environment `npm`). npm expires a trusted publisher that has not
published within 48 hours, so add it shortly before tagging.
