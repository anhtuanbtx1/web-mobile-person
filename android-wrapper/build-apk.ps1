$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$sdkRoot = $env:ANDROID_HOME
if (-not $sdkRoot) { $sdkRoot = $env:ANDROID_SDK_ROOT }
if (-not $sdkRoot -or -not (Test-Path $sdkRoot)) {
    throw "Set ANDROID_HOME or ANDROID_SDK_ROOT to your Android SDK directory."
}

$buildTools = Join-Path $sdkRoot "build-tools\37.0.0"
$androidJar = Join-Path $sdkRoot "platforms\android-37.0\android.jar"
foreach ($path in @($buildTools, $androidJar)) {
    if (-not (Test-Path $path)) { throw "Android SDK component not found: $path" }
}

$stage = Join-Path $PSScriptRoot "build-manual"
$sourceRes = Join-Path $PSScriptRoot "app\src\main\res"
$sourceJava = Join-Path $PSScriptRoot "app\src\main\java\vn\mobilelife\wallet\MainActivity.java"
$manifestSource = Join-Path $PSScriptRoot "app\src\main\AndroidManifest.xml"
$generated = Join-Path $stage "generated"
$classes = Join-Path $stage "classes"
$dex = Join-Path $stage "dex"
New-Item -ItemType Directory -Force -Path $stage, $generated, $classes, $dex | Out-Null
$localAndroidJar = Join-Path $stage "android.jar"
Copy-Item $androidJar $localAndroidJar -Force

$manifestText = [System.IO.File]::ReadAllText($manifestSource)
$manifestText = $manifestText.Replace('<manifest xmlns:android=', '<manifest package="vn.mobilelife.wallet" xmlns:android=')
$manifestPath = Join-Path $stage "AndroidManifest.xml"
[System.IO.File]::WriteAllText($manifestPath, $manifestText, [System.Text.UTF8Encoding]::new($false))

& (Join-Path $buildTools "aapt2.exe") compile --dir $sourceRes -o (Join-Path $stage "resources.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 resource compile failed." }
& (Join-Path $buildTools "aapt2.exe") link -I $androidJar --manifest $manifestPath --java $generated --custom-package "vn.mobilelife.wallet" --min-sdk-version 23 --target-sdk-version 35 --version-code 1 --version-name "1.0.0" --debug-mode -o (Join-Path $stage "base.apk") (Join-Path $stage "resources.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 resource link failed." }
& javac -source 8 -target 8 -bootclasspath $localAndroidJar -d $classes (Join-Path $generated "vn\mobilelife\wallet\R.java") $sourceJava
if ($LASTEXITCODE -ne 0) { throw "javac failed." }
& jar cf (Join-Path $stage "classes.jar") -C $classes .
if ($LASTEXITCODE -ne 0) { throw "Could not package compiled classes." }
& (Join-Path $buildTools "d8.bat") --lib $localAndroidJar --min-api 23 --output $dex (Join-Path $stage "classes.jar")
if ($LASTEXITCODE -ne 0) { throw "D8 dex conversion failed." }
& jar uf (Join-Path $stage "base.apk") -C $dex "classes.dex"
if ($LASTEXITCODE -ne 0) { throw "Could not add dex to APK." }
& (Join-Path $buildTools "zipalign.exe") -f -p 4 (Join-Path $stage "base.apk") (Join-Path $stage "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "APK zip alignment failed." }

$keystore = Join-Path $stage "debug.keystore"
if (-not (Test-Path $keystore)) {
    & keytool -genkeypair -keystore $keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
    if ($LASTEXITCODE -ne 0) { throw "Could not create the debug signing key." }
}
$outputDir = Join-Path $repoRoot "android-apk-output"
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$outputApk = Join-Path $outputDir "mobile-life.apk"
& (Join-Path $buildTools "apksigner.bat") sign --ks $keystore --ks-pass pass:android --key-pass pass:android --out (Join-Path $stage "mobile-life.apk") (Join-Path $stage "aligned.apk")
if ($LASTEXITCODE -ne 0) { throw "APK signing failed." }
Copy-Item (Join-Path $stage "mobile-life.apk") $outputApk -Force
& (Join-Path $buildTools "apksigner.bat") verify $outputApk
if ($LASTEXITCODE -ne 0) { throw "APK signature verification failed." }
Get-Item $outputApk | Select-Object FullName, Length
