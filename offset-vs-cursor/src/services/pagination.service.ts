import { getPostgresConnection } from "../db/postgres";

export interface SearchParams {
  page?: number;
  limit?: number;
  search?: string;
  category_id?: number;
  min_price?: number;
  max_price?: number;
  min_stars?: number;
  best_seller?: boolean;
}

export interface SearchResponse {
  data: any[];
  total: number;
  page: number;
  limit: number;
  queryTime: number;
}

export const searchPostgresProducts = async (
  params: SearchParams,
): Promise<SearchResponse> => {
  const { page = 1, limit = 50 } = params;
  const client = getPostgresConnection();
  const offset = (page - 1) * limit;

  const startTime = performance.now();

  const countResult = await client.query(
    "SELECT COUNT(*) as total FROM products",
  );

  const result = await client.query(
    "SELECT * FROM products ORDER BY id LIMIT $1 OFFSET $2",
    [limit, offset],
  );

  const endTime = performance.now();

  return {
    data: result.rows,
    total: parseInt(countResult.rows[0].total),
    page,
    limit,
    queryTime: endTime - startTime,
  };
};

export const getCursorPageId = async (
  page: number,
  limit: number = 50,
): Promise<string | number | null> => {
  const client = getPostgresConnection();
  const offset = (page - 1) * limit;

  if (page <= 1) return ""; // Empty string acts as "beginning" cursor

  const targetOffset = offset - 1;

  const result = await client.query(
    "SELECT id FROM products ORDER BY id LIMIT 1 OFFSET $1",
    [targetOffset],
  );

  if (result.rows.length === 0) return null;
  return result.rows[0].id;
};

export const searchPostgresProductsCursor = async (
  cursor: string | number,
  limit: number = 50,
): Promise<SearchResponse> => {
  const client = getPostgresConnection();
  const startTime = performance.now();

  // If cursor is empty string/null, get the first page
  const query = cursor
    ? "SELECT * FROM products WHERE id > $1 ORDER BY id LIMIT $2"
    : "SELECT * FROM products ORDER BY id LIMIT $1"; // For first page, just limit

  const params = cursor ? [cursor, limit] : [limit];

  const result = await client.query(query, params);

  const endTime = performance.now();

  return {
    data: result.rows,
    total: -1,
    page: -1,
    limit,
    queryTime: endTime - startTime,
  };
};
