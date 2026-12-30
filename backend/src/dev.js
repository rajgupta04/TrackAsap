import dotenv from 'dotenv';

// Load machine-specific overrides before any module reads the shared .env.
dotenv.config({ path: '.env.development.local' });
await import('./server.js');
