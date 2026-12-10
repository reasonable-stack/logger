import { u } from './utils.js';

export type Level = keyof typeof LEVEL;
export type FormatOptions = { colors: boolean, paint: (style: u.self<string>, str: string) => string };
export type Formatter = (entry: LogEntry) => string;
export type FormatterFactory = (options: FormatOptions) => Formatter;

export type LogEntry = {
  pid: number;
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
  error:   { severity: 3, name: 'ERROR',   abv: 'ERR', stream: process.stderr, primary: u.red          },
  warning: { severity: 4, name: 'WARNING', abv: 'WRN', stream: process.stdout, primary: u.yellow       },
  notice:  { severity: 5, name: 'NOTICE',  abv: 'NTC', stream: process.stdout, primary: u.cyan         },
  info:    { severity: 6, name: 'INFO',    abv: 'INF', stream: process.stdout, primary: u.self<string> },
  debug:   { severity: 7, name: 'DEBUG',   abv: 'DBG', stream: process.stdout, primary: u.dim          },
} as const;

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
  format?: FormatterFactory;
  colors?: boolean;
} = {}) => {
  const minSeverity = silent ? LEVEL.error.severity
                    : LEVEL[level].severity;
  const paint       = colors ? ((style: u.self<string>, str: string) => style(str))
                    : ((_: u.self<string>, str: string) => str);
  const formatter   = (format ?? (json ? formatters.json : formatters.pretty))({ colors, paint });

  const instance: any = {};
  const pid           = process.pid;

  for (const [name, level] of Object.entries(LEVEL)) {
    instance[name.toLowerCase()] = level.severity <= minSeverity
      ? createMethod({ pid, level, formatter })
      : () => { };
  }

  return instance as Logger;
};

const createMethod = ({
  pid,
  level,
  formatter,
}: {
  pid: number;
  level: typeof LEVEL[keyof typeof LEVEL];
  formatter: Formatter;
}) => (message: string | Error) => level.stream.write(formatter({
  pid,
  level,
  message,
  timestamp: new Date(),
}).trim() + '\n');

const messageOf = (value: string | Error): string => typeof value === 'string'
  ? value
  : `${value.name}: ${value.message}`;

const jsonFormatter: FormatterFactory = () => (entry) => JSON.stringify({
  pid: entry.pid,
  level: entry.level.name,
  message: messageOf(entry.message),
  timestamp: entry.timestamp.toISOString(),
});

const standardFormatter: FormatterFactory = ({ colors, paint }) => ({
  pid,
  level: { abv, primary },
  message,
  timestamp,
}) => {
  const id  = pid.toString().padStart(5, ' ');
  const msg = messageOf(message).split('\n')
                                .map(str => str.trim())
                                .join(' ')
                                .trim();

  const ts = ''
    + timestamp.getUTCHours().toString().padStart(2, '0')
    + ':' + timestamp.getUTCMinutes().toString().padStart(2, '0')
    + ':' + timestamp.getUTCSeconds().toString().padStart(2, '0')
    + '.' + timestamp.getUTCMilliseconds().toString().padStart(3, '0');

  return `${paint(u.dim, ts)} [${paint(u.dim, id)}] [${paint(primary, abv)}] ${msg}\n`;
};

export const formatters = {
  json: jsonFormatter,
  pretty: standardFormatter,
};
