import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from 'bun:test';
import { type FormatOptions, type FormatterFactory, type LogEntry, createLogger, formatters } from './index.js';

const NOW = new Date('2026-11-26T17:57:26.351Z');
const PID = process.pid.toString().padStart(5, ' ');

let stdout: string[];
let stderr: string[];

beforeEach(() => {
  stdout = [];
  stderr = [];

  setSystemTime(NOW);
  spyOn(process.stdout, 'write').mockImplementation((chunk) => stdout.push(String(chunk)) > 0);
  spyOn(process.stderr, 'write').mockImplementation((chunk) => stderr.push(String(chunk)) > 0);
});

afterEach(() => {
  setSystemTime();
  (process.stdout.write as any).mockRestore();
  (process.stderr.write as any).mockRestore();
});

const logAll = (log: ReturnType<typeof createLogger>) => {
  log.error('e');
  log.warning('w');
  log.notice('n');
  log.info('i');
  log.debug('d');
};

// Logs a warning from a fresh process, since NO_COLOR is only read on load.
const warnWith = (NO_COLOR: string, options = '') => Bun.spawnSync({
  cmd: [
    process.execPath,
    '-e',
    `import { createLogger } from '${import.meta.dir}/index.ts'; createLogger(${options}).warning('careful');`,
  ],
  env: { ...process.env, NO_COLOR },
}).stdout.toString();

const written = () => [...stderr, ...stdout].map((line) => JSON.parse(line).message);

describe('levels', () => {
  test.each([
    ['error',   ['e']],
    ['warning', ['e', 'w']],
    ['notice',  ['e', 'w', 'n']],
    ['info',    ['e', 'w', 'n', 'i']],
    ['debug',   ['e', 'w', 'n', 'i', 'd']],
  ] as const)('level %p writes %p', (level, expected) => {
    logAll(createLogger({ level, json: true }));

    expect(written()).toEqual([...expected]);
  });

  test('defaults to info', () => {
    logAll(createLogger({ json: true }));

    expect(written()).toEqual(['e', 'w', 'n', 'i']);
  });

  test('silent only writes errors, whatever the level', () => {
    logAll(createLogger({ silent: true, level: 'debug', json: true }));

    expect(written()).toEqual(['e']);
  });

  test('errors go to stderr, everything else to stdout', () => {
    logAll(createLogger({ level: 'debug', json: true }));

    expect(stderr.map((line) => JSON.parse(line).message)).toEqual(['e']);
    expect(stdout.map((line) => JSON.parse(line).message)).toEqual(['w', 'n', 'i', 'd']);
  });
});

describe('json', () => {
  test('writes one JSON object per line', () => {
    createLogger({ json: true }).info('server started');

    expect(stdout).toEqual([`{"pid":${process.pid},"level":"INFO","message":"server started","timestamp":"2026-11-26T17:57:26.351Z"}\n`]);
  });

  test('renders errors as name and message', () => {
    createLogger({ json: true }).error(new RangeError('page must be positive'));

    expect(JSON.parse(stderr[0]!).message).toBe('RangeError: page must be positive');
  });

  test('keeps multi-line messages as they are', () => {
    createLogger({ json: true }).info('first\nsecond');

    expect(JSON.parse(stdout[0]!).message).toBe('first\nsecond');
  });

  test('has no colors, even when they are on', () => {
    createLogger({ json: true, colors: true }).warning('careful');

    expect(stdout[0]).not.toContain('\x1b[');
  });
});

describe('pretty', () => {
  test('writes the UTC time, the pid, the level label and the message', () => {
    createLogger({ colors: false }).info('server started');

    expect(stdout).toEqual([`17:57:26.351 [${PID}] [INF] server started\n`]);
  });

  test('renders errors as name and message', () => {
    createLogger({ colors: false }).error(new TypeError('boom'));

    expect(stderr).toEqual([`17:57:26.351 [${PID}] [ERR] TypeError: boom\n`]);
  });

  test('joins multi-line messages into one line', () => {
    createLogger({ colors: false }).info('first\n  second  \nthird\n');

    expect(stdout).toEqual([`17:57:26.351 [${PID}] [INF] first second third\n`]);
  });

  test('dims the time and the pid, and colors the label by severity', () => {
    logAll(createLogger({ level: 'debug', colors: true }));

    const prefix = `\x1b[2m17:57:26.351\x1b[0m [\x1b[2m${PID}\x1b[0m]`;

    expect([...stderr, ...stdout]).toEqual([
      `${prefix} [\x1b[31mERR\x1b[0m] e\n`,
      `${prefix} [\x1b[33mWRN\x1b[0m] w\n`,
      `${prefix} [\x1b[36mNTC\x1b[0m] n\n`,
      `${prefix} [INF] i\n`,
      `${prefix} [\x1b[2mDBG\x1b[0m] d\n`,
    ]);
  });
});

describe('colors', () => {
  test('are on by default', () => {
    createLogger().warning('careful');

    expect(stdout[0]).toContain('\x1b[33mWRN\x1b[0m');
  });

  test('are off when NO_COLOR is set', () => {
    const output = warnWith('1');

    expect(output).toContain('[WRN] careful');
    expect(output).not.toContain('\x1b[');
  });

  test('stay on when NO_COLOR is empty', () => {
    expect(warnWith('')).toContain('\x1b[33mWRN\x1b[0m');
  });

  test('stay off when NO_COLOR is set, even with colors: true', () => {
    const output = warnWith('1', '{ colors: true }');

    expect(output).toContain('[WRN] careful');
    expect(output).not.toContain('\x1b[');
  });
});

describe('custom formatters', () => {
  test('win over json, get the options once and then each entry', () => {
    const options: FormatOptions[] = [];
    const entries: LogEntry[] = [];
    const format: FormatterFactory = (opts) => (options.push(opts), (entry) => (entries.push(entry), 'custom'));

    const log = createLogger({ format, json: true, colors: false });
    log.notice('hello');
    log.notice('again');

    expect(stdout).toEqual(['custom\n', 'custom\n']);
    expect(options).toEqual([{ colors: false, paint: expect.any(Function) }]);
    expect(entries).toEqual(['hello', 'again'].map((message) => ({
      pid: process.pid,
      level: expect.objectContaining({ name: 'NOTICE', severity: 5 }),
      message,
      timestamp: NOW,
    })));
  });

  test('get a paint that only styles when colors are on', () => {
    const shout = (str: string) => str.toUpperCase();
    const format: FormatterFactory = ({ paint }) => (entry) => paint(shout, String(entry.message));

    createLogger({ format, colors: true }).info('loud');
    createLogger({ format, colors: false }).info('quiet');

    expect(stdout).toEqual(['LOUD\n', 'quiet\n']);
  });

  test('have their output trimmed and end in a single newline', () => {
    createLogger({ format: () => () => '  padded \n\n' }).info('x');

    expect(stdout).toEqual(['padded\n']);
  });

  test('can build on the built-in ones', () => {
    const tagged: FormatterFactory = (options) => {
      const pretty = formatters.pretty(options);

      return (entry) => `[api] ${pretty(entry)}`;
    };

    createLogger({ format: tagged, colors: false }).info('worker ready');

    expect(stdout).toEqual([`[api] 17:57:26.351 [${PID}] [INF] worker ready\n`]);
  });
});
