import type { DesktopSpotifyCommand, DesktopSpotifyState } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { PauseIcon, PlayIcon, SkipBackIcon, SkipForwardIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "../ui/button";
import { paintSpotify, readCoverColors, SPOTIFY_COLORS } from "./spotifyPixels";

type Track = NonNullable<DesktopSpotifyState["track"]>;

function formatTime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** What Spotify is playing on this computer, in pixels, with its controls. */
export function SidebarSpotify() {
  const gt = useGT();
  const [state, setState] = useState<DesktopSpotifyState | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- follows the Spotify app, which reports through the desktop process
  useEffect(() => {
    const bridge = window.desktopBridge;
    if (!bridge?.getSpotifyState || !bridge.onSpotifyState) return;
    let current = true;
    const stop = bridge.onSpotifyState(setState);
    void bridge.getSpotifyState().then(
      (initial) => {
        if (current) setState((live) => live ?? initial);
      },
      () => undefined,
    );
    return () => {
      current = false;
      stop();
    };
  }, []);
  if (!state?.installed) return null;
  const control = (command: DesktopSpotifyCommand) => {
    void window.desktopBridge?.controlSpotify?.(command);
  };
  if (state.track === null) {
    return (
      <button
        type="button"
        data-spotify-idle
        className="flex h-8 w-full cursor-pointer items-center gap-2.5 rounded-(--control-radius) px-(--sidebar-row-content-inset) text-left text-sidebar-muted-foreground text-sm outline-none hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
        onClick={() => control({ action: "open" })}
      >
        <span aria-hidden data-spotify-bars>
          <span />
          <span />
          <span />
          <span />
        </span>
        <span className="truncate">
          {state.denied ? gt`Allow Spotify in Privacy settings` : gt`Play something`}
        </span>
      </button>
    );
  }
  return <NowPlaying track={state.track} playing={state.playing} onControl={control} />;
}

function NowPlaying({
  track,
  playing,
  onControl,
}: {
  readonly track: Track;
  readonly playing: boolean;
  readonly onControl: (command: DesktopSpotifyCommand) => void;
}) {
  const gt = useGT();
  const stageRef = useRef<HTMLCanvasElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  /** Where the pointer is dragging to, until Spotify is told on release. */
  const draggedRef = useRef<number | null>(null);
  const liveRef = useRef({ track, playing, since: 0, changedAt: 0 });
  const [cover, setCover] = useState<{ image: HTMLImageElement; colors: readonly string[] }>();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- marks when Spotify last reported, so the canvas can run the clock from there
  useEffect(() => {
    const now = performance.now();
    const same = liveRef.current.track.id === track.id;
    liveRef.current = {
      track,
      playing,
      since: now,
      changedAt: same ? liveRef.current.changedAt : now,
    };
  }, [track, playing]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- loads the album cover so the canvas can draw it in pixels
  useEffect(() => {
    if (track.artworkUrl === null) return;
    let current = true;
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => {
      if (current) setCover({ image, colors: readCoverColors(image) });
    };
    image.src = track.artworkUrl;
    return () => {
      current = false;
    };
  }, [track.artworkUrl]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the cover, the bars and the progress to a canvas
  useEffect(() => {
    const canvas = stageRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let level = 0;
    let drawnAt = -Infinity;
    const draw = () => {
      if (document.hidden) return;
      const now = performance.now();
      // Behind another window, once a second keeps the time right.
      if (!document.hasFocus() && now - drawnAt < 1000) return;
      drawnAt = now;
      const live = liveRef.current;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0) return;
      const ratio = window.devicePixelRatio;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      level += ((live.playing ? 1 : 0) - level) * 0.18;
      const { durationMs } = live.track;
      const position =
        draggedRef.current ??
        Math.min(durationMs, live.track.positionMs + (live.playing ? now - live.since : 0));
      const seek = seekRef.current;
      if (seek && draggedRef.current === null) seek.value = String(Math.round(position));
      const time = `${formatTime(position)} / ${formatTime(durationMs)}`;
      if (timeRef.current && timeRef.current.textContent !== time)
        timeRef.current.textContent = time;
      paintSpotify(context, {
        width,
        height,
        seconds: still ? 0 : now / 1000,
        level: still ? (live.playing ? 1 : 0) : level,
        progress: durationMs > 0 ? position / durationMs : 0,
        seeking: seek?.matches(":hover, :focus-visible, :active") ?? false,
        cover: cover?.image ?? null,
        colors: cover?.colors ?? SPOTIFY_COLORS,
        sinceTrack: still ? Infinity : (now - live.changedAt) / 1000,
      });
    };
    draw();
    const timer = window.setInterval(draw, still ? 1000 : 1000 / 18);
    return () => window.clearInterval(timer);
  }, [cover]);
  const commitSeek = () => {
    const positionMs = draggedRef.current;
    if (positionMs === null) return;
    draggedRef.current = null;
    // Shown there at once; Spotify confirms a moment later.
    liveRef.current = {
      ...liveRef.current,
      track: { ...liveRef.current.track, positionMs },
      since: performance.now(),
    };
    onControl({ action: "seek", positionMs: Math.round(positionMs) });
  };
  return (
    <section aria-label={gt`Spotify`} data-spotify className="group/spotify">
      <canvas ref={stageRef} aria-hidden />
      <input
        ref={seekRef}
        type="range"
        min={0}
        max={Math.max(1, Math.round(track.durationMs))}
        step={1000}
        defaultValue={Math.round(track.positionMs)}
        aria-label={gt`Position in the song`}
        onChange={(event) => {
          draggedRef.current = Number(event.currentTarget.value);
        }}
        onPointerUp={commitSeek}
        onKeyUp={commitSeek}
        onBlur={commitSeek}
      />
      <div className="min-w-0 flex-1">
        <p key={track.id} data-picker-swap dir="auto" className="truncate font-medium text-sm">
          {track.title}
        </p>
        <p dir="auto" className="truncate text-sidebar-muted-foreground text-xs">
          <span className="group-has-[input:is(:hover,:focus-visible,:active)]/spotify:hidden">
            {track.artist}
          </span>
          <span
            ref={timeRef}
            className="hidden tabular-nums group-has-[input:is(:hover,:focus-visible,:active)]/spotify:inline"
          />
        </p>
      </div>
      <div className="flex shrink-0 items-center">
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={gt`Previous track`}
          className="hidden group-focus-within/spotify:flex group-hover/spotify:flex"
          onClick={() => onControl({ action: "previous" })}
        >
          <SkipBackIcon />
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={playing ? gt`Pause` : gt`Play`}
          onClick={() => onControl({ action: "toggle" })}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
        </Button>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={gt`Next track`}
          className="hidden group-focus-within/spotify:flex group-hover/spotify:flex"
          onClick={() => onControl({ action: "next" })}
        >
          <SkipForwardIcon />
        </Button>
      </div>
    </section>
  );
}
