# Build HM Traders Windows Installer

## Quick Start

```bash
# 1. Install dependencies (including electron-builder)
npm install

# 2. Build the installer
npm run dist
```

The installer will be created at: **`dist/HM-Traders-Setup-1.0.0.exe`**

## What Gets Built

- **Publisher:** Aurelium Soft
- **Product:** HM Traders
- **Output:** Single .exe installer (NSIS) for Windows 64-bit
- **Size:** Optimized with maximum compression

## Optional: Custom App Icon

To use a custom icon instead of the default Electron icon:

1. Create a `build` folder in the project root (if it doesn't exist)
2. Add `icon.ico` (256×256 pixels recommended) to `build/icon.ico`
3. Uncomment the `icon` line in `electron-builder.yml`

You can convert `MH.jpg` to `.ico` using online tools like [icoconvert.com](https://icoconvert.com) or [convertio.co](https://convertio.co/jpg-ico/).

## Build Scripts

| Command | Description |
|---------|-------------|
| `npm run dist` | Full build + Windows installer (.exe) |
| `npm run dist:portable` | Full build + portable .exe (no install) |

## Deliver to Client

1. Run `npm run dist`
2. Send `dist/HM-Traders-Setup-1.0.0.exe` to your client
3. Client runs the .exe → follows installer → app installs
4. App appears in Start Menu under "Aurelium Soft" → "HM Traders"

## Requirements

- Node.js 18+ 
- Windows (for building Windows installer) or use WINE on Linux/macOS
- ~500MB free disk for build cache
