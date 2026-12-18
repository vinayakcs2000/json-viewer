import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project sites are served from /REPOSITORY_NAME/.
// Set VITE_BASE_PATH in GitHub Actions; local development uses /.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE_PATH || '/'
});