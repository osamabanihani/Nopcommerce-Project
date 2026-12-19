param([string]$Database='MadarAutoStore',[string]$Server='localhost',[int]$Port=61484,[switch]$NoBrowser)
$ErrorActionPreference='Stop'
$projectRoot=Split-Path $PSScriptRoot -Parent
$sourceRoot=Join-Path $projectRoot 'src'
$appData=Join-Path $sourceRoot 'Presentation/Nop.Web/App_Data'
$configPath=Join-Path $appData 'appsettings.json'
if(!(Test-Path -LiteralPath $configPath)) {
 $settings=Get-Content -Raw -LiteralPath (Join-Path $appData 'appsettings.Madar.example.json') | ConvertFrom-Json
 $settings.ConnectionStrings.ConnectionString="Data Source=$Server;Initial Catalog=$Database;Integrated Security=True;Encrypt=True;TrustServerCertificate=True"
 $settings | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $configPath -Encoding utf8
}
Push-Location $projectRoot
try {
 & dotnet build 'src/Presentation/Nop.Web/Nop.Web.csproj' -v:minimal
 if($LASTEXITCODE -ne 0){throw 'Store build failed'}
 foreach($paymentPlugin in @('Nop.Plugin.Payments.CliqDemo','Nop.Plugin.Shipping.FixedByWeightByTotal','Nop.Plugin.Payments.PayPalCommerce')) {
  & dotnet build "src/Plugins/$paymentPlugin/$paymentPlugin.csproj" '-p:BuildProjectReferences=false' "-p:SolutionDir=$sourceRoot/" -v:minimal
  if($LASTEXITCODE -ne 0){throw "Plugin build failed: $paymentPlugin"}
 }
 if(!$NoBrowser){Start-Process "https://localhost:$Port/"}
 & dotnet run --no-build --no-launch-profile --project 'src/Presentation/Nop.Web/Nop.Web.csproj' --urls "https://localhost:$Port"
} finally {Pop-Location}
