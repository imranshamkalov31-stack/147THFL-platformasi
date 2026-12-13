import dotenv from 'dotenv';

const legacyAdminPlaceholders = new Set(['info147admin!passwd', 'Demo1234!']);
if (
  process.env.SEED_ADMIN_PASSWORD &&
  legacyAdminPlaceholders.has(process.env.SEED_ADMIN_PASSWORD.trim())
) {
  delete process.env.SEED_ADMIN_PASSWORD;
}

dotenv.config();
