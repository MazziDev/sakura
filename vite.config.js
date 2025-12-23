import { defineConfig } from 'vite';

// GitHub Pages serves your site under a subpath (usually /<repo>/).
// Using a relative base makes built asset URLs work regardless of the subpath.
export default defineConfig({
  base: './',
});
