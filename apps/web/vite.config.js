import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var env = loadEnv(mode, '.', '');
    var plugins = [react()];
    // SINGLEFILE=1 inlines everything into one index.html — used for the desktop .exe build.
    if (process.env.SINGLEFILE)
        plugins.push(viteSingleFile());
    return {
        plugins: plugins,
        // Relative asset paths so the build also works when loaded over file:// (the Electron
        // overlay). With the default '/', assets resolve to the drive root and 404 → blank window.
        base: './',
        server: {
            port: 5173,
            open: true,
            // Forward /api/* to the Relay API server so the browser never holds the key.
            proxy: {
                '/api': {
                    target: env.VITE_API_TARGET || 'http://localhost:8787',
                    changeOrigin: true,
                },
            },
        },
    };
});
