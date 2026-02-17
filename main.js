const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('./database');

let mainWindow;
let db;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'icon.png')
  });

  mainWindow.loadFile('index.html');
  
  // Open DevTools in development
  // mainWindow.webContents.openDevTools();
}

app.whenReady().then(async () => {
  // Initialize database
  db = new Database();
  await db.init();
  
  createWindow();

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

// IPC Handlers for database operations

// Dashboard Stats
ipcMain.handle('get-dashboard-stats', async () => {
  return db.getDashboardStats();
});

// Room Operations
ipcMain.handle('get-all-rooms', async () => {
  return db.getAllRooms();
});

ipcMain.handle('get-room-details', async (event, roomNumber) => {
  return db.getRoomDetails(roomNumber);
});

ipcMain.handle('update-room-status', async (event, roomNumber, status) => {
  return db.updateRoomStatus(roomNumber, status);
});

// Booking Operations
ipcMain.handle('create-booking', async (event, bookingData) => {
  return db.createBooking(bookingData);
});

ipcMain.handle('get-active-bookings', async () => {
  return db.getActiveBookings();
});

ipcMain.handle('get-booking-by-room', async (event, roomNumber) => {
  return db.getBookingByRoom(roomNumber);
});

ipcMain.handle('checkout-booking', async (event, checkoutData) => {
  return db.checkoutBooking(checkoutData);
});

ipcMain.handle('get-todays-activity', async () => {
  return db.getTodaysActivity();
});

// Charge Operations
ipcMain.handle('add-charge', async (event, chargeData) => {
  return db.addCharge(chargeData);
});

ipcMain.handle('get-booking-charges', async (event, bookingId) => {
  return db.getBookingCharges(bookingId);
});

// Room Block Operations
ipcMain.handle('block-room', async (event, blockData) => {
  return db.blockRoom(blockData);
});

ipcMain.handle('unblock-room', async (event, roomNumber) => {
  return db.unblockRoom(roomNumber);
});

ipcMain.handle('get-blocked-rooms', async () => {
  return db.getBlockedRooms();
});

// Service Tracking
ipcMain.handle('get-service-queue', async () => {
  return db.getServiceQueue();
});

ipcMain.handle('start-room-service', async (event, roomNumber) => {
  return db.startRoomService(roomNumber);
});

ipcMain.handle('complete-room-service', async (event, roomNumber) => {
  return db.completeRoomService(roomNumber);
});

// Guest Operations
ipcMain.handle('get-all-guests', async () => {
  return db.getAllGuests();
});

ipcMain.handle('search-guests', async (event, searchTerm) => {
  return db.searchGuests(searchTerm);
});

ipcMain.handle('get-guest-history', async (event, guestId) => {
  return db.getGuestHistory(guestId);
});

// Analytics
ipcMain.handle('get-occupancy-analytics', async (event, days) => {
  return db.getOccupancyAnalytics(days);
});

ipcMain.handle('get-revenue-analytics', async (event, month, year) => {
  return db.getRevenueAnalytics(month, year);
});

ipcMain.handle('get-guest-analytics', async (event, month, year) => {
  return db.getGuestAnalytics(month, year);
});

ipcMain.handle('get-room-performance', async (event, month, year) => {
  return db.getRoomPerformance(month, year);
});

ipcMain.handle('get-housekeeping-metrics', async (event, month, year) => {
  return db.getHousekeepingMetrics(month, year);
});

// Export Data
ipcMain.handle('export-data', async (event, exportType) => {
  return db.exportData(exportType);
});

// Backup
ipcMain.handle('create-backup', async () => {
  return db.createBackup();
});
