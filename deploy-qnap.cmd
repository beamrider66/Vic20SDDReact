@echo off
setlocal

set "DEPLOY_TARGET=\\qnap\qweb\vic20sdd"

pushd "%~dp0" || (
  echo ERROR: Unable to open the project directory.
  exit /b 1
)

if not exist "%DEPLOY_TARGET%\" (
  echo ERROR: QNAP deployment target is unavailable: %DEPLOY_TARGET%
  popd
  exit /b 1
)

echo Building VIC-20 Screen Designer for %DEPLOY_TARGET%...
call npm run build -- --base ./
if errorlevel 1 (
  echo ERROR: Production build failed.
  popd
  exit /b 1
)

echo Deploying production files...
rem /MIR removes obsolete hashed assets left by earlier deployments.
robocopy "dist" "%DEPLOY_TARGET%" /MIR /R:2 /W:1 /NFL /NDL /NP
set "ROBOCOPY_RESULT=%ERRORLEVEL%"

if %ROBOCOPY_RESULT% GEQ 8 (
  echo ERROR: Deployment failed with Robocopy exit code %ROBOCOPY_RESULT%.
  popd
  exit /b %ROBOCOPY_RESULT%
)

echo Deployment completed successfully.
popd
exit /b 0
