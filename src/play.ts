import { createLogger } from './index';

const log = createLogger({ level: 'DEBUG' });

log.debug('This is a debug message');
log.info('This is an info message');
log.notice('This is a notice message');
log.warning('This is a warning message');
log.error('This is an error message');
