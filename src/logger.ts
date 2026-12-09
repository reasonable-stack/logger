import { u } from './utils.js';

export type Level = keyof typeof LEVEL;
export type Formatter = (entry: LogEntry, options: FormatOptions) => string;
export type FormatOptions = { colors: boolean };

export type LogEntry = {
  level: typeof LEVEL[keyof typeof LEVEL];
  message: string | Error;
  timestamp: Date;
};

export type Logger = {
  error:   (message: string | Error) => void;
  warning: (message: string | Error) => void;
  notice:  (message: string) => void;
  info:    (message: string) => void;
  debug:   (message: string) => void;
};

const LEVEL = {
  error:   { severity: 3, name: 'ERROR',   abv: 'ERR', stream: process.stderr },
  warning: { severity: 4, name: 'WARNING', abv: 'WRN', stream: process.stdout },
  notice:  { severity: 5, name: 'NOTICE',  abv: 'NTC', stream: process.stdout },
  info:    { severity: 6, name: 'INFO',    abv: 'INF', stream: process.stdout },
  debug:   { severity: 7, name: 'DEBUG',   abv: 'DBG', stream: process.stdout },
} as const;

const COLORS: {
  [K in Level]: (str: string) => string;
} = {
  error:   u.red,
  warning: u.yellow,
  notice:  u.cyan,
  info:    u.self,
  debug:   u.dim,
};

export const createLogger = ({
  silent = false,
  level  = 'info',
  json   = false,
  format = undefined,
  colors = !process.env.NO_COLOR,
}: {
  silent?: boolean;
  level?:  Level;
  json?:   boolean;
  format?: Formatter;
  colors?: boolean;
} = {}) => {
  const minSeverity = silent ? LEVEL.error.severity : LEVEL[level].severity;
  const formatter = format ?? (json ? formatters.json : formatters.pretty);
  const instance: any = {};

  for (const [name, level] of Object.entries(LEVEL)) {
    instance[name.toLowerCase()] = level.severity <= minSeverity
      ? createMethod({ level, formatter, options: { colors } })
      : () => { };
  }

  return instance as Logger;
};

const createMethod = ({
  level,
  formatter,
  options,
}: {
  level: typeof LEVEL[keyof typeof LEVEL];
  formatter: Formatter;
  options: FormatOptions;
}) => (message: string | Error) => level.stream.write(formatter({
  level,
  message,
  timestamp: new Date(),
}, options).trim() + '\n');

const messageOf = (value: string | Error): string => typeof value === 'string'
  ? value
  : `${value.name}: ${value.message}`;

const jsonFormatter: Formatter = (entry) => JSON.stringify({
  level: entry.level.name,
  message: messageOf(entry.message),
  timestamp: entry.timestamp.toISOString(),
});

const standardFormatter: Formatter = ({
  level,
  message,
  timestamp,
}, {
  colors,
}) => {
  const paint = (style: (str: string) => string, str: string) => colors ? style(str) : str;
  const abv = paint(COLORS[u.lowercase(level.name)], level.abv);
  const msg = messageOf(message);

  const ts = ''
    + timestamp.getUTCHours().toString().padStart(2, '0')
    + ':' + timestamp.getUTCMinutes().toString().padStart(2, '0')
    + ':' + timestamp.getUTCSeconds().toString().padStart(2, '0')
    + '.' + timestamp.getUTCMilliseconds().toString().padStart(3, '0');

  return `${paint(u.dim, ts)} [${abv}] ${msg}\n`;
};

export const formatters = {
  json: jsonFormatter,
  pretty: standardFormatter,
};
