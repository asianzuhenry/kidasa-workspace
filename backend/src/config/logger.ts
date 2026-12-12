import winston from 'winston';
import { env } from './env';

export const logger = winston.createLogger({
  level: env.isProd ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    env.isProd
      ? winston.format.json()
      : winston.format.printf(({ timestamp, level, message, stack }) =>
          `${timestamp} ${level.toUpperCase()} ${stack ?? message}`,
        ),
  ),
  transports: [new winston.transports.Console()],
});
