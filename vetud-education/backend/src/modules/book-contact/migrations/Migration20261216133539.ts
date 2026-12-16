import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216133539 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "book_contact" ("id" text not null, "email" text not null, "site" text check ("site" in ('education', 'shop')) not null default 'education', "locale" text not null default 'en', "country" text null, "purchased" boolean not null default false, "purchased_at" timestamptz null, "stripe_session_id" text null, "amount" integer null, "currency" text null, "requested_at" timestamptz null, "checkout_started_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "book_contact_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_book_contact_deleted_at" ON "book_contact" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_book_contact_email" ON "book_contact" ("email") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "book_contact" cascade;`);
  }

}
