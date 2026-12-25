/**
 * Runs on this machine what GitHub runs on a push, so that a failure shows before the push:
 *
 *     npm run test:ci              every command of the workflow
 *     npm run test:ci -- e2e       those of one job
 *     npm run test:ci -- --fast    at the full speed of the machine
 *
 * The commands are read from .github/workflows/ci.yml. They run on a clean checkout of the last
 * commit, so that a file which was never committed is missed here too, with as many workers as a
 * shared runner has room for. On a Mac the browser tests are held to the slow cores, where they take
 * about twice as long as on GitHub: what passes here has time to spare there. That is half an hour
 * for all of them, during which the fast cores stay free.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** The jobs that test; the third deploys. */
const JOBS = ['check', 'e2e'];
/** A shared runner has four cores. */
const CORES = 4;

const args = process.argv.slice(2);
const fast = args.includes('--fast');
const wanted = args.filter((a) => a !== '--fast');
const unknown = wanted.filter((a) => !JOBS.includes(a));
if (unknown.length) fail(`There is no job ${unknown.join(', ')}: choose from ${JOBS.join(', ')}.`);

const git = (...command) => {
  const { status, stdout, stderr } = spawnSync('git', command, { encoding: 'utf8' });
  if (status !== 0) fail(stderr);
  return stdout.trim();
};
process.chdir(git('rev-parse', '--show-toplevel'));

const planned = commands(wanted.length ? wanted : JOBS);

const left = git('status', '--porcelain');
console.log(`Testing ${git('log', '-1', '--format=%h %s')}`);
if (left) console.log(`Not committed, and so not tested:\n${left}`);

const folder = realpathSync(mkdtempSync(join(tmpdir(), 'km-atlas-ci-')));
const env = {
  ...process.env,
  CI: 'true',
  PORT: String(await freePort()),
  VITEST_MAX_WORKERS: String(CORES),
};
/**
 * The command as it runs here. Only the browser tests take longer on GitHub; and one of them that
 * needs its second try there is a failure to come, so it counts as one here.
 */
const here = (command) => {
  if (command !== 'npm run test:e2e') return command;
  const strict = `${command} -- --fail-on-flaky-tests`;
  return !fast && process.platform === 'darwin' ? `taskpolicy -b ${strict}` : strict;
};
const results = [];
// Ctrl-C ends the command that runs, and this script once it has cleaned up.
let stopped = false;
process.on('SIGINT', () => {});

git('worktree', 'add', '--quiet', '--detach', folder, 'HEAD');
try {
  for (const command of planned) {
    console.log(`\n$ ${here(command)}`);
    const started = Date.now();
    const { status, signal } = spawnSync(here(command), {
      cwd: folder,
      env,
      shell: true,
      stdio: 'inherit',
    });
    results.push({ command, passed: status === 0, seconds: (Date.now() - started) / 1000 });
    stopped = signal === 'SIGINT' || status === 130;
    if (stopped) break;
    // Without its packages nothing else can run; the other commands do not need one another.
    if (status !== 0 && command === 'npm ci') break;
  }
} finally {
  git('worktree', 'remove', '--force', folder);
  rmSync(folder, { recursive: true, force: true });
}

console.log();
for (const { command, passed, seconds } of results)
  console.log(`${passed ? '✓' : '✗'} ${command} (${duration(seconds)})`);
const good = !stopped && results.length > 0 && results.every((r) => r.passed);
console.log(good ? '\nAll passed.' : stopped ? '\nStopped.' : '\nNot ready to push.');
process.exit(good ? 0 : 1);

/** What these jobs of the workflow run, each command once: here they share one checkout. */
function commands(jobs) {
  const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');
  const found = jobs.flatMap((job) => {
    const text = new RegExp(`^  ${job}:\\n((?: {4}.*\\n|\\n)+)`, 'm').exec(workflow)?.[1] ?? '';
    const runs = [...text.matchAll(/^ {6}- run: (.+)$/gm)].map((m) => m[1]);
    // A step of another shape would be left out without a word.
    if (!runs.length || runs.length !== text.match(/\brun:/g).length)
      fail(`The commands of the job ${job} could not be read from the workflow.`);
    return runs;
  });
  // System packages are the runner's own affair.
  return [...new Set(found.map((c) => c.replace(' --with-deps', '')))];
}

/** A port that no other server on this machine uses. */
function freePort() {
  return new Promise((resolve) => {
    const server = createServer().listen(0, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function duration(seconds) {
  return seconds < 60
    ? `${seconds.toFixed(0)} s`
    : `${Math.floor(seconds / 60)} min ${Math.round(seconds % 60)} s`;
}

function fail(message) {
  console.error(message.trim());
  process.exit(1);
}
