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

    try {
      const userDataPath = app.getPath('userData');
      this.dbPath = path.join(userDataPath, 'hotel.db');
      
      console.log('📂 Database path:', this.dbPath);
      
      const SQL = await initSqlJs();
      console.log('✅ SQL.js loaded');
      
      if (fs.existsSync(this.dbPath)) {
        console.log('📖 Loading existing database...');
        const buffer = fs.readFileSync(this.dbPath);
        this.db = new SQL.Database(buffer);
        
        // Run migrations for existing databases
        this.runMigrations();
      } else {
        console.log('🆕 Creating new database...');
        this.db = new SQL.Database();
        this.initializeTables();
        this.seedInitialData();
        this.saveDatabase();
      }
      
      this.initialized = true;
      console.log('✅ Database ready!');
    } catch (error) {
      console.error('❌ Database initialization error:', error);
      throw error;
    }
  }

  saveDatabase() {
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(this.dbPath, buffer);
    } catch (error) {
      console.error('❌ Save database error:', error);
    }
  }

  runMigrations() {
    // Add email column if it doesn't exist
    try {
      this.db.run('ALTER TABLE guests ADD COLUMN email TEXT');
      this.saveDatabase();
    } catch (e) {
      // Column already exists, ignore
    }
  }

  initializeTables() {
    console.log('📋 Creating tables...');
    
    this.db.run(`CREATE TABLE rooms (
      room_number INTEGER PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'available',
      base_rate REAL NOT NULL DEFAULT 2000
    )`);

    this.db.run(`CREATE TABLE guests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact TEXT NOT NULL,
      id_proof_type TEXT,
      id_proof_number TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE bookings (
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
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE charges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      description TEXT,
      charge_datetime TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE room_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_number INTEGER NOT NULL,
      block_start_date TEXT NOT NULL,
      block_end_date TEXT NOT NULL,
      reason TEXT NOT NULL,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE service_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_number INTEGER NOT NULL,
      booking_id INTEGER,
      checkout_datetime TEXT,
      service_start_datetime TEXT,
      service_complete_datetime TEXT,
      duration_minutes INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE inventory_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      current_stock INTEGER NOT NULL DEFAULT 0,
      minimum_stock INTEGER NOT NULL DEFAULT 10,
      unit TEXT NOT NULL DEFAULT 'pcs',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      balance INTEGER NOT NULL,
      reference TEXT,
      notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`);

    this.db.run(`CREATE TABLE settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`);
    
    console.log('✅ Tables created');
  }

  seedInitialData() {
    console.log('🌱 Seeding initial data...');
    
    // Add 10 rooms
    for (let i = 101; i <= 110; i++) {
      this.db.run('INSERT INTO rooms (room_number, status, base_rate) VALUES (?, ?, ?)', 
        [i, 'available', 2000]);
    }
    
    // Add inventory items
    const items = [
      ['Soap Bar', 'Toiletries', 100, 30, 'pcs'],
      ['Shampoo', 'Toiletries', 100, 30, 'pcs'],
      ['Towel', 'Linen', 40, 20, 'pcs'],
      ['Bedsheet', 'Linen', 30, 15, 'pcs'],
      ['Water Bottle', 'Minibar', 50, 20, 'pcs'],
      ['Floor Cleaner', 'Cleaning', 10, 4, 'litre']
    ];
    
    items.forEach(([name, cat, stock, min, unit]) => {
      this.db.run('INSERT INTO inventory_items (name, category, current_stock, minimum_stock, unit) VALUES (?, ?, ?, ?, ?)',
        [name, cat, stock, min, unit]);
    });
    
    this.db.run('INSERT INTO settings (key, value) VALUES (?, ?)', 
      ['last_backup', new Date().toISOString()]);
    
    console.log('✅ Data seeded');
  }

  // Format SQL results into objects
  format(result) {
    if (!result || !result.length || !result[0].values.length) return [];
    const cols = result[0].columns;
    const vals = result[0].values;
    return vals.map(row => {
      const obj = {};
      cols.forEach((col, i) => { obj[col] = row[i]; });
      return obj;
    });
  }

  // ═══ DASHBOARD ═══
  getDashboardStats() {
    try {
      const total = 10;
      const occupied = this.format(this.db.exec("SELECT COUNT(*) as c FROM rooms WHERE status='occupied'"))[0]?.c || 0;
      const reserved = this.format(this.db.exec("SELECT COUNT(*) as c FROM rooms WHERE status='reserved'"))[0]?.c || 0;
      const needs_service = this.format(this.db.exec("SELECT COUNT(*) as c FROM rooms WHERE status='needs_service'"))[0]?.c || 0;
      const under_cleaning = this.format(this.db.exec("SELECT COUNT(*) as c FROM rooms WHERE status='under_cleaning'"))[0]?.c || 0;
      const blocked = this.format(this.db.exec("SELECT COUNT(*) as c FROM rooms WHERE status='blocked'"))[0]?.c || 0;
      const available = total - occupied - reserved - needs_service - under_cleaning - blocked;
      
      const today = new Date().toISOString().split('T')[0];
      const arrivals = this.format(this.db.exec(`SELECT COUNT(*) as c FROM bookings WHERE DATE(checkin_datetime)='${today}' AND status='reserved'`))[0]?.c || 0;
      const departures = this.format(this.db.exec(`SELECT COUNT(*) as c FROM bookings WHERE DATE(expected_checkout_date)='${today}' AND status='active'`))[0]?.c || 0;
      const lowStock = this.format(this.db.exec('SELECT COUNT(*) as c FROM inventory_items WHERE current_stock <= minimum_stock'))[0]?.c || 0;
      
      return {
        totalRooms: total,
        occupied,
        reserved,
        needsService: needs_service,
        underCleaning: under_cleaning,
        blocked,
        available,
        arrivals,
        departures,
        lowStock,
        occupancyRate: Math.round((occupied / total) * 100)
      };
    } catch (error) {
      console.error('getDashboardStats error:', error);
      return { totalRooms: 10, occupied: 0, reserved: 0, needsService: 0, underCleaning: 0, blocked: 0, available: 10, arrivals: 0, departures: 0, lowStock: 0, occupancyRate: 0 };
    }
  }

  getAllRooms() {
    try {
      return this.format(this.db.exec('SELECT * FROM rooms ORDER BY room_number'));
    } catch (error) {
      console.error('getAllRooms error:', error);
      return [];
    }
  }

  getRoomDetails(roomNumber) {
    try {
      const room = this.format(this.db.exec('SELECT * FROM rooms WHERE room_number=?', [roomNumber]))[0];
      if (!room) return null;
      
      if (room.status === 'occupied' || room.status === 'reserved') {
        const booking = this.getBookingByRoom(roomNumber);
        return { ...room, booking };
      }
      
      return room;
    } catch (error) {
      console.error('getRoomDetails error:', error);
      return null;
    }
  }

  updateRoomStatus(roomNumber, status) {
    try {
      this.db.run('UPDATE rooms SET status=? WHERE room_number=?', [status, roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('updateRoomStatus error:', error);
      return { success: false, error: error.message };
    }
  }

  getAvailableRoomsForDates(checkin, checkout) {
    
    try {
      const result = this.db.exec(
      //   `
      //   SELECT r.* FROM rooms r
      //   WHERE r.status != 'blocked'
      //   AND r.room_number NOT IN (
      //     SELECT b.room_number FROM bookings b
      //     WHERE b.status IN ('reserved','active')
      //     AND NOT (DATE(b.expected_checkout_date) <= DATE('${checkin}')
      //          OR DATE(b.checkin_datetime) >= DATE('${checkout}'))
      //   )
      //   ORDER BY r.room_number
      // `
      `
      SELECT r.* FROM rooms r
WHERE r.status != 'blocked'
AND r.room_number NOT IN (
  SELECT b.room_number FROM bookings b
  WHERE b.status IN ('reserved','active')
  AND NOT (
      datetime(b.expected_checkout_date) <= datetime('${checkin}')
      OR datetime(b.checkin_datetime) >= datetime('${checkout}')
  )
)
ORDER BY r.room_number

      `
    );
      return this.format(result);
    } catch (error) {
      console.error('getAvailableRoomsForDates error:', error);
      return [];
    }
  }

  // ═══ BOOKINGS ═══
  createReservation(data) {
    try {
      console.log('Creating reservation:', data);

      const availableRooms = this.getAvailableRoomsForDates(
  data.checkinDatetime,
  data.expectedCheckout
);

const stillAvailable =
  availableRooms.find(r => r.room_number === data.roomNumber);

if (!stillAvailable) {
  return {
    success: false,
    error: 'Room is no longer available for selected dates'
  };
}
      
      // Find or create guest
      let guestId;
      const existing = this.format(this.db.exec('SELECT id FROM guests WHERE contact=?', [data.contact]));
      
      if (existing.length > 0) {
        guestId = existing[0].id;
        this.db.run('UPDATE guests SET name=? WHERE id=?', [data.guestName, guestId]);
      } else {
        this.db.run('INSERT INTO guests (name, contact, id_proof_type, id_proof_number) VALUES (?, ?, ?, ?)',
          [data.guestName, data.contact, data.idProofType || '', data.idProofNumber || '']);
        guestId = this.format(this.db.exec('SELECT last_insert_rowid() as id'))[0].id;
      }
      
      // Create booking
      this.db.run(`INSERT INTO bookings (
        room_number, guest_id, checkin_datetime, expected_checkout_date,
        number_of_guests, room_rate, special_notes, booking_source,
        advance_payment, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'reserved')`,
        [data.roomNumber, guestId, data.checkinDatetime, data.expectedCheckout,
         data.numberOfGuests || 1, data.roomRate, data.specialNotes || '',
         data.bookingSource || 'walk-in', data.advancePayment || 0]);
      
      const bookingId = this.format(this.db.exec('SELECT last_insert_rowid() as id'))[0].id;
      
      // Update room status
      // this.db.run("UPDATE rooms SET status='reserved' WHERE room_number=?", [data.roomNumber]);
      
      this.saveDatabase();
      console.log('✅ Reservation created:', bookingId);
      return { success: true, bookingId };
    } catch (error) {
      console.error('❌ createReservation error:', error);
      return { success: false, error: error.message };
    }
  }

  checkinFromReservation(bookingId) {
    try {
      const booking = this.format(this.db.exec('SELECT * FROM bookings WHERE id=?', [bookingId]))[0];
      if (!booking) return { success: false, error: 'Booking not found' };

      const now = new Date().toISOString();
      this.db.run("UPDATE bookings SET status='active', checkin_datetime=? WHERE id=?", [now, bookingId]);
      this.db.run("UPDATE rooms SET status='occupied' WHERE room_number=?", [booking.room_number]);

      // Add room charge
      const nights = this.calculateNights(now, booking.expected_checkout_date);
      this.db.run('INSERT INTO charges (booking_id, category, amount, description) VALUES (?, ?, ?, ?)',
        [bookingId, 'Room Charges', booking.room_rate * Math.max(nights, 1), `${Math.max(nights, 1)} night(s)`]);

      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('checkinFromReservation error:', error);
      return { success: false, error: error.message };
    }
  }

  createWalkinCheckin(data) {
    try {
      // Find or create guest
      let guestId;
      const existing = this.format(this.db.exec('SELECT id FROM guests WHERE contact=?', [data.contact]));
      
      if (existing.length > 0) {
        guestId = existing[0].id;
      } else {
        this.db.run('INSERT INTO guests (name, contact, id_proof_type, id_proof_number) VALUES (?, ?, ?, ?)',
          [data.guestName, data.contact, data.idProofType || '', data.idProofNumber || '']);
        guestId = this.format(this.db.exec('SELECT last_insert_rowid() as id'))[0].id;
      }

      // Create active booking
      this.db.run(`INSERT INTO bookings (
        room_number, guest_id, checkin_datetime, expected_checkout_date,
        number_of_guests, room_rate, special_notes, booking_source, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'walk-in', 'active')`,
        [data.roomNumber, guestId, data.checkinDatetime, data.expectedCheckout,
         data.numberOfGuests || 1, data.roomRate, data.specialNotes || '']);

      const bookingId = this.format(this.db.exec('SELECT last_insert_rowid() as id'))[0].id;

      // Add room charge
      const nights = this.calculateNights(data.checkinDatetime, data.expectedCheckout);
      this.db.run('INSERT INTO charges (booking_id, category, amount, description) VALUES (?, ?, ?, ?)',
        [bookingId, 'Room Charges', data.roomRate * Math.max(nights, 1), `${Math.max(nights, 1)} night(s)`]);

      // Update room
      this.db.run("UPDATE rooms SET status='occupied' WHERE room_number=?", [data.roomNumber]);

      this.saveDatabase();
      return { success: true, bookingId };
    } catch (error) {
      console.error('createWalkinCheckin error:', error);
      return { success: false, error: error.message };
    }
  }

  getTodaysArrivals() {
    try {
      const today = new Date().toISOString().split('T')[0];
      return this.format(this.db.exec(`
        SELECT b.*, g.name as guest_name, g.contact
        FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE DATE(b.checkin_datetime)='${today}' AND b.status='reserved'
        ORDER BY b.checkin_datetime
      `));
    } catch (error) {
      console.error('getTodaysArrivals error:', error);
      return [];
    }
  }

  getUpcomingReservations(days = 90) {
    try {
      const today = new Date().toISOString().split('T')[0];
      return this.format(this.db.exec(`
        SELECT b.*, g.name as guest_name, g.contact
        FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE DATE(b.checkin_datetime) >= '${today}'
          AND DATE(b.checkin_datetime) <= DATE('now', '+${days} days')
          AND b.status='reserved'
        ORDER BY b.checkin_datetime
      `));
    } catch (error) {
      console.error('getUpcomingReservations error:', error);
      return [];
    }
  }

  cancelReservation(bookingId) {
    try {
      const booking = this.format(this.db.exec('SELECT * FROM bookings WHERE id=?', [bookingId]))[0];
      if (!booking) return { success: false, error: 'Booking not found' };

      this.db.run("UPDATE bookings SET status='cancelled' WHERE id=?", [bookingId]);
      this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [booking.room_number]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('cancelReservation error:', error);
      return { success: false, error: error.message };
    }
  }

  getBookingByRoom(roomNumber) {
    try {
      const booking = this.format(this.db.exec(`
        SELECT b.*, g.name as guest_name, g.contact, g.id_proof_type, g.id_proof_number
        FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE b.room_number=? AND b.status IN ('active','reserved')
      `, [roomNumber]))[0];

      if (booking) {
        const charges = this.getBookingCharges(booking.id);
        const totalCharges = charges.reduce((s, c) => s + c.amount, 0);
        return { ...booking, charges, totalCharges };
      }

      return null;
    } catch (error) {
      console.error('getBookingByRoom error:', error);
      return null;
    }
  }

  // ═══ CHARGES ═══
  addCharge(data) {
    try {
      console.log('Adding charge:', data);
      this.db.run('INSERT INTO charges (booking_id, category, amount, description, charge_datetime) VALUES (?, ?, ?, ?, ?)',
        [data.bookingId, data.category, data.amount, data.description || '', data.datetime]);
      this.saveDatabase();
      console.log('✅ Charge added');
      return { success: true };
    } catch (error) {
      console.error('❌ addCharge error:', error);
      return { success: false, error: error.message };
    }
  }

  getBookingCharges(bookingId) {
    try {
      return this.format(this.db.exec('SELECT * FROM charges WHERE booking_id=? ORDER BY charge_datetime', [bookingId]));
    } catch (error) {
      console.error('getBookingCharges error:', error);
      return [];
    }
  }

  // ═══ CHECKOUT ═══
  checkoutBooking(data) {
    try {
      this.db.run(`UPDATE bookings SET 
        actual_checkout_datetime=?, payment_status=?, payment_method=?, payment_notes=?, status='completed'
        WHERE id=?`,
        [data.checkoutDatetime, data.paymentStatus, data.paymentMethod, data.paymentNotes, data.bookingId]);

      this.db.run("UPDATE rooms SET status='needs_service' WHERE room_number=?", [data.roomNumber]);
      this.db.run('INSERT INTO service_logs (room_number, booking_id, checkout_datetime) VALUES (?, ?, ?)',
        [data.roomNumber, data.bookingId, data.checkoutDatetime]);

      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('checkoutBooking error:', error);
      return { success: false, error: error.message };
    }
  }

  getTodaysActivity() {
    try {
      const today = new Date().toISOString().split('T')[0];
      return {
        expectedDepartures: this.format(this.db.exec(`
          SELECT b.*, g.name as guest_name FROM bookings b JOIN guests g ON b.guest_id=g.id
          WHERE DATE(b.expected_checkout_date)='${today}' AND b.status='active'
        `)),
        expectedArrivals: this.getTodaysArrivals(),
        serviceAlerts: this.format(this.db.exec('SELECT * FROM service_logs WHERE service_complete_datetime IS NULL'))
      };
    } catch (error) {
      console.error('getTodaysActivity error:', error);
      return { expectedDepartures: [], expectedArrivals: [], serviceAlerts: [] };
    }
  }

  // ═══ SERVICE ═══
  getServiceQueue() {
    try {
      return this.format(this.db.exec(`
        SELECT sl.*, r.status as room_status FROM service_logs sl
        JOIN rooms r ON sl.room_number=r.room_number
        WHERE sl.service_complete_datetime IS NULL
        ORDER BY sl.checkout_datetime
      `));
    } catch (error) {
      console.error('getServiceQueue error:', error);
      return [];
    }
  }

  startRoomService(roomNumber) {
    try {
      const now = new Date().toISOString();
      this.db.run('UPDATE service_logs SET service_start_datetime=? WHERE room_number=? AND service_complete_datetime IS NULL',
        [now, roomNumber]);
      this.db.run("UPDATE rooms SET status='under_cleaning' WHERE room_number=?", [roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('startRoomService error:', error);
      return { success: false, error: error.message };
    }
  }

  completeRoomService(roomNumber) {
    try {
      const now = new Date().toISOString();
      const log = this.format(this.db.exec('SELECT * FROM service_logs WHERE room_number=? AND service_complete_datetime IS NULL', [roomNumber]))[0];

      if (log?.service_start_datetime) {
        const duration = this.calculateDurationMinutes(log.service_start_datetime, now);
        this.db.run('UPDATE service_logs SET service_complete_datetime=?, duration_minutes=? WHERE id=?',
          [now, duration, log.id]);
      }

      this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('completeRoomService error:', error);
      return { success: false, error: error.message };
    }
  }

  // ═══ INVENTORY ═══
  getAllInventory() {
    try {
      return this.format(this.db.exec('SELECT * FROM inventory_items ORDER BY category, name'));
    } catch (error) {
      console.error('getAllInventory error:', error);
      return [];
    }
  }

  getInventoryByCategory(category) {
    try {
      return this.format(this.db.exec('SELECT * FROM inventory_items WHERE category=? ORDER BY name', [category]));
    } catch (error) {
      console.error('getInventoryByCategory error:', error);
      return [];
    }
  }

  getLowStockItems() {
    try {
      return this.format(this.db.exec('SELECT * FROM inventory_items WHERE current_stock <= minimum_stock ORDER BY category, name'));
    } catch (error) {
      console.error('getLowStockItems error:', error);
      return [];
    }
  }

  addStock(data) {
    try {
      const item = this.format(this.db.exec('SELECT * FROM inventory_items WHERE id=?', [data.itemId]))[0];
      if (!item) return { success: false, error: 'Item not found' };

      const newBalance = item.current_stock + data.quantity;
      this.db.run('UPDATE inventory_items SET current_stock=? WHERE id=?', [newBalance, data.itemId]);
      this.db.run('INSERT INTO inventory_transactions (item_id, action, quantity, balance, reference, notes) VALUES (?, ?, ?, ?, ?, ?)',
        [data.itemId, 'add', data.quantity, newBalance, data.reference || 'Manual add', data.notes || '']);
      this.saveDatabase();
      return { success: true, newBalance };
    } catch (error) {
      console.error('addStock error:', error);
      return { success: false, error: error.message };
    }
  }

  deductStock(data) {
    try {
      const item = this.format(this.db.exec('SELECT * FROM inventory_items WHERE id=?', [data.itemId]))[0];
      if (!item) return { success: false, error: 'Item not found' };
      if (item.current_stock < data.quantity) return { success: false, error: 'Insufficient stock' };

      const newBalance = item.current_stock - data.quantity;
      this.db.run('UPDATE inventory_items SET current_stock=? WHERE id=?', [newBalance, data.itemId]);
      this.db.run('INSERT INTO inventory_transactions (item_id, action, quantity, balance, reference, notes) VALUES (?, ?, ?, ?, ?, ?)',
        [data.itemId, 'deduct', data.quantity, newBalance, data.reference || 'Manual deduct', data.notes || '']);
      this.saveDatabase();
      return { success: true, newBalance };
    } catch (error) {
      console.error('deductStock error:', error);
      return { success: false, error: error.message };
    }
  }

  addInventoryItem(data) {
    try {
      this.db.run('INSERT INTO inventory_items (name, category, current_stock, minimum_stock, unit) VALUES (?, ?, ?, ?, ?)',
        [data.name, data.category, 0, data.minimumStock, data.unit]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('addInventoryItem error:', error);
      return { success: false, error: error.message };
    }
  }

  getInventoryTransactions(itemId = null, limit = 50) {
    try {
      if (itemId) {
        return this.format(this.db.exec(`
          SELECT t.*, i.name as item_name, i.unit FROM inventory_transactions t
          JOIN inventory_items i ON t.item_id=i.id
          WHERE t.item_id=? ORDER BY t.created_at DESC LIMIT ${limit}
        `, [itemId]));
      }
      return this.format(this.db.exec(`
        SELECT t.*, i.name as item_name, i.category, i.unit FROM inventory_transactions t
        JOIN inventory_items i ON t.item_id=i.id
        ORDER BY t.created_at DESC LIMIT ${limit}
      `));
    } catch (error) {
      console.error('getInventoryTransactions error:', error);
      return [];
    }
  }

  // ═══ BLOCKS ═══
  blockRoom(data) {
    try {
      this.db.run('INSERT INTO room_blocks (room_number, block_start_date, block_end_date, reason, notes) VALUES (?, ?, ?, ?, ?)',
        [data.roomNumber, data.blockStartDate, data.blockEndDate, data.reason, data.notes || '']);
      this.db.run("UPDATE rooms SET status='blocked' WHERE room_number=?", [data.roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('blockRoom error:', error);
      return { success: false, error: error.message };
    }
  }

  unblockRoom(roomNumber) {
    try {
      this.db.run("DELETE FROM room_blocks WHERE room_number=? AND DATE('now') BETWEEN block_start_date AND block_end_date", [roomNumber]);
      this.db.run("UPDATE rooms SET status='available' WHERE room_number=?", [roomNumber]);
      this.saveDatabase();
      return { success: true };
    } catch (error) {
      console.error('unblockRoom error:', error);
      return { success: false, error: error.message };
    }
  }

  getBlockedRooms() {
    try {
      return this.format(this.db.exec("SELECT * FROM room_blocks WHERE DATE('now') BETWEEN block_start_date AND block_end_date"));
    } catch (error) {
      console.error('getBlockedRooms error:', error);
      return [];
    }
  }

  // ═══ GUESTS ═══
  getAllGuests() {
    try {
      return this.format(this.db.exec(`
        SELECT g.*, COUNT(b.id) as total_visits,
               COALESCE(SUM(tc.total), 0) as total_spent,
               MAX(b.actual_checkout_datetime) as last_visit
        FROM guests g
        LEFT JOIN bookings b ON g.id=b.guest_id
        LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) tc ON b.id=tc.booking_id
        GROUP BY g.id ORDER BY g.created_at DESC
      `));
    } catch (error) {
      console.error('getAllGuests error:', error);
      return [];
    }
  }

  searchGuests(term) {
    try {
      return this.format(this.db.exec(`
        SELECT g.*, COUNT(b.id) as total_visits, COALESCE(SUM(tc.total), 0) as total_spent
        FROM guests g
        LEFT JOIN bookings b ON g.id=b.guest_id
        LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) tc ON b.id=tc.booking_id
        WHERE g.name LIKE '%${term}%' OR g.contact LIKE '%${term}%'
        GROUP BY g.id ORDER BY g.created_at DESC
      `));
    } catch (error) {
      console.error('searchGuests error:', error);
      return [];
    }
  }

  // ═══ MMT ═══
  importMMTBooking(data) {
    try {
      if (data.mmtBookingId) {
        const dup = this.format(this.db.exec(`SELECT id FROM bookings WHERE mmt_booking_id='${data.mmtBookingId}'`));
        if (dup.length) return { success: false, error: 'MMT booking already imported' };
      }
      data.bookingSource = 'MakeMyTrip';
      return this.createReservation(data);
    } catch (error) {
      console.error('importMMTBooking error:', error);
      return { success: false, error: error.message };
    }
  }

  updateMMTSyncLog() {
    try {
      const now = new Date().toISOString();
      this.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_mmt_check', ?)", [now]);
      this.saveDatabase();
      return { success: true, checkedAt: now };
    } catch (error) {
      console.error('updateMMTSyncLog error:', error);
      return { success: false, error: error.message };
    }
  }

  getMMTBookings() {
    try {
      return this.format(this.db.exec(`
        SELECT b.*, g.name as guest_name, g.contact
        FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE b.booking_source='MakeMyTrip'
        ORDER BY b.checkin_datetime DESC
      `));
    } catch (error) {
      console.error('getMMTBookings error:', error);
      return [];
    }
  }

  // ═══ ANALYTICS ═══
  getOccupancyAnalytics(days = 30) {
    try {
      const data = this.format(this.db.exec(`
        SELECT DATE(checkin_datetime) as date, COUNT(*) as occupied_rooms
        FROM bookings
        WHERE DATE(checkin_datetime) >= DATE('now', '-${days} days')
        AND status IN ('active', 'completed')
        GROUP BY DATE(checkin_datetime) ORDER BY date
      `));
      
      const avg = this.format(this.db.exec(`
        SELECT AVG(dc) as a FROM (
          SELECT COUNT(*) as dc FROM bookings
          WHERE DATE(checkin_datetime) >= DATE('now', '-${days} days')
          AND status IN ('active', 'completed')
          GROUP BY DATE(checkin_datetime)
        )
      `))[0]?.a || 0;
      
      return {
        dailyData: data,
        averageOccupancy: Math.round((avg / 10) * 100),
        totalRoomNightsSold: data.reduce((s, d) => s + d.occupied_rooms, 0)
      };
    } catch (error) {
      console.error('getOccupancyAnalytics error:', error);
      return { dailyData: [], averageOccupancy: 0, totalRoomNightsSold: 0 };
    }
  }

  getRevenueAnalytics(month, year) {
    try {
      const s = `${year}-${String(month).padStart(2, '0')}-01`;
      const e = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      
      const cats = this.format(this.db.exec(`
        SELECT c.category, SUM(c.amount) as total FROM charges c
        JOIN bookings b ON c.booking_id=b.id
        WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
        GROUP BY c.category
      `));
      
      const total = cats.reduce((s, c) => s + c.total, 0);
      const cnt = this.format(this.db.exec(`SELECT COUNT(*) as c FROM bookings WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'`))[0]?.c || 0;
      
      const sourceData = this.format(this.db.exec(`
        SELECT booking_source, COUNT(*) as count FROM bookings
        WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'
        GROUP BY booking_source ORDER BY count DESC
      `));
      
      return {
        revenueByCategory: cats,
        totalRevenue: total,
        averagePerBooking: cnt > 0 ? Math.round(total / cnt) : 0,
        sourceData
      };
    } catch (error) {
      console.error('getRevenueAnalytics error:', error);
      return { revenueByCategory: [], totalRevenue: 0, averagePerBooking: 0, sourceData: [] };
    }
  }

  getGuestAnalytics(month, year) {
    try {
      const s = `${year}-${String(month).padStart(2, '0')}-01`;
      const e = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      
      const stats = this.format(this.db.exec(`
        SELECT COUNT(DISTINCT guest_id) as total_guests,
               AVG(julianday(actual_checkout_datetime) - julianday(checkin_datetime)) as avg_stay
        FROM bookings
        WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'
        AND actual_checkout_datetime IS NOT NULL
      `))[0] || {};
      
      const repeats = this.format(this.db.exec(`
        SELECT COUNT(DISTINCT guest_id) as c FROM (
          SELECT guest_id, COUNT(*) as vc FROM bookings
          WHERE DATE(checkin_datetime)>='${s}' AND DATE(checkin_datetime)<'${e}'
          GROUP BY guest_id HAVING vc > 1
        )
      `))[0]?.c || 0;
      
      const top = this.format(this.db.exec(`
        SELECT g.name, COUNT(b.id) as visits FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
        GROUP BY g.id ORDER BY visits DESC LIMIT 5
      `));
      
      return {
        totalGuests: stats.total_guests || 0,
        repeatGuests: repeats,
        newGuests: (stats.total_guests || 0) - repeats,
        avgStay: stats.avg_stay ? stats.avg_stay.toFixed(1) : 0,
        topGuests: top
      };
    } catch (error) {
      console.error('getGuestAnalytics error:', error);
      return { totalGuests: 0, repeatGuests: 0, newGuests: 0, avgStay: 0, topGuests: [] };
    }
  }

  getRoomPerformance(month, year) {
    try {
      const s = `${year}-${String(month).padStart(2, '0')}-01`;
      const e = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      
      return this.format(this.db.exec(`
        SELECT b.room_number, COUNT(*) as bookings,
               COALESCE(SUM(c.total), 0) as revenue,
               AVG(julianday(b.actual_checkout_datetime) - julianday(b.checkin_datetime)) as avg_stay
        FROM bookings b
        LEFT JOIN (SELECT booking_id, SUM(amount) as total FROM charges GROUP BY booking_id) c ON b.id=c.booking_id
        WHERE DATE(b.checkin_datetime)>='${s}' AND DATE(b.checkin_datetime)<'${e}'
        GROUP BY b.room_number ORDER BY revenue DESC
      `));
    } catch (error) {
      console.error('getRoomPerformance error:', error);
      return [];
    }
  }

  getHousekeepingMetrics(month, year) {
    try {
      const s = `${year}-${String(month).padStart(2, '0')}-01`;
      const e = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`;
      
      const stats = this.format(this.db.exec(`
        SELECT COUNT(*) as total, AVG(duration_minutes) as avg,
               MIN(duration_minutes) as min, MAX(duration_minutes) as max
        FROM service_logs
        WHERE DATE(service_complete_datetime)>='${s}'
        AND DATE(service_complete_datetime)<'${e}'
        AND duration_minutes IS NOT NULL
      `))[0] || {};
      
      const byRoom = this.format(this.db.exec(`
        SELECT room_number, AVG(duration_minutes) as avg_duration
        FROM service_logs
        WHERE DATE(service_complete_datetime)>='${s}'
        AND DATE(service_complete_datetime)<'${e}'
        AND duration_minutes IS NOT NULL
        GROUP BY room_number ORDER BY avg_duration
      `));
      
      return {
        totalServices: stats.total || 0,
        avgDuration: Math.round(stats.avg || 0),
        minDuration: stats.min || 0,
        maxDuration: stats.max || 0,
        byRoom
      };
    } catch (error) {
      console.error('getHousekeepingMetrics error:', error);
      return { totalServices: 0, avgDuration: 0, minDuration: 0, maxDuration: 0, byRoom: [] };
    }
  }

  getCalendarData(startDate, endDate) {
    try {
      return this.format(this.db.exec(`
        SELECT b.room_number, b.checkin_datetime, b.expected_checkout_date,
               b.status, g.name as guest_name, b.booking_source
        FROM bookings b JOIN guests g ON b.guest_id=g.id
        WHERE b.status IN ('reserved', 'active')
        AND NOT (DATE(b.expected_checkout_date) <= '${startDate}'
             OR DATE(b.checkin_datetime) >= '${endDate}')
        ORDER BY b.room_number, b.checkin_datetime
      `));
    } catch (error) {
      console.error('getCalendarData error:', error);
      return [];
    }
  }

  // ═══ EXPORT ═══
  exportData(type) {
    try {
      let data = [];
      if (type === 'guests') data = this.getAllGuests();
      else if (type === 'bookings') data = this.format(this.db.exec('SELECT * FROM bookings ORDER BY checkin_datetime DESC'));
      else if (type === 'inventory') data = this.getAllInventory();
      else if (type === 'reorder') data = this.getLowStockItems();
      return { success: true, data };
    } catch (error) {
      console.error('exportData error:', error);
      return { success: false, data: [] };
    }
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
      
      this.db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_backup', ?)", [new Date().toISOString()]);
      this.saveDatabase();
      
      return { success: true, backupPath };
    } catch (error) {
      console.error('createBackup error:', error);
      return { success: false, error: error.message };
    }
  }

  // ═══ HELPERS ═══
  calculateNights(checkin, checkout) {
    const diff = new Date(checkout) - new Date(checkin);
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  calculateDurationMinutes(start, end) {
    return Math.round((new Date(end) - new Date(start)) / 60000);
  }
}

module.exports = HotelDatabase;
