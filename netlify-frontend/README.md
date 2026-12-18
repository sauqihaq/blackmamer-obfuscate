# BLACKMAMER STUDIO — Native V4 frontend

This directory contains a standalone frontend at `index.html`. The original live Netlify site is not modified simply by committing these files.

To publish through Netlify Git, use repo `sauqihaq/blackmamer-obfuscate`, branch `main`, **Publish directory** `netlify-frontend`, blank build command, blank base directory.

The frontend uses `https://blackmamer-obfuscate.onrender.com/api/obfuscate`.
Standalone one-click builds run the Prometheus preprocessor followed by
BLACKMAMER Maximum V4. Server Vault is a separate mode for authenticated
Roblox server scripts. Test generated Luau inside Roblox Studio.

Based on Prometheus by Elias Oelschner, https://github.com/prometheus-lua/Prometheus

Keep this credit visible in the public footer when deploying. See the
[third-party notices](../THIRD_PARTY_NOTICES.md) for the pinned license.

Run `node tests/frontend-smoke.js` from the repository root to validate the frontend JavaScript and payload.
