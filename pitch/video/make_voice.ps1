# Renders one WAV per scene from narration.json using the built-in Windows voice.
param([string]$Voice = 'Microsoft Zira Desktop', [int]$Rate = 0)
Add-Type -AssemblyName System.Speech
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$out = Join-Path $here 'work\voice'
New-Item -ItemType Directory -Force $out | Out-Null
$scenes = Get-Content (Join-Path $here 'narration.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($s in $scenes) {
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $synth.SelectVoice($Voice)
  $synth.Rate = $Rate
  $synth.SetOutputToWaveFile((Join-Path $out "$($s.id).wav"))
  $synth.Speak($s.say)
  $synth.Dispose()
}
Get-ChildItem $out -Filter *.wav | Select-Object Name, Length
