<?php
use Illuminate\Support\Facades\Route;

require __DIR__.'/../php/report.php';

Route::get('/', fn() => response()->file(__DIR__.'/../public/index.html'));
Route::get('/notification', fn() => response()->json(reportNotification()));
Route::get('/events', fn() => response()->stream('streamReport', 200, [
    'Content-Type' => 'text/event-stream',
    'Cache-Control' => 'no-store',
    'X-Accel-Buffering' => 'no',
]));
