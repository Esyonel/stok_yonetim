const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { initDatabase, getAppData, saveFullData, logToFile } = require('./database.cjs');

// Geliştirme modunda mıyız?
const isDev = process.env.NODE_ENV === 'development' || process.argv.includes('--dev');

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        webPreferences: {
            nodeIntegration: false, // Güvenlik için kapalı
            contextIsolation: true, // Güvenlik için açık
            preload: path.join(__dirname, 'preload.cjs')
        }
    });

    if (isDev) {
        win.loadURL('http://localhost:3000');
        win.webContents.openDevTools();
    } else {
        // Üretim modunda build edilmiş dosyayı yükle
        // Vite build çıktısı genellikle 'dist' klasöründedir.
        win.loadFile(path.join(__dirname, '../dist/index.html'));
    }
}

app.whenReady().then(async () => {
    try {
        await initDatabase(); // Veritabanını başlat
        createWindow();
    } catch (e) {
        console.error('Uygulama başlatılamadı:', e);
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

// IPC Handlers
ipcMain.handle('db:load', async () => {
    try {
        const data = await getAppData();
        return { success: true, data };
    } catch (error) {
        console.error('Veri yükleme hatası:', error);
        return { success: false, error: error.message };
    }
});

ipcMain.handle('db:save', async (event, data) => {
    try {
        await saveFullData(data);
        return { success: true };
    } catch (error) {
        console.error('Veri kaydetme hatası:', error);
        if (logToFile) {
            logToFile(`db:save hata: ${error.message}`);
        }
        return { success: false, error: error.message };
    }
});
