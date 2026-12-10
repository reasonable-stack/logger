const NO_COLOR = typeof process.env['NO_COLOR'] !== 'string' ? false
               :        process.env['NO_COLOR'] !== ''       ? true
               : false;

export namespace u {
  export type ctor<T>   = new (...args: any[]) => T;
  export type expand<T> = T extends object ? { [K in keyof T]: T[K] }
                        : never;
  export type self<T>   = (value: T) => T;
  export type unwrap<T> = T extends Array<infer S>   ? S
                        : T extends Set<infer S>     ? S
                        : T extends WeakSet<infer S> ? S
                        : never;

  export const lowercase = <T extends string>(str: T): Lowercase<T> => str.toLowerCase() as Lowercase<T>;
  export const self      = <T>(value: T): T => value;

  export const black   = NO_COLOR ? self<string> : (str: string) => `\x1b[30m${str}\x1b[0m`;
  export const blue    = NO_COLOR ? self<string> : (str: string) => `\x1b[34m${str}\x1b[0m`;
  export const bold    = NO_COLOR ? self<string> : (str: string) => `\x1b[1m${str}\x1b[0m`;
  export const cyan    = NO_COLOR ? self<string> : (str: string) => `\x1b[36m${str}\x1b[0m`;
  export const dim     = NO_COLOR ? self<string> : (str: string) => `\x1b[2m${str}\x1b[0m`;
  export const green   = NO_COLOR ? self<string> : (str: string) => `\x1b[32m${str}\x1b[0m`;
  export const magenta = NO_COLOR ? self<string> : (str: string) => `\x1b[35m${str}\x1b[0m`;
  export const red     = NO_COLOR ? self<string> : (str: string) => `\x1b[31m${str}\x1b[0m`;
  export const white   = NO_COLOR ? self<string> : (str: string) => `\x1b[37m${str}\x1b[0m`;
  export const yellow  = NO_COLOR ? self<string> : (str: string) => `\x1b[33m${str}\x1b[0m`;

  export const raise = (error: Error | string | unknown): never => {
    if (error instanceof Error)    throw error;
    if (typeof error === 'string') throw new Error(error);
                                   throw new Error('Unknown error');
  };
}
