# Contributing to BLACKMAMER

A small failing program, a clearer error message or a documentation fix
is a useful first contribution. For a vulnerability, follow the
[private reporting process](SECURITY.md).

## Run locally

Use Node.js 22, npm and Git. The examples below assume Ubuntu or WSL.
Install Lua 5.1 and LuaJIT for execution tests and a C++17 compiler for
native parity tests. From a fresh checkout, run these commands.

```bash
sudo apt-get install lua5.1 luajit g++
npm install --no-package-lock
npm run test:presets
CI=true npm run test:differential
node tests/vm4-lua51.js
g++ -O2 -std=c++17 -Wall -Wextra -Werror native/sealer.cpp -o native/bm-sealer
node tests/native-sealer.js
```

The differential suite checks 50 programs under two presets. Setting
`CI=true` makes a missing Lua 5.1 runtime fail the test instead of skipping it.

## Test the two-stage API

From the repository root, install the same pinned Prometheus revision used by
[Docker](Dockerfile). Use a fresh `vendor/prometheus` directory. The compatibility
patch modifies that checkout. Keep its license and attribution intact.

```bash
set -e
revision=a98c50165f2a53f6d765a82eee60dfea53803445
git init -q vendor/prometheus
git -C vendor/prometheus remote add origin https://github.com/prometheus-lua/Prometheus.git
git -C vendor/prometheus fetch --depth 1 origin "$revision"
git -C vendor/prometheus checkout -q --detach FETCH_HEAD
test "$(git -C vendor/prometheus rev-parse HEAD)" = "$revision"
node prometheus-compat-patch.js
BLACKMAMER_PROMETHEUS_LUA=luajit npm run test:v4
npm run benchmark:prometheus
```

The API test starts its own local server. Use a clean environment without
production credentials. For Luau changes, build the official Luau CLI as in
[the V4 workflow](.github/workflows/native-v4.yml) and run
`LUAU_BIN=/path/to/luau node tests/vm4-luau.js`. For website changes run
`node tests/frontend-smoke.js`.

## Propose a change

1. Fork the repository and branch from `main`. Keep each pull request focused.
2. For a bug, include a minimal input you can share, expected and actual
   behavior, target, preset and runtime version. Add a regression test.
3. Run relevant checks and record commands, results and any skipped tests.
   For performance claims, include hardware, sample count, raw results and
   what the timer covers. See [benchmark notes](docs/BENCHMARKS.md).
4. Review the diff for secrets, generated keys, binaries and vendored code.
   Submit only material you can contribute under the [project license](LICENSE).
   Identify any third-party code and include its notices.

To share an integration, [submit a usage report](https://github.com/sauqihaq/blackmamer-obfuscate/issues/new?template=usage.yml).
Only share public information you have permission to publish.
