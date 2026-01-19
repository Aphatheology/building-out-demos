import * as dotenv from "dotenv";

dotenv.config();

export const env = {
  port: parseInt(process.env.PORT || "3000"),
  postgres: {
    connectionString:
      process.env.DATABASE_URL ||
      "postgres://user:password@localhost:5432/offset_vs_cursor_db",
  },
  idMode: process.env.ID_MODE || "AUTO_INCREMENT",
};
