#!/usr/bin/env node
/**
 * Next.js CLI launcher that gracefully translates Vite-style flags
 * (such as --host / --host=0.0.0.0 / --port=3000) into Next.js flags (-H / -p).
 */
import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

const rawArgs = process.argv.slice(2);
const mode = rawArgs[0] === 'start' ? 'start' : 'dev';
const rest = rawArgs[0] === 'dev' || rawArgs[0] === 'start' ? rawArgs.slice(1) : rawArgs;

let port = process.env.PORT || '3000';
let host = process.env.HOSTNAME || '0.0.0.0';
const passthrough = [];

for (let i = 0; i < rest.length; i += 1) {
  const arg = rest[i];
  if (arg === '--host' || arg === '-H' || arg === '--hostname') {
    const next = rest[i + 1];
    if (next && !next.startsWith('-')) {
      host = next;
      i += 1;
    } else {
      host = '0.0.0.0';
    }
  } else if (arg.startsWith('--host=')) {
    host = arg.slice('--host='.length) || '0.0.0.0';
  } else if (arg.startsWith('--hostname=')) {
    host = arg.slice('--hostname='.length) || '0.0.0.0';
  } else if (arg === '--port' || arg === '-p') {
    const next = rest[i + 1];
    if (next && !next.startsWith('-')) {
      port = next;
      i += 1;
    }
  } else if (arg.startsWith('--port=')) {
    port = arg.slice('--port='.length) || '3000';
  } else if (arg === '--strictPort' || arg === '--open' || arg === '--force' || arg === '--clearScreen') {
    // Ignore Vite-only flags safely
  } else if (arg.startsWith('--clearScreen=') || arg.startsWith('--mode=')) {
    // Ignore Vite-only flags safely
  } else {
    passthrough.push(arg);
  }
}

const nextBin = path.resolve(process.cwd(), 'node_modules', 'next', 'dist', 'bin', 'next');
const child = spawn(process.execPath, [nextBin, mode, '-p', String(port), '-H', String(host), ...passthrough], {
  stdio: 'inherit',
  env: process.env,
});

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    if (!child.killed) child.kill(sig);
  });
}

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
