const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hotelAPI', {
  // Dashboard
  getDashboardStats: () => ipcRenderer.invoke('get-dashboard-stats'),
  
  // Rooms
  getAllRooms: () => ipcRenderer.invoke('get-all-rooms'),
  getRoomDetails: (roomNumber) => ipcRenderer.invoke('get-room-details', roomNumber),
  updateRoomStatus: (roomNumber, status) => ipcRenderer.invoke('update-room-status', roomNumber, status),
  
  // Bookings
  createBooking: (bookingData) => ipcRenderer.invoke('create-booking', bookingData),
  getActiveBookings: () => ipcRenderer.invoke('get-active-bookings'),
  getBookingByRoom: (roomNumber) => ipcRenderer.invoke('get-booking-by-room', roomNumber),
  checkoutBooking: (checkoutData) => ipcRenderer.invoke('checkout-booking', checkoutData),
  getTodaysActivity: () => ipcRenderer.invoke('get-todays-activity'),
  
  // Charges
  addCharge: (chargeData) => ipcRenderer.invoke('add-charge', chargeData),
  getBookingCharges: (bookingId) => ipcRenderer.invoke('get-booking-charges', bookingId),
  
  // Room Blocks
  blockRoom: (blockData) => ipcRenderer.invoke('block-room', blockData),
  unblockRoom: (roomNumber) => ipcRenderer.invoke('unblock-room', roomNumber),
  getBlockedRooms: () => ipcRenderer.invoke('get-blocked-rooms'),
  
  // Service Tracking
  getServiceQueue: () => ipcRenderer.invoke('get-service-queue'),
  startRoomService: (roomNumber) => ipcRenderer.invoke('start-room-service', roomNumber),
  completeRoomService: (roomNumber) => ipcRenderer.invoke('complete-room-service', roomNumber),
  
  // Guests
  getAllGuests: () => ipcRenderer.invoke('get-all-guests'),
  searchGuests: (searchTerm) => ipcRenderer.invoke('search-guests', searchTerm),
  getGuestHistory: (guestId) => ipcRenderer.invoke('get-guest-history', guestId),
  
  // Analytics
  getOccupancyAnalytics: (days) => ipcRenderer.invoke('get-occupancy-analytics', days),
  getRevenueAnalytics: (month, year) => ipcRenderer.invoke('get-revenue-analytics', month, year),
  getGuestAnalytics: (month, year) => ipcRenderer.invoke('get-guest-analytics', month, year),
  getRoomPerformance: (month, year) => ipcRenderer.invoke('get-room-performance', month, year),
  getHousekeepingMetrics: (month, year) => ipcRenderer.invoke('get-housekeeping-metrics', month, year),
  
  // Export & Backup
  exportData: (exportType) => ipcRenderer.invoke('export-data', exportType),
  createBackup: () => ipcRenderer.invoke('create-backup')
});
