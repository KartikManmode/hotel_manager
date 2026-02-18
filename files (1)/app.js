// MINIMAL WORKING APP
console.log('🏨 App starting...');

let currentBookingId = null;

// Show/hide views
function showView(name) {
  console.log('Switching to:', name);
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
  
  const view = document.getElementById(name + 'View');
  if (view) {
    view.classList.add('active');
    event.target.classList.add('active');
  }
  
  // Load data when switching
  if (name === 'dashboard') loadDashboard();
  if (name === 'booking') loadAvailableRooms();
  if (name === 'checkin') loadArrivals();
  if (name === 'checkout') loadOccupiedRooms();
  if (name === 'charges') loadOccupiedRoomsForCharges();
}

// DASHBOARD
async function loadDashboard() {
  console.log('Loading dashboard...');
  try {
    const stats = await window.hotelAPI.getDashboardStats();
    const rooms = await window.hotelAPI.getAllRooms();
    
    console.log('Stats:', stats);
    console.log('Rooms:', rooms);
    
    document.getElementById('statOccupied').textContent = stats.occupied || 0;
    document.getElementById('statAvailable').textContent = stats.available || 10;
    
    const grid = document.getElementById('roomGrid');
    
    if (!rooms || rooms.length === 0) {
      grid.innerHTML = '<div style="padding:20px;text-align:center">⚠️ No rooms found. Check console.</div>';
      return;
    }
    
    grid.innerHTML = '';
    
    for (const room of rooms) {
      const details = await window.hotelAPI.getRoomDetails(room.room_number);
      
      const card = document.createElement('div');
      card.className = 'room-card ' + room.status;
      card.onclick = () => alert('Room ' + room.room_number + ' - ' + room.status);
      
      card.innerHTML = `
        <div class="room-number">${room.room_number}</div>
        <div class="room-status">${room.status}</div>
        ${details?.booking ? `<div class="room-guest">${details.booking.guest_name}</div>` : ''}
      `;
      
      grid.appendChild(card);
    }
    
    console.log('✅ Dashboard loaded');
  } catch (error) {
    console.error('❌ Dashboard error:', error);
    document.getElementById('roomGrid').innerHTML = '<div style="padding:20px;color:red">Error: ' + error.message + '</div>';
  }
}

// BOOKING FORM
// async function loadAvailableRooms() {
//   try {
//     const rooms = await window.hotelAPI.getAllRooms();
//     const available = rooms.filter(r => r.status === 'available');
    
//     const select = document.getElementById('bkRoom');
//     select.innerHTML = available.length > 0
//       ? available.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('')
//       : '<option>No rooms available</option>';
//   } catch (error) {
//     console.error('Load rooms error:', error);
//   }
// }
async function loadAvailableRooms() {
  try {
    const checkin = document.getElementById('bkCheckin').value;
    const checkout = document.getElementById('bkCheckout').value;

    if (!checkin || !checkout) return;

    const rooms = await window.hotelAPI.getAvailableRoomsForDates(checkin, checkout);

    const select = document.getElementById('bkRoom');

    select.innerHTML = rooms.length > 0
      ? rooms.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('')
      : '<option>No rooms available</option>';

  } catch (error) {
    console.error('Load rooms error:', error);
  }
}


document.getElementById('bookingForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  console.log('📝 Submitting booking...');
  
  try {
    const data = {
      roomNumber: parseInt(document.getElementById('bkRoom').value),
      guestName: document.getElementById('bkName').value,
      contact: document.getElementById('bkContact').value,
      checkinDatetime: document.getElementById('bkCheckin').value,
      expectedCheckout: document.getElementById('bkCheckout').value,
      roomRate: parseFloat(document.getElementById('bkRate').value),
      numberOfGuests: 1,
      bookingSource: 'walk-in'
    };
    
    console.log('Data:', data);
    
    const result = await window.hotelAPI.createReservation(data);
    console.log('Result:', result);
    
    if (result.success) {
      showToast('✅ Booking created!', 'success');
      document.getElementById('bookingForm').reset();
      loadDashboard();
    } else {
      showToast('❌ ' + (result.error || 'Error'), 'error');
    }
  } catch (error) {
    console.error('❌ Booking error:', error);
    showToast('❌ Error: ' + error.message, 'error');
  }
});

// ARRIVALS
async function loadArrivals() {
  try {
    const arrivals = await window.hotelAPI.getTodaysArrivals();
    const list = document.getElementById('arrivalsList');
    
    if (!arrivals || arrivals.length === 0) {
      list.innerHTML = '<div style="padding:20px">No arrivals today</div>';
      return;
    }
    
    list.innerHTML = arrivals.map(b => `
      <div class="arrival-card">
        <div><strong>Room ${b.room_number}</strong></div>
        <div>${b.guest_name} - ${b.contact}</div>
        <button onclick="checkinGuest(${b.id}, ${b.room_number})" class="btn-small">Check In</button>
      </div>
    `).join('');
  } catch (error) {
    console.error('Arrivals error:', error);
  }
}

async function checkinGuest(bookingId, roomNumber) {
  if (!confirm('Check in Room ' + roomNumber + '?')) return;
  
  try {
    const result = await window.hotelAPI.checkinFromReservation(bookingId);
    if (result.success) {
      showToast('✅ Checked in!', 'success');
      loadArrivals();
      loadDashboard();
    } else {
      showToast('❌ Error', 'error');
    }
  } catch (error) {
    console.error('Checkin error:', error);
  }
}

// CHECKOUT
async function loadOccupiedRooms() {
  try {
    const rooms = await window.hotelAPI.getAllRooms();
    const occupied = rooms.filter(r => r.status === 'occupied');
    
    const select = document.getElementById('coRoom');
    select.innerHTML = '<option value="">Select room...</option>' +
      occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  } catch (error) {
    console.error('Load occupied error:', error);
  }
}

async function loadCheckoutDetails() {
  const roomNum = document.getElementById('coRoom').value;
  const details = document.getElementById('coDetails');
  const bill = document.getElementById('coBill');
  
  if (!roomNum) {
    details.style.display = 'none';
    return;
  }
  
  try {
    const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
    
    if (!room || !room.booking) {
      details.style.display = 'none';
      return;
    }
    
    currentBookingId = room.booking.id;
    
    const charges = room.booking.charges || [];
    const total = room.booking.totalCharges || 0;
    
    bill.innerHTML = `
      <h3>${room.booking.guest_name}</h3>
      <p>Contact: ${room.booking.contact}</p>
      <h4>Bill</h4>
      <table class="bill-table">
        ${charges.map(c => `<tr><td>${c.category}</td><td>₹${c.amount}</td></tr>`).join('')}
        <tr class="total"><td>TOTAL</td><td>₹${total}</td></tr>
      </table>
    `;
    
    details.style.display = 'block';
  } catch (error) {
    console.error('Checkout details error:', error);
  }
}

async function processCheckout() {
  const roomNum = document.getElementById('coRoom').value;
  
  if (!confirm('Complete checkout for Room ' + roomNum + '?')) return;
  
  try {
    const result = await window.hotelAPI.checkoutBooking({
      bookingId: currentBookingId,
      roomNumber: parseInt(roomNum),
      checkoutDatetime: new Date().toISOString(),
      paymentStatus: 'paid',
      paymentMethod: 'cash',
      paymentNotes: ''

    });
    
    if (result.success) {
      showToast('✅ Checkout complete!', 'success');
      document.getElementById('coRoom').value = '';
      document.getElementById('coDetails').style.display = 'none';
      loadDashboard();
    } else {
      showToast('❌ Error', 'error');
    }
  } catch (error) {
    console.error('Checkout error:', error);
    showToast('❌ Error: ' + error.message, 'error');
  }
}

// CHARGES
async function loadOccupiedRoomsForCharges() {
  try {
    const rooms = await window.hotelAPI.getAllRooms();
    const occupied = rooms.filter(r => r.status === 'occupied');
    
    const select = document.getElementById('chRoom');
    select.innerHTML = '<option value="">Select room...</option>' +
      occupied.map(r => `<option value="${r.room_number}">Room ${r.room_number}</option>`).join('');
  } catch (error) {
    console.error('Load rooms for charges error:', error);
  }
}

async function loadGuestForCharge() {
  const roomNum = document.getElementById('chRoom').value;
  const guestDiv = document.getElementById('chGuest');
  
  if (!roomNum) {
    guestDiv.style.display = 'none';
    return;
  }
  
  try {
    const room = await window.hotelAPI.getRoomDetails(parseInt(roomNum));
    
    if (room?.booking) {
      guestDiv.innerHTML = `👤 ${room.booking.guest_name} | 📞 ${room.booking.contact}`;
      guestDiv.style.display = 'block';
    } else {
      guestDiv.style.display = 'none';
    }
  } catch (error) {
    console.error('Load guest error:', error);
  }
}

document.getElementById('chargesForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  console.log('📝 Adding charge...');
  
  try {
    const roomNum = parseInt(document.getElementById('chRoom').value);
    const room = await window.hotelAPI.getRoomDetails(roomNum);
    
    if (!room || !room.booking) {
      showToast('❌ No active booking', 'error');
      return;
    }
    
    const data = {
      bookingId: room.booking.id,
      category: document.getElementById('chCategory').value,
      amount: parseFloat(document.getElementById('chAmount').value),
      description: document.getElementById('chDesc').value || '',
      datetime: new Date().toISOString()
    };
    
    console.log('Charge data:', data);
    
    const result = await window.hotelAPI.addCharge(data);
    console.log('Result:', result);
    
    if (result.success) {
      showToast('✅ Charge added!', 'success');
      document.getElementById('chAmount').value = '';
      document.getElementById('chDesc').value = '';
    } else {
      showToast('❌ Error: ' + (result.error || 'Unknown'), 'error');
    }
  } catch (error) {
    console.error('❌ Charge error:', error);
    showToast('❌ Error: ' + error.message, 'error');
  }
});




// TOAST
function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = 'toast show ' + type;
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// INIT
document.addEventListener('DOMContentLoaded', () => {
  console.log('DOM loaded');
  
  // Set default dates
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const checkinEl = document.getElementById('bkCheckin');
  const checkoutEl = document.getElementById('bkCheckout');
  
  if (checkinEl) checkinEl.value = now.toISOString().slice(0, 16);
  if (checkoutEl) checkoutEl.value = tomorrow.toISOString().split('T')[0];

  document.getElementById('bkCheckin')
    ?.addEventListener('change', loadAvailableRooms);

  document.getElementById('bkCheckout')
    ?.addEventListener('change', loadAvailableRooms);

  
  // Load dashboard
  loadDashboard();
  
  console.log('✅ App initialized');
});

window.showView = showView;
window.checkinGuest = checkinGuest;
window.loadCheckoutDetails = loadCheckoutDetails;
window.processCheckout = processCheckout;
window.loadGuestForCharge = loadGuestForCharge;
