// ─── APP.JS - LOTUS LAKE HOTEL MANAGER v2.0 ───
const app = {

  // ─── INIT ───
  async init() {
    this.setDateTime();
    setInterval(() => this.setDateTime(), 1000);
    this.setupNavigation();
    this.setupForms();
    this.populateAnalyticsDropdowns();
    await this.refreshDashboard();
    await this.loadRightPanel();
    this.startMMTReminder();
    setInterval(() => this.loadRightPanel(), 60000);
  },

  setDateTime() {
    const now = new Date();
    document.getElementById('navDate').textContent = now.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short', year:'numeric' });
    document.getElementById('navTime').textContent = now.toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' });
  },

  // ─── NAVIGATION ───
  setupNavigation() {
    document.querySelectorAll('.menu-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.dataset.view;
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById(view + 'View').classList.add('active');
        this.onViewChange(view);
      });
    });
  },

  async onViewChange(view) {
    switch(view) {
      case 'dashboard': await this.refreshDashboard(); break;
      case 'bookings': await this.loadUpcomingBookings(); await this.loadAvailableRoomsForBooking(); break;
      case 'checkin': await this.loadTodaysArrivals(); await this.loadAvailableRoomsForWalkin(); break;
      case 'checkout': await this.loadOccupiedRoomsForCheckout(); break;
      case 'charges': await this.loadOccupiedRoomsForCharges(); break;
      case 'service': await this.loadServiceQueue(); break;
      case 'inventory': await this.loadInventoryOverview(); await this.loadInventoryItems(); break;
      case 'block': await this.loadAvailableRoomsForBlock(); await this.loadBlockedRooms(); break;
      case 'guests': await this.loadGuests(); break;
      case 'analytics': await this.loadOccupancyAnalytics(); break;
      case 'mmt': await this.loadMMTView(); break;
    }
  },

  // ─── DASHBOARD ───
  async refreshDashboard() {
    const [stats, rooms] = await Promise.all([
      window.hotelAPI.getDashboardStats(),
      window.hotelAPI.getAllRooms()
    ]);
    // Update nav stats
    document.getElementById('statOccupied').textContent = stats.occupied;
    document.getElementById('statReserved').textContent = stats.reserved;
    document.getElementById('statAvailable').textContent = stats.available;
    document.getElementById('statArrivals').textContent = stats.arrivals;
    document.getElementById('statDepartures').textContent = stats.departures;
    document.getElementById('statService').textContent = stats.needsService + stats.underCleaning;
    document.getElementById('statLowStock').textContent = stats.lowStock;
    // Low stock badge
    const badge = document.getElementById('lowStockBadge');
    if (stats.lowStock > 0) { badge.style.display = 'flex'; badge.textContent = stats.lowStock; }
    else badge.style.display = 'none';
    // Render room grid
    this.renderRoomGrid(rooms);
  },

  async renderRoomGrid(rooms) {
    const grid = document.getElementById('roomGrid');
    const details = await Promise.all(rooms.map(r => window.hotelAPI.getRoomDetails(r.room_number)));
    grid.innerHTML = details.map(room => {
      const statusLabels = {
        available: 'Available', reserved: 'Reserved', occupied: 'Occupied',
        needs_service: 'Needs Service', under_cleaning: 'Cleaning', blocked: 'Blocked'
      };
      const statusIcons = {
        available: '✅', reserved: '🟡', occupied: '🔴',
        needs_service: '🧹', under_cleaning: '🔧', blocked: '🚫'
      };
      let guestHtml = '';
      let sourceBadge = '';
      if (room.booking) {
        guestHtml = `<div class="room-guest-name">${room.booking.guest_name}</div>`;
        if (room.booking.booking_source === 'MakeMyTrip') {
          sourceBadge = `<span class="room-source-badge source-mmt">MMT</span>`;
        } else if (room.booking.booking_source === 'walk-in') {
          sourceBadge = `<span class="room-source-badge source-walkin">Walk-in</span>`;
        } else if (room.booking.booking_source === 'phone') {
          sourceBadge = `<span class="room-source-badge source-phone">Phone</span>`;
        }
      }
      return `
        <div class="room-card ${room.status}" onclick="app.openRoomModal(${room.room_number})">
          <div class="room-number">${room.room_number}</div>
          <div class="room-status-label">${statusIcons[room.status] || ''} ${statusLabels[room.status] || room.status}</div>
          ${guestHtml}
          ${sourceBadge}
        </div>`;
    }).join('');
  },

  async loadRightPanel() {
    const activity = await window.hotelAPI.getTodaysActivity();
    // Departures
    const depEl = document.getElementById('panelDepartures');
    depEl.innerHTML = activity.expectedDepartures.length ? activity.expectedDepartures.map(b =>
      `<div class="panel-item"><strong>Room ${b.room_number}</strong><span>${b.guest_name}</span></div>`
    ).join('') : '<p class="empty-msg">None today</p>';
    // Arrivals
    const arrEl = document.getElementById('panelArrivals');
    arrEl.innerHTML = activity.expectedArrivals.length ? activity.expectedArrivals.map(b =>
      `<div class="panel-item"><strong>Room ${b.room_number}</strong><span>${b.guest_name} · ${this.formatSource(b.booking_source)}</span></div>`
    ).join('') : '<p class="empty-msg">None today</p>';
    // Alerts
    const alertEl = document.getElementById('panelAlerts');
    const alerts = [];
    activity.serviceAlerts.forEach(s => {
      const hrs = s.service_start_datetime ?
        ((Date.now() - new Date(s.service_start_datetime)) / 3600000).toFixed(1) : null;
      if (hrs && hrs > 2) alerts.push(`<div class="panel-item danger"><strong>Room ${s.room_number}</strong><span>Cleaning ${hrs}h overdue!</span></div>`);
    });
    alertEl.innerHTML = alerts.length ? alerts.join('') : '<p class="empty-msg">All clear ✓</p>';
  },

  // ─── ROOM MODAL ───
  async openRoomModal(roomNumber) {
    const room = await window.hotelAPI.getRoomDetails(roomNumber);
    const modal = document.getElementById('roomModal');
    let html = `<h3 style="font-size:1.4rem;font-weight:900;margin-bottom:1.5rem">Room ${roomNumber}</h3>`;

    if (room.status === 'available') {
      html += `
        <div class="info-banner success">✅ This room is available</div>
        <div style="display:flex;gap:0.75rem;margin-top:1rem">
          <button class="btn-primary" onclick="app.goToBooking(${roomNumber});app.closeModal()">📅 Make Booking</button>
          <button class="btn-secondary" onclick="app.goToWalkin(${roomNumber});app.closeModal()">🚶 Walk-in Check-in</button>
        </div>`;
    } else if (room.status === 'reserved' && room.booking) {
      const b = room.booking;
      html += `
        <div class="info-banner warning">🟡 Reserved — Guest arriving ${this.formatDate(b.checkin_datetime)}</div>
        <div style="margin:1rem 0"><strong>${b.guest_name}</strong> · ${b.contact}</div>
        <div style="font-size:0.85rem;color:var(--text-muted);margin-bottom:1rem">
          Check-out: ${this.formatDate(b.expected_checkout_date)} · Source: ${this.formatSource(b.booking_source)}
        </div>
        <div style="display:flex;gap:0.75rem">
          <button class="btn-success" onclick="app.checkinFromReservation(${b.id},${roomNumber});app.closeModal()">✅ Check In Now</button>
          <button class="btn-danger" onclick="app.cancelReservation(${b.id});app.closeModal()">✕ Cancel</button>
        </div>`;
    } else if (room.status === 'occupied' && room.booking) {
      const b = room.booking;
      const charges = b.charges || [];
      const total = b.totalCharges || 0;
      html += `
        <div class="info-banner alert">🔴 Occupied since ${this.formatDate(b.checkin_datetime)}</div>
        <div style="margin:1rem 0">
          <strong style="font-size:1.1rem">${b.guest_name}</strong><br>
          <span style="color:var(--text-muted);font-size:0.85rem">${b.contact} · ${b.number_of_guests} guest(s)</span><br>
          <span style="color:var(--text-muted);font-size:0.85rem">Expected checkout: ${this.formatDate(b.expected_checkout_date)}</span>
        </div>
        <div style="margin-bottom:1rem">
          <strong>Bill Summary</strong>
          <table class="billing-table" style="margin-top:0.5rem">
            <thead><tr><th>Item</th><th>Amount</th></tr></thead>
            <tbody>${charges.map(c => `<tr><td>${c.category}${c.description ? ' – '+c.description : ''}</td><td>₹${this.formatMoney(c.amount)}</td></tr>`).join('')}</tbody>
          </table>
          <div class="billing-total">Total: ₹${this.formatMoney(total)}</div>
        </div>
        <div style="display:flex;gap:0.75rem;flex-wrap:wrap">
          <button class="btn-primary" onclick="app.goToCharges(${roomNumber});app.closeModal()">💰 Add Charge</button>
          <button class="btn-danger" onclick="app.goToCheckout(${roomNumber});app.closeModal()">🚪 Check Out</button>
        </div>`;
    } else if (room.status === 'needs_service') {
      html += `
        <div class="info-banner warning">🧹 This room needs cleaning</div>
        <button class="btn-primary" style="margin-top:1rem" onclick="app.startService(${roomNumber});app.closeModal()">🧹 Start Cleaning</button>`;
    } else if (room.status === 'under_cleaning') {
      html += `
        <div class="info-banner">🔧 Currently being cleaned</div>
        <button class="btn-success" style="margin-top:1rem" onclick="app.completeService(${roomNumber});app.closeModal()">✅ Mark Complete</button>`;
    } else if (room.status === 'blocked') {
      html += `
        <div class="info-banner alert">🚫 Room is blocked</div>
        <button class="btn-secondary" style="margin-top:1rem" onclick="app.unblockRoom(${roomNumber});app.closeModal()">🔓 Unblock Room</button>`;
    }

    document.getElementById('modalContent').innerHTML = html;
    modal.classList.add('open');
  },

  closeModal(overlay) {
    if (overlay && overlay !== document.getElementById('roomModal')) return;
    document.getElementById('roomModal').classList.remove('open');
  },

  goToBooking(roomNumber) {
    document.querySelector('[data-view="bookings"]').click();
    setTimeout(() => { if (roomNumber) document.getElementById('bkRoom').value = roomNumber; }, 300);
  },

  goToWalkin(roomNumber) {
    document.querySelector('[data-view="checkin"]').click();
    setTimeout(() => {
      document.querySelector('[onclick*="walkinCheckin"]').click();
      if (roomNumber) document.getElementById('wiRoom').value = roomNumber;
    }, 300);
  },

  goToCharges(roomNumber) {
    document.querySelector('[data-view="charges"]').click();
    setTimeout(() => { document.getElementById('chRoom').value = roomNumber; app.loadGuestForCharges(); }, 300);
  },

  goToCheckout(roomNumber) {
    document.querySelector('[data-view="checkout"]').click();
    setTimeout(() => { document.getElementById('coRoomSelect').value = roomNumber; app.loadCheckoutDetails(); }, 300);
  },

  // ─── BOOKINGS ───
  setupForms() {
    // Set default dates
    const now = new Date();
    const todayStr = now.toISOString().slice(0,16);
    const tmrw = new Date(now); tmrw.setDate(tmrw.getDate()+1);
    const tmrwStr = tmrw.toISOString().split('T')[0];

    // Booking form date watchers
    ['bkCheckin','bkCheckout'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => this.loadAvailableRoomsForBooking());
    });

    if (document.getElementById('bkCheckin')) document.getElementById('bkCheckin').value = todayStr;
    if (document.getElementById('bkCheckout')) document.getElementById('bkCheckout').value = tmrwStr;
    if (document.getElementById('wiCheckin')) document.getElementById('wiCheckin').value = todayStr;
    if (document.getElementById('wiCheckout')) document.getElementById('wiCheckout').value = tmrwStr;
    if (document.getElementById('coDatetime')) document.getElementById('coDatetime').value = todayStr;

    // Booking form
    document.getElementById('bookingForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        roomNumber: parseInt(document.getElementById('bkRoom').value),
        guestName: document.getElementById('bkGuestName').value,
        contact: document.getElementById('bkContact').value,
        email: document.getElementById('bkEmail').value,
        idProofType: document.getElementById('bkIdType').value,
        idProofNumber: document.getElementById('bkIdNumber').value,
        checkinDatetime: document.getElementById('bkCheckin').value,
        expectedCheckout: document.getElementById('bkCheckout').value,
        numberOfGuests: parseInt(document.getElementById('bkGuests').value),
        roomRate: parseFloat(document.getElementById('bkRate').value),
        bookingSource: document.getElementById('bkSource').value,
        advancePayment: parseFloat(document.getElementById('bkAdvance').value) || 0,
        specialNotes: document.getElementById('bkNotes').value
      };
      if (!data.roomNumber) return this.toast('Please select a room', 'error');
      const result = await window.hotelAPI.createReservation(data);
      if (result.success) {
        this.toast('Reservation created! Room reserved.', 'success');
        document.getElementById('bookingForm').reset();
        document.getElementById('bkCheckin').value = todayStr;
        document.getElementById('bkCheckout').value = tmrwStr;
        await this.refreshDashboard();
      } else this.toast(result.error || 'Error creating reservation', 'error');
    });

    // Walk-in form
    document.getElementById('walkinForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        roomNumber: parseInt(document.getElementById('wiRoom').value),
        guestName: document.getElementById('wiGuestName').value,
        contact: document.getElementById('wiContact').value,
        idProofType: document.getElementById('wiIdType').value,
        idProofNumber: document.getElementById('wiIdNumber').value,
        checkinDatetime: document.getElementById('wiCheckin').value,
        expectedCheckout: document.getElementById('wiCheckout').value,
        numberOfGuests: parseInt(document.getElementById('wiGuests').value),
        roomRate: parseFloat(document.getElementById('wiRate').value)
      };
      const result = await window.hotelAPI.createWalkinCheckin(data);
      if (result.success) {
        this.toast('Walk-in check-in successful!', 'success');
        document.getElementById('walkinForm').reset();
        document.getElementById('wiCheckin').value = todayStr;
        document.getElementById('wiCheckout').value = tmrwStr;
        await this.refreshDashboard();
      } else this.toast(result.error || 'Error', 'error');
    });

    // Checkout form
    document.getElementById('checkoutForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        bookingId: parseInt(document.getElementById('coBookingId').value),
        roomNumber: parseInt(document.getElementById('coRoomNumber').value),
        checkoutDatetime: document.getElementById('coDatetime').value,
        paymentStatus: document.getElementById('coPayStatus').value,
        paymentMethod: document.getElementById('coPayMethod').value,
        paymentNotes: document.getElementById('coNotes').value
      };
      const result = await window.hotelAPI.checkoutBooking(data);
      if (result.success) {
        this.toast('Check-out complete! Room queued for service.', 'success');
        document.getElementById('coDetails').style.display = 'none';
        document.getElementById('coRoomSelect').value = '';
        await this.refreshDashboard();
      } else this.toast(result.error || 'Error', 'error');
    });

    // Charges form
    document.getElementById('chargesForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const bookingRoom = document.getElementById('chRoom').value;
      const room = await window.hotelAPI.getRoomDetails(parseInt(bookingRoom));
      if (!room?.booking) return this.toast('No active booking for this room', 'error');
      const data = {
        bookingId: room.booking.id,
        category: document.getElementById('chCategory').value,
        amount: parseFloat(document.getElementById('chAmount').value),
        description: document.getElementById('chDesc').value,
        datetime: new Date().toISOString()
      };
      const result = await window.hotelAPI.addCharge(data);
      if (result.success) {
        this.toast('Charge added!', 'success');
        document.getElementById('chAmount').value = '';
        document.getElementById('chDesc').value = '';
      } else this.toast('Error adding charge', 'error');
    });

    // Block form
    document.getElementById('blockForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        roomNumber: parseInt(document.getElementById('blRoom').value),
        reason: document.getElementById('blReason').value,
        blockStartDate: document.getElementById('blStart').value,
        blockEndDate: document.getElementById('blEnd').value,
        notes: document.getElementById('blNotes').value
      };
      const result = await window.hotelAPI.blockRoom(data);
      if (result.success) {
        this.toast('Room blocked!', 'success');
        document.getElementById('blockForm').reset();
        await this.refreshDashboard();
      } else this.toast(result.error || 'Error', 'error');
    });

    // MMT form
    document.getElementById('mmtForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        mmtBookingId: document.getElementById('mmtBookingId').value,
        roomNumber: parseInt(document.getElementById('mmtRoom').value),
        guestName: document.getElementById('mmtGuestName').value,
        contact: document.getElementById('mmtContact').value,
        checkinDatetime: document.getElementById('mmtCheckin').value,
        expectedCheckout: document.getElementById('mmtCheckout').value,
        numberOfGuests: parseInt(document.getElementById('mmtGuests').value),
        roomRate: parseFloat(document.getElementById('mmtRate').value),
        specialNotes: document.getElementById('mmtNotes').value
      };
      const result = await window.hotelAPI.importMMTBooking(data);
      if (result.success) {
        this.toast('MMT booking imported!', 'success');
        document.getElementById('mmtForm').reset();
        await this.refreshDashboard();
        await this.loadMMTBookingsList();
      } else this.toast(result.error || 'Error importing', 'error');
    });

    // Add inventory item form
    document.getElementById('addItemForm')?.addEventListener('submit', async e => {
      e.preventDefault();
      const data = {
        name: document.getElementById('newItemName').value,
        category: document.getElementById('newItemCategory').value,
        unit: document.getElementById('newItemUnit').value,
        minimumStock: parseInt(document.getElementById('newItemMin').value)
      };
      const result = await window.hotelAPI.addInventoryItem(data);
      if (result.success) {
        this.toast('Item added to inventory!', 'success');
        document.getElementById('addItemForm').reset();
        await this.loadInventoryOverview();
        await this.loadInventoryItems();
      } else this.toast(result.error || 'Error', 'error');
    });

    // Guest search on enter
    document.getElementById('guestSearch')?.addEventListener('keypress', e => {
      if (e.key === 'Enter') this.searchGuests();
    });
  },

  async loadAvailableRoomsForBooking() {
    const ci = document.getElementById('bkCheckin')?.value;
    const co = document.getElementById('bkCheckout')?.value;
    const sel = document.getElementById('bkRoom');
    if (!ci || !co || !sel) return;
    const rooms = await window.hotelAPI.getAvailableRoomsForDates(ci.split('T')[0], co);
    sel.innerHTML = rooms.length
      ? `<option value="">Select room...</option>` + rooms.map(r => `<option value="${r.room_number}">Room ${r.room_number} (₹${r.base_rate}/night)</option>`).join('')
      : `<option value="">No rooms available for these dates</option>`;
  },

  async loadAvailableRoomsForWalkin() {
    const rooms = await window.hotelAPI.getAllRooms();
    const available = rooms.filter(r => r.status === 'available');
    const sel = document.getElementById('wiRoom');
    sel.innerHTML = available.length
      ? available.map(r => `<option value="${r.room_number}">Room ${r.room_number} (₹${r.base_rate}/night)</option>`).join('')
      : `<option value="">No rooms available</option>`;
  },

  async loadTodaysArrivals() {
    const arrivals = await window.hotelAPI.getTodaysArrivals();
    const el = document.getElementById('arrivalsList');
    if (!arrivals.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">📭</span><p>No arrivals expected today</p></div>`;
      return;
    }
    el.innerHTML = arrivals.map(b => `
      <div class="arrival-card ${b.booking_source === 'MakeMyTrip' ? 'mmt' : ''}">
        <div class="arrival-room">${b.room_number}</div>
        <div class="arrival-info">
          <div class="arrival-name">${b.guest_name}</div>
          <div class="arrival-meta">
            <span>📞 ${b.contact}</span>
            <span>📅 ${this.formatDate(b.checkin_datetime)}</span>
            <span>${this.formatSource(b.booking_source)}</span>
            ${b.email ? `<span>✉️ ${b.email}</span>` : ''}
          </div>
        </div>
        <div class="arrival-actions">
          <button class="btn-success" onclick="app.checkinFromReservation(${b.id},${b.room_number})">✅ Check In</button>
          <button class="btn-danger btn-sm" onclick="app.cancelReservation(${b.id})">✕ Cancel</button>
        </div>
      </div>`).join('');
  },

  async checkinFromReservation(bookingId, roomNumber) {
    if (!confirm(`Check in guest for Room ${roomNumber}?`)) return;
    const result = await window.hotelAPI.checkinFromReservation(bookingId);
    if (result.success) {
      this.toast(`Room ${roomNumber} checked in!`, 'success');
      await this.refreshDashboard();
      await this.loadTodaysArrivals();
    } else this.toast(result.error || 'Error', 'error');
  },

  async cancelReservation(bookingId) {
    if (!confirm('Cancel this reservation?')) return;
    const result = await window.hotelAPI.cancelReservation(bookingId);
    if (result.success) {
      this.toast('Reservation cancelled', 'info');
      await this.refreshDashboard();
      await this.loadTodaysArrivals();
      await this.loadUpcomingBookings();
    } else this.toast(result.error || 'Error', 'error');
  },

  async loadUpcomingBookings() {
    const bookings = await window.hotelAPI.getUpcomingReservations(90);
    const el = document.getElementById('upcomingList');
    if (!bookings.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">📅</span><p>No upcoming reservations in the next 90 days</p></div>`;
      return;
    }
    el.innerHTML = bookings.map(b => `
      <div class="booking-row">
        <div class="booking-room-badge">${b.room_number}</div>
        <div class="booking-info">
          <div class="booking-guest">${b.guest_name}
            <span class="source-tag ${b.booking_source === 'MakeMyTrip' ? 'mmt' : b.booking_source === 'walk-in' ? 'walkin' : 'phone'}">
              ${this.formatSource(b.booking_source)}
            </span>
          </div>
          <div class="booking-dates">
            <span>📞 ${b.contact}</span>
            <span>📅 Check-in: ${this.formatDate(b.checkin_datetime)}</span>
            <span>🚪 Check-out: ${this.formatDate(b.expected_checkout_date)}</span>
            <span>💰 ₹${this.formatMoney(b.room_rate)}/night</span>
          </div>
        </div>
        <div class="booking-actions">
          <button class="btn-success btn-sm" onclick="app.checkinFromReservation(${b.id},${b.room_number})">Check In</button>
          <button class="btn-danger btn-sm" onclick="app.cancelReservation(${b.id})">Cancel</button>
        </div>
      </div>`).join('');
  },

  // ─── CALENDAR ───
  calendarOffset: 0,
  async loadBookingCalendar() {
    const now = new Date();
    now.setDate(now.getDate() + this.calendarOffset * 14);
    const startDate = new Date(now);
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + 14);

    const days = [];
    for (let d = new Date(startDate); d < endDate; d.setDate(d.getDate()+1)) {
      days.push(new Date(d));
    }

    const s = startDate.toISOString().split('T')[0];
    const e = endDate.toISOString().split('T')[0];
    const bookings = await window.hotelAPI.getCalendarData(s, e);
    const rooms = [101,102,103,104,105,106,107,108,109,110];
    const today = new Date().toISOString().split('T')[0];

    const colCount = days.length + 1;
    const monthLabel = startDate.toLocaleDateString('en-IN',{month:'long',year:'numeric'});

    let html = `
      <div class="calendar-wrapper">
        <div class="calendar-header">
          <button class="cal-nav" onclick="app.calendarOffset--;app.loadBookingCalendar()">◀</button>
          <h3>📅 ${monthLabel} — 14 Day View</h3>
          <button class="cal-nav" onclick="app.calendarOffset++;app.loadBookingCalendar()">▶</button>
        </div>
        <div class="calendar-grid">
          <div class="cal-header-row" style="grid-template-columns:80px repeat(${days.length},1fr)">
            <div class="cal-header-cell">Room</div>
            ${days.map(d => {
              const ds = d.toISOString().split('T')[0];
              return `<div class="cal-header-cell ${ds===today?'cal-today':''}">${d.toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</div>`;
            }).join('')}
          </div>`;

    rooms.forEach(room => {
      html += `<div class="cal-room-row" style="grid-template-columns:80px repeat(${days.length},1fr)">
        <div class="cal-room-label">🏨 ${room}</div>`;
      days.forEach(d => {
        const ds = d.toISOString().split('T')[0];
        const booking = bookings.find(b => b.room_number === room &&
          ds >= b.checkin_datetime.split('T')[0] &&
          ds < b.expected_checkout_date);
        html += `<div class="cal-cell ${ds===today?'cal-today':''}">
          ${booking ? `<div class="cal-booking ${booking.status}">${booking.guest_name.split(' ')[0]}</div>` : ''}
        </div>`;
      });
      html += `</div>`;
    });

    html += `</div></div>`;
    document.getElementById('calendarContainer').innerHTML = html;
  },

  // ─── CHECKOUT ───
  async loadOccupiedRoomsForCheckout() {
    const rooms = await window.hotelAPI.getAllRooms();
    const occupied = rooms.filter(r => r.status === 'occupied');
    const sel = document.getElementById('coRoomSelect');
    sel.innerHTML = `<option value="">Select occupied room...</option>` +
      occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  },

  async loadCheckoutDetails() {
    const roomNum = document.getElementById('coRoomSelect').value;
    if (!roomNum) { document.getElementById('coDetails').style.display = 'none'; return; }
    const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
    if (!room?.booking) return;
    const b = room.booking;
    document.getElementById('coBookingId').value = b.id;
    document.getElementById('coRoomNumber').value = roomNum;
    document.getElementById('coGuestInfo').innerHTML = `
      <h3>👤 ${b.guest_name}</h3>
      <div style="display:flex;gap:2rem;margin-top:0.5rem;font-size:0.875rem;color:var(--text-muted)">
        <span>📞 ${b.contact}</span>
        <span>📅 Checked in: ${this.formatDate(b.checkin_datetime)}</span>
        <span>🏨 Room ${roomNum}</span>
        <span>👥 ${b.number_of_guests} guest(s)</span>
      </div>`;
    const charges = b.charges || [];
    const total = b.totalCharges || 0;
    document.getElementById('coBilling').innerHTML = `
      <h3>💰 Bill Summary</h3>
      <table class="billing-table">
        <thead><tr><th>Category</th><th>Description</th><th>Amount</th></tr></thead>
        <tbody>${charges.map(c => `<tr><td>${c.category}</td><td>${c.description||'-'}</td><td>₹${this.formatMoney(c.amount)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="billing-total">Total: ₹${this.formatMoney(total)}</div>`;
    document.getElementById('coDetails').style.display = 'block';
  },

  // ─── CHARGES ───
  async loadOccupiedRoomsForCharges() {
    const rooms = await window.hotelAPI.getAllRooms();
    const occupied = rooms.filter(r => r.status === 'occupied');
    const sel = document.getElementById('chRoom');
    sel.innerHTML = `<option value="">Select room...</option>` +
      occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  },

  async loadGuestForCharges() {
    const roomNum = document.getElementById('chRoom').value;
    const el = document.getElementById('chGuestInfo');
    if (!roomNum) { el.style.display = 'none'; return; }
    const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
    if (room?.booking) {
      el.innerHTML = `👤 ${room.booking.guest_name} · 📞 ${room.booking.contact}`;
      el.style.display = 'block';
    }
  },

  // ─── SERVICE ───
  async loadServiceQueue() {
    const queue = await window.hotelAPI.getServiceQueue();
    const el = document.getElementById('serviceQueue');
    if (!queue.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">✨</span><p>All rooms are clean! No service required.</p></div>`;
      return;
    }
    el.innerHTML = queue.map(s => {
      const isStarted = !!s.service_start_datetime;
      const statusClass = isStarted ? 'service-cleaning' : 'service-needs';
      const duration = s.service_start_datetime
        ? `Started ${this.timeAgo(s.service_start_datetime)}`
        : `Checkout: ${this.formatDate(s.checkout_datetime)}`;
      return `
        <div class="service-card">
          <div class="service-room-num ${statusClass}">${s.room_number}</div>
          <div class="service-info">
            <div class="service-status-text ${isStarted ? 'tx-add' : 'tx-deduct'}">${isStarted ? '🔧 Under Cleaning' : '🧹 Needs Service'}</div>
            <div class="service-time">${duration}</div>
          </div>
          <div class="service-actions">
            ${!isStarted ? `<button class="btn-primary btn-sm" onclick="app.startService(${s.room_number})">▶ Start</button>` : ''}
            ${isStarted ? `<button class="btn-success btn-sm" onclick="app.completeService(${s.room_number})">✅ Done</button>` : ''}
          </div>
        </div>`;
    }).join('');
  },

  async startService(roomNumber) {
    const result = await window.hotelAPI.startRoomService(roomNumber);
    if (result.success) { this.toast(`Room ${roomNumber} cleaning started!`, 'info'); await this.loadServiceQueue(); await this.refreshDashboard(); }
  },

  async completeService(roomNumber) {
    const result = await window.hotelAPI.completeRoomService(roomNumber);
    if (result.success) { this.toast(`Room ${roomNumber} is ready!`, 'success'); await this.loadServiceQueue(); await this.refreshDashboard(); }
  },

  // ─── INVENTORY ───
  async loadInventoryOverview() {
    const items = await window.hotelAPI.getAllInventory();
    const categories = ['Toiletries', 'Linen', 'Minibar', 'Cleaning'];
    const lowStock = await window.hotelAPI.getLowStockItems();

    let html = '';
    if (lowStock.length) {
      html += `<div class="info-banner alert" style="margin-bottom:1.5rem">
        ⚠️ <strong>${lowStock.length} item(s) at or below minimum stock!</strong> Check the Reorder tab.
      </div>`;
    }

    categories.forEach(cat => {
      const catItems = items.filter(i => i.category === cat);
      if (!catItems.length) return;
      html += `<div class="inv-category-section">
        <div class="inv-category-title">${this.getCategoryIcon(cat)} ${cat}</div>
        <div class="inv-grid">
          ${catItems.map(item => {
            const pct = Math.min(100, Math.round((item.current_stock / Math.max(item.minimum_stock * 2, 1)) * 100));
            const level = item.current_stock <= item.minimum_stock ? (item.current_stock <= item.minimum_stock * 0.5 ? 'critical' : 'low') : 'ok';
            return `
              <div class="inv-item-card ${level}">
                <div class="inv-item-name">${item.name}</div>
                <div class="inv-stock-row">
                  <span class="inv-stock-num ${level}">${item.current_stock}</span>
                  <span class="inv-unit">${item.unit}</span>
                </div>
                <div class="inv-progress"><div class="inv-progress-bar ${level}" style="width:${pct}%"></div></div>
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <span class="inv-min">Min: ${item.minimum_stock}</span>
                  ${level !== 'ok' ? `<span class="inv-low-badge">${level === 'critical' ? '🔴 Critical' : '🟠 Low'}</span>` : ''}
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>`;
    });

    document.getElementById('inventoryOverview').innerHTML = html;
  },

  async loadInventoryItems() {
    const items = await window.hotelAPI.getAllInventory();
    const catFilter = document.getElementById('invCatFilter')?.value || 'all';
    const filtered = catFilter === 'all' ? items : items.filter(i => i.category === catFilter);
    const sel = document.getElementById('invItem');
    if (sel) sel.innerHTML = filtered.map(i => `<option value="${i.id}">${i.name} (${i.category}) — ${i.current_stock} ${i.unit}</option>`).join('');

    // History filter
    const histSel = document.getElementById('invHistoryFilter');
    if (histSel) {
      histSel.innerHTML = `<option value="">All Items</option>` +
        items.map(i => `<option value="${i.id}">${i.name}</option>`).join('');
    }
  },

  filterInventoryItems() { this.loadInventoryItems(); },

  async handleStockChange() {
    const itemId = parseInt(document.getElementById('invItem').value);
    const action = document.getElementById('invAction').value;
    const qty = parseInt(document.getElementById('invQty').value);
    const notes = document.getElementById('invNotes').value;
    if (!itemId || !qty || qty < 1) return this.toast('Please select item and quantity', 'error');
    const data = { itemId, quantity: qty, notes };
    const result = action === 'add'
      ? await window.hotelAPI.addStock(data)
      : await window.hotelAPI.deductStock(data);
    if (result.success) {
      this.toast(`Stock ${action === 'add' ? 'added' : 'deducted'}! New balance: ${result.newBalance}`, 'success');
      document.getElementById('invQty').value = '';
      document.getElementById('invNotes').value = '';
      await this.loadInventoryOverview();
      await this.loadInventoryItems();
      await this.loadReorderList();
    } else this.toast(result.error || 'Error', 'error');
  },

  async loadInventoryHistory() {
    const itemId = document.getElementById('invHistoryFilter')?.value || '';
    const txns = await window.hotelAPI.getInventoryTransactions(itemId ? parseInt(itemId) : null, 50);
    const el = document.getElementById('inventoryHistory');
    if (!txns.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">📋</span><p>No transactions yet</p></div>`;
      return;
    }
    el.innerHTML = `
      <div class="history-table">
        <table>
          <thead><tr><th>Date</th><th>Item</th><th>Action</th><th>Quantity</th><th>Balance</th><th>Notes</th></tr></thead>
          <tbody>${txns.map(t => `
            <tr>
              <td>${this.formatDate(t.created_at)}</td>
              <td>${t.item_name}</td>
              <td><span class="${t.action === 'add' ? 'tx-add' : 'tx-deduct'}">${t.action === 'add' ? '➕ Add' : '➖ Deduct'}</span></td>
              <td class="${t.action === 'add' ? 'tx-add' : 'tx-deduct'}">${t.action === 'add' ? '+' : '-'}${t.quantity} ${t.unit}</td>
              <td>${t.balance} ${t.unit}</td>
              <td style="color:var(--text-muted)">${t.notes || '-'}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  },

  async loadReorderList() {
    const items = await window.hotelAPI.getLowStockItems();
    const el = document.getElementById('reorderList');
    if (!el) return;
    if (!items.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">✅</span><p>All items are well stocked!</p></div>`;
      return;
    }
    el.innerHTML = `
      <div class="info-banner alert" style="margin-bottom:1rem">⚠️ ${items.length} items need restocking</div>
      <button class="btn-secondary" style="margin-bottom:1rem" onclick="app.exportData('reorder')">📤 Export Reorder List</button>
      ${items.map(item => {
        const needed = Math.max(0, item.minimum_stock * 2 - item.current_stock);
        return `
          <div class="reorder-card">
            <div class="reorder-info">
              <div class="reorder-name">${item.name} <span style="font-size:0.75rem;color:var(--text-muted)">${item.category}</span></div>
              <div class="reorder-stats">
                <span>Current: <strong>${item.current_stock} ${item.unit}</strong></span>
                <span>Minimum: <strong>${item.minimum_stock} ${item.unit}</strong></span>
              </div>
            </div>
            <div class="reorder-need">Order ${needed}+ ${item.unit}</div>
          </div>`;
      }).join('')}`;
  },

  // ─── BLOCK ROOMS ───
  async loadAvailableRoomsForBlock() {
    const rooms = await window.hotelAPI.getAllRooms();
    const available = rooms.filter(r => r.status === 'available');
    const sel = document.getElementById('blRoom');
    sel.innerHTML = available.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  },

  async loadBlockedRooms() {
    const blocked = await window.hotelAPI.getBlockedRooms();
    const el = document.getElementById('blockedRoomsList');
    if (!blocked.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">🔓</span><p>No rooms currently blocked</p></div>`;
      return;
    }
    el.innerHTML = blocked.map(b => `
      <div class="booking-row">
        <div class="booking-room-badge" style="background:var(--red-light);color:var(--red)">${b.room_number}</div>
        <div class="booking-info">
          <div class="booking-guest">${b.reason}</div>
          <div class="booking-dates">
            <span>📅 ${this.formatDate(b.block_start_date)} → ${this.formatDate(b.block_end_date)}</span>
            ${b.notes ? `<span>📝 ${b.notes}</span>` : ''}
          </div>
        </div>
        <button class="btn-secondary btn-sm" onclick="app.unblockRoom(${b.room_number})">🔓 Unblock</button>
      </div>`).join('');
  },

  async unblockRoom(roomNumber) {
    if (!confirm(`Unblock room ${roomNumber}?`)) return;
    const result = await window.hotelAPI.unblockRoom(roomNumber);
    if (result.success) {
      this.toast(`Room ${roomNumber} unblocked!`, 'success');
      await this.refreshDashboard();
      await this.loadBlockedRooms();
    }
  },

  // ─── GUESTS ───
  async loadGuests() {
    const guests = await window.hotelAPI.getAllGuests();
    this.renderGuests(guests);
  },

  async searchGuests() {
    const term = document.getElementById('guestSearch').value.trim();
    const guests = term ? await window.hotelAPI.searchGuests(term) : await window.hotelAPI.getAllGuests();
    this.renderGuests(guests);
  },

  renderGuests(guests) {
    const el = document.getElementById('guestsList');
    if (!guests.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">👥</span><p>No guests found</p></div>`;
      return;
    }
    el.innerHTML = guests.map(g => `
      <div class="guest-row">
        <div class="guest-avatar">${g.name.charAt(0).toUpperCase()}</div>
        <div style="flex:1">
          <div class="guest-name-text">${g.name} ${g.total_visits > 1 ? `<span style="font-size:0.7rem;background:var(--purple-light);color:var(--purple);padding:2px 6px;border-radius:20px;font-weight:700">⭐ Repeat</span>` : ''}</div>
          <div class="guest-meta">
            <span>📞 ${g.contact}</span>
            ${g.email ? `<span>✉️ ${g.email}</span>` : ''}
            <span>🏨 ${g.total_visits} visit(s)</span>
            <span>💰 ₹${this.formatMoney(g.total_spent || 0)} total</span>
            ${g.last_visit ? `<span>Last: ${this.formatDate(g.last_visit)}</span>` : ''}
          </div>
        </div>
        <div class="guest-badge">₹${this.formatMoney(g.total_spent || 0)}</div>
      </div>`).join('');
  },

  // ─── MMT ───
  async loadMMTView() {
    await this.loadAvailableRoomsForMMT();
    await this.loadMMTLastCheck();
    await this.loadMMTBookingsList();
  },

  async loadAvailableRoomsForMMT() {
    const rooms = await window.hotelAPI.getAllRooms();
    const available = rooms.filter(r => r.status === 'available');
    const sel = document.getElementById('mmtRoom');
    sel.innerHTML = available.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  },

  async loadMMTLastCheck() {
    const stats = await window.hotelAPI.getDashboardStats();
    const el = document.getElementById('mmtLastCheck');
    if (stats.lastMmtCheck) {
      const diff = Math.round((Date.now() - new Date(stats.lastMmtCheck)) / 60000);
      el.innerHTML = `⏰ Last checked: <strong>${diff < 1 ? 'Just now' : diff + ' min ago'}</strong> — Remember to check MMT every 15 minutes!`;
      el.className = diff > 15 ? 'info-banner warning' : 'info-banner success';
    }
  },

  async checkMMTNow() {
    await window.hotelAPI.updateMMTSyncLog();
    this.toast('Marked as checked!', 'success');
    await this.loadMMTLastCheck();
  },

  async loadMMTBookingsList() {
    const bookings = await window.hotelAPI.getMMTBookings();
    const el = document.getElementById('mmtBookingsList');
    if (!bookings.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">📭</span><p>No MMT bookings imported yet</p></div>`;
      return;
    }
    el.innerHTML = bookings.map(b => `
      <div class="booking-row">
        <div class="booking-room-badge" style="background:#fff1eb;color:#ff6b35">${b.room_number}</div>
        <div class="booking-info">
          <div class="booking-guest">${b.guest_name} <span class="source-tag mmt">MMT ${b.mmt_booking_id ? '· '+b.mmt_booking_id : ''}</span></div>
          <div class="booking-dates">
            <span>📞 ${b.contact}</span>
            <span>📅 ${this.formatDate(b.checkin_datetime)} → ${this.formatDate(b.expected_checkout_date)}</span>
            <span class="source-tag ${b.status === 'active' ? 'walkin' : b.status === 'reserved' ? 'phone' : ''}">${b.status}</span>
          </div>
        </div>
      </div>`).join('');
  },

  startMMTReminder() {
    setInterval(async () => {
      const stats = await window.hotelAPI.getDashboardStats();
      if (stats.lastMmtCheck) {
        const diff = Math.round((Date.now() - new Date(stats.lastMmtCheck)) / 60000);
        if (diff >= 15) this.toast('⏰ Check MakeMyTrip for new bookings!', 'info');
      }
    }, 15 * 60 * 1000);
  },

  // ─── ANALYTICS ───
  populateAnalyticsDropdowns() {
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const now = new Date();
    const ids = [['revMonth','revYear'],['gaMonth','gaYear'],['raMonth','raYear'],['hkMonth','hkYear']];
    ids.forEach(([mId, yId]) => {
      const mSel = document.getElementById(mId);
      const ySel = document.getElementById(yId);
      if (!mSel || !ySel) return;
      months.forEach((m, i) => { const o = document.createElement('option'); o.value = i+1; o.textContent = m; if (i === now.getMonth()) o.selected = true; mSel.appendChild(o); });
      for (let y = now.getFullYear(); y >= now.getFullYear()-2; y--) { const o = document.createElement('option'); o.value = y; o.textContent = y; ySel.appendChild(o); }
    });
  },

  switchAnalyticsTab(tab) {
    document.querySelectorAll('#analyticsView .tab-btn').forEach((b,i) => {
      const tabs = ['occupancy','revenue','guest','room','housekeeping'];
      b.classList.toggle('active', tabs[i] === tab);
    });
    document.querySelectorAll('.analytics-pane').forEach(p => p.classList.remove('active'));
    document.getElementById(tab + 'Analytics').classList.add('active');
    switch(tab) {
      case 'occupancy': this.loadOccupancyAnalytics(); break;
      case 'revenue': this.loadRevenueAnalytics(); break;
      case 'guest': this.loadGuestAnalytics(); break;
      case 'room': this.loadRoomPerformance(); break;
      case 'housekeeping': this.loadHousekeepingMetrics(); break;
    }
  },

  async loadOccupancyAnalytics() {
    const days = parseInt(document.getElementById('occPeriod').value);
    const data = await window.hotelAPI.getOccupancyAnalytics(days);
    document.getElementById('occupancyData').innerHTML = `
      <div class="analytics-kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Average Occupancy</div><div class="kpi-value">${data.averageOccupancy}%</div></div>
        <div class="kpi-card"><div class="kpi-label">Room Nights Sold</div><div class="kpi-value">${data.totalRoomNightsSold}</div></div>
        <div class="kpi-card"><div class="kpi-label">Period</div><div class="kpi-value">${days}d</div><div class="kpi-sub">Days analyzed</div></div>
      </div>
      <div class="data-table">
        <table><thead><tr><th>Date</th><th>Rooms Occupied</th><th>Occupancy %</th></tr></thead>
        <tbody>${data.dailyData.map(d => `<tr><td>${this.formatDate(d.date)}</td><td>${d.occupied_rooms}</td><td>${Math.round((d.occupied_rooms/10)*100)}%</td></tr>`).join('')}
        ${!data.dailyData.length ? '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>' : ''}
        </tbody></table>
      </div>`;
  },

  async loadRevenueAnalytics() {
    const m = parseInt(document.getElementById('revMonth').value);
    const y = parseInt(document.getElementById('revYear').value);
    const data = await window.hotelAPI.getRevenueAnalytics(m, y);
    document.getElementById('revenueData').innerHTML = `
      <div class="analytics-kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">₹${this.formatMoney(data.totalRevenue)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg per Booking</div><div class="kpi-value">₹${this.formatMoney(data.averagePerBooking)}</div></div>
        <div class="kpi-card"><div class="kpi-label">Top Source</div><div class="kpi-value">${data.sourceData[0]?.booking_source || 'N/A'}</div></div>
      </div>
      <div class="data-table" style="margin-bottom:1rem">
        <table><thead><tr><th>Category</th><th>Revenue</th></tr></thead>
        <tbody>${data.revenueByCategory.map(c => `<tr><td>${c.category}</td><td>₹${this.formatMoney(c.total)}</td></tr>`).join('')}
        ${!data.revenueByCategory.length ? '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>' : ''}
        </tbody></table>
      </div>
      <div class="data-table">
        <table><thead><tr><th>Source</th><th>Bookings</th></tr></thead>
        <tbody>${data.sourceData.map(s => `<tr><td>${this.formatSource(s.booking_source)}</td><td>${s.count}</td></tr>`).join('')}</tbody>
      </table></div>`;
  },

  async loadGuestAnalytics() {
    const m = parseInt(document.getElementById('gaMonth').value);
    const y = parseInt(document.getElementById('gaYear').value);
    const data = await window.hotelAPI.getGuestAnalytics(m, y);
    document.getElementById('guestData').innerHTML = `
      <div class="analytics-kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Total Guests</div><div class="kpi-value">${data.totalGuests}</div></div>
        <div class="kpi-card"><div class="kpi-label">Repeat Guests</div><div class="kpi-value">${data.repeatGuests}</div></div>
        <div class="kpi-card"><div class="kpi-label">New Guests</div><div class="kpi-value">${data.newGuests}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Stay</div><div class="kpi-value">${data.avgStay}</div><div class="kpi-sub">nights</div></div>
      </div>
      <div class="data-table"><table><thead><tr><th>Top Guests</th><th>Visits</th></tr></thead>
      <tbody>${data.topGuests.map(g => `<tr><td>${g.name}</td><td>${g.visits}</td></tr>`).join('')}
      ${!data.topGuests.length ? '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No data</td></tr>' : ''}
      </tbody></table></div>`;
  },

  async loadRoomPerformance() {
    const m = parseInt(document.getElementById('raMonth').value);
    const y = parseInt(document.getElementById('raYear').value);
    const data = await window.hotelAPI.getRoomPerformance(m, y);
    document.getElementById('roomData').innerHTML = `
      <div class="data-table"><table>
        <thead><tr><th>Room</th><th>Bookings</th><th>Revenue</th><th>Avg Stay</th></tr></thead>
        <tbody>${data.map(r => `<tr><td>Room ${r.room_number}</td><td>${r.bookings}</td><td>₹${this.formatMoney(r.revenue)}</td><td>${r.avg_stay ? r.avg_stay.toFixed(1) + ' nights' : '-'}</td></tr>`).join('')}
        ${!data.length ? '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No data</td></tr>' : ''}
        </tbody></table></div>`;
  },

  async loadHousekeepingMetrics() {
    const m = parseInt(document.getElementById('hkMonth').value);
    const y = parseInt(document.getElementById('hkYear').value);
    const data = await window.hotelAPI.getHousekeepingMetrics(m, y);
    document.getElementById('housekeepingData').innerHTML = `
      <div class="analytics-kpi-grid">
        <div class="kpi-card"><div class="kpi-label">Services Done</div><div class="kpi-value">${data.totalServices}</div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Duration</div><div class="kpi-value">${data.avgDuration}</div><div class="kpi-sub">minutes</div></div>
        <div class="kpi-card"><div class="kpi-label">Fastest</div><div class="kpi-value">${data.minDuration}</div><div class="kpi-sub">minutes</div></div>
        <div class="kpi-card"><div class="kpi-label">Slowest</div><div class="kpi-value">${data.maxDuration}</div><div class="kpi-sub">minutes</div></div>
      </div>`;
  },

  // ─── SETTINGS ───
  async createBackup() {
    const result = await window.hotelAPI.createBackup();
    if (result.success) this.toast('Backup created!', 'success');
    else this.toast('Backup failed', 'error');
  },

  async exportData(type) {
    const result = await window.hotelAPI.exportData(type);
    if (!result.success || !result.data.length) { this.toast('No data to export', 'error'); return; }
    const csv = this.toCSV(result.data);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${type}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click(); URL.revokeObjectURL(url);
    this.toast(`${type} exported!`, 'success');
  },

  toCSV(data) {
    if (!data.length) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map(row => headers.map(h => `"${String(row[h]||'').replace(/"/g,'""')}"`).join(','));
    return [headers.join(','), ...rows].join('\n');
  },

  // ─── TABS ───
  switchTab(btn, paneId, viewId) {
    const view = document.getElementById(viewId);
    view.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    view.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    document.getElementById(paneId).classList.add('active');
    // Lazy load content
    if (paneId === 'upcomingBookings') this.loadUpcomingBookings();
    if (paneId === 'bookingCalendar') this.loadBookingCalendar();
    if (paneId === 'todayArrivals') this.loadTodaysArrivals();
    if (paneId === 'blockedList') this.loadBlockedRooms();
    if (paneId === 'mmtBookings') this.loadMMTBookingsList();
    if (paneId === 'invOverview') this.loadInventoryOverview();
    if (paneId === 'invManage') this.loadInventoryItems();
    if (paneId === 'invHistory') this.loadInventoryHistory();
    if (paneId === 'invReorder') this.loadReorderList();
  },

  // ─── UTILS ───
  formatDate(dt) {
    if (!dt) return '-';
    return new Date(dt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' });
  },

  formatMoney(n) {
    return Math.round(n || 0).toLocaleString('en-IN');
  },

  formatSource(source) {
    const map = { 'walk-in':'🚶 Walk-in', 'phone':'📞 Phone', 'MakeMyTrip':'🌐 MMT',
      'Booking.com':'🌐 Booking.com', 'Goibibo':'🌐 Goibibo', 'Airbnb':'🏠 Airbnb' };
    return map[source] || source || 'Walk-in';
  },

  getCategoryIcon(cat) {
    const icons = { Toiletries:'🧴', Linen:'🛏️', Minibar:'🥤', Cleaning:'🧹' };
    return icons[cat] || '📦';
  },

  timeAgo(dt) {
    const mins = Math.round((Date.now() - new Date(dt)) / 60000);
    if (mins < 60) return `${mins} min ago`;
    return `${Math.round(mins/60)} hr ago`;
  },

  toast(msg, type = 'info') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = `toast ${type} show`;
    setTimeout(() => t.classList.remove('show'), 3500);
  }
};

document.addEventListener('DOMContentLoaded', () => app.init());
