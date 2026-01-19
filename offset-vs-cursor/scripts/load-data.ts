import * as fs from "fs";
import csv from "csv-parser";
import {
  getPostgresConnection,
  initSchema,
  closeConnection,
} from "../src/db/postgres";
import { v4 as uuidv4 } from "uuid"; // Uncomment if using UUID4
// import { v7 as uuidv7 } from 'uuid'; // Uncomment if using UUID7

import { env } from "../src/config/env";

// TODO: Investigate the impact of batch size
const BATCH_SIZE = 2500;

// Configuration for ID generation
const ID_MODE = env.idMode; // Options: 'AUTO_INCREMENT', 'UUID_V4', 'UUID_V7'

const loadCategories = async (filePath: string) => {
  console.log("Loading categories...");
  const client = getPostgresConnection();
  const categories: any[] = [];

  return new Promise<void>((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", (row) => {
        categories.push({
          id: parseInt(row.id),
          category_name: row.category_name,
        });
      })
      .on("end", async () => {
        try {
          console.log(`Inserting ${categories.length} categories...`);
          for (const category of categories) {
            await client.query(
              "INSERT INTO categories (id, category_name) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET category_name = $2",
              [category.id, category.category_name],
            );
          }
          console.log("Categories loaded.");
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on("error", reject);
  });
};

const loadProducts = async (filePath: string) => {
  console.log("Loading products...");
  const client = getPostgresConnection();
  const products: any[][] = [];
  let totalLoaded = 0;

  return new Promise<void>((resolve, reject) => {
    fs.createReadStream(filePath)
      .pipe(csv())
      .on("data", async (row) => {
        let id: any = undefined; // Default for AUTO_INCREMENT (database handles it)

        // Uncomment and use if using UUIDs
        if (ID_MODE === "UUID_V4") id = uuidv4();
        // if (ID_MODE === 'UUID_V7') id = uuidv7();

        products.push([
          ...(ID_MODE === "AUTO_INCREMENT" ? [] : [id]), // Include ID only if not auto-increment
          row.asin || null,
          row.title || null,
          row.imgUrl || null,
          row.productURL || null,
          row.stars ? parseFloat(row.stars) : null,
          row.reviews ? parseInt(row.reviews) : null,
          row.price ? parseFloat(row.price) : null,
          row.listPrice ? parseFloat(row.listPrice) : null,
          row.category_id ? parseInt(row.category_id) : null,
          row.isBestSeller === "true" || row.isBestSeller === "1",
          row.boughtInLastMonth ? parseInt(row.boughtInLastMonth) : null,
        ]);

        if (products.length >= BATCH_SIZE) {
          const batch = products.splice(0, BATCH_SIZE);
          try {
            await insertBatch(client, batch);
            totalLoaded += batch.length;
            console.log(`Loaded ${totalLoaded} products...`);
          } catch (error) {
            console.error("Error loading batch:", error);
          }
        }
      })
      .on("end", async () => {
        try {
          if (products.length > 0) {
            await insertBatch(client, products);
            totalLoaded += products.length;
          }
          console.log(`Total products loaded: ${totalLoaded}`);
          resolve();
        } catch (error) {
          reject(error);
        }
      })
      .on("error", reject);
  });
};

const insertBatch = async (client: any, batch: any[][]) => {
  // Construct parameterized query
  // Columns depend on ID_MODE
  const hasCustomId = ID_MODE !== "AUTO_INCREMENT";
  const columns = [
    ...(hasCustomId ? ["id"] : []),
    "asin",
    "title",
    "imgUrl",
    "productURL",
    "stars",
    "reviews",
    "price",
    "listPrice",
    "category_id",
    "isBestSeller",
    "boughtInLastMonth",
  ];

  const values = batch
    .map((_, i) => {
      const offset = i * columns.length;
      const placeholders = columns
        .map((_, j) => `$${offset + j + 1}`)
        .join(", ");
      return `(${placeholders})`;
    })
    .join(",");

  const query = `
    INSERT INTO products (${columns.join(", ")}) 
    VALUES ${values}
    ON CONFLICT (asin) DO NOTHING
  `;

  await client.query(query, batch.flat());
};

const main = async () => {
  try {
    const args = process.argv.slice(2);
    const downloadPath = args[0] || "archive"; // Default to a local folder 'archive'

    console.log(`Using data path: ${downloadPath}`);

    // Ensure schema exists
    await initSchema(ID_MODE);

    const categoriesPath = `${downloadPath}/amazon_categories.csv`;
    const productsPath = `${downloadPath}/amazon_products.csv`;

    if (!fs.existsSync(categoriesPath) || !fs.existsSync(productsPath)) {
      console.error(
        `Error: Data files not found at ${downloadPath}. Please download and extract the dataset first.`,
      );
      process.exit(1);
    }

    await loadCategories(categoriesPath);
    await loadProducts(productsPath);

    console.log("Data load complete!");
  } catch (error) {
    console.error("Fatal error:", error);
  } finally {
    await closeConnection();
  }
};

main();
