#!/usr/bin/env node
import { main } from '../src/cli.js';
import { C, paint } from '../src/ui.js';

process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

main(process.argv).catch((error: unknown) => {
  const failure = error as { name?: string; message?: string } | null;
  if (failure?.name === 'PromptAbort') {
    process.exitCode = 130;
    return;
  }
  console.error(
    failure?.message
      ? `\n  ${paint(C.red, '✘')} ${failure.message}\n`
      : error,
  );
  process.exitCode = 1;
});
