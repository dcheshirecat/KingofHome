import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths so the bundle works inside the Android WebView
  plugins: [react()],
  // Older Android System WebViews are Chromium-based; target a conservative version.
  build: { chunkSizeWarningLimit: 2000, target: ['chrome80', 'es2020'] },
});
