# Offset vs Cursor Pagination Demo

This project demonstrates the performance difference between Offset-based pagination and Cursor-based (Keyset) pagination using a large dataset (Amazon Products) in PostgreSQL.

## The Problem with Offset Pagination

Offset pagination (`OFFSET N LIMIT M`) is easy to implement but suffers from performance degradation as `N` increases. The database must read and discard `N` rows before returning the `M` rows you requested. This "scanning and discarding" work grows linearly with the page number.

## The Cursor Solution

Cursor-based pagination uses a unique identifier (like an ID) to locate the starting point of the next page directly (`WHERE id > last_seen_id LIMIT M`). This allows the database to use an index to jump straight to the data, maintaining O(1) or O(log N) performance regardless of how deep into the dataset you go.

## Findings

![Offset vs Cursor Chart](assets/offset-then-cursor-chart.png)

In our tests with millions of rows:

- **Offset Pagination**: Queries for early pages are fast. However, querying page 10,000 or 100,000 can take seconds (e.g., > 2000ms), putting significant load on the database CPU and I/O.
- **Cursor Pagination**: Queries remain consistently fast (e.g., < 10ms) whether you are fetching the 1st page or the 1,000,000th item.

![Offset vs Cursor Explanation](assets/offser-cursor-explanation.png)

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) installed
- PostgreSQL database running

### 1. Setup

Clone the repository and install dependencies:

```bash
cd offset-vs-cursor
bun install
```

Copy the environment example and configure your database connection:

```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials
# Optionally set ID_MODE=UUID_V4 to test with UUIDs instead of SERIAL
```

### 2. Prepare the Dataset

To run effectively, this demo requires a large dataset. We use the **Amazon Products Dataset**.

1. Ensure you are in the project directory:

   ```bash
   cd offset-vs-cursor
   ```

2. Download the dataset and extract it directly:

   ```bash
   # Create archive folder
   mkdir -p archive

   # Download the zip file
   curl -L -o amazon-products-dataset.zip \
     https://www.kaggle.com/api/v1/datasets/download/aaronfriasr/amazon-products-dataset

   # Extract contents to the archive folder
   unzip amazon-products-dataset.zip -d archive

   # Clean up the zip file
   rm amazon-products-dataset.zip
   ```

   You should now have `amazon_products.csv` and `amazon_categories.csv` inside the `archive/` folder.

### 3. Load Data

Run the loader script to populate your database:

```bash
bun run load-data
```

**Note on IDs:**
By default, the loader uses an auto-incrementing `SERIAL` ID. To test with UUIDs (v4) to observe performance impacts of non-sequential random keys:

1. Open your `.env` file.
2. Change `ID_MODE` to `UUID_V4`.
3. Re-run `bun load-data`.

The script will automatically detect the schema change (Integer vs UUID) and recreate the `products` table for you.

### 4. Run the API

Start the server:

```bash
bun dev
```

The API will be available at `http://localhost:3000` or at the port set in the `.env` file.

### Interactive Visualization

Visit `http://localhost:3000` in your browser to see the **interactive demo**. This UI allows you to visualize the performance difference between offset and cursor strategies in real-time, with charts comparing execution times.

### API Endpoints

- **Offset Pagination**: `/api/offset/products?page=1&size=50`
- **Cursor Lookup**: `/api/cursor/lookup?page=1000&size=50` (Finds the cursor for a specific page)
- **Cursor Pagination**: `/api/cursor/products?cursor=12345&size=50`
