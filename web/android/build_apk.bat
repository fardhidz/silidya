@echo off
set JAVA_HOME=C:\Users\Lenovo\.jdks\jbr-21.0.11
set ANDROID_HOME=C:\Users\Lenovo\AppData\Local\Android\Sdk
set PATH=%JAVA_HOME%\bin;%PATH%
echo Java version:
java -version
echo.
echo Building debug APK...
cd /d %~dp0
call gradlew.bat assembleDebug
echo.
echo Done. APK location:
echo app\build\outputs\apk\debug\app-debug.apk
