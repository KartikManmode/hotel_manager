# LOTUS LAKE Hotel Manager

A comprehensive hotel management system built with Electron for Windows and Mac. Manage your 10-room hotel (Rooms 101-110) with ease.

## Features

### Core Functionality
- ✅ Room status management (Available, Occupied, Needs Service, Under Cleaning, Blocked)
- ✅ Guest check-in and check-out
- ✅ Charge tracking (Room charges, Food & Beverage, Laundry, etc.)
- ✅ Room blocking/unblocking for maintenance
- ✅ Housekeeping service tracking
- ✅ Guest database with history
- ✅ Comprehensive analytics and reports

### Dashboard
- Real-time room status board
- Today's arrivals and departures
- Occupancy statistics
- Service alerts

### Analytics
- Occupancy trends
- Revenue breakdown by category
- Guest insights (repeat vs new guests)
- Room-wise performance
- Housekeeping efficiency metrics

### Data Management
- SQLite database (offline-first)
- Automatic data persistence
- Backup and restore functionality
- Export to CSV

## System Requirements

### Windows
- Windows 10 or later
- 4GB RAM minimum
- 200MB disk space

### macOS
- macOS 10.13 (High Sierra) or later
- 4GB RAM minimum
- 200MB disk space

## Installation

### Step 1: Install Node.js

Download and install Node.js (version 16 or later) from [nodejs.org](https://nodejs.org/)

### Step 2: Extract the Application

Extract the `lotus-lake-hotel` folder to your desired location.

### Step 3: Install Dependencies

Open Terminal (Mac) or Command Prompt (Windows) and navigate to the application folder:

```bash
cd path/to/lotus-lake-hotel
```

Install dependencies:

```bash
npm install
```

This will install:
- Electron (cross-platform desktop framework)
- better-sqlite3 (SQLite database)
- date-fns (date utilities)

### Step 4: Run the Application

Start the application:

```bash
npm start
```

## Building Installers

### For Windows (.exe installer)

```bash
npm run build:win
```

The installer will be created in the `dist` folder.

### For macOS (.dmg installer)

```bash
npm run build:mac
```

The installer will be created in the `dist` folder.

### For both platforms

```bash
npm run build
```

## Usage Guide

### Check-in Process

1. Click **New Check-in** in the sidebar
2. Select an available room
3. Enter guest details (name, contact, ID proof)
4. Set check-in and expected checkout dates
5. Enter room rate and any special notes
6. Click **Save Check-in**

### Adding Charges

1. Click **Add Charges** in the sidebar
2. Select the occupied room
3. Choose charge category (Food & Beverage, Laundry, etc.)
4. Enter amount and description
5. Click **Add Charge**

### Check-out Process

1. Click **Check-out** in the sidebar
2. Select the room to check out
3. Review the billing summary
4. Set payment status and method
5. Add any payment notes
6. Click **Complete Check-out**

The room will automatically be marked as "Needs Service"

### Service Tracking

1. Click **Service Tracking** in the sidebar
2. View all rooms needing service
3. Click **Start Cleaning** when housekeeping begins
4. Click **Mark Complete** when cleaning is done

The system tracks cleaning duration for efficiency metrics.

### Blocking Rooms

1. Click **Block Room** in the sidebar
2. Select the room to block
3. Set block period (start and end dates)
4. Choose reason (Maintenance, Renovation, etc.)
5. Click **Block Room**

### Viewing Analytics

1. Click **Analytics** in the sidebar
2. Choose from different tabs:
   - **Occupancy**: Daily occupancy trends
   - **Revenue**: Revenue breakdown by category
   - **Guest Insights**: Repeat guests, average stay
   - **Room Performance**: Revenue by room
   - **Housekeeping**: Cleaning time metrics

### Data Export

1. Click **Settings** in the sidebar
2. Choose export type:
   - Guest List
   - Bookings
   - Revenue Report
3. Data will be exported as CSV

### Backup

1. Click **Settings** in the sidebar
2. Click **Backup Database**
3. Backup will be saved in the application data folder

## Database Location

The SQLite database is stored in:

**Windows:** 
```
C:\Users\[YourUsername]\AppData\Roaming\lotus-lake-hotel-manager\lotus-lake-hotel.db
```

**macOS:**
```
~/Library/Application Support/lotus-lake-hotel-manager/lotus-lake-hotel.db
```

Backups are stored in a `backups` subfolder.

## Initial Setup

When you first run the application:
1. All 10 rooms (101-110) are automatically created
2. All rooms are set to "Available" status
3. Base room rate is set to ₹2,000/night (customizable per booking)

## Key Keyboard Shortcuts

- **Refresh Dashboard**: Click the refresh button or reload the page
- **Search Guests**: Type in the search box and press Enter

## Data Privacy

- All data is stored locally on your computer
- No internet connection required
- No data is sent to external servers
- Database is encrypted at rest using SQLite's WAL mode

## Troubleshooting

### App won't start
- Ensure Node.js is installed
- Run `npm install` again
- Check that port 3000 is not in use

### Database errors
- Check that you have write permissions in the application data folder
- Try creating a backup and restoring if needed

### Performance issues
- Close other applications
- Ensure you have at least 4GB RAM available
- Check disk space (minimum 200MB free)

## Support

For issues or questions:
1. Check the logs in the application data folder
2. Try creating a fresh backup
3. Contact your system administrator

## Version History

### Version 1.0.0 (Current)
- Initial release
- Full room management functionality
- Guest database and history
- Analytics and reporting
- Data export and backup

## Technical Details

- **Framework**: Electron 28.x
- **Database**: SQLite 3 (better-sqlite3)
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Architecture**: Main process (Node.js) + Renderer process (Browser)
- **Security**: Context isolation enabled, Node integration disabled

## File Structure

```
lotus-lake-hotel/
├── main.js              # Electron main process
├── preload.js           # Secure IPC bridge
├── database.js          # SQLite database handler
├── index.html           # Main UI
├── styles.css           # Styling
├── app.js              # Frontend logic
├── package.json        # Dependencies
└── README.md           # This file
```

## License

Proprietary - LOTUS LAKE Hotel © 2026

---

**LOTUS LAKE Hotel Manager** - Professional hotel management made simple.
