// The color helpers read NO_COLOR once, when `src/utils.ts` loads, so it has
// to be cleared before any spec imports the logger. Specs that need it set
// run the logger in a subprocess.
delete process.env.NO_COLOR;
