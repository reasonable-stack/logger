export type Expand<T> = T extends object ? { [K in keyof T]: T[K] } : never;

const ASCII_STYLES = {
  black:   { open: '\x1b[30m', close: '\x1b[0m' },
  blue:    { open: '\x1b[34m', close: '\x1b[0m' },
  bold:    { open: '\x1b[1m',  close: '\x1b[0m' },
  cyan:    { open: '\x1b[36m', close: '\x1b[0m' },
  dim:     { open: '\x1b[2m',  close: '\x1b[0m' },
  green:   { open: '\x1b[32m', close: '\x1b[0m' },
  magenta: { open: '\x1b[35m', close: '\x1b[0m' },
  red:     { open: '\x1b[31m', close: '\x1b[0m' },
  white:   { open: '\x1b[37m', close: '\x1b[0m' },
  yellow:  { open: '\x1b[33m', close: '\x1b[0m' },
} as const;

export const ascii: Expand<{
  [K in keyof typeof ASCII_STYLES]: (str: string) => string;
} & {
  readonly default: (str: string) => string;
}> = Object.fromEntries(
  Object.entries(ASCII_STYLES)
        .map(([key, { open, close }]) => [key, (str: string) => `${open}${str}${close}`])
        .concat([['default', (str: string) => str]]),
);

export const lowercase = <T extends string>(str: T): Lowercase<T> => str.toLowerCase() as Lowercase<T>;
