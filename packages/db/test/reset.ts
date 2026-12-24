/** TEST ONLY: drops every table in the connected database. Never import from application code. */
export async function resetDatabase(db: typeof import('../src/index.ts')): Promise<void> {
  await db.withConnection(async (c) => {
    const { rows } = await c.query<{ db: string }>('SELECT DATABASE() db');
    if (!/test|e2e/i.test(rows[0]!.db)) throw new Error(`Refusing to reset "${rows[0]!.db}": the database name must contain "test" or "e2e"`);
    const tables = (await c.query<{ t: string }>('SELECT table_name t FROM information_schema.tables WHERE table_schema = DATABASE()')).rows;
    await c.query('SET FOREIGN_KEY_CHECKS=0');
    try {
      for (const { t } of tables) await c.query(`DROP TABLE \`${t}\``);
    } finally {
      await c.query('SET FOREIGN_KEY_CHECKS=1');
    }
  });
}
