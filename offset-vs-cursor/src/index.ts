import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { cors } from "hono/cors";
import { env } from "./config/env";
import { initSchema } from "./db/postgres";
import {
  searchPostgresProducts,
  getCursorPageId,
  searchPostgresProductsCursor,
  type SearchParams,
} from "./services/pagination.service";

const app = new Hono();

app.use("/*", cors());

// Initialize DB schema on start
initSchema(env.idMode).catch((error) => {
  console.error("Failed to initialize PostgreSQL schema:", error);
});

app.get("/", serveStatic({ path: "./src/static/index.html" }));
app.get("/pagination.js", serveStatic({ path: "./src/static/pagination.js" }));

app.get("/api/offset/products", async (c) => {
  try {
    const page = parseInt(c.req.query("page") || "1");
    const size = parseInt(c.req.query("size") || "50");

    const serviceParams: SearchParams = {
      page,
      limit: size,
    };

    const result = await searchPostgresProducts(serviceParams);

    return c.json(result);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

app.get("/api/cursor/lookup", async (c) => {
  try {
    const page = parseInt(c.req.query("page") || "1");
    const size = parseInt(c.req.query("size") || "50");

    // We want to find the ID of the item *before* the start of this page.
    const cursor = await getCursorPageId(page, size);

    return c.json({ cursor });
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

app.get("/api/cursor/products", async (c) => {
  try {
    const cursor = c.req.query("cursor") || ""; // Default to empty string
    const size = parseInt(c.req.query("size") || "50");

    const result = await searchPostgresProductsCursor(cursor, size);
    return c.json(result);
  } catch (error: any) {
    return c.json({ error: error.message }, 500);
  }
});

console.log(`🚀 Server is running on port ${env.port}`);

export default {
  port: env.port,
  fetch: app.fetch,
};
