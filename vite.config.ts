import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative asset paths so the bundle works inside the Android WebView
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000 },
});
