import {
  AuthenticationError,
  WebsiteScreenshotWorldError,
} from "@websitescreenshotworld/sdk";
import { COMMANDS, parseCommand } from "./commands.js";
import { HELP } from "./help.js";
import { UsageError, type Io } from "./io.js";
import { VERSION } from "./version.js";

/**
 * Runs `wsw` with `args` (without the node and script paths) and returns the exit code: 0 when it
 * worked, 1 when the API or the network refused, 2 when the command line itself was wrong.
 */
export async function main(args: string[], io: Io): Promise<number> {
  const [name, ...rest] = args;

  if (
    name === undefined ||
    name === "help" ||
    name === "--help" ||
    name === "-h"
  ) {
    const topic =
      name === "help" && rest[0] !== undefined ? HELP[rest[0]] : undefined;
    io.stdout.write(topic ?? HELP.wsw);
    return 0;
  }
  if (name === "--version" || name === "-v") {
    io.stdout.write(`${VERSION}\n`);
    return 0;
  }

  const command = COMMANDS[name];
  if (command === undefined) {
    io.stderr.write(
      `wsw: there is no command "${name}". Run "wsw help" for the list.\n`,
    );
    return 2;
  }

  try {
    const parsed = parseCommand(name, command, rest, io);
    if (parsed === null) return 0;
    return await command.run(parsed.values, parsed.positionals, io);
  } catch (error) {
    return report(error, name, io);
  }
}

function report(error: unknown, name: string, io: Io): number {
  if (error instanceof UsageError) {
    io.stderr.write(
      `wsw ${name}: ${error.message}\nRun "wsw ${name} --help" for its options.\n`,
    );
    return 2;
  }
  // The client refuses before sending when a key is missing; say how to set it from a shell.
  if (error instanceof AuthenticationError && error.httpStatus === null) {
    const variable = error.message.includes("Auto Schedule")
      ? "WSW_AUTO_SCHEDULE_API_KEY"
      : "WSW_INSTANT_SNAP_API_KEY";
    io.stderr.write(
      `wsw ${name}: no API key. Set ${variable}, for example: export ${variable}=...\n` +
        "Create keys in the dashboard, Developer Tools, API Keys.\n",
    );
    return 1;
  }
  if (error instanceof WebsiteScreenshotWorldError) {
    const code = error.errorCode === null ? "" : ` (${error.errorCode})`;
    const wait =
      error.retryAfterSeconds === null
        ? ""
        : ` Try again in ${String(error.retryAfterSeconds)} s.`;
    io.stderr.write(`wsw ${name}: ${error.message}${code}${wait}\n`);
    return 1;
  }
  // Anything else is a file that could not be written, or a bug: say what it was, without a stack trace.
  io.stderr.write(
    `wsw ${name}: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  return 1;
}
