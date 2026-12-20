<?php
require __DIR__.'/report.php';
header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    return;
}
switch (parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)) {
    case '/':
        header('Content-Type: text/html; charset=utf-8');
        readfile(__DIR__.'/../public/index.html');
        break;
    case '/web.js':
        header('Content-Type: text/javascript');
        readfile(__DIR__.'/../public/web.js');
        break;
    case '/notification':
        header('Content-Type: application/json');
        echo json_encode(reportNotification(), JSON_THROW_ON_ERROR);
        break;
    case '/events':
        header('Content-Type: text/event-stream');
        streamReport();
        break;
    default:
        http_response_code(404);
}
