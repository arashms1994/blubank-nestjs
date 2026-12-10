import { getPinoOptions } from './logging.js';

describe('Pino logging options', () => {
  it('redacts enrollment passwords from request logs', () => {
    const options = getPinoOptions({ NODE_ENV: 'production', LOG_LEVEL: 'silent' });

    expect(options.redact.paths).toEqual(
      expect.arrayContaining(['req.body.password', 'body.password']),
    );
  });
});
