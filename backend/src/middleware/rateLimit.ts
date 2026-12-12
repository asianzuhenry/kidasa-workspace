import { rateLimit } from 'express-rate-limit';

const base = { standardHeaders: true, legacyHeaders: false } as const;

const tooMany = (message: string) => ({
  error: { message, code: 'RATE_LIMITED' },
});

export const apiLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
  message: tooMany('Too many requests, please slow down'),
});

export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: tooMany('Too many attempts, please try again later'),
});

export const contactLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 8,
  message: tooMany('Too many messages sent, please try again later'),
});

export const voteLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 40,
  message: tooMany('Too many votes, please slow down'),
});
