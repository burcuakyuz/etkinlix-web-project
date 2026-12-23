const fs = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');

require('dotenv').config();

async function migrateDatabase() {
  const client = new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD
  });

  try {
    await client.connect();

    console.log('PostgreSQL bağlantısı başarılı!');

    const migrationDir = path.join(__dirname, 'migrations');

    const files = (await fs.readdir(migrationDir))
      .filter(file => file.endsWith('.sql'))
      .sort();

    for (const file of files) {
      console.log(`Migration çalıştırılıyor: ${file}`);

      const sql = await fs.readFile(
        path.join(migrationDir, file),
        'utf8'
      );

      await client.query(sql);

      console.log(`Başarılı: ${file}`);
    }

    console.log('Tüm migration işlemleri tamamlandı!');

  } catch (error) {
    console.error('Migration hatası:', error.message);
    process.exitCode = 1;
  } finally {
    await client.end();
  }
}

migrateDatabase();