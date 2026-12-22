import { env } from './config/env';
import { connectDb, disconnectDb } from './config/db';
import { logger } from './config/logger';
import { createApp } from './app';
import { checkR2 } from './services/images';
import { ensureSuperAdmin } from './scripts/createSuperAdmin';

async function main() {
  await connectDb();
  // Optional one-time bootstrap: only runs when BOTH variables are set; no-op if a super admin already exists.
  if (env.SUPER_ADMIN_EMAIL && env.SUPER_ADMIN_PASSWORD) {
    try {
      const result = await ensureSuperAdmin();
      logger.info(result === 'created' ? `Super administrator created: ${env.SUPER_ADMIN_EMAIL}. Remove SUPER_ADMIN_PASSWORD from the environment now.` : 'Super administrator already exists.');
    } catch (err) {
      logger.error(`Super admin bootstrap failed: ${(err as Error).message}`);
    }
  }
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info(`KIDASA API listening on :${env.PORT} (${env.NODE_ENV})`);
    logger.info(`Image storage: ${env.useR2 ? 'Cloudflare R2' : env.useCloudinary ? 'Cloudinary' : 'local driver (backend/uploads)'}`);
    void checkR2(logger);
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
