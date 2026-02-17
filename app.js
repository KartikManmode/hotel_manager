// ═══════════════════════════════════════════════════════════════════
// LOTUS LAKE HOTEL MANAGER v2.1 — PREMIUM EDITION
// ═══════════════════════════════════════════════════════════════════

const app = {
  
  // ─── INITIALIZATION ───
  async init() {
    console.log('🏨 LOTUS LAKE Hotel Manager v2.1 initializing...');
    
    try {
      // Set up date/time display
      this.setDateTime();
      setInterval(() => this.setDateTime(), 1000);
      
      // Set up navigation
      this.setupNavigation();
      console.log('✅ Navigation setup complete');
      
      // Set up all forms
      this.setupForms();
      console.log('✅ Forms setup complete');
      
      // Populate dropdowns
      this.populateAnalyticsDropdowns();
      
      // Load dashboard
      console.log('📊 Loading dashboard...');
      await this.refreshDashboard();
      console.log('✅ Dashboard loaded');
      
      // Load right panel
      await this.loadRightPanel();
      
      // Start background tasks
      this.startMMTReminder();
      setInterval(() => this.loadRightPanel(), 60000);
      
      console.log('✅ Application ready!');
    } catch (error) {
      console.error('❌ Initialization error:', error);
      this.toast('Error initializing app. Check console.', 'error');
    }
  },

  setDateTime() {
    const now = new Date();
    const dateEl = document.getElementById('navDate');
    const timeEl = document.getElementById('navTime');
    if (dateEl) dateEl.textContent = now.toLocaleDateString('en-IN', { weekday:'short', day:'numeric', month:'short', year:'numeric' });
    if (timeEl) timeEl.textContent = now.toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit' });
  },

  // ─── NAVIGATION ───
  setupNavigation() {
    document.querySelectorAll('.menu-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const view = btn.dataset.view;
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        const viewEl = document.getElementById(view + 'View');
        if (viewEl) {
          viewEl.classList.add('active');
          this.onViewChange(view);
        }
      });
    });
  },

  async onViewChange(view) {
    console.log(`📄 Switching to view: ${view}`);
    try {
      switch(view) {
        case 'dashboard': await this.refreshDashboard(); break;
        case 'bookings': 
          await this.loadUpcomingBookings(); 
          await this.loadAvailableRoomsForBooking(); 
          break;
        case 'checkin': 
          await this.loadTodaysArrivals(); 
          await this.loadAvailableRoomsForWalkin(); 
          break;
        case 'checkout': await this.loadOccupiedRoomsForCheckout(); break;
        case 'charges': await this.loadOccupiedRoomsForCharges(); break;
        case 'service': await this.loadServiceQueue(); break;
        case 'inventory': 
          await this.loadInventoryOverview(); 
          await this.loadInventoryItems(); 
          break;
        case 'block': 
          await this.loadAvailableRoomsForBlock(); 
          await this.loadBlockedRooms(); 
          break;
        case 'guests': await this.loadGuests(); break;
        case 'analytics': await this.loadOccupancyAnalytics(); break;
        case 'mmt': await this.loadMMTView(); break;
      }
    } catch (error) {
      console.error(`❌ Error loading view ${view}:`, error);
      this.toast(`Error loading ${view}`, 'error');
    }
  },

  // ─── DASHBOARD ───
  async refreshDashboard() {
    try {
      console.log('🔄 Refreshing dashboard...');
      
      const [stats, rooms] = await Promise.all([
        window.hotelAPI.getDashboardStats(),
        window.hotelAPI.getAllRooms()
      ]);
      
      console.log('📊 Dashboard stats:', stats);
      console.log('🏨 Rooms data:', rooms);
      
      // Update nav stats
      this.updateElement('statOccupied', stats.occupied);
      this.updateElement('statReserved', stats.reserved);
      this.updateElement('statAvailable', stats.available);
      this.updateElement('statArrivals', stats.arrivals);
      this.updateElement('statDepartures', stats.departures);
      this.updateElement('statService', stats.needsService + stats.underCleaning);
      this.updateElement('statLowStock', stats.lowStock);
      
      // Low stock badge
      const badge = document.getElementById('lowStockBadge');
      if (badge) {
        if (stats.lowStock > 0) {
          badge.style.display = 'flex';
          badge.textContent = stats.lowStock;
        } else {
          badge.style.display = 'none';
        }
      }
      
      // Render room grid
      if (!rooms || rooms.length === 0) {
        console.warn('⚠️ No rooms found in database');
        const grid = document.getElementById('roomGrid');
        if (grid) grid.innerHTML = '<div class="empty-state"><p>⚠️ No rooms found. Database may not be initialized.</p></div>';
        return;
      }
      
      await this.renderRoomGrid(rooms);
      console.log('✅ Dashboard refresh complete');
      
    } catch (error) {
      console.error('❌ Dashboard refresh error:', error);
      this.toast('Error loading dashboard', 'error');
    }
  },

  async renderRoomGrid(rooms) {
    const grid = document.getElementById('roomGrid');
    if (!grid) return;
    
    try {
      console.log('🎨 Rendering room grid...');
      const details = await Promise.all(rooms.map(r => window.hotelAPI.getRoomDetails(r.room_number)));
      
      const statusLabels = {
        available: 'Available',
        reserved: 'Reserved',
        occupied: 'Occupied',
        needs_service: 'Needs Service',
        under_cleaning: 'Cleaning',
        blocked: 'Blocked'
      };
      
      const statusIcons = {
        available: '✅',
        reserved: '🟡',
        occupied: '🔴',
        needs_service: '🧹',
        under_cleaning: '🔧',
        blocked: '🚫'
      };
      
      grid.innerHTML = details.map(room => {
        if (!room) return '';
        
        let guestHtml = '';
        let sourceBadge = '';
        
        if (room.booking) {
          guestHtml = `<div class="room-guest-name">${this.escapeHtml(room.booking.guest_name)}</div>`;
          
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
      
      console.log('✅ Room grid rendered');
    } catch (error) {
      console.error('❌ Room grid render error:', error);
      grid.innerHTML = '<div class="empty-state"><p>Error rendering rooms</p></div>';
    }
  },

  // ─── FORMS SETUP ───
  setupForms() {
    console.log('📝 Setting up forms...');
    
    // Set default dates
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 16);
    const tmrw = new Date(now);
    tmrw.setDate(tmrw.getDate() + 1);
    const tmrwStr = tmrw.toISOString().split('T')[0];
    
    // Set defaults
    this.setValueIfExists('bkCheckin', todayStr);
    this.setValueIfExists('bkCheckout', tmrwStr);
    this.setValueIfExists('wiCheckin', todayStr);
    this.setValueIfExists('wiCheckout', tmrwStr);
    this.setValueIfExists('coDatetime', todayStr);
    this.setValueIfExists('mmtCheckin', todayStr);
    this.setValueIfExists('mmtCheckout', tmrwStr);
    
    // Booking form date change listeners
    const bkCheckin = document.getElementById('bkCheckin');
    const bkCheckout = document.getElementById('bkCheckout');
    if (bkCheckin) bkCheckin.addEventListener('change', () => this.loadAvailableRoomsForBooking());
    if (bkCheckout) bkCheckout.addEventListener('change', () => this.loadAvailableRoomsForBooking());
    
    // BOOKING FORM
    const bookingForm = document.getElementById('bookingForm');
    if (bookingForm) {
      bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submitting booking form...');
        
        try {
          const data = {
            roomNumber: parseInt(document.getElementById('bkRoom').value),
            guestName: document.getElementById('bkGuestName').value,
            contact: document.getElementById('bkContact').value,
            email: document.getElementById('bkEmail').value || '',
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
          
          console.log('📤 Booking data:', data);
          
          if (!data.roomNumber || isNaN(data.roomNumber)) {
            this.toast('Please select a room', 'error');
            return;
          }
          
          if (!data.guestName || !data.contact) {
            this.toast('Please enter guest name and contact', 'error');
            return;
          }
          
          const result = await window.hotelAPI.createReservation(data);
          console.log('📥 Booking result:', result);
          
          if (result.success) {
            this.toast('✅ Reservation created successfully!', 'success');
            bookingForm.reset();
            this.setValueIfExists('bkCheckin', todayStr);
            this.setValueIfExists('bkCheckout', tmrwStr);
            await this.refreshDashboard();
            await this.loadUpcomingBookings();
          } else {
            this.toast(result.error || 'Error creating reservation', 'error');
          }
        } catch (error) {
          console.error('❌ Booking submission error:', error);
          this.toast('Error creating reservation', 'error');
        }
      });
    }
    
    // WALK-IN FORM
    const walkinForm = document.getElementById('walkinForm');
    if (walkinForm) {
      walkinForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submitting walk-in form...');
        
        try {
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
            this.toast('✅ Walk-in check-in successful!', 'success');
            walkinForm.reset();
            this.setValueIfExists('wiCheckin', todayStr);
            this.setValueIfExists('wiCheckout', tmrwStr);
            await this.refreshDashboard();
          } else {
            this.toast(result.error || 'Error', 'error');
          }
        } catch (error) {
          console.error('❌ Walk-in error:', error);
          this.toast('Error with walk-in check-in', 'error');
        }
      });
    }
    
    // CHECKOUT FORM
    const checkoutForm = document.getElementById('checkoutForm');
    if (checkoutForm) {
      checkoutForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submitting checkout form...');
        
        try {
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
            this.toast('✅ Check-out complete!', 'success');
            document.getElementById('coDetails').style.display = 'none';
            document.getElementById('coRoomSelect').value = '';
            await this.refreshDashboard();
          } else {
            this.toast(result.error || 'Error', 'error');
          }
        } catch (error) {
          console.error('❌ Checkout error:', error);
          this.toast('Error with checkout', 'error');
        }
      });
    }
    
    // CHARGES FORM
    const chargesForm = document.getElementById('chargesForm');
    if (chargesForm) {
      chargesForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        console.log('📝 Submitting charges form...');
        
        try {
          const roomNumber = parseInt(document.getElementById('chRoom').value);
          const room = await window.hotelAPI.getRoomDetails(roomNumber);
          
          if (!room?.booking) {
            this.toast('No active booking for this room', 'error');
            return;
          }
          
          const data = {
            bookingId: room.booking.id,
            category: document.getElementById('chCategory').value,
            amount: parseFloat(document.getElementById('chAmount').value),
            description: document.getElementById('chDesc').value,
            datetime: new Date().toISOString()
          };
          
          if (!data.amount || data.amount <= 0) {
            this.toast('Please enter a valid amount', 'error');
            return;
          }
          
          const result = await window.hotelAPI.addCharge(data);
          
          if (result.success) {
            this.toast('✅ Charge added successfully!', 'success');
            document.getElementById('chAmount').value = '';
            document.getElementById('chDesc').value = '';
          } else {
            this.toast('Error adding charge', 'error');
          }
        } catch (error) {
          console.error('❌ Charges error:', error);
          this.toast('Error adding charge', 'error');
        }
      });
    }
    
    // BLOCK FORM
    const blockForm = document.getElementById('blockForm');
    if (blockForm) {
      blockForm.addEventListener('submit', async (e) => {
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
          this.toast('✅ Room blocked!', 'success');
          blockForm.reset();
          await this.refreshDashboard();
          await this.loadBlockedRooms();
        } else {
          this.toast(result.error || 'Error', 'error');
        }
      });
    }
    
    // MMT FORM
    const mmtForm = document.getElementById('mmtForm');
    if (mmtForm) {
      mmtForm.addEventListener('submit', async (e) => {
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
          this.toast('✅ MMT booking imported!', 'success');
          mmtForm.reset();
          this.setValueIfExists('mmtCheckin', todayStr);
          this.setValueIfExists('mmtCheckout', tmrwStr);
          await this.refreshDashboard();
          await this.loadMMTBookingsList();
        } else {
          this.toast(result.error || 'Error importing', 'error');
        }
      });
    }
    
    // ADD INVENTORY ITEM FORM
    const addItemForm = document.getElementById('addItemForm');
    if (addItemForm) {
      addItemForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const data = {
          name: document.getElementById('newItemName').value,
          category: document.getElementById('newItemCategory').value,
          unit: document.getElementById('newItemUnit').value,
          minimumStock: parseInt(document.getElementById('newItemMin').value)
        };
        
        const result = await window.hotelAPI.addInventoryItem(data);
        
        if (result.success) {
          this.toast('✅ Item added to inventory!', 'success');
          addItemForm.reset();
          await this.loadInventoryOverview();
          await this.loadInventoryItems();
        } else {
          this.toast(result.error || 'Error', 'error');
        }
      });
    }
    
    // Guest search
    const guestSearch = document.getElementById('guestSearch');
    if (guestSearch) {
      guestSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') this.searchGuests();
      });
    }
    
    console.log('✅ All forms setup complete');
  },

  // ─── BOOKINGS ───
  async loadAvailableRoomsForBooking() {
    const ci = document.getElementById('bkCheckin')?.value;
    const co = document.getElementById('bkCheckout')?.value;
    const sel = document.getElementById('bkRoom');
    
    if (!ci || !co || !sel) return;
    
    try {
      const rooms = await window.hotelAPI.getAvailableRoomsForDates(ci.split('T')[0], co);
      
      if (rooms.length > 0) {
        sel.innerHTML = `<option value="">Select room...</option>` +
          rooms.map(r => `<option value="${r.room_number}">Room ${r.room_number} (₹${r.base_rate}/night)</option>`).join('');
      } else {
        sel.innerHTML = `<option value="">No rooms available for these dates</option>`;
      }
    } catch (error) {
      console.error('Error loading available rooms:', error);
      sel.innerHTML = `<option value="">Error loading rooms</option>`;
    }
  },

  async loadAvailableRoomsForWalkin() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const available = rooms.filter(r => r.status === 'available');
      const sel = document.getElementById('wiRoom');
      
      if (!sel) return;
      
      if (available.length > 0) {
        sel.innerHTML = available.map(r => 
          `<option value="${r.room_number}">Room ${r.room_number} (₹${r.base_rate}/night)</option>`
        ).join('');
      } else {
        sel.innerHTML = `<option value="">No rooms available</option>`;
      }
    } catch (error) {
      console.error('Error loading walk-in rooms:', error);
    }
  },

  async loadTodaysArrivals() {
    try {
      const arrivals = await window.hotelAPI.getTodaysArrivals();
      const el = document.getElementById('arrivalsList');
      
      if (!el) return;
      
      if (!arrivals.length) {
        el.innerHTML = `<div class="empty-state"><span class="empty-icon">📭</span><p>No arrivals expected today</p></div>`;
        return;
      }
      
      el.innerHTML = arrivals.map(b => `
        <div class="arrival-card ${b.booking_source === 'MakeMyTrip' ? 'mmt' : ''}">
          <div class="arrival-room">${b.room_number}</div>
          <div class="arrival-info">
            <div class="arrival-name">${this.escapeHtml(b.guest_name)}</div>
            <div class="arrival-meta">
              <span>📞 ${this.escapeHtml(b.contact)}</span>
              <span>📅 ${this.formatDate(b.checkin_datetime)}</span>
              <span>${this.formatSource(b.booking_source)}</span>
              ${b.email ? `<span>✉️ ${this.escapeHtml(b.email)}</span>` : ''}
            </div>
          </div>
          <div class="arrival-actions">
            <button class="btn-success" onclick="app.checkinFromReservation(${b.id},${b.room_number})">✅ Check In</button>
            <button class="btn-danger btn-sm" onclick="app.cancelReservation(${b.id})">✕ Cancel</button>
          </div>
        </div>`).join('');
    } catch (error) {
      console.error('Error loading arrivals:', error);
    }
  },

  async checkinFromReservation(bookingId, roomNumber) {
    if (!confirm(`Check in guest for Room ${roomNumber}?`)) return;
    
    try {
      const result = await window.hotelAPI.checkinFromReservation(bookingId);
      
      if (result.success) {
        this.toast(`✅ Room ${roomNumber} checked in!`, 'success');
        await this.refreshDashboard();
        await this.loadTodaysArrivals();
      } else {
        this.toast(result.error || 'Error', 'error');
      }
    } catch (error) {
      console.error('Check-in error:', error);
      this.toast('Error during check-in', 'error');
    }
  },

  async cancelReservation(bookingId) {
    if (!confirm('Cancel this reservation?')) return;
    
    try {
      const result = await window.hotelAPI.cancelReservation(bookingId);
      
      if (result.success) {
        this.toast('Reservation cancelled', 'info');
        await this.refreshDashboard();
        await this.loadTodaysArrivals();
        await this.loadUpcomingBookings();
      } else {
        this.toast(result.error || 'Error', 'error');
      }
    } catch (error) {
      console.error('Cancel error:', error);
      this.toast('Error cancelling reservation', 'error');
    }
  },

  async loadUpcomingBookings() {
    try {
      const bookings = await window.hotelAPI.getUpcomingReservations(90);
      const el = document.getElementById('upcomingList');
      
      if (!el) return;
      
      if (!bookings.length) {
        el.innerHTML = `<div class="empty-state"><span class="empty-icon">📅</span><p>No upcoming reservations in the next 90 days</p></div>`;
        return;
      }
      
      el.innerHTML = bookings.map(b => `
        <div class="booking-row">
          <div class="booking-room-badge">${b.room_number}</div>
          <div class="booking-info">
            <div class="booking-guest">${this.escapeHtml(b.guest_name)}
              <span class="source-tag ${b.booking_source === 'MakeMyTrip' ? 'mmt' : b.booking_source === 'walk-in' ? 'walkin' : 'phone'}">
                ${this.formatSource(b.booking_source)}
              </span>
            </div>
            <div class="booking-dates">
              <span>📞 ${this.escapeHtml(b.contact)}</span>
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
    } catch (error) {
      console.error('Error loading bookings:', error);
    }
  },

  // ─── CALENDAR ───
  calendarOffset: 0,
  
  async loadBookingCalendar() {
    try {
      const now = new Date();
      now.setDate(now.getDate() + this.calendarOffset * 14);
      const startDate = new Date(now);
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() + 14);

      const days = [];
      for (let d = new Date(startDate); d < endDate; d.setDate(d.getDate() + 1)) {
        days.push(new Date(d));
      }

      const s = startDate.toISOString().split('T')[0];
      const e = endDate.toISOString().split('T')[0];
      const bookings = await window.hotelAPI.getCalendarData(s, e);
      const rooms = [101, 102, 103, 104, 105, 106, 107, 108, 109, 110];
      const today = new Date().toISOString().split('T')[0];

      const monthLabel = startDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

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
                return `<div class="cal-header-cell ${ds === today ? 'cal-today' : ''}">${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>`;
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
          html += `<div class="cal-cell ${ds === today ? 'cal-today' : ''}">
            ${booking ? `<div class="cal-booking ${booking.status}">${this.escapeHtml(booking.guest_name.split(' ')[0])}</div>` : ''}
          </div>`;
        });
        html += `</div>`;
      });

      html += `</div></div>`;
      
      const container = document.getElementById('calendarContainer');
      if (container) container.innerHTML = html;
    } catch (error) {
      console.error('Calendar error:', error);
    }
  },

  // ─── CHECKOUT ───
  async loadOccupiedRoomsForCheckout() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const occupied = rooms.filter(r => r.status === 'occupied');
      const sel = document.getElementById('coRoomSelect');
      
      if (!sel) return;
      
      sel.innerHTML = `<option value="">Select occupied room...</option>` +
        occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
    } catch (error) {
      console.error('Error loading occupied rooms:', error);
    }
  },

  async loadCheckoutDetails() {
    const roomNum = document.getElementById('coRoomSelect')?.value;
    const detailsEl = document.getElementById('coDetails');
    
    if (!roomNum || !detailsEl) {
      if (detailsEl) detailsEl.style.display = 'none';
      return;
    }
    
    try {
      const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
      
      if (!room?.booking) {
        detailsEl.style.display = 'none';
        return;
      }
      
      const b = room.booking;
      
      document.getElementById('coBookingId').value = b.id;
      document.getElementById('coRoomNumber').value = roomNum;
      
      const guestInfoEl = document.getElementById('coGuestInfo');
      if (guestInfoEl) {
        guestInfoEl.innerHTML = `
          <h3>👤 ${this.escapeHtml(b.guest_name)}</h3>
          <div style="display:flex;gap:2rem;margin-top:0.5rem;font-size:0.875rem;color:var(--text-muted)">
            <span>📞 ${this.escapeHtml(b.contact)}</span>
            <span>📅 Checked in: ${this.formatDate(b.checkin_datetime)}</span>
            <span>🏨 Room ${roomNum}</span>
            <span>👥 ${b.number_of_guests} guest(s)</span>
          </div>`;
      }
      
      const charges = b.charges || [];
      const total = b.totalCharges || 0;
      
      const billingEl = document.getElementById('coBilling');
      if (billingEl) {
        billingEl.innerHTML = `
          <h3>💰 Bill Summary</h3>
          <table class="billing-table">
            <thead><tr><th>Category</th><th>Description</th><th>Amount</th></tr></thead>
            <tbody>${charges.map(c => `
              <tr>
                <td>${this.escapeHtml(c.category)}</td>
                <td>${this.escapeHtml(c.description || '-')}</td>
                <td>₹${this.formatMoney(c.amount)}</td>
              </tr>`).join('')}
            </tbody>
          </table>
          <div class="billing-total">Total: ₹${this.formatMoney(total)}</div>`;
      }
      
      detailsEl.style.display = 'block';
    } catch (error) {
      console.error('Checkout details error:', error);
    }
  },

  // ─── CHARGES ───
  async loadOccupiedRoomsForCharges() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const occupied = rooms.filter(r => r.status === 'occupied');
      const sel = document.getElementById('chRoom');
      
      if (!sel) return;
      
      sel.innerHTML = `<option value="">Select room...</option>` +
        occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
    } catch (error) {
      console.error('Error loading rooms for charges:', error);
    }
  },

  async loadGuestForCharges() {
    const roomNum = document.getElementById('chRoom')?.value;
    const el = document.getElementById('chGuestInfo');
    
    if (!roomNum || !el) {
      if (el) el.style.display = 'none';
      return;
    }
    
    try {
      const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
      
      if (room?.booking) {
        el.innerHTML = `👤 ${this.escapeHtml(room.booking.guest_name)} · 📞 ${this.escapeHtml(room.booking.contact)}`;
        el.style.display = 'block';
      } else {
        el.style.display = 'none';
      }
    } catch (error) {
      console.error('Error loading guest for charges:', error);
    }
  },

  // ─── SERVICE ───
  async loadServiceQueue() {
    try {
      const queue = await window.hotelAPI.getServiceQueue();
      const el = document.getElementById('serviceQueue');
      
      if (!el) return;
      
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
    } catch (error) {
      console.error('Service queue error:', error);
    }
  },

  async startService(roomNumber) {
    try {
      const result = await window.hotelAPI.startRoomService(roomNumber);
      
      if (result.success) {
        this.toast(`Room ${roomNumber} cleaning started!`, 'info');
        await this.loadServiceQueue();
        await this.refreshDashboard();
      }
    } catch (error) {
      console.error('Start service error:', error);
    }
  },

  async completeService(roomNumber) {
    try {
      const result = await window.hotelAPI.completeRoomService(roomNumber);
      
      if (result.success) {
        this.toast(`Room ${roomNumber} is ready!`, 'success');
        await this.loadServiceQueue();
        await this.refreshDashboard();
      }
    } catch (error) {
      console.error('Complete service error:', error);
    }
  },

  // ─── INVENTORY ───
  async loadInventoryOverview() {
    try {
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
              const level = item.current_stock <= item.minimum_stock 
                ? (item.current_stock <= item.minimum_stock * 0.5 ? 'critical' : 'low') 
                : 'ok';
              
              return `
                <div class="inv-item-card ${level}">
                  <div class="inv-item-name">${this.escapeHtml(item.name)}</div>
                  <div class="inv-stock-row">
                    <span class="inv-stock-num ${level}">${item.current_stock}</span>
                    <span class="inv-unit">${this.escapeHtml(item.unit)}</span>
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

      const el = document.getElementById('inventoryOverview');
      if (el) el.innerHTML = html;
    } catch (error) {
      console.error('Inventory overview error:', error);
    }
  },

  async loadInventoryItems() {
    try {
      const items = await window.hotelAPI.getAllInventory();
      const catFilter = document.getElementById('invCatFilter')?.value || 'all';
      const filtered = catFilter === 'all' ? items : items.filter(i => i.category === catFilter);
      
      const sel = document.getElementById('invItem');
      if (sel) {
        sel.innerHTML = filtered.map(i => 
          `<option value="${i.id}">${this.escapeHtml(i.name)} (${this.escapeHtml(i.category)}) — ${i.current_stock} ${this.escapeHtml(i.unit)}</option>`
        ).join('');
      }

      const histSel = document.getElementById('invHistoryFilter');
      if (histSel) {
        histSel.innerHTML = `<option value="">All Items</option>` +
          items.map(i => `<option value="${i.id}">${this.escapeHtml(i.name)}</option>`).join('');
      }
    } catch (error) {
      console.error('Load inventory items error:', error);
    }
  },

  filterInventoryItems() {
    this.loadInventoryItems();
  },

  async handleStockChange() {
    try {
      const itemId = parseInt(document.getElementById('invItem').value);
      const action = document.getElementById('invAction').value;
      const qty = parseInt(document.getElementById('invQty').value);
      const notes = document.getElementById('invNotes').value;
      
      if (!itemId || !qty || qty < 1) {
        this.toast('Please select item and quantity', 'error');
        return;
      }
      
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
      } else {
        this.toast(result.error || 'Error', 'error');
      }
    } catch (error) {
      console.error('Stock change error:', error);
      this.toast('Error updating stock', 'error');
    }
  },

  async loadInventoryHistory() {
    try {
      const itemId = document.getElementById('invHistoryFilter')?.value || '';
      const txns = await window.hotelAPI.getInventoryTransactions(itemId ? parseInt(itemId) : null, 50);
      const el = document.getElementById('inventoryHistory');
      
      if (!el) return;
      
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
                <td>${this.escapeHtml(t.item_name)}</td>
                <td><span class="${t.action === 'add' ? 'tx-add' : 'tx-deduct'}">${t.action === 'add' ? '➕ Add' : '➖ Deduct'}</span></td>
                <td class="${t.action === 'add' ? 'tx-add' : 'tx-deduct'}">${t.action === 'add' ? '+' : '-'}${t.quantity} ${this.escapeHtml(t.unit)}</td>
                <td>${t.balance} ${this.escapeHtml(t.unit)}</td>
                <td style="color:var(--text-muted)">${this.escapeHtml(t.notes || '-')}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (error) {
      console.error('Inventory history error:', error);
    }
  },

  async loadReorderList() {
    try {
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
                <div class="reorder-name">${this.escapeHtml(item.name)} <span style="font-size:0.75rem;color:var(--text-muted)">${this.escapeHtml(item.category)}</span></div>
                <div class="reorder-stats">
                  <span>Current: <strong>${item.current_stock} ${this.escapeHtml(item.unit)}</strong></span>
                  <span>Minimum: <strong>${item.minimum_stock} ${this.escapeHtml(item.unit)}</strong></span>
                </div>
              </div>
              <div class="reorder-need">Order ${needed}+ ${this.escapeHtml(item.unit)}</div>
            </div>`;
        }).join('')}`;
    } catch (error) {
      console.error('Reorder list error:', error);
    }
  },

  // ─── BLOCK ROOMS ───
  async loadAvailableRoomsForBlock() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const available = rooms.filter(r => r.status === 'available');
      const sel = document.getElementById('blRoom');
      
      if (!sel) return;
      
      if (available.length) {
        sel.innerHTML = available.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
      } else {
        sel.innerHTML = `<option value="">No available rooms</option>`;
      }
    } catch (error) {
      console.error('Load block rooms error:', error);
    }
  },

  async loadBlockedRooms() {
    try {
      const blocked = await window.hotelAPI.getBlockedRooms();
      const el = document.getElementById('blockedRoomsList');
      
      if (!el) return;
      
      if (!blocked.length) {
        el.innerHTML = `<div class="empty-state"><span class="empty-icon">🔓</span><p>No rooms currently blocked</p></div>`;
        return;
      }
      
      el.innerHTML = blocked.map(b => `
        <div class="booking-row">
          <div class="booking-room-badge" style="background:var(--red-light);color:var(--red)">${b.room_number}</div>
          <div class="booking-info">
            <div class="booking-guest">${this.escapeHtml(b.reason)}</div>
            <div class="booking-dates">
              <span>📅 ${this.formatDate(b.block_start_date)} → ${this.formatDate(b.block_end_date)}</span>
              ${b.notes ? `<span>📝 ${this.escapeHtml(b.notes)}</span>` : ''}
            </div>
          </div>
          <button class="btn-secondary btn-sm" onclick="app.unblockRoom(${b.room_number})">🔓 Unblock</button>
        </div>`).join('');
    } catch (error) {
      console.error('Blocked rooms error:', error);
    }
  },

  async unblockRoom(roomNumber) {
    if (!confirm(`Unblock room ${roomNumber}?`)) return;
    
    try {
      const result = await window.hotelAPI.unblockRoom(roomNumber);
      
      if (result.success) {
        this.toast(`Room ${roomNumber} unblocked!`, 'success');
        await this.refreshDashboard();
        await this.loadBlockedRooms();
      }
    } catch (error) {
      console.error('Unblock error:', error);
    }
  },

  // ─── GUESTS ───
  async loadGuests() {
    try {
      const guests = await window.hotelAPI.getAllGuests();
      this.renderGuests(guests);
    } catch (error) {
      console.error('Load guests error:', error);
    }
  },

  async searchGuests() {
    try {
      const term = document.getElementById('guestSearch')?.value.trim() || '';
      const guests = term 
        ? await window.hotelAPI.searchGuests(term) 
        : await window.hotelAPI.getAllGuests();
      this.renderGuests(guests);
    } catch (error) {
      console.error('Search guests error:', error);
    }
  },

  renderGuests(guests) {
    const el = document.getElementById('guestsList');
    if (!el) return;
    
    if (!guests.length) {
      el.innerHTML = `<div class="empty-state"><span class="empty-icon">👥</span><p>No guests found</p></div>`;
      return;
    }
    
    el.innerHTML = guests.map(g => `
      <div class="guest-row">
        <div class="guest-avatar">${this.escapeHtml(g.name.charAt(0).toUpperCase())}</div>
        <div style="flex:1">
          <div class="guest-name-text">${this.escapeHtml(g.name)} ${g.total_visits > 1 ? `<span style="font-size:0.7rem;background:var(--purple-light);color:var(--purple);padding:2px 6px;border-radius:20px;font-weight:700">⭐ Repeat</span>` : ''}</div>
          <div class="guest-meta">
            <span>📞 ${this.escapeHtml(g.contact)}</span>
            ${g.email ? `<span>✉️ ${this.escapeHtml(g.email)}</span>` : ''}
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
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const available = rooms.filter(r => r.status === 'available');
      const sel = document.getElementById('mmtRoom');
      
      if (!sel) return;
      
      if (available.length) {
        sel.innerHTML = available.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
      } else {
        sel.innerHTML = `<option value="">No available rooms</option>`;
      }
    } catch (error) {
      console.error('MMT rooms error:', error);
    }
  },

  async loadMMTLastCheck() {
    try {
      const stats = await window.hotelAPI.getDashboardStats();
      const el = document.getElementById('mmtLastCheck');
      
      if (!el) return;
      
      if (stats.lastMmtCheck) {
        const diff = Math.round((Date.now() - new Date(stats.lastMmtCheck)) / 60000);
        el.innerHTML = `⏰ Last checked: <strong>${diff < 1 ? 'Just now' : diff + ' min ago'}</strong> — Remember to check MMT every 15 minutes!`;
        el.className = diff > 15 ? 'info-banner warning' : 'info-banner success';
      }
    } catch (error) {
      console.error('MMT check error:', error);
    }
  },

  async checkMMTNow() {
    try {
      await window.hotelAPI.updateMMTSyncLog();
      this.toast('Marked as checked!', 'success');
      await this.loadMMTLastCheck();
    } catch (error) {
      console.error('MMT sync error:', error);
    }
  },

  async loadMMTBookingsList() {
    try {
      const bookings = await window.hotelAPI.getMMTBookings();
      const el = document.getElementById('mmtBookingsList');
      
      if (!el) return;
      
      if (!bookings.length) {
        el.innerHTML = `<div class="empty-state"><span class="empty-icon">📭</span><p>No MMT bookings imported yet</p></div>`;
        return;
      }
      
      el.innerHTML = bookings.map(b => `
        <div class="booking-row">
          <div class="booking-room-badge" style="background:#fff1eb;color:#ff6b35">${b.room_number}</div>
          <div class="booking-info">
            <div class="booking-guest">${this.escapeHtml(b.guest_name)} <span class="source-tag mmt">MMT ${b.mmt_booking_id ? '· ' + this.escapeHtml(b.mmt_booking_id) : ''}</span></div>
            <div class="booking-dates">
              <span>📞 ${this.escapeHtml(b.contact)}</span>
              <span>📅 ${this.formatDate(b.checkin_datetime)} → ${this.formatDate(b.expected_checkout_date)}</span>
              <span class="source-tag ${b.status === 'active' ? 'walkin' : b.status === 'reserved' ? 'phone' : ''}">${this.escapeHtml(b.status)}</span>
            </div>
          </div>
        </div>`).join('');
    } catch (error) {
      console.error('MMT bookings error:', error);
    }
  },

  startMMTReminder() {
    setInterval(async () => {
      try {
        const stats = await window.hotelAPI.getDashboardStats();
        if (stats.lastMmtCheck) {
          const diff = Math.round((Date.now() - new Date(stats.lastMmtCheck)) / 60000);
          if (diff >= 15) this.toast('⏰ Check MakeMyTrip for new bookings!', 'info');
        }
      } catch (error) {
        console.error('MMT reminder error:', error);
      }
    }, 15 * 60 * 1000);
  },

  // ─── ANALYTICS ───
  populateAnalyticsDropdowns() {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const now = new Date();
    const ids = [['revMonth', 'revYear'], ['gaMonth', 'gaYear'], ['raMonth', 'raYear'], ['hkMonth', 'hkYear']];
    
    ids.forEach(([mId, yId]) => {
      const mSel = document.getElementById(mId);
      const ySel = document.getElementById(yId);
      
      if (!mSel || !ySel) return;
      
      months.forEach((m, i) => {
        const o = document.createElement('option');
        o.value = i + 1;
        o.textContent = m;
        if (i === now.getMonth()) o.selected = true;
        mSel.appendChild(o);
      });
      
      for (let y = now.getFullYear(); y >= now.getFullYear() - 2; y--) {
        const o = document.createElement('option');
        o.value = y;
        o.textContent = y;
        ySel.appendChild(o);
      }
    });
  },

  switchAnalyticsTab(tab) {
    document.querySelectorAll('#analyticsView .tab-btn').forEach((b, i) => {
      const tabs = ['occupancy', 'revenue', 'guest', 'room', 'housekeeping'];
      b.classList.toggle('active', tabs[i] === tab);
    });
    
    document.querySelectorAll('.analytics-pane').forEach(p => p.classList.remove('active'));
    const pane = document.getElementById(tab + 'Analytics');
    if (pane) pane.classList.add('active');
    
    switch (tab) {
      case 'occupancy': this.loadOccupancyAnalytics(); break;
      case 'revenue': this.loadRevenueAnalytics(); break;
      case 'guest': this.loadGuestAnalytics(); break;
      case 'room': this.loadRoomPerformance(); break;
      case 'housekeeping': this.loadHousekeepingMetrics(); break;
    }
  },

  async loadOccupancyAnalytics() {
    try {
      const days = parseInt(document.getElementById('occPeriod')?.value || 30);
      const data = await window.hotelAPI.getOccupancyAnalytics(days);
      const el = document.getElementById('occupancyData');
      
      if (!el) return;
      
      el.innerHTML = `
        <div class="analytics-kpi-grid">
          <div class="kpi-card"><div class="kpi-label">Average Occupancy</div><div class="kpi-value">${data.averageOccupancy}%</div></div>
          <div class="kpi-card"><div class="kpi-label">Room Nights Sold</div><div class="kpi-value">${data.totalRoomNightsSold}</div></div>
          <div class="kpi-card"><div class="kpi-label">Period</div><div class="kpi-value">${days}d</div><div class="kpi-sub">Days analyzed</div></div>
        </div>
        <div class="data-table">
          <table>
            <thead><tr><th>Date</th><th>Rooms Occupied</th><th>Occupancy %</th></tr></thead>
            <tbody>${data.dailyData.length ? data.dailyData.map(d => `
              <tr>
                <td>${this.formatDate(d.date)}</td>
                <td>${d.occupied_rooms}</td>
                <td>${Math.round((d.occupied_rooms / 10) * 100)}%</td>
              </tr>`).join('') : '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } catch (error) {
      console.error('Occupancy analytics error:', error);
    }
  },

  async loadRevenueAnalytics() {
    try {
      const m = parseInt(document.getElementById('revMonth')?.value || new Date().getMonth() + 1);
      const y = parseInt(document.getElementById('revYear')?.value || new Date().getFullYear());
      const data = await window.hotelAPI.getRevenueAnalytics(m, y);
      const el = document.getElementById('revenueData');
      
      if (!el) return;
      
      el.innerHTML = `
        <div class="analytics-kpi-grid">
          <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">₹${this.formatMoney(data.totalRevenue)}</div></div>
          <div class="kpi-card"><div class="kpi-label">Avg per Booking</div><div class="kpi-value">₹${this.formatMoney(data.averagePerBooking)}</div></div>
          <div class="kpi-card"><div class="kpi-label">Top Source</div><div class="kpi-value">${data.sourceData[0]?.booking_source || 'N/A'}</div></div>
        </div>
        <div class="data-table" style="margin-bottom:1rem">
          <table>
            <thead><tr><th>Category</th><th>Revenue</th></tr></thead>
            <tbody>${data.revenueByCategory.length ? data.revenueByCategory.map(c => `
              <tr><td>${this.escapeHtml(c.category)}</td><td>₹${this.formatMoney(c.total)}</td></tr>`).join('') : '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No data yet</td></tr>'}
            </tbody>
          </table>
        </div>
        <div class="data-table">
          <table>
            <thead><tr><th>Source</th><th>Bookings</th></tr></thead>
            <tbody>${data.sourceData.map(s => `<tr><td>${this.formatSource(s.booking_source)}</td><td>${s.count}</td></tr>`).join('')}</tbody>
          </table>
        </div>`;
    } catch (error) {
      console.error('Revenue analytics error:', error);
    }
  },

  async loadGuestAnalytics() {
    try {
      const m = parseInt(document.getElementById('gaMonth')?.value || new Date().getMonth() + 1);
      const y = parseInt(document.getElementById('gaYear')?.value || new Date().getFullYear());
      const data = await window.hotelAPI.getGuestAnalytics(m, y);
      const el = document.getElementById('guestData');
      
      if (!el) return;
      
      el.innerHTML = `
        <div class="analytics-kpi-grid">
          <div class="kpi-card"><div class="kpi-label">Total Guests</div><div class="kpi-value">${data.totalGuests}</div></div>
          <div class="kpi-card"><div class="kpi-label">Repeat Guests</div><div class="kpi-value">${data.repeatGuests}</div></div>
          <div class="kpi-card"><div class="kpi-label">New Guests</div><div class="kpi-value">${data.newGuests}</div></div>
          <div class="kpi-card"><div class="kpi-label">Avg Stay</div><div class="kpi-value">${data.avgStay}</div><div class="kpi-sub">nights</div></div>
        </div>
        <div class="data-table">
          <table>
            <thead><tr><th>Top Guests</th><th>Visits</th></tr></thead>
            <tbody>${data.topGuests.length ? data.topGuests.map(g => `
              <tr><td>${this.escapeHtml(g.name)}</td><td>${g.visits}</td></tr>`).join('') : '<tr><td colspan="2" style="text-align:center;color:var(--text-muted)">No data</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } catch (error) {
      console.error('Guest analytics error:', error);
    }
  },

  async loadRoomPerformance() {
    try {
      const m = parseInt(document.getElementById('raMonth')?.value || new Date().getMonth() + 1);
      const y = parseInt(document.getElementById('raYear')?.value || new Date().getFullYear());
      const data = await window.hotelAPI.getRoomPerformance(m, y);
      const el = document.getElementById('roomData');
      
      if (!el) return;
      
      el.innerHTML = `
        <div class="data-table">
          <table>
            <thead><tr><th>Room</th><th>Bookings</th><th>Revenue</th><th>Avg Stay</th></tr></thead>
            <tbody>${data.length ? data.map(r => `
              <tr>
                <td>Room ${r.room_number}</td>
                <td>${r.bookings}</td>
                <td>₹${this.formatMoney(r.revenue)}</td>
                <td>${r.avg_stay ? r.avg_stay.toFixed(1) + ' nights' : '-'}</td>
              </tr>`).join('') : '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No data</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } catch (error) {
      console.error('Room performance error:', error);
    }
  },

  async loadHousekeepingMetrics() {
    try {
      const m = parseInt(document.getElementById('hkMonth')?.value || new Date().getMonth() + 1);
      const y = parseInt(document.getElementById('hkYear')?.value || new Date().getFullYear());
      const data = await window.hotelAPI.getHousekeepingMetrics(m, y);
      const el = document.getElementById('housekeepingData');
      
      if (!el) return;
      
      el.innerHTML = `
        <div class="analytics-kpi-grid">
          <div class="kpi-card"><div class="kpi-label">Services Done</div><div class="kpi-value">${data.totalServices}</div></div>
          <div class="kpi-card"><div class="kpi-label">Avg Duration</div><div class="kpi-value">${data.avgDuration}</div><div class="kpi-sub">minutes</div></div>
          <div class="kpi-card"><div class="kpi-label">Fastest</div><div class="kpi-value">${data.minDuration}</div><div class="kpi-sub">minutes</div></div>
          <div class="kpi-card"><div class="kpi-label">Slowest</div><div class="kpi-value">${data.maxDuration}</div><div class="kpi-sub">minutes</div></div>
        </div>`;
    } catch (error) {
      console.error('Housekeeping metrics error:', error);
    }
  },

  // ─── RIGHT PANEL ───
  async loadRightPanel() {
    try {
      const activity = await window.hotelAPI.getTodaysActivity();
      
      const depEl = document.getElementById('panelDepartures');
      if (depEl) {
        depEl.innerHTML = activity.expectedDepartures.length
          ? activity.expectedDepartures.map(b => `<div class="panel-item"><strong>Room ${b.room_number}</strong><span>${this.escapeHtml(b.guest_name)}</span></div>`).join('')
          : '<p class="empty-msg">None today</p>';
      }
      
      const arrEl = document.getElementById('panelArrivals');
      if (arrEl) {
        arrEl.innerHTML = activity.expectedArrivals.length
          ? activity.expectedArrivals.map(b => `<div class="panel-item"><strong>Room ${b.room_number}</strong><span>${this.escapeHtml(b.guest_name)} · ${this.formatSource(b.booking_source)}</span></div>`).join('')
          : '<p class="empty-msg">None today</p>';
      }
      
      const alertEl = document.getElementById('panelAlerts');
      if (alertEl) {
        const alerts = [];
        activity.serviceAlerts.forEach(s => {
          const hrs = s.service_start_datetime
            ? ((Date.now() - new Date(s.service_start_datetime)) / 3600000).toFixed(1)
            : null;
          if (hrs && hrs > 2) alerts.push(`<div class="panel-item danger"><strong>Room ${s.room_number}</strong><span>Cleaning ${hrs}h overdue!</span></div>`);
        });
        alertEl.innerHTML = alerts.length ? alerts.join('') : '<p class="empty-msg">All clear ✓</p>';
      }
    } catch (error) {
      console.error('Right panel error:', error);
    }
  },

  // ─── ROOM MODAL ───
  async openRoomModal(roomNumber) {
    try {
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
          <div style="margin:1rem 0"><strong>${this.escapeHtml(b.guest_name)}</strong> · ${this.escapeHtml(b.contact)}</div>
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
            <strong style="font-size:1.1rem">${this.escapeHtml(b.guest_name)}</strong><br>
            <span style="color:var(--text-muted);font-size:0.85rem">${this.escapeHtml(b.contact)} · ${b.number_of_guests} guest(s)</span><br>
            <span style="color:var(--text-muted);font-size:0.85rem">Expected checkout: ${this.formatDate(b.expected_checkout_date)}</span>
          </div>
          <div style="margin-bottom:1rem">
            <strong>Bill Summary</strong>
            <table class="billing-table" style="margin-top:0.5rem">
              <thead><tr><th>Item</th><th>Amount</th></tr></thead>
              <tbody>${charges.map(c => `<tr><td>${this.escapeHtml(c.category)}${c.description ? ' – ' + this.escapeHtml(c.description) : ''}</td><td>₹${this.formatMoney(c.amount)}</td></tr>`).join('')}</tbody>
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
    } catch (error) {
      console.error('Modal error:', error);
    }
  },

  closeModal(overlay) {
    if (overlay && overlay !== document.getElementById('roomModal')) return;
    const modal = document.getElementById('roomModal');
    if (modal) modal.classList.remove('open');
  },

  goToBooking(roomNumber) {
    const btn = document.querySelector('[data-view="bookings"]');
    if (btn) btn.click();
    setTimeout(() => {
      if (roomNumber) {
        const sel = document.getElementById('bkRoom');
        if (sel) sel.value = roomNumber;
      }
    }, 300);
  },

  goToWalkin(roomNumber) {
    const btn = document.querySelector('[data-view="checkin"]');
    if (btn) btn.click();
    setTimeout(() => {
      const tab = document.querySelector('[onclick*="walkinCheckin"]');
      if (tab) tab.click();
      if (roomNumber) {
        const sel = document.getElementById('wiRoom');
        if (sel) sel.value = roomNumber;
      }
    }, 300);
  },

  goToCharges(roomNumber) {
    const btn = document.querySelector('[data-view="charges"]');
    if (btn) btn.click();
    setTimeout(() => {
      const sel = document.getElementById('chRoom');
      if (sel) {
        sel.value = roomNumber;
        this.loadGuestForCharges();
      }
    }, 300);
  },

  goToCheckout(roomNumber) {
    const btn = document.querySelector('[data-view="checkout"]');
    if (btn) btn.click();
    setTimeout(() => {
      const sel = document.getElementById('coRoomSelect');
      if (sel) {
        sel.value = roomNumber;
        this.loadCheckoutDetails();
      }
    }, 300);
  },

  // ─── SETTINGS ───
  async createBackup() {
    try {
      const result = await window.hotelAPI.createBackup();
      if (result.success) this.toast('✅ Backup created!', 'success');
      else this.toast('Backup failed', 'error');
    } catch (error) {
      console.error('Backup error:', error);
      this.toast('Backup failed', 'error');
    }
  },

  async exportData(type) {
    try {
      const result = await window.hotelAPI.exportData(type);
      
      if (!result.success || !result.data.length) {
        this.toast('No data to export', 'error');
        return;
      }
      
      const csv = this.toCSV(result.data);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      this.toast(`${type} exported!`, 'success');
    } catch (error) {
      console.error('Export error:', error);
      this.toast('Export failed', 'error');
    }
  },

  toCSV(data) {
    if (!data.length) return '';
    const headers = Object.keys(data[0]);
    const rows = data.map(row =>
      headers.map(h => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',')
    );
    return [headers.join(','), ...rows].join('\n');
  },

  // ─── TABS ───
  switchTab(btn, paneId, viewId) {
    const view = document.getElementById(viewId);
    if (!view) return;
    
    view.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    view.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
    
    const pane = document.getElementById(paneId);
    if (pane) pane.classList.add('active');
    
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

  // ─── UTILITY HELPERS ───
  updateElement(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  },

  setValueIfExists(id, value) {
    const el = document.getElementById(id);
    if (el) el.value = value;
  },

  escapeHtml(text) {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    };
    return String(text).replace(/[&<>"']/g, m => map[m]);
  },

  formatDate(dt) {
    if (!dt) return '-';
    return new Date(dt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  },

  formatMoney(n) {
    return Math.round(n || 0).toLocaleString('en-IN');
  },

  formatSource(source) {
    const map = {
      'walk-in': '🚶 Walk-in',
      'phone': '📞 Phone',
      'MakeMyTrip': '🌐 MMT',
      'Booking.com': '🌐 Booking.com',
      'Goibibo': '🌐 Goibibo',
      'Airbnb': '🏠 Airbnb'
    };
    return map[source] || source || 'Walk-in';
  },

  getCategoryIcon(cat) {
    const icons = {
      Toiletries: '🧴',
      Linen: '🛏️',
      Minibar: '🥤',
      Cleaning: '🧹'
    };
    return icons[cat] || '📦';
  },

  timeAgo(dt) {
    const mins = Math.round((Date.now() - new Date(dt)) / 60000);
    if (mins < 60) return `${mins} min ago`;
    return `${Math.round(mins / 60)} hr ago`;
  },

  toast(msg, type = 'info') {
    const t = document.getElementById('toast');
    if (!t) return;
    
    t.textContent = msg;
    t.className = `toast ${type} show`;
    setTimeout(() => t.classList.remove('show'), 3500);
  }
};

// ═══════════════════════════════════════════════════════════════════
// START APPLICATION
// ═══════════════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  console.log('%c🏨 LOTUS LAKE Hotel Manager v2.1', 'color:#667eea;font-size:20px;font-weight:bold');
  console.log('%cInitializing...', 'color:#666;font-size:12px');
  app.init();
});
