@echo off
setlocal enabledelayedexpansion

echo ============================================================================
echo   BlastRadius - Codegeist 2026 Dual App-ID Zero-Lockout Forge Deployer
echo ============================================================================
echo.
echo   [1] Deploy App-A (Judge Sharing Link Build - Primary Devpost Entry)
echo       - Builds frontend, logs in, registers/deploys App-A, installs on site
echo       - Enable "Sharing" in Developer Console for judges. DO NOT submit App-A
echo         to Atlassian Marketplace (doing so locks its Sharing Link).
echo.
echo   [2] Register & Deploy App-B (Free Marketplace Review Ticket - Bonus #4)
echo       - Safely backs up App-A manifest.yml -> manifest.appA.bak.yml
echo       - Mints a separate App-B ID, deploys to production for Marketplace listing
echo       - Saves manifest.appB.bak.yml and restores App-A manifest.yml afterward
echo.
echo   [3] Offline Build + Full Compliance Verification Only (No Login Needed)
echo.

cd /d "%~dp0\.."
set /p MODE="Select mode [1/2/3]: "

if "%MODE%"=="3" goto :VERIFY_ONLY
if "%MODE%"=="1" goto :APP_A
if "%MODE%"=="2" goto :APP_B
echo [ERROR] Invalid selection.
pause
exit /b 1

:VERIFY_ONLY
echo.
echo [1/4] TypeScript type check...
call npm run test:types || goto :FAIL
echo [2/4] Unit & live MCP Server tests...
call npm run test:unit || goto :FAIL
echo [3/4] Offline manifest & compliance audit...
call npm run validate:manifest || goto :FAIL
echo [4/4] Production Custom UI build...
call npm run build || goto :FAIL
echo.
echo [DONE] All offline checks & builds passed!
pause
exit /b 0

:APP_A
echo.
echo [1/6] Running offline compliance audit & production build...
call npm run validate:manifest || goto :FAIL
call npm run build || goto :FAIL

echo [2/6] Logging into Atlassian Forge...
call npx forge login || goto :FAIL

echo [3/6] Registering App-A ID (only needed once)...
set /p DO_REG_A="First time registering App-A on this Atlassian account? (y/N): "
if /i "%DO_REG_A%"=="y" (
  call npx forge register || goto :FAIL
)

echo [4/6] Running Forge manifest lint...
call npx forge lint || goto :FAIL

echo [5/6] Deploying App-A to production environment...
call npx forge deploy -e production || goto :FAIL

echo [6/6] Installing App-A onto your Atlassian Cloud Developer Site...
call npx forge install -e production || goto :FAIL

echo.
echo ============================================================================
echo [SUCCESS] App-A is live!
echo Next step in Atlassian Developer Console (developer.atlassian.com/console):
echo   1. Open BlastRadius (App-A) -> Distribution -> Edit -> Enable Sharing.
echo   2. Copy the Installation Link into your Devpost submission.
echo   3. IMPORTANT: Do NOT submit App-A to Marketplace; use Mode [2] for App-B!
echo ============================================================================
pause
exit /b 0

:APP_B
echo.
if not exist "manifest.yml" (
  echo [ERROR] manifest.yml not found!
  goto :FAIL
)
echo [1/7] Backing up App-A manifest.yml -> manifest.appA.bak.yml ...
copy /y manifest.yml manifest.appA.bak.yml >nul || goto :FAIL

echo [2/7] Preparing fresh placeholder App ID for App-B registration...
powershell -NoProfile -Command "(Get-Content 'manifest.yml' -Raw) -replace 'ari:cloud:ecosystem::app/[A-Za-z0-9-]+', 'ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000' | Set-Content 'manifest.yml' -NoNewline" || goto :FAIL

echo [3/7] Running production frontend build...
call npm run build || goto :RESTORE_FAIL

echo [4/7] Logging into Atlassian Forge...
call npx forge login || goto :RESTORE_FAIL

echo [5/7] Minting dedicated App-B ID for Atlassian Marketplace...
call npx forge register || goto :RESTORE_FAIL

echo [6/7] Running Forge lint & deploying App-B to production...
call npx forge lint || goto :RESTORE_FAIL
call npx forge deploy -e production || goto :RESTORE_FAIL

echo [7/7] Saving App-B manifest -> manifest.appB.bak.yml and restoring App-A...
copy /y manifest.yml manifest.appB.bak.yml >nul
copy /y manifest.appA.bak.yml manifest.yml >nul

echo.
echo ============================================================================
echo [SUCCESS] App-B deployed & App-A manifest.yml safely restored!
echo Next step for Bonus Prize #4 (Best Marketplace Published App):
echo   1. Open developer.atlassian.com/console -> select the newly created App-B.
echo   2. Submit App-B as a FREE app on Atlassian Marketplace Partner Portal.
echo   3. Paste the Marketplace Review Ticket ID (or live listing URL) into Devpost.
echo ============================================================================
pause
exit /b 0

:RESTORE_FAIL
if exist "manifest.appA.bak.yml" (
  echo [ROLLBACK] Restoring manifest.appA.bak.yml -> manifest.yml ...
  copy /y manifest.appA.bak.yml manifest.yml >nul
)
:FAIL
echo.
echo [ERROR] Command failed. Review the output above and retry.
pause
exit /b 1
