const {app, BrowserWindow, ipcMain, Menu} = require('electron');
const fs = require('fs');
const path = require('path');

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

let mainWindow = null;

function getLocalDbFilePath() {
  const dir = path.join(app.getPath('userData'), 'sqlite_data');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true});
  }
  return path.join(dir, 'trust_mobile_local.sqlite');
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 680,
    title: 'TRUST MOBILE SERVICING & TRAINING CENTER',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#F8FAFC',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);

  const distHtml = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(distHtml);
}

app.whenReady().then(() => {
  ipcMain.handle('sqlite:save-bytes', async (_event, bytes) => {
    try {
      const target = getLocalDbFilePath();
      fs.writeFileSync(target, Buffer.from(bytes));
      return true;
    } catch (err) {
      console.error('Failed writing local SQLite file:', err);
      return false;
    }
  });

  ipcMain.handle('sqlite:load-bytes', async () => {
    try {
      const target = getLocalDbFilePath();
      if (!fs.existsSync(target)) return null;
      return new Uint8Array(fs.readFileSync(target));
    } catch (err) {
      console.error('Failed reading local SQLite file:', err);
      return null;
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
