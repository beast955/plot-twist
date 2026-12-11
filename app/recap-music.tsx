"use client";
import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

function player() {
  return document.querySelector<HTMLAudioElement>("#recap-score");
}
function wantsMusic() {
  try {
    return localStorage.getItem("pt-recap-sound") !== "off";
  } catch {
    return true;
  }
}
const cues = [
  "/recap-score.m4a",
  "/recap-fanfare.m4a",
  "/recap-afterglow.m4a",
  "/recap-encore.m4a",
];
export function changeScore(index: number) {
  const audio = player();
  if (!audio) return;
  const src = cues[index % cues.length];
  if (audio.getAttribute("src") !== src) audio.src = src;
  playScore();
}
export function playScore() {
  const audio = player();
  if (!audio || document.hidden || !wantsMusic()) return;
  audio.volume = 0.52;
  void audio.play().catch(() => {});
}
export function stopScore() {
  const audio = player();
  if (!audio) return;
  audio.pause();
  if (audio.readyState) audio.currentTime = 0;
}
export function RecapSoundButton() {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const audio = player();
    if (!audio) return;
    const sync = () => setPlaying(!audio.paused);
    let resume = false;
    function visibility() {
      if (document.hidden) {
        resume = !audio!.paused;
        audio!.pause();
      } else if (resume) {
        resume = false;
        playScore();
      }
    }
    sync();
    audio.addEventListener("playing", sync);
    audio.addEventListener("pause", sync);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", stopScore);
    return () => {
      audio.removeEventListener("playing", sync);
      audio.removeEventListener("pause", sync);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", stopScore);
      stopScore();
    };
  }, []);
  function toggle() {
    const audio = player();
    if (!audio) return;
    const enable = audio.paused;
    try {
      localStorage.setItem("pt-recap-sound", enable ? "on" : "off");
    } catch {}
    if (enable) playScore();
    else audio.pause();
  }
  const label = playing ? "Mute soundtrack" : "Play soundtrack";
  return (
    <button
      className="icon sound-control"
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      {playing ? <Volume2 /> : <VolumeX />}
    </button>
  );
}
