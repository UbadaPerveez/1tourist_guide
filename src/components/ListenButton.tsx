import { useCallback, useEffect, useRef, useState } from 'react';
import { Headphones, Play, Pause, Loader2 } from 'lucide-react';
import type { Destination } from '@/types';
import { supabase } from '@/lib/supabase';
import { buildOverviewScript, slugify } from '@/lib/audioScript';

type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

// Remembers audio already generated this session so a second tap is instant.
const audioUrlCache = new Map<string, string>();

const CLIP_SECONDS = 45; // shown until the real duration is known

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

async function fetchRestaurantNames(destinationId: string): Promise<string[]> {
  try {
    const { data } = await supabase
      .from('nearby_recommendations')
      .select('name')
      .eq('destination_id', destinationId)
      .eq('category', 'restaurant')
      .order('distance_km', { ascending: true })
      .limit(2);
    return (data ?? []).map((r: { name: string }) => r.name);
  } catch {
    return [];
  }
}

export function ListenButton({ destination }: { destination: Destination }) {
  const [status, setStatus] = useState<Status>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(CLIP_SECONDS);
  const [message, setMessage] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const requestId = useRef(0);
  const placeId = slugify(`${destination.state}-${destination.name}`);
  // Stops and fully releases any audio; also cancels a request still in flight.
  const stopAudio = useCallback(() => {
    requestId.current += 1;
    const audio = audioRef.current;
    if (audio) {
      audio.onloadedmetadata = null;
      audio.ontimeupdate = null;
      audio.onplay = null;
      audio.onpause = null;
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    }
  }, []);

  // Runs when the page closes, when the user navigates away (unmount),
  // and when a different destination is opened.
  useEffect(() => {
    setStatus('idle');
    setCurrentTime(0);
    setDuration(CLIP_SECONDS);
    setMessage(null);

    const onPageHide = () => stopAudio();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      stopAudio();
    };
  }, [destination.id, stopAudio]);

  async function startPlayback(url: string, myRequest: number) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audioRef.current = audio;

    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
    };
    audio.ontimeupdate = () => setCurrentTime(audio.currentTime);
    audio.onplay = () => {
      setStatus('playing');
      setMessage(null);
    };
    audio.onpause = () => {
      if (!audio.ended) setStatus('paused');
    };
    audio.onended = () => {
      setStatus('idle');
      setCurrentTime(0);
    };
    audio.onerror = () => {
      audioUrlCache.delete(placeId);
      stopAudio();
      setStatus('error');
      setMessage("Couldn't play the audio. Please try again.");
    };

    try {
      await audio.play();
    } catch {
      // Some browsers block autoplay after an async wait. A second tap will play it.
      if (requestId.current === myRequest) {
        setStatus('paused');
        setMessage('Tap play to start the audio.');
      }
    }
  }

  async function handleClick() {
    // Audio already loaded: this button is play / pause.
    const existing = audioRef.current;
    if (existing) {
      if (existing.paused) {
        try {
          await existing.play();
        } catch {
          setMessage('Tap play to start the audio.');
        }
      } else {
        existing.pause();
      }
      return;
    }

    if (status === 'loading') return;

    const myRequest = ++requestId.current;
    setStatus('loading');
    setMessage(null);
    setCurrentTime(0);

    try {
      let url = audioUrlCache.get(placeId);

      if (!url) {
        const restaurants = await fetchRestaurantNames(destination.id);
        const script = buildOverviewScript(destination, restaurants);

        const { data, error } = await supabase.functions.invoke('destination-recorder', {
          body: { placeId, script },
        });
        if (error) throw error;

        url = data?.audioUrl as string | undefined;
        if (!url) throw new Error('destination-recorder returned no audioUrl');
        audioUrlCache.set(placeId, url);
      }

      if (requestId.current !== myRequest) return; // user left or switched place
      await startPlayback(url, myRequest);
    } catch (err) {
      if (requestId.current !== myRequest) return;
      console.error('Listen button failed:', err);
      setStatus('error');
      setMessage("Couldn't load the audio right now. Please try again.");
    }
  }

  const isLoading = status === 'loading';
  const isPlaying = status === 'playing';
  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const title = isLoading
    ? 'Preparing your audio…'
    : isPlaying
      ? 'Playing place overview'
      : status === 'paused'
        ? 'Paused'
        : status === 'error'
          ? 'Try again'
          : 'Listen to Place Overview';

  const subtitle = isLoading
    ? 'This takes a few seconds'
    : `A quick ${CLIP_SECONDS}-second audio hook for ${destination.name}`;

  return (
    <div className="bg-gradient-to-r from-[#2d6a4f] to-[#40916c] text-white rounded-2xl p-5 shadow-lg mb-6">
      <div className="flex items-center gap-4">
        <button
          onClick={handleClick}
          disabled={isLoading}
          aria-label={
            isLoading ? 'Loading audio' : isPlaying ? 'Pause audio' : 'Play place overview audio'
          }
          className="w-14 h-14 flex-shrink-0 rounded-full bg-white text-[#2d6a4f] flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-transform disabled:opacity-80 disabled:hover:scale-100"
        >
          {isLoading ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : isPlaying ? (
            <Pause className="w-6 h-6" />
          ) : (
            <Play className="w-6 h-6 ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Headphones className="w-4 h-4 flex-shrink-0 text-[#b7e4c7]" />
            <h2 className="font-display text-lg font-semibold truncate">{title}</h2>
          </div>
          <p className="text-sm text-[#d8f3dc] truncate">{subtitle}</p>
        </div>

        {/* Little equalizer while playing */}
        <div className="hidden sm:flex items-end gap-1 h-8" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`w-1.5 rounded-full bg-[#b7e4c7] ${isPlaying ? 'animate-pulse' : ''}`}
              style={{
                height: isPlaying ? `${14 + ((i * 7) % 18)}px` : '6px',
                animationDelay: `${i * 120}ms`,
              }}
            />
          ))}
        </div>
      </div>

      {/* Progress bar */}
      <div className="mt-4">
        <div
          className="h-2 bg-white/25 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(currentTime)}
          aria-label="Audio progress"
        >
          <div
            className="h-full bg-white rounded-full transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-[#d8f3dc] mt-1.5">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {message && <p className="text-sm mt-2 text-white">{message}</p>}
    </div>
  );
}