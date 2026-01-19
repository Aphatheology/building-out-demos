import pg from "pg";
import { env } from "../config/env.js";

const { Pool } = pg;

let pool: pg.Pool | null = null;

export const getPostgresConnection = () => {
  if (!pool) {
    pool = new Pool({
      connectionString: env.postgres.connectionString,
      max: 10,
    });
  }
  return pool;
};

export const initSchema = async (idMode: string = "AUTO_INCREMENT") => {
  const client = getPostgresConnection();

  console.log(`Initializing database schema (Mode: ${idMode})...`);

  // Check if products table exists and what the ID type is
  const checkRes = await client.query(`
    SELECT data_type 
    FROM information_schema.columns 
    WHERE table_name = 'products' AND column_name = 'id'
  `);

  if ((checkRes.rowCount ?? 0) > 0) {
    const currentType = checkRes.rows[0].data_type;
    const expectedType = idMode === "AUTO_INCREMENT" ? "integer" : "uuid";

    // Note: 'integer' covers 'integer' and 'integer', SERIAL is just a macro for INT + Sequence.
    // We check broadly. UUID is 'uuid'.

    if (currentType !== expectedType) {
      console.log(
        `Schema mismatch detected! Current ID type: ${currentType}, Expected: ${expectedType}. Recreating table...`,
      );
      await client.query("DROP TABLE IF EXISTS products");
    }
  }

  await client.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT PRIMARY KEY,
      category_name VARCHAR(255) NOT NULL
    )
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_categories_name 
    ON categories (category_name)
  `);

  const idColumnDef =
    idMode === "AUTO_INCREMENT"
      ? "id SERIAL PRIMARY KEY,"
      : "id UUID PRIMARY KEY,";

  await client.query(`
    CREATE TABLE IF NOT EXISTS products (
      ${idColumnDef}
      asin VARCHAR(20) UNIQUE,
      title TEXT NOT NULL,
      imgUrl TEXT,
      productURL TEXT,
      stars DECIMAL(3,2),
      reviews INT,
      price DECIMAL(10,2),
      listPrice DECIMAL(10,2),
      category_id INT,
      isBestSeller BOOLEAN,
      boughtInLastMonth INT,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    )
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_products_category 
    ON products (category_id)
  `);

  // Standard B-tree index on title for basic lookups
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_products_title 
    ON products (title)
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_products_price 
    ON products (price)
  `);

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_products_stars 
    ON products (stars)
  `);

  console.log("Database schema initialized");
};

export const closeConnection = async () => {
  if (pool) {
    await pool.end();
    pool = null;
  }
};
