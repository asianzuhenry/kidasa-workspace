import { env } from './config/env';
import { connectDb, disconnectDb } from './config/db';
import { logger } from './config/logger';
import { createApp } from './app';

async function main() {
  await connectDb();
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`KIDASA API listening on :${env.PORT} (${env.NODE_ENV})`);
    logger.info(`Image storage: ${env.useR2 ? 'Cloudflare R2' : env.useCloudinary ? 'Cloudinary' : 'local driver (backend/uploads)'}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => logger.error(`Unhandled rejection: ${reason}`));
}

main().catch((err) => {
  logger.error(`Failed to start server: ${err?.stack ?? err}`);
  process.exit(1);
});
