const config = {
  appId: 'dev.rustnet.browser',
  appName: 'RustNet Browser',
  webDir: 'dist',
  backgroundColor: '#0B0E17',
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0B0E17',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
