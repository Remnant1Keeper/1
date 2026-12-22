param([switch]$Build)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path $PSScriptRoot).Path
if (-not (Test-Path -LiteralPath (Join-Path $root 'package.json')) -and (Test-Path -LiteralPath (Join-Path (Split-Path $root -Parent) 'package.json'))) {
    $root = Split-Path $root -Parent
}
Set-Location -LiteralPath $root

function Stop-WithMessage([string]$Message) {
    Write-Host "`n[ОШИБКА] $Message" -ForegroundColor Red
    Write-Host 'Проверьте сообщение выше. Это окно можно закрыть после прочтения.' -ForegroundColor Yellow
    exit 1
}

Write-Host ''
Write-Host '==============================================' -ForegroundColor DarkCyan
Write-Host '       ИНТЕРАКТИВНЫЙ УРОК — ЗАПУСК' -ForegroundColor Cyan
Write-Host '==============================================' -ForegroundColor DarkCyan
Write-Host "Папка проекта: $root"

$nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
    Stop-WithMessage 'Не найден Node.js или npm. Установите Node.js LTS (версия 20.19+ или 22.12+) с https://nodejs.org/ , затем снова запустите BAT.'
}

try { $nodeVersion = [version]((& node.exe -p 'process.versions.node').Trim()) }
catch { Stop-WithMessage 'Не удалось определить версию Node.js.' }
if (($nodeVersion.Major -lt 20) -or ($nodeVersion.Major -eq 20 -and $nodeVersion -lt [version]'20.19.0') -or ($nodeVersion.Major -eq 22 -and $nodeVersion -lt [version]'22.12.0')) {
    Stop-WithMessage "Установлен Node.js $nodeVersion. Для Vite 7 нужна версия 20.19+ или 22.12+. Обновите Node.js с https://nodejs.org/."
}
if ($nodeVersion.Major -eq 21 -or $nodeVersion.Major -gt 22) {
    Write-Host "Предупреждение: версия Node.js $nodeVersion может не поддерживаться Vite 7." -ForegroundColor Yellow
}

$vite = Join-Path $root 'node_modules\vite\bin\vite.js'
if (-not (Test-Path -LiteralPath $vite)) {
    Write-Host '`nЗависимости проекта ещё не установлены. Выполняю npm ci...' -ForegroundColor Cyan
    & npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) {
        Write-Host '`nnpm ci не завершился успешно. Пробую npm install...' -ForegroundColor Yellow
        & npm.cmd install --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) {
            Stop-WithMessage 'Не удалось установить зависимости. Проверьте подключение к интернету и повторите запуск. Подробности npm показаны выше.'
        }
    }
}
if (-not (Test-Path -LiteralPath $vite)) {
    Stop-WithMessage 'После установки не найден Vite. Удалите node_modules и повторите запуск при работающем интернете.'
}

if ($Build) {
    Write-Host '`nСобираю проект...' -ForegroundColor Cyan
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'Сборка завершилась с ошибкой. Исправьте ошибку npm, показанную выше.' }
    if (-not (Test-Path -LiteralPath (Join-Path $root 'dist\index.html'))) {
        Stop-WithMessage 'Команда сборки завершилась, но dist\index.html не создан.'
    }
}

# Выбираем свободный локальный порт, чтобы не конфликтовать с другими приложениями.
$probe = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$probe.Start()
$port = ([System.Net.IPEndPoint]$probe.LocalEndpoint).Port
$probe.Stop()

if ($Build) {
    $serverCommand = 'npm run preview -- --host 127.0.0.1 --port ' + $port + ' --strictPort'
    $url = "http://127.0.0.1:$port/"
    $label = 'собранная версия (preview)'
} else {
    $serverCommand = 'npm run dev -- --host 127.0.0.1 --port ' + $port + ' --strictPort'
    $url = "http://127.0.0.1:$port/"
    $label = 'режим разработки Vite'
}
$cmdLine = 'cd /d "' + $root + '" && ' + $serverCommand
try {
    Start-Process -FilePath $env:ComSpec -ArgumentList @('/d', '/k', $cmdLine) -WorkingDirectory $root | Out-Null
} catch {
    Stop-WithMessage "Не удалось открыть окно сервера: $($_.Exception.Message)"
}

Write-Host "`nОжидаю готовности сервера ($label)..." -ForegroundColor Cyan
$ready = $false
for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Milliseconds 500
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $async = $client.BeginConnect('127.0.0.1', $port, $null, $null)
        if ($async.AsyncWaitHandle.WaitOne(300) -and $client.Connected) {
            $client.EndConnect($async)
            $ready = $true
            break
        }
    } catch { }
    finally { $client.Dispose() }
}
if (-not $ready) {
    Stop-WithMessage "Сервер не запустился за 30 секунд. Посмотрите окно сервера: там будет точная ошибка npm/Vite."
}
try {
    $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5
    if ($response.StatusCode -lt 200 -or $response.StatusCode -ge 400) { throw "HTTP $($response.StatusCode)" }
} catch {
    Stop-WithMessage "Сервер открыл порт, но не отдал страницу. Проверьте окно сервера. Подробности: $($_.Exception.Message)"
}

Write-Host "`nУрок доступен: $url" -ForegroundColor Green
Write-Host 'Открываю браузер...' -ForegroundColor Green
Start-Process $url
Write-Host '`nОкно сервера открыто отдельно. Не закрывайте его, пока пользуетесь уроком.'
Write-Host 'Для остановки сервера нажмите Ctrl+C в окне сервера.' -ForegroundColor Gray
