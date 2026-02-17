// LOTUS LAKE Hotel Management System - Main Application

class HotelApp {
  constructor() {
    this.currentView = 'dashboard';
    this.currentBooking = null;
    this.init();
  }

  async init() {
    this.setupEventListeners();
    this.setCurrentDate();
    this.populateMonthYearSelectors();
    await this.refreshDashboard();
    await this.loadTodaysActivity();
  }

  setupEventListeners() {
    // Menu navigation
    document.querySelectorAll('.menu-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.switchView(e.currentTarget.dataset.view);
      });
    });

    // Forms
    document.getElementById('checkinForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleCheckin();
    });

    document.getElementById('checkoutForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleCheckout();
    });

    document.getElementById('chargesForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleAddCharge();
    });

    document.getElementById('blockForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleBlockRoom();
    });

    // Guest search
    document.getElementById('guestSearch').addEventListener('keyup', (e) => {
      if (e.key === 'Enter') {
        this.searchGuests();
      }
    });

    // Set default datetime for check-in
    const now = new Date();
    const localDatetime = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    document.getElementById('checkinDatetime').value = localDatetime;
    document.getElementById('checkoutDatetime').value = localDatetime;
  }

  setCurrentDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    const today = new Date().toLocaleDateString('en-IN', options);
    document.getElementById('currentDate').textContent = today;
  }

  switchView(viewName) {
    // Hide all views
    document.querySelectorAll('.view').forEach(view => {
      view.classList.remove('active');
    });

    // Show selected view
    document.getElementById(viewName + 'View').classList.add('active');

    // Update menu buttons
    document.querySelectorAll('.menu-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    document.querySelector(`[data-view="${viewName}"]`).classList.add('active');

    this.currentView = viewName;

    // Load data for specific views
    if (viewName === 'checkin') {
      this.loadAvailableRooms('checkinRoom');
    } else if (viewName === 'checkout') {
      this.loadOccupiedRooms('checkoutRoomSelect');
    } else if (viewName === 'charges') {
      this.loadOccupiedRooms('chargesRoom');
    } else if (viewName === 'block') {
      this.loadAllRooms();
    } else if (viewName === 'service') {
      this.loadServiceQueue();
    } else if (viewName === 'guests') {
      this.loadAllGuests();
    } else if (viewName === 'analytics') {
      this.loadOccupancyAnalytics();
    }
  }

  async refreshDashboard() {
    try {
      const stats = await window.hotelAPI.getDashboardStats();
      
      // Update stats
      document.getElementById('occupancyRate').textContent = `${stats.occupied}/10 (${stats.occupancyRate}%)`;
      document.getElementById('arrivalsCount').textContent = stats.arrivals;
      document.getElementById('departuresCount').textContent = stats.departures;
      document.getElementById('needsServiceCount').textContent = stats.needsService;
      document.getElementById('blockedCount').textContent = stats.blocked;
      document.getElementById('availableCount').textContent = stats.available;

      // Load room grid
      await this.loadRoomGrid();
    } catch (error) {
      console.error('Error refreshing dashboard:', error);
      this.showNotification('Error loading dashboard', 'error');
    }
  }

  async loadRoomGrid() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const roomGrid = document.getElementById('roomGrid');
      roomGrid.innerHTML = '';

      for (const room of rooms) {
        const roomCard = document.createElement('div');
        roomCard.className = `room-card ${room.status}`;
        
        let guestInfo = '';
        if (room.status === 'occupied') {
          const booking = await window.hotelAPI.getBookingByRoom(room.room_number);
          if (booking) {
            guestInfo = `<div class="room-guest">👤 ${booking.guest_name}</div>`;
          }
        }

        roomCard.innerHTML = `
          <div class="room-number">${room.room_number}</div>
          <div class="room-status ${room.status}">${this.formatStatus(room.status)}</div>
          ${guestInfo}
        `;

        roomCard.addEventListener('click', () => {
          this.showRoomDetails(room.room_number);
        });

        roomGrid.appendChild(roomCard);
      }
    } catch (error) {
      console.error('Error loading room grid:', error);
    }
  }

  async showRoomDetails(roomNumber) {
    try {
      const room = await window.hotelAPI.getRoomDetails(roomNumber);
      const modal = document.getElementById('roomModal');
      const content = document.getElementById('roomModalContent');

      let html = `
        <h2>Room ${room.room_number}</h2>
        <p><strong>Status:</strong> ${this.formatStatus(room.status)}</p>
        <p><strong>Base Rate:</strong> ₹${room.base_rate}/night</p>
      `;

      if (room.booking) {
        const booking = room.booking;
        html += `
          <hr style="margin: 1.5rem 0;">
          <h3>Current Guest</h3>
          <p><strong>Name:</strong> ${booking.guest_name}</p>
          <p><strong>Contact:</strong> ${booking.contact}</p>
          <p><strong>Check-in:</strong> ${this.formatDateTime(booking.checkin_datetime)}</p>
          <p><strong>Expected Check-out:</strong> ${this.formatDate(booking.expected_checkout_date)}</p>
          <p><strong>Guests:</strong> ${booking.number_of_guests}</p>
          <p><strong>Room Rate:</strong> ₹${booking.room_rate}/night</p>
          
          <h4 style="margin-top: 1rem;">Charges</h4>
          <table class="billing-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${booking.charges.map(charge => `
                <tr>
                  <td>${charge.category}${charge.description ? `<br><small>${charge.description}</small>` : ''}</td>
                  <td>₹${charge.amount.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="billing-total">Total: ₹${booking.totalCharges.toFixed(2)}</div>
        `;
      }

      content.innerHTML = html;
      modal.classList.add('show');
    } catch (error) {
      console.error('Error showing room details:', error);
      this.showNotification('Error loading room details', 'error');
    }
  }

  closeModal() {
    document.getElementById('roomModal').classList.remove('show');
  }

  async loadAvailableRooms(selectId) {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const select = document.getElementById(selectId);
      select.innerHTML = '<option value="">Select Room</option>';
      
      rooms.filter(r => r.status === 'available').forEach(room => {
        const option = document.createElement('option');
        option.value = room.room_number;
        option.textContent = `Room ${room.room_number} - ₹${room.base_rate}/night`;
        select.appendChild(option);
      });
    } catch (error) {
      console.error('Error loading available rooms:', error);
    }
  }

  async loadOccupiedRooms(selectId) {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const select = document.getElementById(selectId);
      select.innerHTML = '<option value="">Select Room</option>';
      
      rooms.filter(r => r.status === 'occupied').forEach(room => {
        const option = document.createElement('option');
        option.value = room.room_number;
        option.textContent = `Room ${room.room_number}`;
        select.appendChild(option);
      });
    } catch (error) {
      console.error('Error loading occupied rooms:', error);
    }
  }

  async loadAllRooms() {
    try {
      const rooms = await window.hotelAPI.getAllRooms();
      const select = document.getElementById('blockRoomNumber');
      select.innerHTML = '<option value="">Select Room</option>';
      
      rooms.forEach(room => {
        const option = document.createElement('option');
        option.value = room.room_number;
        option.textContent = `Room ${room.room_number} - ${this.formatStatus(room.status)}`;
        select.appendChild(option);
      });

      // Load blocked rooms list
      this.loadBlockedRoomsList();
    } catch (error) {
      console.error('Error loading rooms:', error);
    }
  }

  async handleCheckin() {
    try {
      const bookingData = {
        roomNumber: parseInt(document.getElementById('checkinRoom').value),
        guestName: document.getElementById('guestName').value,
        contact: document.getElementById('contactNumber').value,
        idProofType: document.getElementById('idProofType').value,
        idProofNumber: document.getElementById('idNumber').value,
        checkinDatetime: document.getElementById('checkinDatetime').value,
        expectedCheckout: document.getElementById('expectedCheckout').value,
        numberOfGuests: parseInt(document.getElementById('numberOfGuests').value),
        roomRate: parseFloat(document.getElementById('roomRate').value),
        specialNotes: document.getElementById('specialNotes').value,
        bookingSource: document.getElementById('bookingSource').value
      };

      const result = await window.hotelAPI.createBooking(bookingData);
      
      if (result.success) {
        this.showNotification('Check-in completed successfully!', 'success');
        this.clearForm('checkinForm');
        await this.refreshDashboard();
        await this.loadTodaysActivity();
      }
    } catch (error) {
      console.error('Error during check-in:', error);
      this.showNotification('Error during check-in', 'error');
    }
  }

  async loadCheckoutDetails() {
    const roomNumber = parseInt(document.getElementById('checkoutRoomSelect').value);
    
    if (!roomNumber) {
      document.getElementById('checkoutDetails').style.display = 'none';
      return;
    }

    try {
      const booking = await window.hotelAPI.getBookingByRoom(roomNumber);
      
      if (booking) {
        document.getElementById('checkoutBookingId').value = booking.id;
        document.getElementById('checkoutRoomNumber').value = roomNumber;
        
        // Guest info
        const guestInfo = `
          <p><strong>Guest:</strong> ${booking.guest_name}</p>
          <p><strong>Contact:</strong> ${booking.contact}</p>
          <p><strong>Check-in:</strong> ${this.formatDateTime(booking.checkin_datetime)}</p>
          <p><strong>Expected Check-out:</strong> ${this.formatDate(booking.expected_checkout_date)}</p>
          <p><strong>Nights:</strong> ${this.calculateNights(booking.checkin_datetime, booking.expected_checkout_date)}</p>
          <p><strong>Guests:</strong> ${booking.number_of_guests}</p>
        `;
        document.getElementById('checkoutGuestInfo').innerHTML = guestInfo;

        // Billing
        let billingHtml = `
          <table class="billing-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
        `;

        booking.charges.forEach(charge => {
          billingHtml += `
            <tr>
              <td>${charge.category}</td>
              <td>${charge.description || '-'}</td>
              <td>₹${charge.amount.toFixed(2)}</td>
            </tr>
          `;
        });

        billingHtml += `
            </tbody>
          </table>
          <div class="billing-total">TOTAL AMOUNT: ₹${booking.totalCharges.toFixed(2)}</div>
        `;

        document.getElementById('checkoutBilling').innerHTML = billingHtml;
        document.getElementById('checkoutDetails').style.display = 'block';
      }
    } catch (error) {
      console.error('Error loading checkout details:', error);
      this.showNotification('Error loading booking details', 'error');
    }
  }

  async handleCheckout() {
    try {
      const checkoutData = {
        bookingId: parseInt(document.getElementById('checkoutBookingId').value),
        roomNumber: parseInt(document.getElementById('checkoutRoomNumber').value),
        checkoutDatetime: document.getElementById('checkoutDatetime').value,
        paymentStatus: document.getElementById('paymentStatus').value,
        paymentMethod: document.getElementById('paymentMethod').value,
        paymentNotes: document.getElementById('paymentNotes').value
      };

      const result = await window.hotelAPI.checkoutBooking(checkoutData);
      
      if (result.success) {
        this.showNotification('Check-out completed successfully!', 'success');
        document.getElementById('checkoutDetails').style.display = 'none';
        document.getElementById('checkoutRoomSelect').value = '';
        await this.refreshDashboard();
        await this.loadTodaysActivity();
      }
    } catch (error) {
      console.error('Error during checkout:', error);
      this.showNotification('Error during checkout', 'error');
    }
  }

  async loadGuestForCharges() {
    const roomNumber = parseInt(document.getElementById('chargesRoom').value);
    
    if (!roomNumber) {
      document.getElementById('chargesGuestInfo').style.display = 'none';
      return;
    }

    try {
      const booking = await window.hotelAPI.getBookingByRoom(roomNumber);
      
      if (booking) {
        const info = `
          <strong>Guest:</strong> ${booking.guest_name} | 
          <strong>Room Rate:</strong> ₹${booking.room_rate}/night | 
          <strong>Current Total:</strong> ₹${booking.totalCharges.toFixed(2)}
        `;
        document.getElementById('chargesGuestInfo').innerHTML = info;
        document.getElementById('chargesGuestInfo').style.display = 'block';
        
        // Store booking ID for charges
        this.currentBooking = booking;
      }
    } catch (error) {
      console.error('Error loading guest info:', error);
    }
  }

  async handleAddCharge() {
    if (!this.currentBooking) {
      this.showNotification('Please select a room first', 'error');
      return;
    }

    try {
      const chargeData = {
        bookingId: this.currentBooking.id,
        category: document.getElementById('chargeCategory').value,
        amount: parseFloat(document.getElementById('chargeAmount').value),
        description: document.getElementById('chargeDescription').value,
        datetime: new Date().toISOString()
      };

      const result = await window.hotelAPI.addCharge(chargeData);
      
      if (result.success) {
        this.showNotification('Charge added successfully!', 'success');
        document.getElementById('chargeAmount').value = '';
        document.getElementById('chargeDescription').value = '';
        
        // Reload guest info to show updated total
        await this.loadGuestForCharges();
      }
    } catch (error) {
      console.error('Error adding charge:', error);
      this.showNotification('Error adding charge', 'error');
    }
  }

  async handleBlockRoom() {
    try {
      const blockData = {
        roomNumber: parseInt(document.getElementById('blockRoomNumber').value),
        blockStartDate: document.getElementById('blockStartDate').value,
        blockEndDate: document.getElementById('blockEndDate').value,
        reason: document.getElementById('blockReason').value,
        notes: document.getElementById('blockNotes').value
      };

      const result = await window.hotelAPI.blockRoom(blockData);
      
      if (result.success) {
        this.showNotification('Room blocked successfully!', 'success');
        this.clearForm('blockForm');
        await this.refreshDashboard();
        await this.loadBlockedRoomsList();
      }
    } catch (error) {
      console.error('Error blocking room:', error);
      this.showNotification('Error blocking room', 'error');
    }
  }

  async loadBlockedRoomsList() {
    try {
      const blockedRooms = await window.hotelAPI.getBlockedRooms();
      const container = document.getElementById('blockedRoomsList');
      
      if (blockedRooms.length === 0) {
        container.innerHTML = '<p class="empty-state">No rooms currently blocked</p>';
        return;
      }

      let html = '';
      blockedRooms.forEach(block => {
        html += `
          <div class="card">
            <h4>Room ${block.room_number}</h4>
            <p><strong>Period:</strong> ${this.formatDate(block.block_start_date)} to ${this.formatDate(block.block_end_date)}</p>
            <p><strong>Reason:</strong> ${block.reason}</p>
            ${block.notes ? `<p><strong>Notes:</strong> ${block.notes}</p>` : ''}
            <button class="btn-secondary" onclick="app.unblockRoom(${block.room_number})">Unblock Room</button>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading blocked rooms:', error);
    }
  }

  async unblockRoom(roomNumber) {
    try {
      const result = await window.hotelAPI.unblockRoom(roomNumber);
      
      if (result.success) {
        this.showNotification('Room unblocked successfully!', 'success');
        await this.refreshDashboard();
        await this.loadBlockedRoomsList();
      }
    } catch (error) {
      console.error('Error unblocking room:', error);
      this.showNotification('Error unblocking room', 'error');
    }
  }

  async loadServiceQueue() {
    try {
      const queue = await window.hotelAPI.getServiceQueue();
      const container = document.getElementById('serviceQueue');
      
      if (queue.length === 0) {
        container.innerHTML = '<p class="empty-state">No rooms in service queue</p>';
        return;
      }

      let html = '';
      queue.forEach(item => {
        const checkoutTime = new Date(item.checkout_datetime);
        const now = new Date();
        const elapsed = Math.floor((now - checkoutTime) / 1000 / 60); // minutes
        
        let status = 'needs_service';
        let statusText = 'Needs Service';
        let actions = `<button class="btn-start" onclick="app.startService(${item.room_number})">Start Cleaning</button>`;
        
        if (item.service_start_datetime && !item.service_complete_datetime) {
          status = 'under_cleaning';
          statusText = 'Cleaning in Progress';
          const serviceStart = new Date(item.service_start_datetime);
          const duration = Math.floor((now - serviceStart) / 1000 / 60);
          actions = `
            <span style="color: #3498db; font-weight: 600;">In progress (${duration} min)</span>
            <button class="btn-complete" onclick="app.completeService(${item.room_number})">Mark Complete</button>
          `;
        }

        html += `
          <div class="service-item">
            <div class="service-info">
              <h4>Room ${item.room_number}</h4>
              <p><strong>Status:</strong> <span style="color: ${status === 'needs_service' ? '#f39c12' : '#3498db'}">${statusText}</span></p>
              <p><strong>Checkout Time:</strong> ${this.formatDateTime(item.checkout_datetime)} (${elapsed} min ago)</p>
              ${item.service_start_datetime ? `<p><strong>Service Started:</strong> ${this.formatDateTime(item.service_start_datetime)}</p>` : ''}
            </div>
            <div class="service-actions">
              ${actions}
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading service queue:', error);
    }
  }

  async startService(roomNumber) {
    try {
      const result = await window.hotelAPI.startRoomService(roomNumber);
      
      if (result.success) {
        this.showNotification('Service started', 'success');
        await this.loadServiceQueue();
        await this.refreshDashboard();
      }
    } catch (error) {
      console.error('Error starting service:', error);
      this.showNotification('Error starting service', 'error');
    }
  }

  async completeService(roomNumber) {
    try {
      const result = await window.hotelAPI.completeRoomService(roomNumber);
      
      if (result.success) {
        this.showNotification('Service completed!', 'success');
        await this.loadServiceQueue();
        await this.refreshDashboard();
        await this.loadTodaysActivity();
      }
    } catch (error) {
      console.error('Error completing service:', error);
      this.showNotification('Error completing service', 'error');
    }
  }

  async loadAllGuests() {
    try {
      const guests = await window.hotelAPI.getAllGuests();
      const container = document.getElementById('guestsList');
      
      if (guests.length === 0) {
        container.innerHTML = '<p class="empty-state">No guests in database</p>';
        return;
      }

      let html = '';
      guests.forEach(guest => {
        html += `
          <div class="guest-item">
            <div class="guest-name">${guest.name}</div>
            <div class="guest-details">
              <span>📞 ${guest.contact}</span>
              <span>🏨 ${guest.total_visits} visit${guest.total_visits > 1 ? 's' : ''}</span>
              <span>💰 ₹${(guest.total_spent || 0).toFixed(0)}</span>
              ${guest.last_visit ? `<span>Last: ${this.formatDate(guest.last_visit)}</span>` : ''}
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading guests:', error);
    }
  }

  async searchGuests() {
    const searchTerm = document.getElementById('guestSearch').value;
    
    if (!searchTerm) {
      await this.loadAllGuests();
      return;
    }

    try {
      const guests = await window.hotelAPI.searchGuests(searchTerm);
      const container = document.getElementById('guestsList');
      
      if (guests.length === 0) {
        container.innerHTML = '<p class="empty-state">No guests found</p>';
        return;
      }

      let html = '';
      guests.forEach(guest => {
        html += `
          <div class="guest-item">
            <div class="guest-name">${guest.name}</div>
            <div class="guest-details">
              <span>📞 ${guest.contact}</span>
              <span>🏨 ${guest.total_visits} visit${guest.total_visits > 1 ? 's' : ''}</span>
              <span>💰 ₹${(guest.total_spent || 0).toFixed(0)}</span>
              ${guest.last_visit ? `<span>Last: ${this.formatDate(guest.last_visit)}</span>` : ''}
            </div>
          </div>
        `;
      });

      container.innerHTML = html;
    } catch (error) {
      console.error('Error searching guests:', error);
    }
  }

  async loadTodaysActivity() {
    try {
      const activity = await window.hotelAPI.getTodaysActivity();
      
      // Departures
      const departuresContainer = document.getElementById('todayDepartures');
      if (activity.expectedDepartures.length === 0) {
        departuresContainer.innerHTML = '<p class="empty-state">No departures today</p>';
      } else {
        let html = '';
        activity.expectedDepartures.forEach(booking => {
          html += `
            <div class="activity-item">
              <strong>Room ${booking.room_number}</strong>
              ${booking.guest_name}<br>
              ${this.formatTime(booking.expected_checkout_date)}
            </div>
          `;
        });
        departuresContainer.innerHTML = html;
      }

      // Arrivals
      const arrivalsContainer = document.getElementById('todayArrivals');
      if (activity.expectedArrivals.length === 0) {
        arrivalsContainer.innerHTML = '<p class="empty-state">No arrivals today</p>';
      } else {
        let html = '';
        activity.expectedArrivals.forEach(booking => {
          html += `
            <div class="activity-item">
              <strong>Room ${booking.room_number}</strong>
              ${booking.guest_name}<br>
              ${this.formatTime(booking.checkin_datetime)}
            </div>
          `;
        });
        arrivalsContainer.innerHTML = html;
      }

      // Service Alerts
      const alertsContainer = document.getElementById('alerts');
      if (activity.serviceAlerts.length === 0) {
        alertsContainer.innerHTML = '<p class="empty-state">No alerts</p>';
      } else {
        let html = '';
        activity.serviceAlerts.forEach(alert => {
          const checkoutTime = new Date(alert.checkout_datetime);
          const now = new Date();
          const elapsed = Math.floor((now - checkoutTime) / 1000 / 60 / 60); // hours
          
          if (elapsed > 2) {
            html += `
              <div class="activity-item alert">
                <strong>⚠️ Room ${alert.room_number}</strong>
                Service overdue by ${elapsed} hours
              </div>
            `;
          }
        });
        
        if (html === '') {
          alertsContainer.innerHTML = '<p class="empty-state">No alerts</p>';
        } else {
          alertsContainer.innerHTML = html;
        }
      }
    } catch (error) {
      console.error('Error loading today\'s activity:', error);
    }
  }

  populateMonthYearSelectors() {
    const currentDate = new Date();
    const currentMonth = currentDate.getMonth() + 1;
    const currentYear = currentDate.getFullYear();

    const monthSelectors = ['revenueMonth', 'guestMonth', 'roomMonth', 'housekeepingMonth'];
    monthSelectors.forEach(id => {
      const select = document.getElementById(id);
      for (let i = 1; i <= 12; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = new Date(2000, i - 1).toLocaleString('default', { month: 'long' });
        if (i === currentMonth) option.selected = true;
        select.appendChild(option);
      }
    });

    const yearSelectors = ['revenueYear', 'guestYear', 'roomYear', 'housekeepingYear'];
    yearSelectors.forEach(id => {
      const select = document.getElementById(id);
      for (let i = currentYear - 2; i <= currentYear; i++) {
        const option = document.createElement('option');
        option.value = i;
        option.textContent = i;
        if (i === currentYear) option.selected = true;
        select.appendChild(option);
      }
    });
  }

  async loadOccupancyAnalytics() {
    const days = parseInt(document.getElementById('occupancyPeriod').value);
    
    try {
      const data = await window.hotelAPI.getOccupancyAnalytics(days);
      const container = document.getElementById('occupancyData');
      
      let html = `
        <div class="analytics-grid">
          <div class="analytics-card">
            <h4>Average Occupancy</h4>
            <div class="analytics-value">${data.averageOccupancy}%</div>
          </div>
          <div class="analytics-card">
            <h4>Total Room Nights Sold</h4>
            <div class="analytics-value">${data.totalRoomNightsSold}</div>
          </div>
        </div>

        <div class="data-table">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Rooms Occupied</th>
                <th>Occupancy Rate</th>
              </tr>
            </thead>
            <tbody>
      `;

      data.dailyData.forEach(day => {
        const rate = Math.round((day.occupied_rooms / 10) * 100);
        html += `
          <tr>
            <td>${this.formatDate(day.date)}</td>
            <td>${day.occupied_rooms}/10</td>
            <td>${rate}%</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading occupancy analytics:', error);
    }
  }

  async loadRevenueAnalytics() {
    const month = parseInt(document.getElementById('revenueMonth').value);
    const year = parseInt(document.getElementById('revenueYear').value);
    
    try {
      const data = await window.hotelAPI.getRevenueAnalytics(month, year);
      const container = document.getElementById('revenueData');
      
      let html = `
        <div class="analytics-grid">
          <div class="analytics-card">
            <h4>Total Revenue</h4>
            <div class="analytics-value">₹${data.totalRevenue.toLocaleString()}</div>
          </div>
          <div class="analytics-card">
            <h4>Average per Booking</h4>
            <div class="analytics-value">₹${data.averagePerBooking.toLocaleString()}</div>
          </div>
        </div>

        <div class="data-table">
          <table>
            <thead>
              <tr>
                <th>Category</th>
                <th>Amount</th>
                <th>Percentage</th>
              </tr>
            </thead>
            <tbody>
      `;

      data.revenueByCategory.forEach(cat => {
        const percentage = ((cat.total / data.totalRevenue) * 100).toFixed(1);
        html += `
          <tr>
            <td>${cat.category}</td>
            <td>₹${cat.total.toLocaleString()}</td>
            <td>${percentage}%</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading revenue analytics:', error);
    }
  }

  async loadGuestAnalytics() {
    const month = parseInt(document.getElementById('guestMonth').value);
    const year = parseInt(document.getElementById('guestYear').value);
    
    try {
      const data = await window.hotelAPI.getGuestAnalytics(month, year);
      const container = document.getElementById('guestData');
      
      const repeatPercent = data.totalGuests > 0 ? ((data.repeatGuests / data.totalGuests) * 100).toFixed(1) : 0;
      const newPercent = data.totalGuests > 0 ? ((data.newGuests / data.totalGuests) * 100).toFixed(1) : 0;

      let html = `
        <div class="analytics-grid">
          <div class="analytics-card">
            <h4>Total Guests</h4>
            <div class="analytics-value">${data.totalGuests}</div>
          </div>
          <div class="analytics-card">
            <h4>Repeat Guests</h4>
            <div class="analytics-value">${data.repeatGuests}</div>
            <div class="analytics-label">${repeatPercent}%</div>
          </div>
          <div class="analytics-card">
            <h4>New Guests</h4>
            <div class="analytics-value">${data.newGuests}</div>
            <div class="analytics-label">${newPercent}%</div>
          </div>
          <div class="analytics-card">
            <h4>Average Stay</h4>
            <div class="analytics-value">${data.avgStay}</div>
            <div class="analytics-label">nights</div>
          </div>
        </div>

        <div class="card">
          <h3>Top Repeat Guests</h3>
          ${data.topGuests.length > 0 ? `
            <ul>
              ${data.topGuests.map(g => `<li>${g.name} - ${g.visits} visits</li>`).join('')}
            </ul>
          ` : '<p>No repeat guests this period</p>'}
        </div>
      `;

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading guest analytics:', error);
    }
  }

  async loadRoomPerformance() {
    const month = parseInt(document.getElementById('roomMonth').value);
    const year = parseInt(document.getElementById('roomYear').value);
    
    try {
      const data = await window.hotelAPI.getRoomPerformance(month, year);
      const container = document.getElementById('roomData');
      
      if (data.length === 0) {
        container.innerHTML = '<p class="empty-state">No data for this period</p>';
        return;
      }

      let html = `
        <div class="data-table">
          <table>
            <thead>
              <tr>
                <th>Room</th>
                <th>Bookings</th>
                <th>Revenue</th>
                <th>Avg Stay (nights)</th>
              </tr>
            </thead>
            <tbody>
      `;

      data.forEach(room => {
        html += `
          <tr>
            <td>Room ${room.room_number}</td>
            <td>${room.bookings}</td>
            <td>₹${room.revenue.toLocaleString()}</td>
            <td>${room.avg_stay ? room.avg_stay.toFixed(1) : '-'}</td>
          </tr>
        `;
      });

      html += `
            </tbody>
          </table>
        </div>
      `;

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading room performance:', error);
    }
  }

  async loadHousekeepingMetrics() {
    const month = parseInt(document.getElementById('housekeepingMonth').value);
    const year = parseInt(document.getElementById('housekeepingYear').value);
    
    try {
      const data = await window.hotelAPI.getHousekeepingMetrics(month, year);
      const container = document.getElementById('housekeepingData');
      
      let html = `
        <div class="analytics-grid">
          <div class="analytics-card">
            <h4>Total Services</h4>
            <div class="analytics-value">${data.totalServices}</div>
          </div>
          <div class="analytics-card">
            <h4>Avg Duration</h4>
            <div class="analytics-value">${data.avgDuration}</div>
            <div class="analytics-label">minutes</div>
          </div>
          <div class="analytics-card">
            <h4>Fastest</h4>
            <div class="analytics-value">${data.minDuration}</div>
            <div class="analytics-label">minutes</div>
          </div>
          <div class="analytics-card">
            <h4>Slowest</h4>
            <div class="analytics-value">${data.maxDuration}</div>
            <div class="analytics-label">minutes</div>
          </div>
        </div>
      `;

      if (data.byRoom && data.byRoom.length > 0) {
        html += `
          <div class="data-table">
            <table>
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Avg Duration (minutes)</th>
                </tr>
              </thead>
              <tbody>
        `;

        data.byRoom.forEach(room => {
          html += `
            <tr>
              <td>Room ${room.room_number}</td>
              <td>${Math.round(room.avg_duration)}</td>
            </tr>
          `;
        });

        html += `
              </tbody>
            </table>
          </div>
        `;
      }

      container.innerHTML = html;
    } catch (error) {
      console.error('Error loading housekeeping metrics:', error);
    }
  }

  switchTab(tabName) {
    const parent = event.target.closest('.view');
    const tabs = parent.querySelectorAll('.tab-btn');
    const contents = parent.querySelectorAll('.tab-content');
    
    tabs.forEach(t => t.classList.remove('active'));
    contents.forEach(c => c.classList.remove('active'));
    
    event.target.classList.add('active');
    parent.querySelector(`#${tabName}`).classList.add('active');

    if (tabName === 'blockedList') {
      this.loadBlockedRoomsList();
    }
  }

  switchAnalyticsTab(tabName) {
    const tabs = document.querySelectorAll('#analyticsView .tab-btn');
    const contents = document.querySelectorAll('#analyticsView .tab-content');
    
    tabs.forEach(t => t.classList.remove('active'));
    contents.forEach(c => c.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(`${tabName}Analytics`).classList.add('active');

    // Load data for the tab
    if (tabName === 'occupancy') {
      this.loadOccupancyAnalytics();
    } else if (tabName === 'revenue') {
      this.loadRevenueAnalytics();
    } else if (tabName === 'guest') {
      this.loadGuestAnalytics();
    } else if (tabName === 'room') {
      this.loadRoomPerformance();
    } else if (tabName === 'housekeeping') {
      this.loadHousekeepingMetrics();
    }
  }

  async createBackup() {
    try {
      const result = await window.hotelAPI.createBackup();
      
      if (result.success) {
        this.showNotification('Backup created successfully!', 'success');
        document.getElementById('lastBackup').textContent = new Date().toLocaleString();
      }
    } catch (error) {
      console.error('Error creating backup:', error);
      this.showNotification('Error creating backup', 'error');
    }
  }

  async exportData(type) {
    try {
      const result = await window.hotelAPI.exportData(type);
      
      if (result.success) {
        // Convert to CSV
        const csv = this.convertToCSV(result.data);
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}-export-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        
        this.showNotification('Data exported successfully!', 'success');
      }
    } catch (error) {
      console.error('Error exporting data:', error);
      this.showNotification('Error exporting data', 'error');
    }
  }

  convertToCSV(data) {
    if (!data || data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(',')];
    
    data.forEach(row => {
      const values = headers.map(header => {
        const value = row[header];
        return typeof value === 'string' ? `"${value}"` : value;
      });
      csvRows.push(values.join(','));
    });
    
    return csvRows.join('\n');
  }

  printBill() {
    window.print();
  }

  clearForm(formId) {
    document.getElementById(formId).reset();
    if (formId === 'chargesForm') {
      document.getElementById('chargesGuestInfo').style.display = 'none';
      this.currentBooking = null;
    }
  }

  showNotification(message, type = 'info') {
    // Simple alert for now - can be enhanced with toast notifications
    alert(message);
  }

  formatStatus(status) {
    const statusMap = {
      'available': 'Available',
      'occupied': 'Occupied',
      'needs_service': 'Needs Service',
      'under_cleaning': 'Under Cleaning',
      'blocked': 'Blocked'
    };
    return statusMap[status] || status;
  }

  formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN');
  }

  formatDateTime(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('en-IN');
  }

  formatTime(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  }

  calculateNights(checkin, checkout) {
    const checkinDate = new Date(checkin);
    const checkoutDate = new Date(checkout);
    const diffTime = Math.abs(checkoutDate - checkinDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.app = new HotelApp();
});
