import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261230064451 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "book_contact" add column if not exists "shop_email_agreed_at" timestamptz null, add column if not exists "shop_email_sent_at" timestamptz null, add column if not exists "shop_email_stopped_at" timestamptz null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "book_contact" drop column if exists "shop_email_agreed_at", drop column if exists "shop_email_sent_at", drop column if exists "shop_email_stopped_at";`);
  }

}
