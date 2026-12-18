# Prometheus preprocessing benchmark

On 18 December 2026, all 30 runs matched the original program's standard
output. LuaJIT had a lower median elapsed time for each of the three fixtures
on this machine. The slowest sample took 15 seconds. Use the ranges below
when comparing runs on other machines.

| Fixture | Compiler runtime | Median (ms) | Min–max (ms) | Median output (bytes) |
| --- | --- | ---: | ---: | ---: |
| Loop and sum | Lua 5.1 | 3,364 | 2,583–5,290 | 130,902 |
| Loop and sum | LuaJIT | 1,879 | 1,657–3,595 | 127,513 |
| Closure | Lua 5.1 | 3,350 | 3,074–4,114 | 123,331 |
| Closure | LuaJIT | 2,241 | 2,033–4,075 | 123,629 |
| Twelve functions | Lua 5.1 | 5,981 | 4,422–15,027 | 289,073 |
| Twelve functions | LuaJIT | 2,860 | 2,504–5,687 | 289,276 |

[Raw results (CSV)](prometheus-benchmark.csv) ·
[Benchmark source](../tests/prometheus-compiler-benchmark.js) ·
[Upstream revision and patches](../THIRD_PARTY_NOTICES.md)

## What was timed

The test runs the same 11-step Prometheus profile with two compiler runtimes.
The target is always Lua 5.1. Wall time starts before preprocessing and
includes file and process overhead, execution of the transformed script
with Lua 5.1, and the stdout comparison. The reference run happens before
timing starts. Output size is the intermediate Lua source in bytes.

The outer V4 compiler, HTTP requests, Roblox and production traffic are
outside this measurement. The benchmark calls the preprocessor directly.
Some intermediates exceed the one-click pipeline's 192 KiB limit. A passing
row alone does not establish end-to-end compatibility.

## Reproduce

The [tested commit](https://github.com/sauqihaq/blackmamer-obfuscate/commit/5c679ea7e2d68f2aead844c31d937d548f2594a2)
ran under Ubuntu 26.04 LTS on WSL2, AMD Ryzen 7 7435HS, with a Windows-mounted
working tree. Versions were Node.js 22.22.1, Lua 5.1.5 and LuaJIT 2.1.1761786044.

Follow [the setup instructions](../CONTRIBUTING.md#test-the-two-stage-api)
through the compatibility patch. Run the following from the repository root.

```bash
set -e
for run in 1 2 3 4 5; do
  node tests/prometheus-compiler-benchmark.js > "benchmark-$run.log"
  grep '^BLACKMAMER_FULL_COMPILER_' "benchmark-$run.log"
done
```

Each invocation starts a fresh Node process and runs Lua 5.1 first for
each fixture, followed by LuaJIT. Check for three benchmark records and
a final `BLACKMAMER_FULL_COMPILER_PARITY_PASS` per invocation. Group
`elapsedMs` and `outputBytes` by fixture and runner. The third sorted
value of five is the median. No warm-up runs or outliers were removed.
Randomized output, fixed runner order, filesystem latency and background
load can affect these small samples.
