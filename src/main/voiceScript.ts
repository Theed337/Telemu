/** PowerShell-Skript: hört mit der Spracherkennung von Windows auf Aktivierungswort und Fragen. Alles bleibt auf dem PC. */
export const VOICE_SCRIPT = String.raw`param([string]$Config, [int]$ParentId = 0, [string]$Wav = "")
$ErrorActionPreference = "Stop"
function Say($t) { [Console]::Out.WriteLine($t); [Console]::Out.Flush() }
try {
  Add-Type -AssemblyName System.Speech
  $cfg = Get-Content -Raw -Encoding UTF8 -LiteralPath $Config | ConvertFrom-Json
  $info = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers() | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq $cfg.lang } | Select-Object -First 1
  if (-not $info) { Say "error nolanguage"; exit 2 }
  $engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($info)
  $choices = New-Object System.Speech.Recognition.Choices
  foreach ($q in $cfg.questions) { foreach ($p in $q.phrases) {
    $choices.Add([System.Speech.Recognition.GrammarBuilder](New-Object System.Speech.Recognition.SemanticResultValue([string]$p, [string]$q.id)))
  } }
  function Build($withWake, $withQuestion, $name) {
    $b = New-Object System.Speech.Recognition.GrammarBuilder
    $b.Culture = $info.Culture
    if ($withWake) { $b.Append([string]$cfg.wake) }
    if ($withQuestion) { $b.Append($choices) }
    $g = New-Object System.Speech.Recognition.Grammar($b)
    $g.Name = $name
    $engine.LoadGrammar($g)
    return $g
  }
  $null = Build $true $true "full"
  $null = Build $true $false "wake"
  $alone = Build $false $true "alone"
  $alone.Enabled = $false
  # kurze Pause nach dem Aktivierungsspruch zulassen, bevor er allein gewertet wird
  $engine.EndSilenceTimeoutAmbiguous = [TimeSpan]::FromMilliseconds(1200)
  try { if ($Wav) { $engine.SetInputToWaveFile($Wav) } else { $engine.SetInputToDefaultAudioDevice() } } catch { Say "error nomic"; exit 3 }
  Say "ready"
  $until = [DateTime]::MinValue
  while ($true) {
    if ($Wav) { $r = $engine.Recognize() } else { $r = $engine.Recognize([TimeSpan]::FromSeconds(2)) }
    if ($r) {
      $name = $r.Grammar.Name
      $conf = [int]($r.Confidence * 100)
      if ($name -eq "wake") { if ($conf -ge 55) { $alone.Enabled = $true; $until = [DateTime]::Now.AddSeconds(7); Say "wake $conf" } }
      else {
        $need = if ($name -eq "alone") { 65 } else { 50 }
        if ($conf -ge $need) { Say ("ask " + $r.Semantics.Value + " " + $conf); $alone.Enabled = $false }
        else { Say "low $conf" }
      }
    } elseif ($Wav) { break }
    if ($alone.Enabled -and [DateTime]::Now -gt $until) { $alone.Enabled = $false }
    if ($ParentId -and -not (Get-Process -Id $ParentId -ErrorAction SilentlyContinue)) { break }
  }
} catch { Say ("error " + $_.Exception.Message) }
`;
