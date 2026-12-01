@echo off
setlocal
if /I "%~1"=="machines" if /I "%~2"=="list" (
  echo Searching for image remotely... 1>&2
  echo [{"id":"mock-machine-1","state":"started"}]
  exit /b 0
)
if /I "%~1"=="fail" (
  echo fatal: permission denied 1>&2
  echo operation failed
  exit /b 7
)
echo unhandled mock-native-fly args: %* 1>&2
exit /b 1