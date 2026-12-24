# Vite production builds
|Metric|Before|After|Change|
|---|---:|---:|---|
|Initial JS kB|631.21|339.51|46.2% smaller|
|Initial gzip kB|187.71|102.79|45.2% smaller|
|Deferred workspace kB|included|293.59|Fetched for signed-in owners|
|Operation sheet kB|69.64|69.68|+0.04|
|CSS kB|125.44|125.44|Same hashed asset|
|Build seconds|2.48|4.12|1.64 slower in single samples|

Entry plus workspace is 633.10 kB before the sheet. Signed-in users may incur another round trip. No end-to-end speedup is established. Measure cold and warm entry, dashboard readiness, request counts by screen, upload duration, SQL latency and memory with 1, 5 and 20 units in staging. Browser startup was denied here. No measured throughput claim.
