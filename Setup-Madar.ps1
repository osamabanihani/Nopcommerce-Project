$ErrorActionPreference='Stop'
$madarRoot=$PSScriptRoot
$solutionRoot=Join-Path $madarRoot 'src/'
dotnet build (Join-Path $madarRoot 'src/Presentation/Nop.Web/Nop.Web.csproj') --verbosity quiet
if($LASTEXITCODE){throw 'Web build failed'}
foreach($plugin in @('CliqDemo','Shipping.FixedByWeightByTotal')) {
$project=if($plugin -eq 'CliqDemo'){'Nop.Plugin.Payments.CliqDemo'}else{'Nop.Plugin.Shipping.FixedByWeightByTotal'}
dotnet build (Join-Path $madarRoot "src/Plugins/$project/$project.csproj") "-p:SolutionDir=$solutionRoot" -p:BuildProjectReferences=false --verbosity quiet
if($LASTEXITCODE){throw "Plugin build failed: $project"}
}
