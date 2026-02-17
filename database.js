const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class HotelDatabase {
  constructor() {
    this.db = null;
    this.dbPath = null;
    this.initialized = false;
  }

  async init() {
    if (this.initialized) return;

    const userDataPath = app.getPath('userData');
    this.dbPath = path.join(userDataPath, 'lotus-lake-hotel.db');
    
    const SQL = await initSqlJs();
    
    // Load existing database or create new one
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
    } else {
      this.db = new SQL.Database();
      this.initializeTables();
      this.seedInitialData();
      this.saveDatabase();
    }
    
    this.initialized = true;
  }

  saveDatabase() {
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(this.dbPath, buffer);
  }

  initializeTables() {
    // Rooms table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS rooms (
        room_number INTEGER PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'available',
        base_rate REAL NOT NULL DEFAULT 2000
      )
    `);

    // Guests table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS guests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        contact TEXT NOT NULL,
        id_proof_type TEXT,
        id_proof_number TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Bookings table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_number INTEGER NOT NULL,
        guest_id INTEGER NOT NULL,
        checkin_datetime TEXT NOT NULL,
        expected_checkout_date TEXT NOT NULL,
        actual_checkout_datetime TEXT,
        number_of_guests INTEGER DEFAULT 1,
        room_rate REAL NOT NULL,
        special_notes TEXT,
        status TEXT NOT NULL DEFAULT 'active',
        payment_status TEXT DEFAULT 'pending',
        payment_method TEXT,
        payment_notes TEXT,
        booking_source TEXT DEFAULT 'walk-in',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (room_number) REFERENCES rooms(room_number),
        FOREIGN KEY (guest_id) REFERENCES guests(id)
      )
    `);

    // Charges table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS charges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        amount REAL NOT NULL,
        description TEXT,
        charge_datetime TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (booking_id) REFERENCES bookings(id)
      )
    `);

    // Room blocks table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS room_blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_number INTEGER NOT NULL,
        block_start_date TEXT NOT NULL,
        block_end_date TEXT NOT NULL,
        reason TEXT NOT NULL,
        notes TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (room_number) REFERENCES rooms(room_number)
      )
    `);

    // Service tracking table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS service_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_number INTEGER NOT NULL,
        booking_id INTEGER,
        checkout_datetime TEXT,
        service_start_datetime TEXT,
        service_complete_datetime TEXT,
        duration_minutes INTEGER,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (room_number) REFERENCES rooms(room_number),
        FOREIGN KEY (booking_id) REFERENCES bookings(id)
      )
    `);

    // Settings table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);
  }

  seedInitialData() {
    // Add rooms 101-110
    for (let i = 101; i <= 110; i++) {
      this.db.run('INSERT INTO rooms (room_number, status, base_rate) VALUES (?, ?, ?)', [i, 'available', 2000]);
    }
    
    // Set last backup time
    this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['last_backup', new Date().toISOString()]);
  }

  // Dashboard Stats
  getDashboardStats() {
    const totalRooms = 10;
    const occupied = this.db.exec("SELECT COUNT(*) as count FROM rooms WHERE status = 'occupied'")[0]?.values[0][0] || 0;
    const needsService = this.db.exec("SELECT COUNT(*) as count FROM rooms WHERE status = 'needs_service'")[0]?.values[0][0] || 0;
    const underCleaning = this.db.exec("SELECT COUNT(*) as count FROM rooms WHERE status = 'under_cleaning'")[0]?.values[0][0] || 0;
    const blocked = this.db.exec("SELECT COUNT(*) as count FROM rooms WHERE status = 'blocked'")[0]?.values[0][0] || 0;
    const available = totalRooms - occupied - needsService - underCleaning - blocked;
    
    const today = new Date().toISOString().split('T')[0];
    
    const arrivalsResult = this.db.exec(`
      SELECT COUNT(*) as count FROM bookings 
      WHERE DATE(checkin_datetime) = '${today}' AND status = 'active'
    `);
    const arrivals = arrivalsResult[0]?.values[0][0] || 0;
    
    const departuresResult = this.db.exec(`
      SELECT COUNT(*) as count FROM bookings 
      WHERE DATE(expected_checkout_date) = '${today}' AND status = 'active'
    `);
    const departures = departuresResult[0]?.values[0][0] || 0;
    
    return {
      totalRooms,
      occupied,
      needsService,
      underCleaning,
      blocked,
      available,
      arrivals,
      departures,
      occupancyRate: Math.round((occupied / totalRooms) * 100)
    };
  }

  // Room Operations
  getAllRooms() {
    const result = this.db.exec('SELECT * FROM rooms ORDER BY room_number');
    return this.formatResults(result);
  }

  getRoomDetails(roomNumber) {
    const result = this.db.exec('SELECT * FROM rooms WHERE room_number = ?', [roomNumber]);
    const room = this.formatResults(result)[0];
    
    if (room && room.status === 'occupied') {
      const booking = this.getBookingByRoom(roomNumber);
      return { ...room, booking };
    }
    
    return room;
  }

  updateRoomStatus(roomNumber, status) {
    this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', [status, roomNumber]);
    this.saveDatabase();
    return { success: true };
  }

  // Booking Operations
  createBooking(bookingData) {
    try {
      // Check or create guest
      const guestResult = this.db.exec('SELECT * FROM guests WHERE contact = ?', [bookingData.contact]);
      let guestId;
      
      if (guestResult.length === 0 || !guestResult[0].values.length) {
        this.db.run(
          'INSERT INTO guests (name, contact, id_proof_type, id_proof_number) VALUES (?, ?, ?, ?)',
          [bookingData.guestName, bookingData.contact, bookingData.idProofType, bookingData.idProofNumber]
        );
        const lastIdResult = this.db.exec('SELECT last_insert_rowid() as id');
        guestId = lastIdResult[0].values[0][0];
      } else {
        guestId = guestResult[0].values[0][0];
      }
      
      // Create booking
      this.db.run(`
        INSERT INTO bookings (
          room_number, guest_id, checkin_datetime, expected_checkout_date,
          number_of_guests, room_rate, special_notes, booking_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        bookingData.roomNumber, guestId, bookingData.checkinDatetime,
        bookingData.expectedCheckout, bookingData.numberOfGuests,
        bookingData.roomRate, bookingData.specialNotes, bookingData.bookingSource || 'walk-in'
      ]);
      
      const bookingIdResult = this.db.exec('SELECT last_insert_rowid() as id');
      const bookingId = bookingIdResult[0].values[0][0];
      
      // Add room charge
      const nights = this.calculateNights(bookingData.checkinDatetime, bookingData.expectedCheckout);
      this.db.run(`
        INSERT INTO charges (booking_id, category, amount, description)
        VALUES (?, ?, ?, ?)
      `, [bookingId, 'Room Charges', bookingData.roomRate * nights, `Room charges for ${nights} night(s)`]);
      
      // Update room status
      this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['occupied', bookingData.roomNumber]);
      
      this.saveDatabase();
      return { success: true, bookingId };
    } catch (error) {
      console.error('Error creating booking:', error);
      return { success: false, error: error.message };
    }
  }

  getActiveBookings() {
    const result = this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact, r.status as room_status
      FROM bookings b
      JOIN guests g ON b.guest_id = g.id
      JOIN rooms r ON b.room_number = r.room_number
      WHERE b.status = 'active'
      ORDER BY b.checkin_datetime DESC
    `);
    return this.formatResults(result);
  }

  getBookingByRoom(roomNumber) {
    const result = this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact, g.id_proof_type, g.id_proof_number
      FROM bookings b
      JOIN guests g ON b.guest_id = g.id
      WHERE b.room_number = ? AND b.status = 'active'
    `, [roomNumber]);
    
    const booking = this.formatResults(result)[0];
    
    if (booking) {
      const charges = this.getBookingCharges(booking.id);
      const totalCharges = charges.reduce((sum, charge) => sum + charge.amount, 0);
      return { ...booking, charges, totalCharges };
    }
    
    return null;
  }

  checkoutBooking(checkoutData) {
    try {
      // Update booking
      this.db.run(`
        UPDATE bookings 
        SET actual_checkout_datetime = ?, 
            payment_status = ?, 
            payment_method = ?, 
            payment_notes = ?,
            status = 'completed'
        WHERE id = ?
      `, [
        checkoutData.checkoutDatetime,
        checkoutData.paymentStatus,
        checkoutData.paymentMethod,
        checkoutData.paymentNotes,
        checkoutData.bookingId
      ]);
      
      // Update room status and create service log
      this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['needs_service', checkoutData.roomNumber]);
      
      this.db.run(`
        INSERT INTO service_logs (room_number, booking_id, checkout_datetime)
        VALUES (?, ?, ?)
      `, [checkoutData.roomNumber, checkoutData.bookingId, checkoutData.checkoutDatetime]);
      
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('Error during checkout:', error);
      return { success: false, error: error.message };
    }
  }

  getTodaysActivity() {
    const today = new Date().toISOString().split('T')[0];
    
    const departuresResult = this.db.exec(`
      SELECT b.*, g.name as guest_name, r.room_number
      FROM bookings b
      JOIN guests g ON b.guest_id = g.id
      JOIN rooms r ON b.room_number = r.room_number
      WHERE DATE(b.expected_checkout_date) = '${today}' AND b.status = 'active'
      ORDER BY b.expected_checkout_date
    `);
    
    const arrivalsResult = this.db.exec(`
      SELECT b.*, g.name as guest_name, r.room_number
      FROM bookings b
      JOIN guests g ON b.guest_id = g.id
      JOIN rooms r ON b.room_number = r.room_number
      WHERE DATE(b.checkin_datetime) = '${today}' AND b.status = 'active'
      ORDER BY b.checkin_datetime
    `);
    
    const alertsResult = this.db.exec(`
      SELECT sl.*, r.room_number
      FROM service_logs sl
      JOIN rooms r ON sl.room_number = r.room_number
      WHERE sl.service_complete_datetime IS NULL
      ORDER BY sl.checkout_datetime
    `);
    
    return {
      expectedDepartures: this.formatResults(departuresResult),
      expectedArrivals: this.formatResults(arrivalsResult),
      serviceAlerts: this.formatResults(alertsResult)
    };
  }

  // Charge Operations
  addCharge(chargeData) {
    this.db.run(`
      INSERT INTO charges (booking_id, category, amount, description, charge_datetime)
      VALUES (?, ?, ?, ?, ?)
    `, [
      chargeData.bookingId,
      chargeData.category,
      chargeData.amount,
      chargeData.description,
      chargeData.datetime
    ]);
    
    this.saveDatabase();
    return { success: true };
  }

  getBookingCharges(bookingId) {
    const result = this.db.exec(`
      SELECT * FROM charges 
      WHERE booking_id = ? 
      ORDER BY charge_datetime
    `, [bookingId]);
    return this.formatResults(result);
  }

  // Room Block Operations
  blockRoom(blockData) {
    try {
      this.db.run(`
        INSERT INTO room_blocks (room_number, block_start_date, block_end_date, reason, notes)
        VALUES (?, ?, ?, ?, ?)
      `, [
        blockData.roomNumber,
        blockData.blockStartDate,
        blockData.blockEndDate,
        blockData.reason,
        blockData.notes
      ]);
      
      this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['blocked', blockData.roomNumber]);
      
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  unblockRoom(roomNumber) {
    try {
      this.db.run(`
        DELETE FROM room_blocks 
        WHERE room_number = ? AND DATE('now') BETWEEN block_start_date AND block_end_date
      `, [roomNumber]);
      
      this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['available', roomNumber]);
      
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  getBlockedRooms() {
    const result = this.db.exec(`
      SELECT rb.*, r.room_number
      FROM room_blocks rb
      JOIN rooms r ON rb.room_number = r.room_number
      WHERE DATE('now') BETWEEN rb.block_start_date AND rb.block_end_date
      ORDER BY rb.block_start_date
    `);
    return this.formatResults(result);
  }

  // Service Tracking
  getServiceQueue() {
    const result = this.db.exec(`
      SELECT sl.*, r.status as room_status
      FROM service_logs sl
      JOIN rooms r ON sl.room_number = r.room_number
      WHERE sl.service_complete_datetime IS NULL
      ORDER BY sl.checkout_datetime
    `);
    return this.formatResults(result);
  }

  startRoomService(roomNumber) {
    const now = new Date().toISOString();
    
    this.db.run(`
      UPDATE service_logs 
      SET service_start_datetime = ?
      WHERE room_number = ? AND service_complete_datetime IS NULL
    `, [now, roomNumber]);
    
    this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['under_cleaning', roomNumber]);
    
    this.saveDatabase();
    return { success: true };
  }

  completeRoomService(roomNumber) {
    const now = new Date().toISOString();
    
    const serviceLogResult = this.db.exec(`
      SELECT * FROM service_logs 
      WHERE room_number = ? AND service_complete_datetime IS NULL
    `, [roomNumber]);
    
    const serviceLog = this.formatResults(serviceLogResult)[0];
    
    if (serviceLog && serviceLog.service_start_datetime) {
      const duration = this.calculateDurationMinutes(serviceLog.service_start_datetime, now);
      
      this.db.run(`
        UPDATE service_logs 
        SET service_complete_datetime = ?, duration_minutes = ?
        WHERE id = ?
      `, [now, duration, serviceLog.id]);
    }
    
    this.db.run('UPDATE rooms SET status = ? WHERE room_number = ?', ['available', roomNumber]);
    
    this.saveDatabase();
    return { success: true };
  }

  // Guest Operations
  getAllGuests() {
    const result = this.db.exec(`
      SELECT g.*, 
             COUNT(b.id) as total_visits,
             COALESCE(SUM(total_charges.total), 0) as total_spent,
             MAX(b.actual_checkout_datetime) as last_visit
      FROM guests g
      LEFT JOIN bookings b ON g.id = b.guest_id
      LEFT JOIN (
        SELECT booking_id, SUM(amount) as total
        FROM charges
        GROUP BY booking_id
      ) total_charges ON b.id = total_charges.booking_id
      GROUP BY g.id
      ORDER BY g.created_at DESC
    `);
    return this.formatResults(result);
  }

  searchGuests(searchTerm) {
    const result = this.db.exec(`
      SELECT g.*, 
             COUNT(b.id) as total_visits,
             COALESCE(SUM(total_charges.total), 0) as total_spent,
             MAX(b.actual_checkout_datetime) as last_visit
      FROM guests g
      LEFT JOIN bookings b ON g.id = b.guest_id
      LEFT JOIN (
        SELECT booking_id, SUM(amount) as total
        FROM charges
        GROUP BY booking_id
      ) total_charges ON b.id = total_charges.booking_id
      WHERE g.name LIKE '%${searchTerm}%' OR g.contact LIKE '%${searchTerm}%'
      GROUP BY g.id
      ORDER BY g.created_at DESC
    `);
    return this.formatResults(result);
  }

  getGuestHistory(guestId) {
    const result = this.db.exec(`
      SELECT b.*, 
             (SELECT SUM(amount) FROM charges WHERE booking_id = b.id) as total_amount
      FROM bookings b
      WHERE b.guest_id = ?
      ORDER BY b.checkin_datetime DESC
    `, [guestId]);
    return this.formatResults(result);
  }

  // Analytics
  getOccupancyAnalytics(days = 30) {
    const result = this.db.exec(`
      SELECT DATE(checkin_datetime) as date,
             COUNT(*) as occupied_rooms
      FROM bookings
      WHERE DATE(checkin_datetime) >= DATE('now', '-${days} days')
      GROUP BY DATE(checkin_datetime)
      ORDER BY date
    `);
    
    const data = this.formatResults(result);
    
    const avgResult = this.db.exec(`
      SELECT AVG(daily_count) as avg_occupancy
      FROM (
        SELECT DATE(checkin_datetime) as date, COUNT(*) as daily_count
        FROM bookings
        WHERE DATE(checkin_datetime) >= DATE('now', '-${days} days')
        GROUP BY DATE(checkin_datetime)
      )
    `);
    
    const avgOccupancy = avgResult[0]?.values[0][0] || 0;
    
    return {
      dailyData: data,
      averageOccupancy: Math.round((avgOccupancy / 10) * 100),
      totalRoomNightsSold: data.reduce((sum, day) => sum + day.occupied_rooms, 0)
    };
  }

  getRevenueAnalytics(month, year) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    
    const result = this.db.exec(`
      SELECT c.category, SUM(c.amount) as total
      FROM charges c
      JOIN bookings b ON c.booking_id = b.id
      WHERE DATE(b.checkin_datetime) >= '${startDate}' AND DATE(b.checkin_datetime) < '${endDate}'
      GROUP BY c.category
    `);
    
    const revenueByCategory = this.formatResults(result);
    const totalRevenue = revenueByCategory.reduce((sum, cat) => sum + cat.total, 0);
    
    const bookingResult = this.db.exec(`
      SELECT COUNT(*) as count
      FROM bookings
      WHERE DATE(checkin_datetime) >= '${startDate}' AND DATE(checkin_datetime) < '${endDate}'
    `);
    
    const bookingCount = bookingResult[0]?.values[0][0] || 0;
    
    return {
      revenueByCategory,
      totalRevenue,
      averagePerBooking: bookingCount > 0 ? Math.round(totalRevenue / bookingCount) : 0
    };
  }

  getGuestAnalytics(month, year) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    
    const statsResult = this.db.exec(`
      SELECT 
        COUNT(DISTINCT b.guest_id) as total_guests,
        AVG(julianday(b.actual_checkout_datetime) - julianday(b.checkin_datetime)) as avg_stay,
        MIN(julianday(b.actual_checkout_datetime) - julianday(b.checkin_datetime)) as min_stay,
        MAX(julianday(b.actual_checkout_datetime) - julianday(b.checkin_datetime)) as max_stay
      FROM bookings b
      WHERE DATE(b.checkin_datetime) >= '${startDate}' AND DATE(b.checkin_datetime) < '${endDate}'
        AND b.actual_checkout_datetime IS NOT NULL
    `);
    
    const stats = this.formatResults(statsResult)[0] || {};
    
    const repeatResult = this.db.exec(`
      SELECT COUNT(DISTINCT guest_id) as count
      FROM (
        SELECT guest_id, COUNT(*) as visit_count
        FROM bookings
        WHERE DATE(checkin_datetime) >= '${startDate}' AND DATE(checkin_datetime) < '${endDate}'
        GROUP BY guest_id
        HAVING visit_count > 1
      )
    `);
    
    const repeatGuests = repeatResult[0]?.values[0][0] || 0;
    
    const topGuestsResult = this.db.exec(`
      SELECT g.name, COUNT(b.id) as visits
      FROM bookings b
      JOIN guests g ON b.guest_id = g.id
      WHERE DATE(b.checkin_datetime) >= '${startDate}' AND DATE(b.checkin_datetime) < '${endDate}'
      GROUP BY g.id
      ORDER BY visits DESC
      LIMIT 5
    `);
    
    return {
      totalGuests: stats.total_guests || 0,
      repeatGuests: repeatGuests || 0,
      newGuests: (stats.total_guests || 0) - (repeatGuests || 0),
      avgStay: stats.avg_stay ? stats.avg_stay.toFixed(1) : 0,
      minStay: stats.min_stay ? Math.floor(stats.min_stay) : 0,
      maxStay: stats.max_stay ? Math.floor(stats.max_stay) : 0,
      topGuests: this.formatResults(topGuestsResult)
    };
  }

  getRoomPerformance(month, year) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    
    const result = this.db.exec(`
      SELECT 
        b.room_number,
        COUNT(*) as bookings,
        COALESCE(SUM(charges.total), 0) as revenue,
        AVG(julianday(b.actual_checkout_datetime) - julianday(b.checkin_datetime)) as avg_stay
      FROM bookings b
      LEFT JOIN (
        SELECT booking_id, SUM(amount) as total
        FROM charges
        GROUP BY booking_id
      ) charges ON b.id = charges.booking_id
      WHERE DATE(b.checkin_datetime) >= '${startDate}' AND DATE(b.checkin_datetime) < '${endDate}'
      GROUP BY b.room_number
      ORDER BY revenue DESC
    `);
    
    return this.formatResults(result);
  }

  getHousekeepingMetrics(month, year) {
    const startDate = `${year}-${String(month).padStart(2, '0')}-01`;
    const endDate = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
    
    const statsResult = this.db.exec(`
      SELECT 
        COUNT(*) as total_services,
        AVG(duration_minutes) as avg_duration,
        MIN(duration_minutes) as min_duration,
        MAX(duration_minutes) as max_duration
      FROM service_logs
      WHERE DATE(service_complete_datetime) >= '${startDate}' 
        AND DATE(service_complete_datetime) < '${endDate}'
        AND duration_minutes IS NOT NULL
    `);
    
    const stats = this.formatResults(statsResult)[0] || {};
    
    const byRoomResult = this.db.exec(`
      SELECT 
        room_number,
        AVG(duration_minutes) as avg_duration
      FROM service_logs
      WHERE DATE(service_complete_datetime) >= '${startDate}' 
        AND DATE(service_complete_datetime) < '${endDate}'
        AND duration_minutes IS NOT NULL
      GROUP BY room_number
      ORDER BY avg_duration
    `);
    
    return {
      totalServices: stats.total_services || 0,
      avgDuration: stats.avg_duration ? Math.round(stats.avg_duration) : 0,
      minDuration: stats.min_duration || 0,
      maxDuration: stats.max_duration || 0,
      byRoom: this.formatResults(byRoomResult)
    };
  }

  // Helper methods
  formatResults(result) {
    if (!result || result.length === 0) return [];
    
    const columns = result[0].columns;
    const values = result[0].values;
    
    return values.map(row => {
      const obj = {};
      columns.forEach((col, idx) => {
        obj[col] = row[idx];
      });
      return obj;
    });
  }

  calculateNights(checkin, checkout) {
    const checkinDate = new Date(checkin);
    const checkoutDate = new Date(checkout);
    const diffTime = Math.abs(checkoutDate - checkinDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }

  calculateDurationMinutes(start, end) {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffMs = endDate - startDate;
    return Math.round(diffMs / (1000 * 60));
  }

  // Export & Backup
  exportData(exportType) {
    let data;
    
    switch(exportType) {
      case 'guests':
        data = this.getAllGuests();
        break;
      case 'bookings':
        const result = this.db.exec('SELECT * FROM bookings ORDER BY checkin_datetime DESC');
        data = this.formatResults(result);
        break;
      case 'revenue':
        const revenueResult = this.db.exec(`
          SELECT b.*, 
                 (SELECT SUM(amount) FROM charges WHERE booking_id = b.id) as total_charges,
                 g.name as guest_name
          FROM bookings b
          JOIN guests g ON b.guest_id = g.id
          ORDER BY b.checkin_datetime DESC
        `);
        data = this.formatResults(revenueResult);
        break;
      default:
        data = [];
    }
    
    return { success: true, data };
  }

  createBackup() {
    const userDataPath = app.getPath('userData');
    const backupDir = path.join(userDataPath, 'backups');
    
    if (!fs.existsSync(backupDir)) {
      fs.mkdirSync(backupDir);
    }
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(backupDir, `backup-${timestamp}.db`);
    
    const data = this.db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(backupPath, buffer);
    
    this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['last_backup', new Date().toISOString()]);
    this.saveDatabase();
    
    return { success: true, backupPath };
  }
}

module.exports = HotelDatabase;
