import { afterEach, beforeEach, describe, expect, setSystemTime, spyOn, test } from 'bun:test';
import { type Formatter, createLogger, formatters } from './index.js';

const NOW = new Date('2026-11-26T17:57:26.351Z');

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

    expect(stdout).toEqual(['{"level":"INFO","message":"server started","timestamp":"2026-11-26T17:57:26.351Z"}\n']);
  });

  test('renders errors as name and message', () => {
    createLogger({ json: true }).error(new RangeError('page must be positive'));

    expect(JSON.parse(stderr[0]!).message).toBe('RangeError: page must be positive');
  });

  test('has no colors, even when they are on', () => {
    createLogger({ json: true, colors: true }).warning('careful');

    expect(stdout[0]).not.toContain('\x1b[');
  });
});

describe('pretty', () => {
  test('writes the UTC time, the level label and the message', () => {
    createLogger({ colors: false }).info('server started');

    expect(stdout).toEqual(['17:57:26.351 [INF] server started\n']);
  });

  test('renders errors as name and message', () => {
    createLogger({ colors: false }).error(new TypeError('boom'));

    expect(stderr).toEqual(['17:57:26.351 [ERR] TypeError: boom\n']);
  });

  test('dims the time and colors the label by severity', () => {
    logAll(createLogger({ level: 'debug', colors: true }));

    expect([...stderr, ...stdout]).toEqual([
      '\x1b[2m17:57:26.351\x1b[0m [\x1b[31mERR\x1b[0m] e\n',
      '\x1b[2m17:57:26.351\x1b[0m [\x1b[33mWRN\x1b[0m] w\n',
      '\x1b[2m17:57:26.351\x1b[0m [\x1b[36mNTC\x1b[0m] n\n',
      '\x1b[2m17:57:26.351\x1b[0m [INF] i\n',
      '\x1b[2m17:57:26.351\x1b[0m [\x1b[2mDBG\x1b[0m] d\n',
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
  test('win over json, and get the entry and the options', () => {
    const calls: Parameters<Formatter>[] = [];
    const format: Formatter = (...args) => (calls.push(args), 'custom');

    createLogger({ format, json: true, colors: false }).notice('hello');

    expect(stdout).toEqual(['custom\n']);
    expect(calls).toEqual([[
      { level: expect.objectContaining({ name: 'NOTICE', severity: 5 }), message: 'hello', timestamp: NOW },
      { colors: false },
    ]]);
  });

  test('have their output trimmed and end in a single newline', () => {
    createLogger({ format: () => '  padded \n\n' }).info('x');

    expect(stdout).toEqual(['padded\n']);
  });

  test('can build on the built-in ones', () => {
    const withPid: Formatter = (entry, options) => `[42] ${formatters.pretty(entry, options)}`;

    createLogger({ format: withPid, colors: false }).info('worker ready');

    expect(stdout).toEqual(['[42] 17:57:26.351 [INF] worker ready\n']);
  });
});
