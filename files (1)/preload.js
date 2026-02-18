const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hotelAPI', {
  // Dashboard
  getDashboardStats: () => ipcRenderer.invoke('get-dashboard-stats'),
  getTodaysActivity: () => ipcRenderer.invoke('get-todays-activity'),

  // Rooms
  getAllRooms: () => ipcRenderer.invoke('get-all-rooms'),
  getRoomDetails: (n) => ipcRenderer.invoke('get-room-details', n),
  updateRoomStatus: (n, s) => ipcRenderer.invoke('update-room-status', n, s),
  getAvailableRoomsForDates: (ci, co) => ipcRenderer.invoke('get-available-rooms-for-dates', ci, co),

  // Bookings / Reservations
  createReservation: (d) => ipcRenderer.invoke('create-reservation', d),
  checkinFromReservation: (id) => ipcRenderer.invoke('checkin-from-reservation', id),
  createWalkinCheckin: (d) => ipcRenderer.invoke('create-walkin-checkin', d),
  getTodaysArrivals: () => ipcRenderer.invoke('get-todays-arrivals'),
  getUpcomingReservations: (days) => ipcRenderer.invoke('get-upcoming-reservations', days),
  getCalendarData: (start, end) => ipcRenderer.invoke('get-calendar-data', start, end),
  cancelReservation: (id) => ipcRenderer.invoke('cancel-reservation', id),
  getBookingByRoom: (n) => ipcRenderer.invoke('get-booking-by-room', n),
  checkoutBooking: (d) => ipcRenderer.invoke('checkout-booking', d),

  // MMT
  importMMTBooking: (d) => ipcRenderer.invoke('import-mmt-booking', d),
  updateMMTSyncLog: () => ipcRenderer.invoke('update-mmt-sync-log'),
  getMMTBookings: () => ipcRenderer.invoke('get-mmt-bookings'),

  // Charges
  addCharge: (d) => ipcRenderer.invoke('add-charge', d),
  getBookingCharges: (id) => ipcRenderer.invoke('get-booking-charges', id),

  // Blocks
  blockRoom: (d) => ipcRenderer.invoke('block-room', d),
  unblockRoom: (n) => ipcRenderer.invoke('unblock-room', n),
  getBlockedRooms: () => ipcRenderer.invoke('get-blocked-rooms'),

  // Service
  getServiceQueue: () => ipcRenderer.invoke('get-service-queue'),
  startRoomService: (n) => ipcRenderer.invoke('start-room-service', n),
  completeRoomService: (n) => ipcRenderer.invoke('complete-room-service', n),

  // Inventory
  getAllInventory: () => ipcRenderer.invoke('get-all-inventory'),
  getInventoryByCategory: (c) => ipcRenderer.invoke('get-inventory-by-category', c),
  getLowStockItems: () => ipcRenderer.invoke('get-low-stock-items'),
  addStock: (d) => ipcRenderer.invoke('add-stock', d),
  deductStock: (d) => ipcRenderer.invoke('deduct-stock', d),
  updateInventoryItem: (d) => ipcRenderer.invoke('update-inventory-item', d),
  addInventoryItem: (d) => ipcRenderer.invoke('add-inventory-item', d),
  getInventoryTransactions: (id, limit) => ipcRenderer.invoke('get-inventory-transactions', id, limit),

  // Guests
  getAllGuests: () => ipcRenderer.invoke('get-all-guests'),
  searchGuests: (t) => ipcRenderer.invoke('search-guests', t),

  // Analytics
  getOccupancyAnalytics: (d) => ipcRenderer.invoke('get-occupancy-analytics', d),
  getRevenueAnalytics: (m, y) => ipcRenderer.invoke('get-revenue-analytics', m, y),
  getGuestAnalytics: (m, y) => ipcRenderer.invoke('get-guest-analytics', m, y),
  getRoomPerformance: (m, y) => ipcRenderer.invoke('get-room-performance', m, y),
  getHousekeepingMetrics: (m, y) => ipcRenderer.invoke('get-housekeeping-metrics', m, y),

  // Export & Backup
  exportData: (t) => ipcRenderer.invoke('export-data', t),
  createBackup: () => ipcRenderer.invoke('create-backup'),
});
