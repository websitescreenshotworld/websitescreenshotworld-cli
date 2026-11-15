/** Where a command reads its settings from and writes its output to. `bin.ts` passes the real ones. */
export interface Io {
  readonly env: Readonly<Record<string, string | undefined>>;
  /** Relative output paths are resolved against this directory. */
  readonly cwd: string;
  readonly stdout: { write(chunk: string | Uint8Array): unknown };
  readonly stderr: { write(text: string): unknown };
  /** A `fetch` for the client. Tests pass their own; otherwise the global one. */
  readonly fetch?: typeof fetch;
}

/** A mistake in the command line itself. Nothing was sent; the exit code is 2. */
export class UsageError extends Error {
  static {
    this.prototype.name = "UsageError";
  }
}
