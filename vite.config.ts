import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative paths so the same build works at the site root or in a sub-folder
  // such as https://yourname.github.io/behavior-log/ (GitHub Pages).
  base: './',
});
