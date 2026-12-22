import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261222220835 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "payment_receipt" ("id" text not null, "site" text check ("site" in ('shop', 'beslimnow')) not null, "order_ref" text not null, "order_number" text not null, "email" text not null, "file_name" text not null, "mime_type" text not null, "size" integer not null, "content" text not null, "uploaded_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "payment_receipt_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_payment_receipt_deleted_at" ON "payment_receipt" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_payment_receipt_site_order_ref" ON "payment_receipt" ("site", "order_ref") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "payment_receipt" cascade;`);
  }

}
