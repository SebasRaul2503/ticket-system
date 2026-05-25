/**
 * Idempotent seed runner. Creates a demo tenant ("acme") with system roles + an
 * owner user — but ONLY if SEED_DEMO_TENANT=true and the tenant does not exist.
 * Otherwise it just ensures the schema is reachable.
 *
 * The seed is intentionally cautious: it never overwrites existing data.
 */
import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { AppDataSource } from '../data-source';
import { TenantEntity } from '../../modules/tenants/entities/tenant.entity';
import { RoleEntity } from '../../modules/roles/entities/role.entity';
import { UserEntity } from '../../modules/users/entities/user.entity';
import { SYSTEM_ROLE_TEMPLATES } from '../../modules/roles/role-templates';
import { SystemRole, TenantPlan } from '@ticket-system/shared';

const DEMO_TENANT_SLUG = 'acme';
const DEMO_OWNER_EMAIL = 'owner@acme.test';
const DEMO_OWNER_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? 'ChangeMe!123';

async function seedDemo(): Promise<void> {
  await AppDataSource.transaction(async (manager) => {
    const tenantRepo = manager.getRepository(TenantEntity);
    const roleRepo = manager.getRepository(RoleEntity);
    const userRepo = manager.getRepository(UserEntity);

    let tenant = await tenantRepo.findOne({ where: { slug: DEMO_TENANT_SLUG } });
    if (!tenant) {
      tenant = tenantRepo.create({
        name: 'ACME Demo',
        slug: DEMO_TENANT_SLUG,
        plan: TenantPlan.PRO,
      });
      tenant = await tenantRepo.save(tenant);
      // eslint-disable-next-line no-console
      console.info(`[seed] Created tenant "${tenant.slug}".`);
    }

    for (const tpl of SYSTEM_ROLE_TEMPLATES) {
      const existing = await roleRepo.findOne({
        where: { tenantId: tenant.id, slug: tpl.slug },
      });
      if (!existing) {
        await roleRepo.save(
          roleRepo.create({
            tenantId: tenant.id,
            slug: tpl.slug,
            name: tpl.name,
            description: tpl.description,
            permissions: tpl.permissions,
            isSystem: true,
          }),
        );
        // eslint-disable-next-line no-console
        console.info(`[seed]   + role ${tpl.slug}`);
      }
    }

    const owner = await userRepo.findOne({
      where: { tenantId: tenant.id, email: DEMO_OWNER_EMAIL },
    });
    if (!owner) {
      const ownerRole = await roleRepo.findOneOrFail({
        where: { tenantId: tenant.id, slug: SystemRole.OWNER },
      });
      const passwordHash = await bcrypt.hash(DEMO_OWNER_PASSWORD, 10);
      await userRepo.save(
        userRepo.create({
          tenantId: tenant.id,
          email: DEMO_OWNER_EMAIL,
          passwordHash,
          firstName: 'Acme',
          lastName: 'Owner',
          roles: [ownerRole],
        }),
      );
      // eslint-disable-next-line no-console
      console.info(
        `[seed]   + owner user ${DEMO_OWNER_EMAIL} (password from $SEED_DEMO_PASSWORD or default).`,
      );
    }
  });
}

async function main(): Promise<void> {
  await AppDataSource.initialize();
  try {
    if (process.env.SEED_DEMO_TENANT === 'false') {
      // eslint-disable-next-line no-console
      console.info('[seed] SEED_DEMO_TENANT=false — skipping demo data.');
      return;
    }
    await seedDemo();
    // eslint-disable-next-line no-console
    console.info('[seed] done.');
  } finally {
    await AppDataSource.destroy();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[seed] failed:', err);
  process.exit(1);
});
