const { FusesPlugin } = require('@electron-forge/plugin-fuses');
const { FuseV1Options, FuseVersion } = require('@electron/fuses');
const path = require('path');

module.exports = {
  packagerConfig: {
    asar: true,
    icon: path.join(__dirname, 'build', 'MH.ico'),
    // Optimize for faster startup
    prune: true,
    ignore: [
      /^\/src\/tests\//,
      /^\/\.git/,
      /^\/node_modules\/\.cache/,
      /^\/\.vscode/,
      /^\/\.idea/,
      /^\/README\.md$/,
      /^\/\.gitignore$/,
      /^\/\.eslintrc/,
      /^\/\.prettierrc/,
      /^\/webpack\.config/,
      /^\/tailwind\.config/,
      /^\/postcss\.config/,
    ],
    // Reduce bundle size
    extraResource: [],
    // Optimize for Windows
    win32metadata: {
      CompanyName: 'Tehseen Ihsan',
      ProductName: 'Scrap Manager',
      FileDescription: 'Scrap Management System',
      LegalCopyright: '© 2024 Tehseen Ihsan. All rights reserved.',
      OriginalFilename: 'ScrapManager.exe',
    },
  },
  rebuildConfig: {},
  makers: [
    {
      name: '@electron-forge/maker-squirrel',
      config: {
        name: 'ScrapManager',
        authors: 'Tehseen Ihsan',
        description: 'Professional Scrap Management System',
        iconUrl: 'build/MH.ico',
        setupIcon: 'build/MH.ico',
        loadingGif: 'build/loading.gif',
        noMsi: true,
        setupExe: 'ScrapManager-Setup.exe',
        setupMsi: 'ScrapManager-Setup.msi',
        // Optimize for faster installation
        remoteReleases: '',
        remoteToken: '',
        // Reduce installer size
        certificateFile: '',
        certificatePassword: '',
        signWithParams: '',
        // Faster installation
        skipUpdateIcon: true,
        skipUpdateVersion: true,
      },
    },
    {
      name: '@electron-forge/maker-zip',
      platforms: ['darwin'],
    },
    {
      name: '@electron-forge/maker-deb',
      config: {},
    },
    {
      name: '@electron-forge/maker-rpm',
      config: {},
    },
  ],
  plugins: [
    {
      name: '@electron-forge/plugin-auto-unpack-natives',
      config: {},
    },
    // Optimized fuses for better performance
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};
