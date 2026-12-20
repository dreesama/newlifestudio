$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$StudioDir = Split-Path -Parent $ScriptDir

$AndroidSdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$BuildTools = Join-Path $AndroidSdk "build-tools\36.0.0"
if (!(Test-Path $BuildTools)) {
  $BuildTools = (Get-ChildItem (Join-Path $AndroidSdk "build-tools") | Sort-Object Name -Descending | Select-Object -First 1).FullName
}
$PlatformJar = Join-Path $AndroidSdk "platforms\android-35\android.jar"
if (!(Test-Path $PlatformJar)) {
  $PlatformJar = Join-Path (Get-ChildItem (Join-Path $AndroidSdk "platforms") | Sort-Object Name -Descending | Select-Object -First 1).FullName "android.jar"
}

$JbrBin = "C:\Program Files\Android\Android Studio\jbr\bin"
if (!(Test-Path $JbrBin)) {
  $JbrBin = (Get-ChildItem "C:\Program Files\Java\jdk*" | Sort-Object Name -Descending | Select-Object -First 1).FullName + "\bin"
}

$Javac = Join-Path $JbrBin "javac.exe"
$Keytool = Join-Path $JbrBin "keytool.exe"
$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$Zipalign = Join-Path $BuildTools "zipalign.exe"
$Apksigner = Join-Path $BuildTools "apksigner.bat"

$BuildDir = Join-Path $ScriptDir "build"
$ResDir = Join-Path $ScriptDir "res"
$MipmapDir = Join-Path $ResDir "mipmap-xhdpi"
$GenDir = Join-Path $BuildDir "gen"
$ObjDir = Join-Path $BuildDir "obj"
$DexDir = Join-Path $BuildDir "dex"
$FlatDir = Join-Path $BuildDir "res-flat"

New-Item -ItemType Directory -Force -Path $MipmapDir, $GenDir, $ObjDir, $DexDir, $FlatDir | Out-Null

# Copy New Life Church logo as launcher icon
$LogoSrc = Join-Path $StudioDir "public\brand\new-life-logo.png"
if (Test-Path $LogoSrc) {
  Copy-Item -Force $LogoSrc (Join-Path $MipmapDir "ic_launcher.png")
}

Write-Host "1/6 Compiling Android resources (aapt2)..."
& $Aapt2 compile --dir $ResDir -o (Join-Path $FlatDir "res.zip")
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "2/6 Linking AndroidManifest & resources..."
$BaseApk = Join-Path $BuildDir "base.apk"
& $Aapt2 link `
  -I $PlatformJar `
  --manifest (Join-Path $ScriptDir "AndroidManifest.xml") `
  -R (Join-Path $FlatDir "res.zip") `
  --java $GenDir `
  -o $BaseApk `
  --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3/6 Compiling Java sources (JDK 11 bytecode)..."
$JavaFiles = @(
  (Join-Path $ScriptDir "src\com\newlife\broadcastremote\MainActivity.java"),
  (Join-Path $ScriptDir "src\com\newlife\broadcastremote\CameraStreamActivity.java")
)
$RJava = Join-Path $GenDir "com\newlife\broadcastremote\R.java"
if (Test-Path $RJava) { $JavaFiles += $RJava }

& $Javac --release 11 -classpath $PlatformJar -d $ObjDir $JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4/6 Converting bytecode to Dalvik DEX (d8)..."
$ClassFiles = Get-ChildItem -Path $ObjDir -Filter "*.class" -Recurse | Select-Object -ExpandProperty FullName
$env:JAVA_HOME = Split-Path -Parent $JbrBin
& $D8 --lib $PlatformJar --min-api 24 --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "5/6 Packaging classes.dex into APK & zipaligning..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$UnalignedApk = Join-Path $BuildDir "unaligned.apk"
Copy-Item -Force $BaseApk $UnalignedApk
$zip = [System.IO.Compression.ZipFile]::Open($UnalignedApk, [System.IO.Compression.ZipArchiveMode]::Update)
try {
  $existing = $zip.GetEntry("classes.dex")
  if ($existing) { $existing.Delete() }
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $DexDir "classes.dex"), "classes.dex", [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
} finally {
  $zip.Dispose()
}

$AlignedApk = Join-Path $BuildDir "aligned.apk"
& $Zipalign -f 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "6/6 Signing APK with release/debug studio key..."
$Keystore = Join-Path $ScriptDir "newlife-remote.jks"
if (!(Test-Path $Keystore)) {
  & $Keytool -genkeypair -v `
    -keystore $Keystore `
    -storepass newlife2026 `
    -keypass newlife2026 `
    -alias newliferemote `
    -keyalg RSA -keysize 2048 -validity 10000 `
    -dname "CN=New Life Broadcast Studio, OU=Media, O=New Life Church of Jesus Christ, L=Church, S=PH, C=PH"
  if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$OutDir = Join-Path $StudioDir "data\apk"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$FinalApk = Join-Path $OutDir "new-life-remote.apk"

& $Apksigner sign `
  --ks $Keystore `
  --ks-pass pass:newlife2026 `
  --key-pass pass:newlife2026 `
  --ks-key-alias newliferemote `
  --out $FinalApk `
  $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

& $Apksigner verify --verbose $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

$SizeKb = [Math]::Round((Get-Item $FinalApk).Length / 1KB, 1)
Write-Host "SUCCESS: Signed Android APK ready at $FinalApk ($SizeKb KB)"
