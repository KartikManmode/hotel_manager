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
    if (fs.existsSync(this.dbPath)) {
      const buffer = fs.readFileSync(this.dbPath);
      this.db = new SQL.Database(buffer);
      this.runMigrations();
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

  runMigrations() {
    // Add new tables if they don't exist (for existing users upgrading)
    this.initializeTables();
    this.saveDatabase();
  }

  initializeTables() {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS rooms (
        room_number INTEGER PRIMARY KEY,
        status TEXT NOT NULL DEFAULT 'available',
        base_rate REAL NOT NULL DEFAULT 2000
      )
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS guests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        contact TEXT NOT NULL,
        email TEXT,
        id_proof_type TEXT,
        id_proof_number TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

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
        status TEXT NOT NULL DEFAULT 'reserved',
        payment_status TEXT DEFAULT 'pending',
        payment_method TEXT,
        payment_notes TEXT,
        booking_source TEXT DEFAULT 'walk-in',
        mmt_booking_id TEXT,
        advance_payment REAL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (room_number) REFERENCES rooms(room_number),
        FOREIGN KEY (guest_id) REFERENCES guests(id)
      )
    `);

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

    // Inventory items table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS inventory_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        current_stock INTEGER NOT NULL DEFAULT 0,
        minimum_stock INTEGER NOT NULL DEFAULT 10,
        unit TEXT NOT NULL DEFAULT 'pcs',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Inventory transactions table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS inventory_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        item_id INTEGER NOT NULL,
        action TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        balance INTEGER NOT NULL,
        reference TEXT,
        notes TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (item_id) REFERENCES inventory_items(id)
      )
    `);

    // MMT sync log
    this.db.run(`
      CREATE TABLE IF NOT EXISTS mmt_sync_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        synced_at TEXT DEFAULT CURRENT_TIMESTAMP,
        bookings_found INTEGER DEFAULT 0,
        status TEXT DEFAULT 'success'
      )
    `);

    this.db.run(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    `);
  }

  seedInitialData() {
    for (let i = 101; i <= 110; i++) {
      this.db.run('INSERT OR IGNORE INTO rooms (room_number, status, base_rate) VALUES (?, ?, ?)', [i, 'available', 2000]);
    }

    // Seed inventory items
    const inventoryItems = [
      // Toiletries
      { name: 'Soap Bar', category: 'Toiletries', stock: 100, min: 30, unit: 'pcs' },
      { name: 'Shampoo Sachet', category: 'Toiletries', stock: 100, min: 30, unit: 'pcs' },
      { name: 'Conditioner Sachet', category: 'Toiletries', stock: 80, min: 20, unit: 'pcs' },
      { name: 'Toothbrush', category: 'Toiletries', stock: 60, min: 20, unit: 'pcs' },
      { name: 'Toothpaste', category: 'Toiletries', stock: 60, min: 20, unit: 'pcs' },
      { name: 'Body Lotion', category: 'Toiletries', stock: 50, min: 15, unit: 'pcs' },
      // Linen
      { name: 'Bedsheet (Single)', category: 'Linen', stock: 30, min: 15, unit: 'pcs' },
      { name: 'Bedsheet (Double)', category: 'Linen', stock: 25, min: 12, unit: 'pcs' },
      { name: 'Bath Towel', category: 'Linen', stock: 40, min: 20, unit: 'pcs' },
      { name: 'Hand Towel', category: 'Linen', stock: 40, min: 20, unit: 'pcs' },
      { name: 'Pillow Cover', category: 'Linen', stock: 35, min: 15, unit: 'pcs' },
      { name: 'Blanket', category: 'Linen', stock: 20, min: 10, unit: 'pcs' },
      // Minibar
      { name: 'Water Bottle (1L)', category: 'Minibar', stock: 50, min: 20, unit: 'pcs' },
      { name: 'Water Bottle (500ml)', category: 'Minibar', stock: 60, min: 25, unit: 'pcs' },
      { name: 'Soft Drink Can', category: 'Minibar', stock: 40, min: 15, unit: 'pcs' },
      { name: 'Chips/Snack Packet', category: 'Minibar', stock: 35, min: 15, unit: 'pcs' },
      { name: 'Biscuits', category: 'Minibar', stock: 35, min: 15, unit: 'pcs' },
      { name: 'Instant Coffee Sachet', category: 'Minibar', stock: 80, min: 30, unit: 'pcs' },
      { name: 'Tea Bag', category: 'Minibar', stock: 80, min: 30, unit: 'pcs' },
      // Cleaning
      { name: 'Floor Cleaner', category: 'Cleaning', stock: 10, min: 4, unit: 'litre' },
      { name: 'Toilet Cleaner', category: 'Cleaning', stock: 8, min: 3, unit: 'litre' },
      { name: 'Glass Cleaner', category: 'Cleaning', stock: 6, min: 3, unit: 'bottle' },
      { name: 'Dustbin Bag', category: 'Cleaning', stock: 100, min: 40, unit: 'pcs' },
      { name: 'Gloves (pair)', category: 'Cleaning', stock: 20, min: 8, unit: 'pair' },
      { name: 'Scrub Pad', category: 'Cleaning', stock: 15, min: 6, unit: 'pcs' },
    ];

    const existing = this.db.exec('SELECT COUNT(*) as count FROM inventory_items');
    if (existing[0]?.values[0][0] === 0) {
      inventoryItems.forEach(item => {
        this.db.run(
          'INSERT INTO inventory_items (name, category, current_stock, minimum_stock, unit) VALUES (?, ?, ?, ?, ?)',
          [item.name, item.category, item.stock, item.min, item.unit]
        );
      });
    }

    this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['last_backup', new Date().toISOString()]);
    this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['last_mmt_check', new Date().toISOString()]);
  }

  // ─────────────────────────────────────────
  // DASHBOARD
  // ─────────────────────────────────────────
  getDashboardStats() {
    const totalRooms = 10;
    const occupied = this.db.exec("SELECT COUNT(*) FROM rooms WHERE status='occupied'")[0]?.values[0][0] || 0;
    const reserved = this.db.exec("SELECT COUNT(*) FROM rooms WHERE status='reserved'")[0]?.values[0][0] || 0;
    const needsService = this.db.exec("SELECT COUNT(*) FROM rooms WHERE status='needs_service'")[0]?.values[0][0] || 0;
    const underCleaning = this.db.exec("SELECT COUNT(*) FROM rooms WHERE status='under_cleaning'")[0]?.values[0][0] || 0;
    const blocked = this.db.exec("SELECT COUNT(*) FROM rooms WHERE status='blocked'")[0]?.values[0][0] || 0;
    const available = totalRooms - occupied - reserved - needsService - underCleaning - blocked;

    const today = new Date().toISOString().split('T')[0];
    const arrivals = this.db.exec(`SELECT COUNT(*) FROM bookings WHERE DATE(checkin_datetime)='${today}' AND status='reserved'`)[0]?.values[0][0] || 0;
    const departures = this.db.exec(`SELECT COUNT(*) FROM bookings WHERE DATE(expected_checkout_date)='${today}' AND status='active'`)[0]?.values[0][0] || 0;
    const lowStock = this.db.exec('SELECT COUNT(*) FROM inventory_items WHERE current_stock <= minimum_stock')[0]?.values[0][0] || 0;

    const lastMmtCheck = this.db.exec("SELECT value FROM settings WHERE key='last_mmt_check'")[0]?.values[0][0] || null;

    return { totalRooms, occupied, reserved, needsService, underCleaning, blocked, available, arrivals, departures, lowStock, lastMmtCheck, occupancyRate: Math.round((occupied / totalRooms) * 100) };
  }

  // ─────────────────────────────────────────
  // ROOMS
  // ─────────────────────────────────────────
  getAllRooms() {
    return this.formatResults(this.db.exec('SELECT * FROM rooms ORDER BY room_number'));
  }

  getRoomDetails(roomNumber) {
    const rooms = this.formatResults(this.db.exec('SELECT * FROM rooms WHERE room_number=?', [roomNumber]));
    const room = rooms[0];
    if (!room) return null;
    if (room.status === 'occupied' || room.status === 'reserved') {
      const booking = this.getBookingByRoom(roomNumber);
      return { ...room, booking };
    }
    return room;
  }

  updateRoomStatus(roomNumber, status) {
    this.db.run('UPDATE rooms SET status=? WHERE room_number=?', [status, roomNumber]);
    this.saveDatabase();
    return { success: true };
  }

  getAvailableRoomsForDates(checkin, checkout) {
    const result = this.db.exec(`
      SELECT r.* FROM rooms r
      WHERE r.status = 'available'
      AND r.room_number NOT IN (
        SELECT b.room_number FROM bookings b
        WHERE b.status IN ('reserved','active')
        AND NOT (DATE(b.expected_checkout_date) <= DATE('${checkin}')
             OR DATE(b.checkin_datetime) >= DATE('${checkout}'))
      )
      ORDER BY r.room_number
    `);
    return this.formatResults(result);
  }

  // ─────────────────────────────────────────
  // BOOKINGS (NEW - Reserve first)
  // ─────────────────────────────────────────
  createReservation(data) {
    try {
      // Upsert guest
      let guestId;
      const existing = this.db.exec('SELECT id FROM guests WHERE contact=?', [data.contact]);
      if (existing.length && existing[0].values.length) {
        guestId = existing[0].values[0][0];
        this.db.run('UPDATE guests SET name=?, email=? WHERE id=?', [data.guestName, data.email || null, guestId]);
      } else {
        this.db.run('INSERT INTO guests (name, contact, email, id_proof_type, id_proof_number) VALUES (?,?,?,?,?)',
          [data.guestName, data.contact, data.email || null, data.idProofType, data.idProofNumber]);
        guestId = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0];
      }

      // Create booking as reserved
      this.db.run(`
        INSERT INTO bookings (room_number, guest_id, checkin_datetime, expected_checkout_date,
          number_of_guests, room_rate, special_notes, booking_source, mmt_booking_id,
          advance_payment, status)
        VALUES (?,?,?,?,?,?,?,?,?,?,'reserved')
      `, [data.roomNumber, guestId, data.checkinDatetime, data.expectedCheckout,
          data.numberOfGuests, data.roomRate, data.specialNotes,
          data.bookingSource || 'walk-in', data.mmtBookingId || null, data.advancePayment || 0]);

      const bookingId = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0];

      // Mark room as reserved
      this.db.run("UPDATE rooms SET status='reserved' WHERE room_number=?", [data.roomNumber]);

      this.saveDatabase();
      return { success: true, bookingId };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Check-in from reservation
  checkinFromReservation(bookingId) {
    try {
      const bookings = this.formatResults(this.db.exec('SELECT * FROM bookings WHERE id=?', [bookingId]));
      const booking = bookings[0];
      if (!booking) return { success: false, error: 'Booking not found' };

      const now = new Date().toISOString();
      this.db.run("UPDATE bookings SET status='active', checkin_datetime=? WHERE id=?", [now, bookingId]);
      this.db.run("UPDATE rooms SET status='occupied' WHERE room_number=?", [booking.room_number]);

      // Add room charge
      const nights = this.calculateNights(now, booking.expected_checkout_date);
      this.db.run('INSERT INTO charges (booking_id, category, amount, description) VALUES (?,?,?,?)',
        [bookingId, 'Room Charges', booking.room_rate * Math.max(nights, 1), `Room charges for ${Math.max(nights, 1)} night(s)`]);

      this.saveDatabase();
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  // Walk-in check-in (no prior booking)
  createWalkinCheckin(data) {
    try {
      let guestId;
      const existing = this.db.exec('SELECT id FROM guests WHERE contact=?', [data.contact]);
      if (existing.length && existing[0].values.length) {
        guestId = existing[0].values[0][0];
      } else {
        this.db.run('INSERT INTO guests (name, contact, email, id_proof_type, id_proof_number) VALUES (?,?,?,?,?)',
          [data.guestName, data.contact, data.email || null, data.idProofType, data.idProofNumber]);
        guestId = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0];
      }

      this.db.run(`
        INSERT INTO bookings (room_number, guest_id, checkin_datetime, expected_checkout_date,
          number_of_guests, room_rate, special_notes, booking_source, status)
        VALUES (?,?,?,?,?,?,?,'walk-in','active')
      `, [data.roomNumber, guestId, data.checkinDatetime, data.expectedCheckout,
          data.numberOfGuests, data.roomRate, data.specialNotes]);

      const bookingId = this.db.exec('SELECT last_insert_rowid()')[0].values[0][0];

      const nights = this.calculateNights(data.checkinDatetime, data.expectedCheckout);
      this.db.run('INSERT INTO charges (booking_id, category, amount, description) VALUES (?,?,?,?)',
        [bookingId, 'Room Charges', data.roomRate * Math.max(nights, 1), `Room charges for ${Math.max(nights, 1)} night(s)`]);

      this.db.run("UPDATE rooms SET status='occupied' WHERE room_number=?", [data.roomNumber]);
      this.saveDatabase();
      return { success: true, bookingId };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  getTodaysArrivals() {
    const today = new Date().toISOString().split('T')[0];
    return this.formatResults(this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact, g.email
      FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE DATE(b.checkin_datetime)='${today}' AND b.status='reserved'
      ORDER BY b.checkin_datetime
    `));
  }

  getUpcomingReservations(days = 90) {
    const today = new Date().toISOString().split('T')[0];
    return this.formatResults(this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact
      FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE DATE(b.checkin_datetime) >= '${today}'
        AND DATE(b.checkin_datetime) <= DATE('now','+${days} days')
        AND b.status='reserved'
      ORDER BY b.checkin_datetime
    `));
  }

  getCalendarData(startDate, endDate) {
    return this.formatResults(this.db.exec(`
      SELECT b.room_number, b.checkin_datetime, b.expected_checkout_date,
             b.status, g.name as guest_name, b.booking_source
      FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE b.status IN ('reserved','active')
        AND NOT (DATE(b.expected_checkout_date) <= '${startDate}'
             OR DATE(b.checkin_datetime) >= '${endDate}')
      ORDER BY b.room_number, b.checkin_datetime
    `));
  }

  cancelReservation(bookingId) {
    try {
      const bookings = this.formatResults(this.db.exec('SELECT * FROM bookings WHERE id=?', [bookingId]));
      const booking = bookings[0];
      if (!booking) return { success: false, error: 'Booking not found' };

      this.db.run("UPDATE bookings SET status='cancelled' WHERE id=?", [bookingId]);
      this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [booking.room_number]);
      this.saveDatabase();
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  getBookingByRoom(roomNumber) {
    const result = this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact, g.email, g.id_proof_type, g.id_proof_number
      FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE b.room_number=? AND b.status IN ('active','reserved')
    `, [roomNumber]);
    const booking = this.formatResults(result)[0];
    if (booking) {
      const charges = this.getBookingCharges(booking.id);
      const totalCharges = charges.reduce((s, c) => s + c.amount, 0);
      return { ...booking, charges, totalCharges };
    }
    return null;
  }

  checkoutBooking(data) {
    try {
      this.db.run(`
        UPDATE bookings SET actual_checkout_datetime=?, payment_status=?,
          payment_method=?, payment_notes=?, status='completed' WHERE id=?
      `, [data.checkoutDatetime, data.paymentStatus, data.paymentMethod, data.paymentNotes, data.bookingId]);

      this.db.run("UPDATE rooms SET status='needs_service' WHERE room_number=?", [data.roomNumber]);
      this.db.run('INSERT INTO service_logs (room_number, booking_id, checkout_datetime) VALUES (?,?,?)',
        [data.roomNumber, data.bookingId, data.checkoutDatetime]);

      this.saveDatabase();
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }

  getTodaysActivity() {
    const today = new Date().toISOString().split('T')[0];
    return {
      expectedDepartures: this.formatResults(this.db.exec(`
        SELECT b.*, g.name as guest_name FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE DATE(b.expected_checkout_date)='${today}' AND b.status='active'
      `)),
      expectedArrivals: this.getTodaysArrivals(),
      serviceAlerts: this.formatResults(this.db.exec(`
        SELECT sl.* FROM service_logs sl
        WHERE sl.service_complete_datetime IS NULL ORDER BY sl.checkout_datetime
      `))
    };
  }

  // ─────────────────────────────────────────
  // MMT INTEGRATION
  // ─────────────────────────────────────────
  importMMTBooking(data) {
    // Check duplicate MMT booking ID
    if (data.mmtBookingId) {
      const dup = this.db.exec(`SELECT id FROM bookings WHERE mmt_booking_id='${data.mmtBookingId}'`);
      if (dup.length && dup[0].values.length) return { success: false, error: 'MMT booking already imported' };
    }
    data.bookingSource = 'MakeMyTrip';
    return this.createReservation(data);
  }

  updateMMTSyncLog() {
    const now = new Date().toISOString();
    this.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_mmt_check', ?)", [now]);
    this.db.run('INSERT INTO mmt_sync_log (synced_at, status) VALUES (?, ?)', [now, 'checked']);
    this.saveDatabase();
    return { success: true, checkedAt: now };
  }

  getMMTBookings() {
    return this.formatResults(this.db.exec(`
      SELECT b.*, g.name as guest_name, g.contact
      FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE b.booking_source='MakeMyTrip'
      ORDER BY b.checkin_datetime DESC
    `));
  }

  // ─────────────────────────────────────────
  // CHARGES
  // ─────────────────────────────────────────
  addCharge(data) {
    this.db.run('INSERT INTO charges (booking_id, category, amount, description, charge_datetime) VALUES (?,?,?,?,?)',
      [data.bookingId, data.category, data.amount, data.description, data.datetime]);
    this.saveDatabase();
    return { success: true };
  }

  getBookingCharges(bookingId) {
    return this.formatResults(this.db.exec('SELECT * FROM charges WHERE booking_id=? ORDER BY charge_datetime', [bookingId]));
  }

  // ─────────────────────────────────────────
  // ROOM BLOCKS
  // ─────────────────────────────────────────
  blockRoom(data) {
    try {
      this.db.run('INSERT INTO room_blocks (room_number, block_start_date, block_end_date, reason, notes) VALUES (?,?,?,?,?)',
        [data.roomNumber, data.blockStartDate, data.blockEndDate, data.reason, data.notes]);
      this.db.run("UPDATE rooms SET status='blocked' WHERE room_number=?", [data.roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  }

  unblockRoom(roomNumber) {
    try {
      this.db.run("DELETE FROM room_blocks WHERE room_number=? AND DATE('now') BETWEEN block_start_date AND block_end_date", [roomNumber]);
      this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  }

  getBlockedRooms() {
    return this.formatResults(this.db.exec("SELECT rb.* FROM room_blocks rb WHERE DATE('now') BETWEEN rb.block_start_date AND rb.block_end_date"));
  }

  // ─────────────────────────────────────────
  // SERVICE TRACKING
  // ─────────────────────────────────────────
  getServiceQueue() {
    return this.formatResults(this.db.exec(`
      SELECT sl.*, r.status as room_status FROM service_logs sl
      JOIN rooms r ON sl.room_number=r.room_number
      WHERE sl.service_complete_datetime IS NULL ORDER BY sl.checkout_datetime
    `));
  }

  startRoomService(roomNumber) {
    const now = new Date().toISOString();
    this.db.run("UPDATE service_logs SET service_start_datetime=? WHERE room_number=? AND service_complete_datetime IS NULL", [now, roomNumber]);
    this.db.run("UPDATE rooms SET status='under_cleaning' WHERE room_number=?", [roomNumber]);
    this.saveDatabase();
    return { success: true };
  }

  completeRoomService(roomNumber) {
    const now = new Date().toISOString();
    const logs = this.formatResults(this.db.exec("SELECT * FROM service_logs WHERE room_number=? AND service_complete_datetime IS NULL", [roomNumber]));
    const log = logs[0];
    if (log?.service_start_datetime) {
      const duration = this.calculateDurationMinutes(log.service_start_datetime, now);
      this.db.run("UPDATE service_logs SET service_complete_datetime=?, duration_minutes=? WHERE id=?", [now, duration, log.id]);
    }
    this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [roomNumber]);
    this.saveDatabase();
    return { success: true };
  }

  // ─────────────────────────────────────────
  // INVENTORY
  // ─────────────────────────────────────────
  getAllInventory() {
    return this.formatResults(this.db.exec('SELECT * FROM inventory_items ORDER BY category, name'));
  }

  getInventoryByCategory(category) {
    return this.formatResults(this.db.exec('SELECT * FROM inventory_items WHERE category=? ORDER BY name', [category]));
  }

  getLowStockItems() {
    return this.formatResults(this.db.exec('SELECT * FROM inventory_items WHERE current_stock <= minimum_stock ORDER BY category, name'));
  }

  addStock(data) {
    try {
      const items = this.formatResults(this.db.exec('SELECT * FROM inventory_items WHERE id=?', [data.itemId]));
      const item = items[0];
      if (!item) return { success: false, error: 'Item not found' };

      const newBalance = item.current_stock + data.quantity;
      this.db.run('UPDATE inventory_items SET current_stock=? WHERE id=?', [newBalance, data.itemId]);
      this.db.run('INSERT INTO inventory_transactions (item_id, action, quantity, balance, reference, notes) VALUES (?,?,?,?,?,?)',
        [data.itemId, 'add', data.quantity, newBalance, data.reference || 'Manual add', data.notes || '']);
      this.saveDatabase();
      return { success: true, newBalance };
    } catch (e) { return { success: false, error: e.message }; }
  }

  deductStock(data) {
    try {
      const items = this.formatResults(this.db.exec('SELECT * FROM inventory_items WHERE id=?', [data.itemId]));
      const item = items[0];
      if (!item) return { success: false, error: 'Item not found' };
      if (item.current_stock < data.quantity) return { success: false, error: 'Insufficient stock' };

      const newBalance = item.current_stock - data.quantity;
      this.db.run('UPDATE inventory_items SET current_stock=? WHERE id=?', [newBalance, data.itemId]);
      this.db.run('INSERT INTO inventory_transactions (item_id, action, quantity, balance, reference, notes) VALUES (?,?,?,?,?,?)',
        [data.itemId, 'deduct', data.quantity, newBalance, data.reference || 'Manual deduct', data.notes || '']);
      this.saveDatabase();
      return { success: true, newBalance };
    } catch (e) { return { success: false, error: e.message }; }
  }

  updateInventoryItem(data) {
    try {
      this.db.run('UPDATE inventory_items SET name=?, category=?, minimum_stock=?, unit=? WHERE id=?',
        [data.name, data.category, data.minimumStock, data.unit, data.id]);
      this.saveDatabase();
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  }

  addInventoryItem(data) {
    try {
      this.db.run('INSERT INTO inventory_items (name, category, current_stock, minimum_stock, unit) VALUES (?,?,?,?,?)',
        [data.name, data.category, 0, data.minimumStock, data.unit]);
      this.saveDatabase();
      return { success: true };
    } catch (e) { return { success: false, error: e.message }; }
  }

  getInventoryTransactions(itemId = null, limit = 50) {
    if (itemId) {
      return this.formatResults(this.db.exec(`
        SELECT t.*, i.name as item_name, i.unit FROM inventory_transactions t
        JOIN inventory_items i ON t.item_id=i.id
        WHERE t.item_id=? ORDER BY t.created_at DESC LIMIT ${limit}
      `, [itemId]));
    }
    return this.formatResults(this.db.exec(`
      SELECT t.*, i.name as item_name, i.category, i.unit FROM inventory_transactions t
      JOIN inventory_items i ON t.item_id=i.id
      ORDER BY t.created_at DESC LIMIT ${limit}
    `));
  }

  // ─────────────────────────────────────────
  // GUESTS
  // ─────────────────────────────────────────
  getAllGuests() {
    return this.formatResults(this.db.exec(`
      SELECT g.*, COUNT(b.id) as total_visits,
             COALESCE(SUM(tc.total),0) as total_spent,
             MAX(b.actual_checkout_datetime) as last_visit
      FROM guests g
      LEFT JOIN bookings b ON g.id=b.guest_id
      LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) tc ON b.id=tc.booking_id
      GROUP BY g.id ORDER BY g.created_at DESC
    `));
  }

  searchGuests(term) {
    return this.formatResults(this.db.exec(`
      SELECT g.*, COUNT(b.id) as total_visits,
             COALESCE(SUM(tc.total),0) as total_spent
      FROM guests g
      LEFT JOIN bookings b ON g.id=b.guest_id
      LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) tc ON b.id=tc.booking_id
      WHERE g.name LIKE '%${term}%' OR g.contact LIKE '%${term}%'
      GROUP BY g.id ORDER BY g.created_at DESC
    `));
  }

  // ─────────────────────────────────────────
  // ANALYTICS
  // ─────────────────────────────────────────
  getOccupancyAnalytics(days = 30) {
    const data = this.formatResults(this.db.exec(`
      SELECT DATE(checkin_datetime) as date, COUNT(*) as occupied_rooms
      FROM bookings WHERE DATE(checkin_datetime) >= DATE('now','-${days} days')
      AND status IN ('active','completed') GROUP BY DATE(checkin_datetime) ORDER BY date
    `));
    const avg = this.db.exec(`
      SELECT AVG(dc) FROM (
        SELECT COUNT(*) as dc FROM bookings
        WHERE DATE(checkin_datetime) >= DATE('now','-${days} days') AND status IN ('active','completed')
        GROUP BY DATE(checkin_datetime))
    `)[0]?.values[0][0] || 0;
    return { dailyData: data, averageOccupancy: Math.round((avg / 10) * 100), totalRoomNightsSold: data.reduce((s, d) => s + d.occupied_rooms, 0) };
  }

  getRevenueAnalytics(month, year) {
    const s = `${year}-${String(month).padStart(2,'0')}-01`;
    const e = month===12 ? `${year+1}-01-01` : `${year}-${String(month+1).padStart(2,'0')}-01`;
    const cats = this.formatResults(this.db.exec(`
      SELECT c.category, SUM(c.amount) as total FROM charges c
      JOIN bookings b ON c.booking_id=b.id
      WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
      GROUP BY c.category
    `));
    const total = cats.reduce((s, c) => s + c.total, 0);
    const cnt = this.db.exec(`SELECT COUNT(*) FROM bookings WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'`)[0]?.values[0][0] || 0;
    const sourceData = this.formatResults(this.db.exec(`
      SELECT booking_source, COUNT(*) as count FROM bookings
      WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'
      GROUP BY booking_source ORDER BY count DESC
    `));
    return { revenueByCategory: cats, totalRevenue: total, averagePerBooking: cnt > 0 ? Math.round(total / cnt) : 0, sourceData };
  }

  getGuestAnalytics(month, year) {
    const s = `${year}-${String(month).padStart(2,'0')}-01`;
    const e = month===12 ? `${year+1}-01-01` : `${year}-${String(month+1).padStart(2,'0')}-01`;
    const stats = this.formatResults(this.db.exec(`
      SELECT COUNT(DISTINCT guest_id) as total_guests,
             AVG(julianday(actual_checkout_datetime)-julianday(checkin_datetime)) as avg_stay
      FROM bookings WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}' AND actual_checkout_datetime IS NOT NULL
    `))[0] || {};
    const repeats = this.db.exec(`SELECT COUNT(DISTINCT guest_id) FROM (SELECT guest_id, COUNT(*) as vc FROM bookings WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}' GROUP BY guest_id HAVING vc>1)`)[0]?.values[0][0] || 0;
    const top = this.formatResults(this.db.exec(`
      SELECT g.name, COUNT(b.id) as visits FROM bookings b JOIN guests g ON b.guest_id=g.id
      WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
      GROUP BY g.id ORDER BY visits DESC LIMIT 5
    `));
    return { totalGuests: stats.total_guests || 0, repeatGuests: repeats, newGuests: (stats.total_guests || 0) - repeats, avgStay: stats.avg_stay ? stats.avg_stay.toFixed(1) : 0, topGuests: top };
  }

  getRoomPerformance(month, year) {
    const s = `${year}-${String(month).padStart(2,'0')}-01`;
    const e = month===12 ? `${year+1}-01-01` : `${year}-${String(month+1).padStart(2,'0')}-01`;
    return this.formatResults(this.db.exec(`
      SELECT b.room_number, COUNT(*) as bookings,
             COALESCE(SUM(c.total),0) as revenue,
             AVG(julianday(b.actual_checkout_datetime)-julianday(b.checkin_datetime)) as avg_stay
      FROM bookings b
      LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) c ON b.id=c.booking_id
      WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
      GROUP BY b.room_number ORDER BY revenue DESC
    `));
  }

  getHousekeepingMetrics(month, year) {
    const s = `${year}-${String(month).padStart(2,'0')}-01`;
    const e = month===12 ? `${year+1}-01-01` : `${year}-${String(month+1).padStart(2,'0')}-01`;
    const stats = this.formatResults(this.db.exec(`
      SELECT COUNT(*) as total, AVG(duration_minutes) as avg, MIN(duration_minutes) as min, MAX(duration_minutes) as max
      FROM service_logs WHERE DATE(service_complete_datetime)>='${s}' AND DATE(service_complete_datetime)<'${e}' AND duration_minutes IS NOT NULL
    `))[0] || {};
    const byRoom = this.formatResults(this.db.exec(`
      SELECT room_number, AVG(duration_minutes) as avg_duration FROM service_logs
      WHERE DATE(service_complete_datetime)>='${s}' AND DATE(service_complete_datetime)<'${e}' AND duration_minutes IS NOT NULL
      GROUP BY room_number ORDER BY avg_duration
    `));
    return { totalServices: stats.total || 0, avgDuration: Math.round(stats.avg || 0), minDuration: stats.min || 0, maxDuration: stats.max || 0, byRoom };
  }

  // ─────────────────────────────────────────
  // EXPORT & BACKUP
  // ─────────────────────────────────────────
  exportData(type) {
    let data = [];
    if (type === 'guests') data = this.getAllGuests();
    else if (type === 'bookings') data = this.formatResults(this.db.exec('SELECT * FROM bookings ORDER BY checkin_datetime DESC'));
    else if (type === 'inventory') data = this.getAllInventory();
    else if (type === 'reorder') data = this.getLowStockItems();
    return { success: true, data };
  }

  createBackup() {
    try {
      const userDataPath = app.getPath('userData');
      const backupDir = path.join(userDataPath, 'backups');
      if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = path.join(backupDir, `backup-${ts}.db`);
      const data = this.db.export();
      fs.writeFileSync(backupPath, Buffer.from(data));
      this.db.run("INSERT OR REPLACE INTO settings (key,value) VALUES ('last_backup',?)", [new Date().toISOString()]);
      this.saveDatabase();
      return { success: true, backupPath };
    } catch (e) { return { success: false, error: e.message }; }
  }

  // ─────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────
  formatResults(result) {
    if (!result || !result.length) return [];
    const { columns, values } = result[0];
    return values.map(row => Object.fromEntries(columns.map((c, i) => [c, row[i]])));
  }

  calculateNights(checkin, checkout) {
    const diff = new Date(checkout) - new Date(checkin);
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  calculateDurationMinutes(start, end) {
    return Math.round((new Date(end) - new Date(start)) / 60000);
  }
}

module.exports = HotelDatabase;
