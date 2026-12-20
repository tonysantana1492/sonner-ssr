# Sonner SSR backend examples

Run one of the four servers and open [the example](http://127.0.0.1:8090/). Each serves the same browser client and a read-only report. Choose **Fetch JSON** or **Run live export**, expand the result and copy the reference. A second run closes the previous stream.

## In the repository

From the repository root, install the development dependencies and run `npm run build`. Choose a launcher.

```sh
npm run example:backend -- python
npm run example:backend -- php
npm run example:backend -- go
composer install -d examples/backends/laravel --no-scripts
npm run example:backend -- laravel
```

Only Laravel needs Composer. Each launcher stages the local Web Component in public/web.js. Set PORT to change the local port. Append `--test` to the launcher command to verify the JSON, SSE sequence and clipboard in Playwright Chromium.

## From the playground ZIP

The ZIP includes the compiled browser module. From the extracted directory run one of these commands. No JavaScript build is needed.

| Runtime | Command |
| --- | --- |
| Python 3.9+ | `python3 python/server.py 8090` |
| PHP 8.2+ | `php -S 127.0.0.1:8090 -t public php/router.php` |
| Go 1.22+ | `go run go/main.go 8090` |
| Laravel 12 with PHP 8.2+, PDO, DOM and mbstring | `composer install -d laravel --no-scripts` then `php -S 127.0.0.1:8090 -t public laravel/index.php` |

Laravel shares the PHP report builder and uses a minimal application with stateless routes. Its development server serves the static module from public/.

## Wire format

GET /notification returns the full document in notice.json. GET /events streams three SSE messages at 10%, 60% and 100%. Each frame carries a stable id, increasing seq, state, sentAt in milliseconds, the full notification and a done flag. The final frame closes the subscription. Keep the title and progress block positions if editing this fixture. The client only performs local copy and dismiss actions.

These loopback development examples simulate a new report per connection. In production, authenticate the stream, scope jobs to the current owner, disable proxy buffering, persist progress and resume with increasing sequence numbers. Authorize any business action on the server and reject stale commands. Use a streaming-capable server with bounded connections and timeouts.
