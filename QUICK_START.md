# LOTUS LAKE Hotel Manager - Quick Start Guide

## Installation (5 Minutes)

### 1. Install Node.js (if not already installed)
- Download from https://nodejs.org/
- Choose LTS version
- Install with default settings

### 2. Install the Application
Open Terminal/Command Prompt and run:

```bash
cd lotus-lake-hotel
npm install
```

Wait for installation to complete (2-3 minutes).

### 3. Start the Application
```bash
npm start
```

The application will open automatically!

## First Steps

### Your First Check-in
1. Click "New Check-in" in the left menu
2. Select "Room 101" from dropdown
3. Fill in guest details:
   - Name: John Doe
   - Contact: 9876543210
   - ID Proof: Aadhar
   - ID Number: 1234-5678-9012
4. Check-in time is auto-filled to now
5. Set checkout date to tomorrow
6. Room rate is ₹2,000 (you can change it)
7. Click "Save Check-in"

✅ Room 101 is now occupied!

### Add Extra Charges
1. Click "Add Charges"
2. Select Room 101
3. Choose "Food & Beverage"
4. Amount: 500
5. Description: Breakfast x2
6. Click "Add Charge"

✅ Charge added to guest bill!

### Check-out
1. Click "Check-out"
2. Select Room 101
3. Review the bill (Room charges + Food charges)
4. Payment status: Paid
5. Payment method: Cash
6. Click "Complete Check-out"

✅ Room is now marked "Needs Service"

### Complete Service
1. Click "Service Tracking"
2. Find Room 101
3. Click "Start Cleaning"
4. Wait a moment (simulate cleaning)
5. Click "Mark Complete"

✅ Room 101 is now Available again!

## Daily Workflow

### Morning (Check-outs)
1. Check "Today's Overview" panel on right
2. See expected departures
3. Go to Check-out for each room
4. Process payments
5. Mark rooms for service

### Afternoon (Service)
1. Open Service Tracking
2. Start cleaning for checked-out rooms
3. Mark complete when done

### Evening (Check-ins)
1. Check expected arrivals
2. Process new check-ins
3. Collect room charges

### Throughout Day
- Add charges as needed (meals, laundry, etc.)
- Block rooms for maintenance if needed
- Check dashboard for real-time status

## Tips

### Room Status Colors
- 🟢 Green = Available
- 🔴 Red = Occupied
- 🟠 Orange = Needs Service
- 🔵 Blue = Under Cleaning
- ⚫ Gray = Blocked

### Quick Actions
- Click any room card to see details
- Dashboard shows live occupancy rate
- Right panel shows today's activity
- All changes save automatically

### Reports
- Click "Analytics" for business insights
- View occupancy trends
- See revenue breakdown
- Track repeat guests

### Data Safety
- Database auto-saves
- Click Settings → Backup Database regularly
- Export data to CSV for records

## Common Tasks

### Block a Room for Maintenance
1. Click "Block Room"
2. Select the room
3. Set start and end dates
4. Choose reason: Maintenance
5. Click "Block Room"

### Search for a Guest
1. Click "Guest Database"
2. Type name or phone in search
3. Press Enter
4. See all their visits and spending

### View Monthly Revenue
1. Click "Analytics"
2. Click "Revenue" tab
3. Select month and year
4. Click "Load"
5. See breakdown by category

## Need Help?

### Can't find a feature?
- All main features are in the left sidebar
- Right panel shows today's activities
- Click any room for quick details

### Data questions?
- All data is stored locally
- No internet needed
- Database file is in AppData folder

### Want to start fresh?
- Settings → Backup Database (save your data)
- Close app
- Delete database file
- Restart app (creates new empty database)

## Building for Production

When ready to deploy:

```bash
# For Windows
npm run build:win

# For macOS
npm run build:mac
```

Installer will be in the `dist` folder!

---

**You're all set! Start managing your hotel efficiently with LOTUS LAKE Hotel Manager.**

Questions? Check the full README.md for detailed documentation.
