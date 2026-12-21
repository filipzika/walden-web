<?php
/* Vrací obsazenost ve formátu {"aktualizovano": ISO, "obsazeno": [{"od": "YYYY-MM-DD", "do": "YYYY-MM-DD"}]}
   Spojuje iCal kalendáře (Booking apod.) a ručně blokované termíny z data/obsazenost.json. */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$cfg = require __DIR__ . '/config.php';
$cacheFile = __DIR__ . '/data/kalendar-cache.json';

if (is_file($cacheFile) && time() - filemtime($cacheFile) < $cfg['cache_sekund']) {
    readfile($cacheFile);
    exit;
}

function ical_datum($radek) {
    // DTSTART;VALUE=DATE:20261219  nebo  DTSTART:20261219T140000Z
    if (preg_match('/:(\d{4})(\d{2})(\d{2})/', $radek, $m)) {
        return "$m[1]-$m[2]-$m[3]";
    }
    return null;
}

function nacti_ical($url) {
    $ctx = stream_context_create(['http' => ['timeout' => 8, 'user_agent' => 'GlampingWalden-Kalendar/1.0']]);
    $ics = @file_get_contents($url, false, $ctx);
    if ($ics === false) {
        throw new RuntimeException('Nelze stáhnout kalendář');
    }
    $ics = preg_replace("/\r\n[ \t]/", '', $ics); // spojení zalomených řádků
    $vysledek = [];
    foreach (explode('BEGIN:VEVENT', $ics) as $i => $blok) {
        if ($i === 0) continue;
        $od = $do = null;
        foreach (preg_split('/\r?\n/', $blok) as $radek) {
            if (strpos($radek, 'DTSTART') === 0) $od = ical_datum($radek);
            if (strpos($radek, 'DTEND') === 0) $do = ical_datum($radek);
        }
        if ($od && !$do) $do = date('Y-m-d', strtotime("$od +1 day"));
        if ($od && $do) $vysledek[] = ['od' => $od, 'do' => $do];
    }
    return $vysledek;
}

$obsazeno = [];
$chyba = false;

foreach ($cfg['ical_urls'] as $url) {
    try {
        $obsazeno = array_merge($obsazeno, nacti_ical($url));
    } catch (Throwable $e) {
        $chyba = true;
    }
}

$rucni = __DIR__ . '/../data/rucni-blokace.json';
if (is_file($rucni)) {
    $data = json_decode(file_get_contents($rucni), true);
    if (!empty($data['obsazeno'])) {
        foreach ($data['obsazeno'] as $r) {
            if (!empty($r['od']) && !empty($r['do'])) $obsazeno[] = ['od' => $r['od'], 'do' => $r['do']];
        }
    }
}

// Minulé termíny nejsou potřeba
$dnes = date('Y-m-d');
$obsazeno = array_values(array_filter($obsazeno, fn($r) => $r['do'] > $dnes));
usort($obsazeno, fn($a, $b) => strcmp($a['od'], $b['od']));

$json = json_encode(['aktualizovano' => date('c'), 'obsazeno' => $obsazeno], JSON_UNESCAPED_UNICODE);

// Když se iCal nepodařilo stáhnout, necacheujeme – příště se zkusí znovu
if (!$chyba) {
    @file_put_contents($cacheFile, $json, LOCK_EX);
} elseif (is_file($cacheFile)) {
    readfile($cacheFile); // radši starší úplná data než neúplná
    exit;
}

echo $json;
