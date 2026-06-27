# Scrap Manager - Desktop Application

A comprehensive desktop application for managing scrap business operations built with Electron.js, React, and SQLite.

## 🚀 Features

### Core Modules
- **Dashboard**: Overview with key metrics and quick actions
- **Accounts Management**: Customers, Suppliers, Employees, Vehicles
- **Inventory**: Scrap Items with categories and stock management
- **Transactions**: Purchases, Sales, Expenses, Payments
- **Cashbook**: Complete cash flow tracking
- **Reports**: Financial reports with export capabilities
- **Settings**: Company info, preferences, and Google Drive sync

### Key Features
- **Offline Database**: SQLite database for local data storage
- **Google Drive Sync**: Automatic database backup to Google Drive
- **Modern UI**: Built with React and TailwindCSS
- **Cross-platform**: Windows, macOS, and Linux support
- **Export Options**: Excel and PDF export for reports
- **Backup System**: Local and cloud backup management

## 🛠️ Tech Stack

- **Frontend**: React 18 + TailwindCSS
- **Backend**: Electron.js (Node.js)
- **Database**: SQLite (better-sqlite3)
- **Build Tool**: Electron Builder
- **Package Manager**: npm
- **Icons**: Lucide React (Heroicons)

## 📋 Prerequisites

- Node.js 16+ 
- npm 8+
- Git

## 🚀 Installation & Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd scrap-manager
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Development Mode
```bash
# Start the application in development mode
npm run dev

# Or start without watch mode
npm start
```

### 4. Build for Production
```bash
# Build the application
npm run build

# Create Windows executable
npm run dist:win

# Create distribution packages for all platforms
npm run dist
```

## 📁 Project Structure

```
scrap-manager/
├── src/
│   ├── components/          # React components
│   │   ├── App.js          # Main application component
│   │   └── Sidebar.js      # Navigation sidebar
│   ├── pages/              # Page components
│   │   ├── Dashboard.js    # Dashboard page
│   │   ├── Customers.js    # Customer management
│   │   ├── Settings.js     # Application settings
│   │   └── ...             # Other page components
│   ├── database/           # Database management
│   │   └── database.js     # SQLite database operations
│   ├── services/           # External services
│   │   └── googleDriveSync.js # Google Drive integration
│   ├── styles/             # CSS and Tailwind
│   │   └── input.css       # TailwindCSS input file
│   ├── main.js             # Main Electron process
│   ├── preload.js          # Preload script
│   ├── renderer.js         # React entry point
│   └── index.html          # HTML template
├── webpack.config.js       # Webpack configuration
├── tailwind.config.js      # TailwindCSS configuration
├── postcss.config.js       # PostCSS configuration
├── package.json            # Dependencies and scripts
└── README.md               # This file
```

## 🔧 Configuration

### Google Drive Sync Setup

1. **Create Google Cloud Project**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project
   - Enable Google Drive API

2. **Create OAuth Credentials**:
   - Go to APIs & Services > Credentials
   - Create OAuth 2.0 Client ID
   - Add redirect URI: `http://localhost:3000/auth/callback`

3. **Configure in App**:
   - Open Settings > Google Drive Sync
   - Enter Client ID and Client Secret
   - Click "Setup Google Drive Sync"

### Database Configuration

The SQLite database is automatically created on first launch at:
- **Windows**: `%APPDATA%/scrap-manager/scrap_manager.db`
- **macOS**: `~/Library/Application Support/scrap-manager/scrap_manager.db`
- **Linux**: `~/.config/scrap-manager/scrap_manager.db`

## 📊 Database Schema

The application automatically creates the following tables:
- `company_settings` - Company information
- `categories` - Scrap item categories
- `scrap_items` - Inventory items
- `customers` - Customer records
- `suppliers` - Supplier records
- `employees` - Employee records
- `vehicles` - Vehicle fleet
- `transactions` - All transaction types
- `transaction_details` - Transaction line items
- `transaction_accounts` - Transaction relationships
- `cash_movements` - Cash flow tracking
- `google_drive_sync` - Sync configuration
- `backup_history` - Backup records

## 🚀 Available Scripts

- `npm start` - Start the application
- `npm run dev` - Development mode with hot reload
- `npm run build` - Build the application
- `npm run dist` - Create distribution packages
- `npm run dist:win` - Create Windows executable
- `npm run watch:css` - Watch TailwindCSS changes
- `npm run watch:js` - Watch JavaScript changes
- `npm run seed:demo` - For enter demo data in database for testing

## 📦 Building for Distribution

### Windows (.exe)
```bash
npm run dist:win
```

### All Platforms
```bash
npm run dist
```

The built application will be available in the `dist/` folder.

## 🔒 Security Features

- **Context Isolation**: Electron security best practices
- **Preload Scripts**: Safe API exposure
- **Input Validation**: Form validation and sanitization
- **Database Security**: SQL injection prevention

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Error**:
   - Check if the app has write permissions to user data directory
   - Verify SQLite is properly installed

2. **Google Drive Sync Issues**:
   - Verify OAuth credentials are correct
   - Check internet connection
   - Ensure Google Drive API is enabled

3. **Build Errors**:
   - Clear `node_modules` and reinstall dependencies
   - Update Node.js to latest LTS version
   - Check webpack configuration

### Development Tips

- Use `npm run dev` for development with hot reload
- Check console for error messages
- Use Electron DevTools for debugging
- Monitor database file size for performance

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the documentation

## 🔄 Updates

The application automatically:
- Creates database backups every 6 hours
- Syncs with Google Drive (if configured)
- Updates transaction references
- Maintains data integrity

---

**Built with ❤️ using Electron.js, React, and SQLite**
