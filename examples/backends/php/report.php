<?php
function reportNotification(): array {
    return json_decode(file_get_contents(__DIR__.'/../notice.json'), true, flags: JSON_THROW_ON_ERROR);
}

function streamReport(): void {
    foreach ([10, 60, 100] as $i => $percent) {
        $doc = reportNotification();
        $done = $percent === 100;
        if (!$done) {
            $doc['type'] = 'info';
            $doc['content'][0]['text'] = 'Preparing report';
            $doc['content'][2]['value'] = $percent;
            unset($doc['expanded']);
        }
        $frame = [
            'id' => $doc['id'], 'seq' => $i + 1, 'state' => $done ? 'ready' : 'working',
            'notification' => $doc, 'done' => $done, 'sentAt' => (int)(microtime(true) * 1000),
        ];
        echo 'data: '.json_encode($frame, JSON_THROW_ON_ERROR)."\n\n";
        if (ob_get_level()) ob_flush();
        flush();
        if ($done || connection_aborted()) return;
        usleep(600000);
    }
}
