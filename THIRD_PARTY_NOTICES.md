# Third-party notices

## Prometheus

Based on Prometheus by Elias Oelschner, https://github.com/prometheus-lua/Prometheus

Copyright (c) 2025 Elias Oelschner

The standalone one-click service uses a modified build of
[Prometheus at a98c50165f2a53f6d765a82eee60dfea53803445](https://github.com/prometheus-lua/Prometheus/tree/a98c50165f2a53f6d765a82eee60dfea53803445).
Its [custom license](https://github.com/prometheus-lua/Prometheus/blob/a98c50165f2a53f6d765a82eee60dfea53803445/LICENSE)
applies separately from the MIT license for original BLACKMAMER code.

The Docker build downloads the pinned source, preserves the full license
at `/app/vendor/prometheus/LICENSE`, and applies `prometheus-compat-patch.js`
to ProxifyLocals and AntiTamper. The changes handle multiple return values
and error locations in nested execution. The service uses a custom profile
in `prometheus-maximal.lua` before the V4 compiler. The local V4 CLI and
Server Vault paths do not run this preprocessor.

When redistributing Prometheus, retain the copyright and permission notices.
Keep the attribution above visible in the public web UI of a hosted service
and in the README of a modified distribution. The generated-output exception
in section 4 covers artifacts produced by Prometheus. It does not remove
attribution requirements for the tool or hosted service.

## Other dependencies

Express, cors, pg and their dependencies retain their respective licenses.
Consult the license files in the installed packages. The container also
includes system packages, Node.js, Lua 5.1 and LuaJIT under their own terms.
