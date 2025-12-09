const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

async function createInitialDb() {
    const dbPath = path.join(__dirname, '../electron/sms_stok_pro.db');

    try {
        const SQL = await initSqlJs();
        const db = new SQL.Database();

        console.log('Creating tables...');

        db.run(`CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      code TEXT,
      name TEXT,
      categoryId TEXT,
      unitId TEXT,
      supplierId TEXT,
      currentStock REAL,
      minStockLevel REAL,
      purchasePrice REAL,
      salePrice REAL
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT,
      type TEXT
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      name TEXT,
      contactPerson TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      currentBalance REAL
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT,
      type TEXT,
      productId TEXT,
      quantity REAL,
      price REAL,
      total REAL,
      description TEXT,
      documentNo TEXT,
      supplierId TEXT,
      costCenterId TEXT,
      notes TEXT
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      requestDate TEXT,
      requester TEXT,
      items TEXT, -- JSON string
      status TEXT,
      notes TEXT
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS cost_centers (
      id TEXT PRIMARY KEY,
      name TEXT,
      code TEXT,
      parentId TEXT,
      budget REAL,
      spent REAL,
      type TEXT
    )`);

        db.run(`CREATE TABLE IF NOT EXISTS units (
      id TEXT PRIMARY KEY,
      name TEXT
    )`);

        // Insert default settings
        db.run("INSERT INTO settings (key, value) VALUES ('companyName', 'SINE MIDAS STROI')");
        db.run("INSERT INTO settings (key, value) VALUES ('currency', 'USD')");

        const data = db.export();
        const buffer = Buffer.from(data);
        fs.writeFileSync(dbPath, buffer);
        console.log(`Database created at: ${dbPath}`);

    } catch (err) {
        console.error('Error creating database:', err);
    }
}

createInitialDb();
