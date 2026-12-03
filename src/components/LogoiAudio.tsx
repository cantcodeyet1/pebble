import React, { useState } from "react";
import { ElevenLabsClient } from "@elevenlabs/elevenlabs-js";
let isPlaying = false;

export default function LogoiAudio({ logos }: { logos: string }) {
  const elevenlabs = new ElevenLabsClient({
    apiKey: import.meta.env.VITE_ELEVENLABS_API_KEY,
  });
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle')

  const readLogos = async (logos: string) => {
    if (isPlaying) return;
    isPlaying = true;
    setState('loading')
    try {
      const audioStream = await elevenlabs.textToSpeech.convert("JBFqnCBsd6RMkjVDRZzb", {
        text: logos,
        modelId: "eleven_v3",
        outputFormat: "mp3_44100_128",
      });

      // 1. Convert stream to a Blob
      const chunks: Uint8Array[] = [];
      for await (const chunk of audioStream) {
        chunks.push(chunk);
      }
      const blob = new Blob(chunks as any, { type: "audio/mpeg" });

      // 2. Play via Browser Audio API
      const url = URL.createObjectURL(blob);
      const player = new Audio(url);
      await player.play();
      setState('playing')
      await new Promise((resolve) => {
        player.onended = resolve;
      });
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error(error)
    } finally {
      isPlaying = false
      setState('idle')
    }

  };

  return (
    <div className={`logoi-audio ${state}`} onClick={() => readLogos(logos)}>
      <svg width="25" height="25" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path
          d="M11 17.5V15.45C12.5 15.0167 13.7083 14.1833 14.625 12.95C15.5417 11.7167 16 10.3167 16 8.75C16 7.18333 15.5417 5.78333 14.625 4.55C13.7083 3.31667 12.5 2.48333 11 2.05V0C13.0667 0.466667 14.75 1.5125 16.05 3.1375C17.35 4.7625 18 6.63333 18 8.75C18 10.8667 17.35 12.7375 16.05 14.3625C14.75 15.9875 13.0667 17.0333 11 17.5ZM0 11.775V5.775H4L9 0.775V16.775L4 11.775H0ZM11 12.775V4.725C11.7833 5.09167 12.3958 5.64167 12.8375 6.375C13.2792 7.10833 13.5 7.90833 13.5 8.775C13.5 9.625 13.2792 10.4125 12.8375 11.1375C12.3958 11.8625 11.7833 12.4083 11 12.775ZM7 5.625L4.85 7.775H2V9.775H4.85L7 11.925V5.625Z"
          fill="#F0BC2E"
        />
      </svg>
    </div>
  );
}
