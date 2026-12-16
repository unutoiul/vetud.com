import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216103013 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "beslimnow_orders" add column if not exists "payment_provider" text null, add column if not exists "payment_attempts" integer not null default 0, add column if not exists "payment_id" text null, add column if not exists "payment_status" text null, add column if not exists "paid_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "beslimnow_orders" drop column if exists "payment_provider", drop column if exists "payment_attempts", drop column if exists "payment_id", drop column if exists "payment_status", drop column if exists "paid_at";`);
  }

}
