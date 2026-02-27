/**
 * scripts/dev.mjs — One-command dev runner using only Node built-ins.
 * Spawns both server and client workspaces in parallel.
 * Works on Windows (cmd/PowerShell) and Unix (bash/zsh).
 *
 * Usage: node scripts/dev.mjs
 */
import { spawn } from 'child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

/** Kill a process tree. On Windows uses taskkill /T. */
function killTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    if (isWin) {
      spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      process.kill(-child.pid, 'SIGTERM');
    }
  } catch {
    // already dead
  }
}

const children = [];
let exiting = false;

function cleanup(code) {
  if (exiting) return;
  exiting = true;
  for (const c of children) killTree(c);
  process.exit(code ?? 0);
}

// Trap signals
process.on('SIGINT', () => cleanup(0));
process.on('SIGTERM', () => cleanup(0));

function spawnWorkspace(name, color) {
  const prefix = `[\x1b[${color}m${name}\x1b[0m] `;
  const child = spawn(npmCmd, ['run', 'dev', `--workspace=packages/${name}`], {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: process.cwd(),
    // On Unix, create process group so we can kill the whole tree
    ...(isWin ? {} : { detached: true }),
    shell: false,
  });

  child.stdout.on('data', (d) => {
    for (const line of d.toString().split('\n').filter(Boolean)) {
      process.stdout.write(prefix + line + '\n');
    }
  });

  child.stderr.on('data', (d) => {
    for (const line of d.toString().split('\n').filter(Boolean)) {
      process.stderr.write(prefix + line + '\n');
    }
  });

  child.on('exit', (code) => {
    if (!exiting) {
      console.error(`${prefix}exited with code ${code}`);
      cleanup(code || 1);
    }
  });

  children.push(child);
  return child;
}

console.log('Starting Gtamin\'s OSINT dev server...\n');
spawnWorkspace('server', '33');  // green
spawnWorkspace('client', '36');  // cyan
