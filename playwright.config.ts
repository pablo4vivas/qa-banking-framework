import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL: 'http://127.0.0.1:8080',
    headless: true,
  },
  webServer: [
    {
      command: 'python3 -m http.server 8080 --directory app',
      url: 'http://127.0.0.1:8080',
      reuseExistingServer: true,
    },
    {
      command: 'node api/server.js',
      url: 'http://127.0.0.1:3001/health',
      reuseExistingServer: true,
    }
  ],
});
