const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "tests",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
  },
  projects: [
    {
      name: "chromium",
      use: {
        browserName: "chromium",
        launchOptions: { executablePath: process.env.CHROME_BIN },
      },
    },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: { command: "node tests/server.cjs", url: "http://127.0.0.1:4173" },
});
