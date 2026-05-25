import { MigrationInterface, QueryRunner } from 'typeorm';

export class Tickets1716700000000 implements MigrationInterface {
  name = 'Tickets1716700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "tickets_status_enum" AS ENUM ('open','in_progress','pending','resolved','closed','cancelled');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "tickets_priority_enum" AS ENUM ('low','medium','high','urgent');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
    `);
    await queryRunner.query(`
      DO $$ BEGIN
        CREATE TYPE "tickets_type_enum" AS ENUM ('incident','request','problem','question','task');
      EXCEPTION WHEN duplicate_object THEN null; END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE "ticket_counters" (
        "tenant_id" uuid PRIMARY KEY,
        "last_number" integer NOT NULL DEFAULT 0,
        CONSTRAINT "fk_ticket_counters_tenant" FOREIGN KEY ("tenant_id")
          REFERENCES "tenants"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "tickets" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "version" integer NOT NULL DEFAULT 1,
        "tenant_id" uuid NOT NULL,
        "number" integer NOT NULL,
        "title" varchar(200) NOT NULL,
        "description" text NOT NULL,
        "status" "tickets_status_enum" NOT NULL DEFAULT 'open',
        "priority" "tickets_priority_enum" NOT NULL DEFAULT 'medium',
        "type" "tickets_type_enum" NOT NULL DEFAULT 'request',
        "reporter_id" uuid NOT NULL,
        "assignee_id" uuid,
        "tags" text[] NOT NULL DEFAULT '{}'::text[],
        "due_date" TIMESTAMP WITH TIME ZONE,
        "resolved_at" TIMESTAMP WITH TIME ZONE,
        "closed_at" TIMESTAMP WITH TIME ZONE,
        CONSTRAINT "pk_tickets" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tickets_tenant"   FOREIGN KEY ("tenant_id")   REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_tickets_reporter" FOREIGN KEY ("reporter_id") REFERENCES "users"("id")   ON DELETE RESTRICT,
        CONSTRAINT "fk_tickets_assignee" FOREIGN KEY ("assignee_id") REFERENCES "users"("id")   ON DELETE SET NULL,
        CONSTRAINT "uq_tickets_tenant_number" UNIQUE ("tenant_id", "number")
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_tickets_tenant_id"   ON "tickets" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_number"      ON "tickets" ("number")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_title"       ON "tickets" ("title")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_status"      ON "tickets" ("status")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_priority"    ON "tickets" ("priority")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_type"        ON "tickets" ("type")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_reporter_id" ON "tickets" ("reporter_id")`);
    await queryRunner.query(`CREATE INDEX "idx_tickets_assignee_id" ON "tickets" ("assignee_id")`);
    await queryRunner.query(
      `CREATE INDEX "idx_tickets_tenant_status_priority" ON "tickets" ("tenant_id","status","priority")`,
    );

    await queryRunner.query(`
      CREATE TABLE "ticket_comments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "version" integer NOT NULL DEFAULT 1,
        "tenant_id" uuid NOT NULL,
        "ticket_id" uuid NOT NULL,
        "author_id" uuid NOT NULL,
        "body" text NOT NULL,
        "is_internal" boolean NOT NULL DEFAULT false,
        CONSTRAINT "pk_ticket_comments" PRIMARY KEY ("id"),
        CONSTRAINT "fk_ticket_comments_tenant" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_ticket_comments_ticket" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_ticket_comments_author" FOREIGN KEY ("author_id") REFERENCES "users"("id")   ON DELETE RESTRICT
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_ticket_comments_tenant_id" ON "ticket_comments" ("tenant_id")`);
    await queryRunner.query(`CREATE INDEX "idx_ticket_comments_ticket_id" ON "ticket_comments" ("ticket_id")`);
    await queryRunner.query(`CREATE INDEX "idx_ticket_comments_author_id" ON "ticket_comments" ("author_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_comments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tickets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_counters"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "tickets_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "tickets_priority_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "tickets_status_enum"`);
  }
}
