import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { connectDb, disconnectDb } from '../config/db';
import { User } from '../models/User';

/**
 * Secure initialisation of the platform owner. This is the ONLY way a super administrator
 * is created: there is no public endpoint for it.
 *
 * Reads SUPER_ADMIN_EMAIL / SUPER_ADMIN_PASSWORD / SUPER_ADMIN_NAME from the environment.
 */
export async function ensureSuperAdmin(): Promise<'created' | 'exists'> {
  const email = env.SUPER_ADMIN_EMAIL?.toLowerCase();
  const password = env.SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in your environment first.');
  }
  if (password.length < 10) throw new Error('SUPER_ADMIN_PASSWORD must be at least 10 characters.');

  const existing = await User.findOne({ role: 'super_admin' });
  if (existing) return 'exists';

  await User.create({
    name: env.SUPER_ADMIN_NAME,
    email,
    passwordHash: await bcrypt.hash(password, env.BCRYPT_COST),
    role: 'super_admin',
    status: 'active',
  });
  return 'created';
}

if (require.main === module) {
  (async () => {
    await connectDb();
    const result = await ensureSuperAdmin();
    // eslint-disable-next-line no-console
    console.log(result === 'created' ? `Super administrator created: ${env.SUPER_ADMIN_EMAIL}` : 'A super administrator already exists. Nothing changed.');
    await disconnectDb();
  })().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err.message);
    process.exit(1);
  });
}
