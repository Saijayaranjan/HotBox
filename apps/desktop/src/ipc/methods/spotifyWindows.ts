// oxlint-disable effecttsgo/node-builtin-import -- one long-lived PowerShell helper; no Effect platform service covers its line protocol
import * as NodeBuffer from "node:buffer";
import * as NodeChildProcess from "node:child_process";
import * as NodeReadline from "node:readline";

import {
  type DesktopSpotifyCommand,
  type DesktopSpotifyState,
  DesktopSpotifyStateSchema,
} from "@t3tools/contracts";
import * as Schema from "effect/Schema";

const RESTART_AFTER_MS = 30_000;
const OFF: DesktopSpotifyState = { installed: false, denied: false, playing: false, track: null };

/**
 * Windows keeps what every player is doing in its media controls, which PowerShell can reach. The
 * helper prints the state as one JSON line whenever it changes and takes one command per line.
 */
const HELPER = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
  $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
function Await($operation, $type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($operation))
  [void]$task.Wait(3000)
  $task.Result
}
$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties, Windows.Media.Control, ContentType = WindowsRuntime]
$streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType, Windows.Storage.Streams, ContentType = WindowsRuntime]
$manager = Await ($managerType::RequestAsync()) $managerType
$installed = Test-Path 'Registry::HKEY_CLASSES_ROOT\\spotify'
function Get-Spotify { $manager.GetSessions() | Where-Object { $_.SourceAppUserModelId -match 'spotify' } | Select-Object -First 1 }
function Get-Cover($reference) {
  if (-not $reference) { return $null }
  try {
    $source = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead((Await ($reference.OpenReadAsync()) $streamType))
    $copy = New-Object System.IO.MemoryStream
    $source.CopyTo($copy)
    if ($copy.Length -eq 0) { return $null }
    'data:image/png;base64,' + [Convert]::ToBase64String($copy.ToArray())
  } catch { $null }
}
$lastKey = $null; $lastPosition = 0; $lastAt = Get-Date; $coverFor = $null; $cover = $null; $coverTries = 0
$pending = [Console]::In.ReadLineAsync()
while ($true) {
  $force = $false
  if ($pending.IsCompleted) {
    if ($null -eq $pending.Result) { exit }
    $parts = $pending.Result.Split(' ')
    $pending = [Console]::In.ReadLineAsync()
    $session = Get-Spotify
    try {
      switch ($parts[0]) {
        'open' { Start-Process 'spotify:' }
        'toggle' { if ($session) { [void](Await ($session.TryTogglePlayPauseAsync()) ([bool])) } }
        'next' { if ($session) { [void](Await ($session.TrySkipNextAsync()) ([bool])) } }
        'previous' { if ($session) { [void](Await ($session.TrySkipPreviousAsync()) ([bool])) } }
        'seek' { if ($session) { [void](Await ($session.TryChangePlaybackPositionAsync([long]$parts[1] * 10000)) ([bool])) } }
        'state' { }
      }
    } catch { }
    $force = $true
  }
  $state = @{ installed = [bool]$installed; denied = $false; playing = $false; track = $null }
  $key = 'none'; $position = 0
  try {
    $session = Get-Spotify
    if ($session) {
      $media = Await ($session.TryGetMediaPropertiesAsync()) $propertiesType
      if ($media -and $media.Title) {
        $playing = $session.GetPlaybackInfo().PlaybackStatus.ToString() -eq 'Playing'
        $time = $session.GetTimelineProperties()
        $position = $time.Position.TotalMilliseconds
        if ($playing -and $time.LastUpdatedTime.Year -gt 2000) { $position += ([DateTimeOffset]::Now - $time.LastUpdatedTime).TotalMilliseconds }
        $length = $time.EndTime.TotalMilliseconds
        $id = $media.Title + '|' + $media.Artist + '|' + $media.AlbumTitle
        # The cover can arrive a moment after the title.
        if ($coverFor -ne $id) { $coverFor = $id; $cover = $null; $coverTries = 0 }
        if (-not $cover -and $coverTries -lt 6) { $coverTries++; $cover = Get-Cover $media.Thumbnail }
        $state.installed = $true
        $state.playing = $playing
        $state.track = @{ id = $id; title = $media.Title; artist = $media.Artist; artworkUrl = $cover
          durationMs = [Math]::Round($length); positionMs = [Math]::Round([Math]::Max(0, [Math]::Min($position, $length))) }
        $key = $id + '|' + $playing + '|' + [bool]$cover + '|' + [Math]::Round($length)
      }
    }
  } catch { }
  $expected = $lastPosition
  if ($state.playing) { $expected += ((Get-Date) - $lastAt).TotalMilliseconds }
  if ($force -or $key -ne $lastKey -or [Math]::Abs($position - $expected) -gt 1500) {
    $lastKey = $key; $lastPosition = $position; $lastAt = Get-Date
    [Console]::Out.WriteLine((ConvertTo-Json $state -Compress -Depth 4))
    [Console]::Out.Flush()
  }
  Start-Sleep -Milliseconds 300
}`;

const decodeState = Schema.decodeUnknownOption(Schema.fromJsonString(DesktopSpotifyStateSchema));

export function windowsSpotify(onState: (state: DesktopSpotifyState) => void) {
  let helper: NodeChildProcess.ChildProcessWithoutNullStreams | null = null;
  let startedAt = -Infinity;
  let latest = OFF;
  let closed = false;

  const run = () => {
    if (helper || closed || performance.now() - startedAt < RESTART_AFTER_MS) return;
    startedAt = performance.now();
    const child = NodeChildProcess.spawn(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-EncodedCommand",
        NodeBuffer.Buffer.from(HELPER, "utf16le").toString("base64"),
      ],
      { windowsHide: true },
    );
    helper = child;
    const gone = () => {
      if (helper !== child) return;
      helper = null;
      latest = OFF;
      if (!closed) onState(OFF);
    };
    child.on("error", gone);
    child.on("exit", gone);
    // A write to a helper that just ended must not take the app down with it.
    child.stdin.on("error", () => undefined);
    NodeReadline.createInterface({ input: child.stdout }).on("line", (line) => {
      const state = decodeState(line);
      if (state._tag === "None") return;
      latest = state.value;
      onState(latest);
    });
  };
  const send = (line: string) => {
    run();
    helper?.stdin.write(`${line}\n`);
  };
  return {
    read: async () => {
      // The helper answers through `onState`; this returns what is known until then.
      send("state");
      return latest;
    },
    control: async (command: DesktopSpotifyCommand) => {
      send(command.action === "seek" ? `seek ${command.positionMs}` : command.action);
    },
    close: () => {
      closed = true;
      helper?.kill();
    },
  };
}
