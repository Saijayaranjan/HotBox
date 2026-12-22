// oxlint-disable effecttsgo/node-builtin-import -- one short system script per call; no Effect platform service wraps osascript here
import * as NodeChildProcess from "node:child_process";
import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";

import {
  type DesktopSpotifyCommand,
  DesktopSpotifyCommandSchema,
  type DesktopSpotifyState,
  DesktopSpotifyStateSchema,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Electron from "electron";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import * as DesktopIpc from "../DesktopIpc.ts";
import { windowsSpotify } from "./spotifyWindows.ts";
import {
  SPOTIFY_CONTROL_CHANNEL,
  SPOTIFY_GET_STATE_CHANNEL,
  SPOTIFY_STATE_CHANNEL,
} from "../channels.ts";

const APP_PATHS = ["/Applications/Spotify.app", `${NodeOS.homedir()}/Applications/Spotify.app`];
/** Spotify announces every play, pause and track change to the whole Mac under this name. */
const CHANGED = "com.spotify.client.PlaybackStateChanged";
const NOT_ALLOWED = "-1743";
const OFF: DesktopSpotifyState = { installed: false, denied: false, playing: false, track: null };

// Asking whether an app runs does not start it.
const READ_STATE = `
const spotify = Application("Spotify");
if (!spotify.running() || spotify.playerState() === "stopped") "null";
else {
  const track = spotify.currentTrack;
  JSON.stringify({
    playing: spotify.playerState() === "playing",
    track: {
      id: track.id(),
      title: track.name(),
      artist: track.artist(),
      artworkUrl: track.artworkUrl() || null,
      durationMs: track.duration(),
      positionMs: Math.round(spotify.playerPosition() * 1000),
    },
  });
}`;
function controlScript(command: DesktopSpotifyCommand): string {
  const spotify = 'Application("Spotify")';
  switch (command.action) {
    case "toggle":
      return `${spotify}.playpause()`;
    case "next":
      return `${spotify}.nextTrack()`;
    case "previous":
      return `${spotify}.previousTrack()`;
    case "open":
      return `${spotify}.activate()`;
    case "seek":
      return `${spotify}.playerPosition = ${command.positionMs / 1000}`;
  }
}

const decodeState = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.NullOr(
      Schema.Struct({
        playing: Schema.Boolean,
        track: DesktopSpotifyStateSchema.fields.track,
      }),
    ),
  ),
);

const runScript = (script: string) =>
  new Promise<string>((resolve, reject) => {
    NodeChildProcess.execFile(
      "/usr/bin/osascript",
      ["-l", "JavaScript", "-e", script],
      // The first call can wait on the macOS permission question.
      { timeout: 60_000 },
      (error, stdout) => (error ? reject(error) : resolve(stdout.trim())),
    );
  });

async function readState(): Promise<DesktopSpotifyState> {
  if (!APP_PATHS.some((path) => NodeFS.existsSync(path))) return OFF;
  try {
    const state = decodeState(await runScript(READ_STATE));
    return { ...OFF, installed: true, ...state };
  } catch (error) {
    return { ...OFF, installed: true, denied: String(error).includes(NOT_ALLOWED) };
  }
}

function sendState(state: DesktopSpotifyState): void {
  for (const window of Electron.BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send(SPOTIFY_STATE_CHANNEL, state);
  }
}

interface SpotifyHost {
  readonly read: () => Promise<DesktopSpotifyState>;
  readonly control: (command: DesktopSpotifyCommand) => Promise<void>;
  readonly close: () => void;
}

function macSpotify(): SpotifyHost {
  const announce = () => readState().then(sendState);
  const subscription = Electron.systemPreferences.subscribeNotification(CHANGED, () => {
    void announce();
  });
  return {
    read: readState,
    // Spotify does not announce a jump within a track, so every command reports back.
    control: (command) => runScript(controlScript(command)).then(announce, announce),
    close: () => Electron.systemPreferences.unsubscribeNotification(subscription),
  };
}

const NO_SPOTIFY: SpotifyHost = {
  read: () => Promise.resolve(OFF),
  control: () => Promise.resolve(),
  close: () => undefined,
};

/** Follows and controls the Spotify app on this computer. It needs no Spotify account access. */
export const installSpotify = Effect.fn("desktop.ipc.installSpotify")(function* () {
  const ipc = yield* DesktopIpc.DesktopIpc;
  const platform = yield* HostProcess.Platform;
  const host =
    platform === "darwin"
      ? macSpotify()
      : platform === "win32"
        ? windowsSpotify(sendState)
        : NO_SPOTIFY;
  yield* Effect.addFinalizer(() => Effect.sync(host.close));
  yield* ipc.handle(
    DesktopIpc.makeIpcMethod({
      channel: SPOTIFY_GET_STATE_CHANNEL,
      payload: Schema.Void,
      result: DesktopSpotifyStateSchema,
      handler: () => Effect.promise(host.read),
    }),
  );
  yield* ipc.handle(
    DesktopIpc.makeIpcMethod({
      channel: SPOTIFY_CONTROL_CHANNEL,
      payload: DesktopSpotifyCommandSchema,
      result: Schema.Void,
      handler: (command) => Effect.promise(() => host.control(command)),
    }),
  );
});
