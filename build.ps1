# Windows PowerShell 7. Run with explicit local SDK / JDK paths.
param(
 [Parameter(Mandatory)][string]$Jdk,
 [Parameter(Mandatory)][string]$Tools,
 [Parameter(Mandatory)][string]$AndroidJar,
 [Parameter(Mandatory)][string]$WebViewSdk,
 [Parameter(Mandatory)][string]$SigningDirectory,
 [Parameter(Mandatory)][string]$Output,
 [string]$KeyAlias='dode'
)
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$src=$PSScriptRoot
$build=Join-Path ([IO.Path]::GetFullPath($Output)) ('temp-'+[guid]::NewGuid().ToString('N'))
$win=Join-Path $Output 'DODE-Windows'
$sign=[IO.Path]::GetFullPath($SigningDirectory)
if($sign.StartsWith($src+'\',[StringComparison]::OrdinalIgnoreCase) -or $sign.StartsWith(([IO.Path]::GetFullPath($Output)+'\'),[StringComparison]::OrdinalIgnoreCase)){throw 'Keep signing material outside the repository and public exports.'}
foreach($dir in @($Output,$build,$win,$sign,"$build\classes","$build\dex","$win\web")){
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
}
$jar="$Jdk\bin\jar.exe"
$java="$Jdk\bin\java.exe"
$pass="$sign\store.pass"
$key="$sign\dode.p12"
if(!(Test-Path $key)){
  if(Test-Path $pass){throw 'Incomplete signing setup'}
  [IO.File]::WriteAllText($pass,[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(36)))
  & "$Jdk\bin\keytool.exe" -genkeypair -keyalg RSA -keysize 3072 -validity 10000 -alias $KeyAlias -dname 'CN=DODE' -keystore $key -storetype PKCS12 -storepass:file $pass -noprompt
}
& "$Tools\aapt2.exe" compile --dir "$src\android\res" -o "$build\resources.zip"
& "$Tools\aapt2.exe" link -o "$build\app.apk" -I $AndroidJar --manifest "$src\android\AndroidManifest.xml" -A "$src\web" "$build\resources.zip"
& "$Jdk\bin\javac.exe" -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AndroidJar;$Tools\core-lambda-stubs.jar" -d "$build\classes" "$src\android\MainActivity.java"
& $jar cf "$build\classes.jar" -C "$build\classes" .
& $java -cp "$Tools\lib\d8.jar" com.android.tools.r8.D8 --release --lib $AndroidJar --min-api 29 --output "$build\dex" "$build\classes.jar"
& $jar uf "$build\app.apk" -C "$build\dex" classes.dex
& "$Tools\zipalign.exe" -f -p 4 "$build\app.apk" "$build\aligned.apk"
& $java -jar "$Tools\lib\apksigner.jar" sign --ks $key --ks-key-alias $KeyAlias --ks-pass "file:$pass" --v4-signing-enabled false --out "$Output\DODE-Android.apk" "$build\aligned.apk"
& $java -jar "$Tools\lib\apksigner.jar" verify --verbose "$Output\DODE-Android.apk"
& "$Tools\zipalign.exe" -c 4 "$Output\DODE-Android.apk"
foreach($dll in 'Core','WinForms'){ Copy-Item -LiteralPath "$WebViewSdk\lib\net462\Microsoft.Web.WebView2.$dll.dll" -Destination $win }
Copy-Item -LiteralPath "$WebViewSdk\runtimes\win-x64\native\WebView2Loader.dll","$WebViewSdk\LICENSE.txt","$WebViewSdk\NOTICE.txt" -Destination $win
Get-ChildItem "$src\web" -File | Copy-Item -Destination "$win\web"
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ "/out:$win\DODE.exe" "/win32icon:$src\windows\Dode.ico" /r:System.Web.Extensions.dll /r:System.Net.Http.dll "/r:$win\Microsoft.Web.WebView2.Core.dll" "/r:$win\Microsoft.Web.WebView2.WinForms.dll" "$src\windows\Dode.cs"
Compress-Archive -LiteralPath $win -DestinationPath "$Output\DODE-Windows.zip" -Force
Get-FileHash "$Output\DODE-Windows.zip","$Output\DODE-Android.apk"

