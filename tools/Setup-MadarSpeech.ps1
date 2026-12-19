param([string]$PythonPath = "python")
$ErrorActionPreference = "Stop"
& $PythonPath -m pip install "piper-tts==1.9.2"
if ($LASTEXITCODE -ne 0) { throw "Piper installation failed." }
Write-Host "Local Arabic speech dependency installed. Model files are included under Nop.Web/App_Data/MadarSpeech."
