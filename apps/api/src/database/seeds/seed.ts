/**
 * Idempotent seed runner. Iteration 1: no entities yet — exit cleanly.
 * Iteration 2+ will populate tenants, roles, users.
 */
import 'reflect-metadata';
import { AppDataSource } from '../data-source';

async function main(): Promise<void> {
  await AppDataSource.initialize();
  try {
    // eslint-disable-next-line no-console
    console.info('[seed] No seed data for current iteration. Exiting cleanly.');
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[seed] failed:', err);
  process.exit(1);
});
