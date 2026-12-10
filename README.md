# @reasonable-stack/logger

A reasonably good lightweight logger.

Five methods, one per [syslog][syslog] severity from `error` down to `debug`,
written to `stdout` / `stderr` as either colored text for terminals or one JSON
object per line for log collectors. No transports, no child loggers, no
dependencies.

[syslog]: https://datatracker.ietf.org/doc/html/rfc5424#section-6.2.1

## Installation

```sh
npm install @reasonable-stack/logger
```

## Quick start

```ts
import { createLogger } from '@reasonable-stack/logger';

const log = createLogger({ level: 'debug' });

log.debug('connecting to the database');
log.info('server listening on :3000');
log.warning('config file not found, using defaults');
log.error(new Error('connection refused'));
```

```text
14:03:07.512 [ 4242] [DBG] connecting to the database
14:03:07.512 [ 4242] [INF] server listening on :3000
14:03:07.513 [ 4242] [WRN] config file not found, using defaults
14:03:07.513 [ 4242] [ERR] Error: connection refused
```

## Levels

| method    | name      | severity | label | accepts           | stream   |
| :-------- | :-------- | -------: | :---- | :---------------- | :------- |
| `error`   | `ERROR`   |        3 | `ERR` | `string \| Error` | `stderr` |
| `warning` | `WARNING` |        4 | `WRN` | `string \| Error` | `stdout` |
| `notice`  | `NOTICE`  |        5 | `NTC` | `string`          | `stdout` |
| `info`    | `INFO`    |        6 | `INF` | `string`          | `stdout` |
| `debug`   | `DEBUG`   |        7 | `DBG` | `string`          | `stdout` |

A logger writes entries at its `level` and every level more severe (lower
number) than it. Methods for less severe levels are no-ops.

```ts
const log = createLogger({ level: 'warning' });

log.warning('disk 90% full'); // written
log.info('request handled');  // ignored
```

## Options

| option   | type               | default           | description                        |
| :------- | :----------------- | :---------------- | :--------------------------------- |
| `level`  | `Level`            | `'info'`          | least severe level written         |
| `json`   | `boolean`          | `false`           | one JSON object per line           |
| `format` | `FormatterFactory` | `undefined`       | custom formatter, wins over `json` |
| `silent` | `boolean`          | `false`           | only write errors, ignores `level` |
| `colors` | `boolean`          | unless `NO_COLOR` | ANSI colors in `pretty` output     |

`Level` is one of `'error'`, `'warning'`, `'notice'`, `'info'` or `'debug'`,
always in lowercase.

## Output formats

The default, `pretty`, is meant for a human reading a terminal: the time of
day in UTC (dimmed), the process id padded to five characters (dimmed), the
level label (colored by severity) and the message.

```text
17:57:26.351 [ 4242] [INF] server started
```

Colors are on unless the [`NO_COLOR`][no-color] environment variable is set
to a non-empty value, which always wins: `colors: true` doesn't bring them
back. Pass `colors: false` to turn them off for a logger writing to a file or
a collector. The `json` formatter never has colors.

[no-color]: https://no-color.org

With `json: true`, each entry is a single line of JSON, with the timestamp as a
full ISO 8601 string in UTC:

```ts
const log = createLogger({ json: true });

log.error(new RangeError('page must be positive'));
// => {"pid":4242,"level":"ERROR","message":"RangeError: page must be positive","timestamp":"2026-11-26T17:57:26.351Z"}
```

## Custom formatters

The `format` option takes a `FormatterFactory`. The logger calls it once with
its `FormatOptions` and gets back a `Formatter`, a function from a `LogEntry`
to a string. The logger trims whatever the `Formatter` returns and adds a
single trailing newline.

| field       | type              | description                                |
| :---------- | :---------------- | :----------------------------------------- |
| `pid`       | `number`          | the id of the process that logged it       |
| `level`     | `object`          | `{ severity, name, abv, stream, primary }` |
| `message`   | `string \| Error` | exactly what was passed to a method        |
| `timestamp` | `Date`            | when the method was called                 |

`FormatOptions` is `{ colors, paint }`: `colors` is the logger's `colors`
option, and `paint(style, str)` returns `style(str)` when colors are on and
`str` untouched when they're off. A level's `primary` is the style its label
is colored with:

```ts
import { createLogger, type FormatterFactory } from '@reasonable-stack/logger';

const short: FormatterFactory = ({ paint }) => ({ level, message }) =>
  `${paint(level.primary, level.abv)} ${message}`;

const log = createLogger({ format: short });

log.warning('careful'); // => WRN careful
```

Both built-in factories are exported as `formatters.pretty` and
`formatters.json`, so a custom one can build on them:

```ts
import { createLogger, formatters, type FormatterFactory } from '@reasonable-stack/logger';

const tagged: FormatterFactory = (options) => {
  const pretty = formatters.pretty(options);

  return (entry) => `[api] ${pretty(entry)}`;
};

const log = createLogger({ format: tagged });

log.info('worker ready'); // => [api] 17:57:26.351 [ 4242] [INF] worker ready
```

## Things worth knowing

- **`silent` still writes errors.** It raises the threshold to `'error'`, it
  doesn't turn the logger off.
- **Errors lose their stack.** Both built-in formatters render an `Error` as
  `` `${name}: ${message}` ``; the stack trace and `cause` are dropped. Write a
  custom formatter if you need them.
- **Colors don't follow the terminal.** Only `NO_COLOR` and the `colors`
  option turn them off: output piped to a file keeps its ANSI escape codes
  unless you pass `colors: false`.
- **Pretty timestamps are UTC time only**, with no date and no offset.
- **Pretty messages fit on one line.** Each line of a multi-line message is
  trimmed and they're joined with spaces. `json` keeps the message as is.
- **Node.js or Bun only.** Entries are written with `process.stdout` and
  `process.stderr`, so it won't run in a browser.

## License

[MIT](./LICENSE)
