# Android wrapper

This Android app opens the deployed wallet site in a WebView:
`https://mobile-life-two.vercel.app/`.

Build the debug APK on Windows PowerShell with Android SDK Build Tools 37.0.0 and platform 37 installed:

```powershell
$env:ANDROID_HOME = "C:\Users\<you>\AppData\Local\Android\Sdk"
.\android-wrapper\build-apk.ps1
```

The signed APK is written to `android-apk-output/mobile-life.apk`. It is a debug-signed installable APK and requires an internet connection to load the deployed site.
