<?php
/* Přijme poptávku z formuláře, pošle ji e-mailem majiteli a uloží zálohu do data/poptavky.csv */

header('Content-Type: application/json; charset=utf-8');

function odpoved($ok, $chyba = null, $kod = 200) {
    http_response_code($kod);
    echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'chyba' => $chyba], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') odpoved(false, 'Nepovolená metoda', 405);

// Honeypot – roboti vyplní skryté pole, předstíráme úspěch
if (!empty($_POST['web'])) odpoved(true);

$cfg = require __DIR__ . '/config.php';

function pole($nazev, $max = 200) {
    $v = trim((string)($_POST[$nazev] ?? ''));
    $v = str_replace(["\r", "\0"], '', $v);
    return mb_substr($v, 0, $max);
}

$jmeno   = str_replace("\n", ' ', pole('jmeno', 120));
$email   = filter_var(pole('email', 160), FILTER_VALIDATE_EMAIL);
$telefon = preg_replace('/[^0-9+ ()\-]/', '', pole('telefon', 40));
$prijezd = pole('prijezd', 10);
$odjezd  = pole('odjezd', 10);
$hoste   = in_array(pole('hoste', 2), ['1', '2'], true) ? pole('hoste', 2) : '2';
$zprava  = pole('zprava', 3000);

$datumOk = fn($d) => (bool)preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) && strtotime($d) !== false;

if ($jmeno === '' || !$email)                  odpoved(false, 'Vyplňte jméno a platný e-mail', 422);
if (!$datumOk($prijezd) || !$datumOk($odjezd)) odpoved(false, 'Neplatné datum', 422);
if ($odjezd <= $prijezd)                       odpoved(false, 'Odjezd musí být po příjezdu', 422);
if ($prijezd < date('Y-m-d'))                  odpoved(false, 'Příjezd je v minulosti', 422);

$noci = (int)round((strtotime($odjezd) - strtotime($prijezd)) / 86400);
$fmt  = fn($d) => date('j. n. Y', strtotime($d));

$text = "Nová poptávka z webu Glamping Walden\n"
      . "========================================\n\n"
      . "Termín:   {$fmt($prijezd)} – {$fmt($odjezd)} ($noci " . ($noci === 1 ? 'noc' : ($noci < 5 ? 'noci' : 'nocí')) . ")\n"
      . "Hosté:    $hoste\n\n"
      . "Jméno:    $jmeno\n"
      . "E-mail:   $email\n"
      . "Telefon:  " . ($telefon ?: '–') . "\n\n"
      . "Zpráva:\n" . ($zprava ?: '–') . "\n";

// Záloha do CSV (kdyby e-mail nedorazil)
$dir = __DIR__ . '/data';
if (!is_dir($dir)) @mkdir($dir, 0750, true);
$fp = @fopen("$dir/poptavky.csv", 'a');
if ($fp) {
    fputcsv($fp, [date('Y-m-d H:i:s'), $jmeno, $email, $telefon, $prijezd, $odjezd, $hoste, $zprava]);
    fclose($fp);
}

$predmet = '=?UTF-8?B?' . base64_encode("Poptávka: {$fmt($prijezd)} – {$fmt($odjezd)}, $jmeno") . '?=';
$hlavicky = implode("\r\n", [
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    'From: =?UTF-8?B?' . base64_encode($cfg['odesilatel_jmeno']) . '?= <' . $cfg['odesilatel_email'] . '>',
    'Reply-To: ' . $email,
]);

$odeslano = @mail($cfg['prijemce_email'], $predmet, $text, $hlavicky);

if (!$odeslano && !$fp) odpoved(false, 'Server nemohl poptávku zpracovat', 500);
odpoved(true);
