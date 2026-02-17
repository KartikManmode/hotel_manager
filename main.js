const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('./database');

let mainWindow;
let db;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    titleBarStyle: 'hiddenInset',
    backgroundColor: '#f5f7fa'
  });
  mainWindow.loadFile('index.html');
}

app.whenReady().then(async () => {
  db = new Database();
  await db.init();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── Dashboard ───
ipcMain.handle('get-dashboard-stats', () => db.getDashboardStats());
ipcMain.handle('get-todays-activity', () => db.getTodaysActivity());

// ─── Rooms ───
ipcMain.handle('get-all-rooms', () => db.getAllRooms());
ipcMain.handle('get-room-details', (_, n) => db.getRoomDetails(n));
ipcMain.handle('update-room-status', (_, n, s) => db.updateRoomStatus(n, s));
ipcMain.handle('get-available-rooms-for-dates', (_, ci, co) => db.getAvailableRoomsForDates(ci, co));

// ─── Bookings ───
ipcMain.handle('create-reservation', (_, d) => db.createReservation(d));
ipcMain.handle('checkin-from-reservation', (_, id) => db.checkinFromReservation(id));
ipcMain.handle('create-walkin-checkin', (_, d) => db.createWalkinCheckin(d));
ipcMain.handle('get-todays-arrivals', () => db.getTodaysArrivals());
ipcMain.handle('get-upcoming-reservations', (_, days) => db.getUpcomingReservations(days));
ipcMain.handle('get-calendar-data', (_, s, e) => db.getCalendarData(s, e));
ipcMain.handle('cancel-reservation', (_, id) => db.cancelReservation(id));
ipcMain.handle('get-booking-by-room', (_, n) => db.getBookingByRoom(n));
ipcMain.handle('checkout-booking', (_, d) => db.checkoutBooking(d));

// ─── MMT ───
ipcMain.handle('import-mmt-booking', (_, d) => db.importMMTBooking(d));
ipcMain.handle('update-mmt-sync-log', () => db.updateMMTSyncLog());
ipcMain.handle('get-mmt-bookings', () => db.getMMTBookings());

// ─── Charges ───
ipcMain.handle('add-charge', (_, d) => db.addCharge(d));
ipcMain.handle('get-booking-charges', (_, id) => db.getBookingCharges(id));

// ─── Blocks ───
ipcMain.handle('block-room', (_, d) => db.blockRoom(d));
ipcMain.handle('unblock-room', (_, n) => db.unblockRoom(n));
ipcMain.handle('get-blocked-rooms', () => db.getBlockedRooms());

// ─── Service ───
ipcMain.handle('get-service-queue', () => db.getServiceQueue());
ipcMain.handle('start-room-service', (_, n) => db.startRoomService(n));
ipcMain.handle('complete-room-service', (_, n) => db.completeRoomService(n));

// ─── Inventory ───
ipcMain.handle('get-all-inventory', () => db.getAllInventory());
ipcMain.handle('get-inventory-by-category', (_, c) => db.getInventoryByCategory(c));
ipcMain.handle('get-low-stock-items', () => db.getLowStockItems());
ipcMain.handle('add-stock', (_, d) => db.addStock(d));
ipcMain.handle('deduct-stock', (_, d) => db.deductStock(d));
ipcMain.handle('update-inventory-item', (_, d) => db.updateInventoryItem(d));
ipcMain.handle('add-inventory-item', (_, d) => db.addInventoryItem(d));
ipcMain.handle('get-inventory-transactions', (_, id, limit) => db.getInventoryTransactions(id, limit));

// ─── Guests ───
ipcMain.handle('get-all-guests', () => db.getAllGuests());
ipcMain.handle('search-guests', (_, t) => db.searchGuests(t));

// ─── Analytics ───
ipcMain.handle('get-occupancy-analytics', (_, d) => db.getOccupancyAnalytics(d));
ipcMain.handle('get-revenue-analytics', (_, m, y) => db.getRevenueAnalytics(m, y));
ipcMain.handle('get-guest-analytics', (_, m, y) => db.getGuestAnalytics(m, y));
ipcMain.handle('get-room-performance', (_, m, y) => db.getRoomPerformance(m, y));
ipcMain.handle('get-housekeeping-metrics', (_, m, y) => db.getHousekeepingMetrics(m, y));

// ─── Export & Backup ───
ipcMain.handle('export-data', (_, t) => db.exportData(t));
ipcMain.handle('create-backup', () => db.createBackup());
