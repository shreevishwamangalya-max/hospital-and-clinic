import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir: './e2e', workers: 1, fullyParallel: false, timeout: 45000,
 reporter: [['list'], ['html',{open:'never'}]],
 use:{baseURL:'http://127.0.0.1:8788',headless:true,trace:'retain-on-failure'},
 webServer:{
  command:'node tests/start-local.mjs',
  url:'http://127.0.0.1:8788/',
  reuseExistingServer:false,timeout:120000,
 }
});
