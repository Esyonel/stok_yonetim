const path = require('path');
const fs = require('fs');
const { app } = require('electron');
const Database = require('better-sqlite3');

let db = null;
let dbPath = null;

// Helper to normalize undefined to null
function nullIfUndefined(value) {
    return value === undefined ? null : value;
}

// Simple file logger
function logToFile(message) {
    try {
        const userDataPath = app.getPath('userData');
        const logPath = path.join(userDataPath, 'app.log');
        if (!fs.existsSync(userDataPath)) {
            fs.mkdirSync(userDataPath, { recursive: true });
        }
        fs.appendFileSync(logPath, `${new Date().toISOString()} - ${message}\n`);
    } catch (err) {
        console.error('Log yazma hatası:', err);
    }
}

function initDatabase() {
    try {
        const userDataPath = app.getPath('userData');
        // Ensure directory exists
        if (!fs.existsSync(userDataPath)) {
            fs.mkdirSync(userDataPath, { recursive: true });
        }

        dbPath = path.join(userDataPath, 'sms_stok_pro.db');
        logToFile(`Veritabanı başlatılıyor. Yol: ${dbPath}`);

        // Open database (creates it if it doesn't exist)
        // verbose: console.log to see queries in dev
        db = new Database(dbPath, { verbose: null });
        db.pragma('journal_mode = WAL'); // Better performance and concurrency

        logToFile('Veritabanı bağlantısı açıldı.');

        createTables();
        return true;
    } catch (err) {
        logToFile(`Veritabanı başlatma hatası: ${err.message}\n${err.stack}`);
        console.error('Veritabanı başlatma hatası:', err);
        return false;
    }
}

function createTables() {
    if (!db) return;

    try {
        // Execute schema setup in a transaction to ensure integrity
        const setup = db.transaction(() => {
            db.exec(`CREATE TABLE IF NOT EXISTS products (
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

            db.exec(`CREATE TABLE IF NOT EXISTS categories (
                id TEXT PRIMARY KEY,
                name TEXT,
                type TEXT
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS suppliers (
                id TEXT PRIMARY KEY,
                name TEXT,
                contactPerson TEXT,
                phone TEXT,
                email TEXT,
                address TEXT,
                currentBalance REAL
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS transactions (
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

            db.exec(`CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS requests (
                id TEXT PRIMARY KEY,
                requestDate TEXT,
                requester TEXT,
                items TEXT, -- JSON string
                status TEXT,
                notes TEXT
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS cost_centers (
                id TEXT PRIMARY KEY,
                name TEXT,
                code TEXT,
                parentId TEXT,
                budget REAL,
                spent REAL,
                type TEXT
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS units (
                id TEXT PRIMARY KEY,
                name TEXT
            )`);

            db.exec(`CREATE TABLE IF NOT EXISTS payments (
                id TEXT PRIMARY KEY,
                supplierId TEXT,
                date TEXT,
                amount REAL,
                type TEXT,
                documentNo TEXT,
                notes TEXT
            )`);
        });

        setup();

        // Seed data verification
        const seed = db.transaction(() => {
            const unitCount = db.prepare('SELECT COUNT(*) as count FROM units').get().count;
            if (unitCount === 0) {
                const insertUnit = db.prepare('INSERT INTO units (id, name) VALUES (?, ?)');
                const defaultUnits = [
                    { id: '1', name: 'Adet' },
                    { id: '2', name: 'Ton' },
                    { id: '3', name: 'm3' },
                    { id: '4', name: 'Litre' },
                    { id: '5', name: 'Kg' },
                    { id: '6', name: 'Varil' },
                    { id: '7', name: 'Saat' }
                ];
                defaultUnits.forEach(u => insertUnit.run(u.id, u.name));
                logToFile('Varsayılan birimler eklendi.');
            }
        });
        seed();

        logToFile('Tablolar kontrol edildi/oluşturuldu.');

    } catch (err) {
        logToFile(`Tablo oluşturma hatası: ${err.message}`);
        throw err;
    }
}

function getAppData() {
    if (!db) {
        logToFile('getAppData: Veritabanı başlatılmamış!');
        throw new Error('Database not initialized');
    }

    try {
        const data = {
            products: [],
            categories: [],
            suppliers: [],
            transactions: [],
            settings: {
                companyName: 'SINE MIDAS STROI',
                currency: 'USD'
            },
            requests: [],
            costCenters: [],
            units: [],
            payments: []
        };

        data.products = db.prepare("SELECT * FROM products").all();
        data.categories = db.prepare("SELECT * FROM categories").all();
        data.suppliers = db.prepare("SELECT * FROM suppliers").all();
        data.transactions = db.prepare("SELECT * FROM transactions").all();
        data.costCenters = db.prepare("SELECT * FROM cost_centers").all();
        data.units = db.prepare("SELECT * FROM units").all();
        data.payments = db.prepare("SELECT * FROM payments").all();

        const settingsRows = db.prepare("SELECT * FROM settings").all();
        settingsRows.forEach(row => {
            if (row.key === 'companyName') data.settings.companyName = row.value;
            if (row.key === 'currency') data.settings.currency = row.value;
        });

        const requestRows = db.prepare("SELECT * FROM requests").all();
        data.requests = requestRows.map(r => ({
            ...r,
            items: r.items ? JSON.parse(r.items) : []
        }));

        logToFile('Veriler başarıyla okundu.');
        return data;
    } catch (err) {
        logToFile(`Veri okuma hatası: ${err.message}`);
        throw err;
    }
}

function saveFullData(data) {
    if (!db) {
        logToFile('saveFullData: Veritabanı başlatılmamış!');
        throw new Error('Database not initialized');
    }

    // Wrap everything in a single transaction
    const updateTransaction = db.transaction((data) => {
        // Helper to clear and bulk insert
        const replaceTable = (tableName, insertSql, items, paramMapper) => {
            db.prepare(`DELETE FROM ${tableName}`).run();
            if (items && items.length > 0) {
                const stmt = db.prepare(insertSql);
                items.forEach(item => {
                    stmt.run(paramMapper(item));
                });
            }
        };

        // Products
        replaceTable('products',
            "INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            data.products,
            p => [
                nullIfUndefined(p.id),
                nullIfUndefined(p.code),
                nullIfUndefined(p.name),
                nullIfUndefined(p.categoryId),
                nullIfUndefined(p.unitId),
                nullIfUndefined(p.supplierId),
                nullIfUndefined(p.currentStock),
                nullIfUndefined(p.minStockLevel),
                nullIfUndefined(p.purchasePrice),
                nullIfUndefined(p.salePrice)
            ]
        );

        // Categories
        replaceTable('categories',
            "INSERT INTO categories VALUES (?, ?, ?)",
            data.categories,
            c => [
                nullIfUndefined(c.id),
                nullIfUndefined(c.name),
                nullIfUndefined(c.type)
            ]
        );

        // Suppliers
        replaceTable('suppliers',
            "INSERT INTO suppliers VALUES (?, ?, ?, ?, ?, ?, ?)",
            data.suppliers,
            s => [
                nullIfUndefined(s.id),
                nullIfUndefined(s.name),
                nullIfUndefined(s.contactPerson),
                nullIfUndefined(s.phone),
                nullIfUndefined(s.email),
                nullIfUndefined(s.address),
                nullIfUndefined(s.currentBalance)
            ]
        );

        // Transactions
        replaceTable('transactions',
            "INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            data.transactions,
            t => [
                nullIfUndefined(t.id),
                nullIfUndefined(t.date),
                nullIfUndefined(t.type),
                nullIfUndefined(t.productId),
                nullIfUndefined(t.quantity),
                nullIfUndefined(t.price),
                nullIfUndefined(t.total),
                nullIfUndefined(t.description),
                nullIfUndefined(t.documentNo),
                nullIfUndefined(t.supplierId),
                nullIfUndefined(t.costCenterId),
                nullIfUndefined(t.notes)
            ]
        );

        // Settings
        db.prepare("DELETE FROM settings").run();
        const stmtSettings = db.prepare("INSERT INTO settings VALUES (?, ?)");
        const settings = data.settings || {};
        stmtSettings.run('companyName', nullIfUndefined(settings.companyName) || 'SINE MIDAS STROI');
        stmtSettings.run('currency', nullIfUndefined(settings.currency) || 'USD');

        // Requests
        replaceTable('requests',
            "INSERT INTO requests VALUES (?, ?, ?, ?, ?, ?)",
            data.requests,
            r => [
                nullIfUndefined(r.id),
                nullIfUndefined(r.requestDate),
                nullIfUndefined(r.requester),
                r.items ? JSON.stringify(r.items) : '[]',
                nullIfUndefined(r.status),
                nullIfUndefined(r.notes)
            ]
        );

        // Cost Centers
        replaceTable('cost_centers',
            "INSERT INTO cost_centers VALUES (?, ?, ?, ?, ?, ?, ?)",
            data.costCenters,
            c => [
                nullIfUndefined(c.id),
                nullIfUndefined(c.name),
                nullIfUndefined(c.code),
                nullIfUndefined(c.parentId),
                nullIfUndefined(c.budget),
                nullIfUndefined(c.spent),
                nullIfUndefined(c.type)
            ]
        );

        // Units
        replaceTable('units',
            "INSERT INTO units VALUES (?, ?)",
            data.units,
            u => [
                nullIfUndefined(u.id),
                nullIfUndefined(u.name)
            ]
        );

        // Payments
        replaceTable('payments',
            "INSERT INTO payments VALUES (?, ?, ?, ?, ?, ?, ?)",
            data.payments,
            p => [
                nullIfUndefined(p.id),
                nullIfUndefined(p.supplierId),
                nullIfUndefined(p.date),
                nullIfUndefined(p.amount),
                nullIfUndefined(p.type),
                nullIfUndefined(p.documentNo),
                nullIfUndefined(p.notes)
            ]
        );
    });

    try {
        updateTransaction(data);
        logToFile('Veri başarıyla kaydedildi (Transaction committed).');
        return true;
    } catch (err) {
        logToFile(`Veri kaydetme hatası (Transaction rolled back): ${err.message}`);
        throw err;
    }
}

// better-sqlite3 doesn't need manual close for file consistency, but good practice if app quits
// Electron handles process exit.

module.exports = {
    initDatabase,
    getAppData,
    saveFullData,
    logToFile
};
