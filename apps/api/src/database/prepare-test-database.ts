import { DataSource } from 'typeorm';

function quoteIdentifier(identifier: string): string {
  return `"${identifier.replace(/"/g, '""')}"`;
}

async function prepareTestDatabase(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL must point to a dedicated test database');

  const targetUrl = new URL(databaseUrl);
  const databaseName = decodeURIComponent(targetUrl.pathname.replace(/^\//, ''));
  if (!databaseName.endsWith('_test')) {
    throw new Error('DATABASE_URL must point to a dedicated test database');
  }

  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';
  const adminSource = new DataSource({
    type: 'postgres',
    url: adminUrl.toString(),
    synchronize: false,
  });
  await adminSource.initialize();

  try {
    const result: unknown = await adminSource.query(
      'SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS exists',
      [databaseName],
    );
    const row: unknown = Array.isArray(result) ? result[0] : undefined;
    const exists = typeof row === 'object' && row !== null && 'exists' in row && row.exists === true;
    if (!exists) {
      await adminSource.query(`CREATE DATABASE ${quoteIdentifier(databaseName)}`);
    }
  } finally {
    await adminSource.destroy();
  }
}

void prepareTestDatabase().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Could not prepare test database'}\n`);
  process.exitCode = 1;
});
