<?php
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

if (PHP_SAPI === 'cli-server' && parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) === '/web.js') return false;

require __DIR__.'/vendor/autoload.php';
$app = Application::configure(basePath: __DIR__)
    ->withRouting(using: fn() => require __DIR__.'/routes.php')
    ->withExceptions()
    ->create();
$app->handleRequest(Request::capture());
