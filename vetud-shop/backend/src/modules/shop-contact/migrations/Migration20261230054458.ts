import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261230054458 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "shop_contact" ("id" text not null, "email" text not null, "status" text check ("status" in ('looking', 'started', 'ordered', 'paid')) not null default 'looking', "source" text check ("source" in ('newsletter', 'account', 'checkout')) not null, "country" text null, "started_at" timestamptz null, "ordered_at" timestamptz null, "paid_at" timestamptz null, "orders" integer not null default 0, "last_order" integer null, "last_step_at" timestamptz not null, "resend_state" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "shop_contact_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_contact_deleted_at" ON "shop_contact" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_shop_contact_email" ON "shop_contact" ("email") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_shop_contact_status" ON "shop_contact" ("status") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "shop_contact" cascade;`);
  }

}
