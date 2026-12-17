import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' lets the built app work from any GitHub Pages sub-folder
// (e.g. https://<user>.github.io/my-life-boutique/).
export default defineConfig({
  base: './',
  plugins: [react()],
});
