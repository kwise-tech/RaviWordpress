import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('stores', (table) => {
    table.string('store_hash').primary();
    table.string('scope').notNullable();
    table.string('context').notNullable();
    table.string('user_id').notNullable();
    table.text('access_token').notNullable();
    table.text('refresh_token').notNullable();
    table.bigInteger('token_expires_at').nullable();
    table.string('store_domain').nullable();
    table.integer('channel_id').notNullable().defaultTo(1);
    table.timestamp('created_at').defaultTo(knex.fn.now()).notNullable();
    table.timestamp('updated_at').defaultTo(knex.fn.now()).notNullable();
  });

  await knex.schema.createTable('settings', (table) => {
    table.increments('id').primary();
    table
      .string('store_hash')
      .references('store_hash')
      .inTable('stores')
      .onDelete('CASCADE')
      .notNullable()
      .index();
    table.boolean('enable_login').notNullable().defaultTo(true);
    table.boolean('enable_registration').notNullable().defaultTo(true);
    table.boolean('email_enabled').notNullable().defaultTo(true);
    table.boolean('whatsapp_enabled').notNullable().defaultTo(false);
    table.boolean('sms_enabled').notNullable().defaultTo(false);
    table.boolean('voice_enabled').notNullable().defaultTo(false);
    table.boolean('fallback_enabled').notNullable().defaultTo(true);
    table.string('priority_method', 20).notNullable().defaultTo('whatsapp');
    table.integer('otp_length').notNullable().defaultTo(6);
    table.integer('otp_expiry').notNullable().defaultTo(300);
    table.boolean('bypass_enabled').notNullable().defaultTo(false);
    table.text('test_phones').nullable();
    table.text('test_emails').nullable();
    table.string('default_country', 8).notNullable().defaultTo('91');
    table.string('authyo_app_id').nullable();
    table.string('authyo_client_id').nullable();
    table.text('authyo_client_secret').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now()).notNullable();
    table.timestamp('updated_at').defaultTo(knex.fn.now()).notNullable();
  });

  await knex.schema.createTable('otp_logs', (table) => {
    table.increments('id').primary();
    table
      .string('store_hash')
      .references('store_hash')
      .inTable('stores')
      .onDelete('CASCADE')
      .notNullable()
      .index();
    table.string('identifier', 255).notNullable();
    table.string('status', 50).notNullable();
    table.string('method', 20).notNullable().defaultTo('unknown');
    table.string('ip_address', 64).notNullable();
    table.integer('user_id').nullable();
    table.json('metadata').nullable();
    table.timestamp('created_at').defaultTo(knex.fn.now()).notNullable();
  });

  await knex.schema.createTable('country_cache', (table) => {
    table.increments('id').primary();
    table
      .string('store_hash')
      .references('store_hash')
      .inTable('stores')
      .onDelete('CASCADE')
      .notNullable()
      .index();
    table.text('payload').notNullable();
    table.timestamp('expires_at').notNullable();
    table.timestamp('created_at').defaultTo(knex.fn.now()).notNullable();
    table.unique(['store_hash']);
  });

  await knex.schema.createTable('script_registrations', (table) => {
    table.increments('id').primary();
    table
      .string('store_hash')
      .references('store_hash')
      .inTable('stores')
      .onDelete('CASCADE')
      .notNullable()
      .index();
    table.integer('script_id').notNullable();
    table.string('version', 20).notNullable();
    table.timestamp('last_synced_at').defaultTo(knex.fn.now()).notNullable();
    table.unique(['store_hash']);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('script_registrations');
  await knex.schema.dropTableIfExists('country_cache');
  await knex.schema.dropTableIfExists('otp_logs');
  await knex.schema.dropTableIfExists('settings');
  await knex.schema.dropTableIfExists('stores');
}
