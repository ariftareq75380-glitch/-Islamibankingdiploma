import React, { useEffect, useState } from 'react';
import { Youtube, Play, Bell } from 'lucide-react';

interface DeenQissaBannerProps {
  lang: 'bn' | 'en';
}

interface LatestVideo {
  videoId: string;
  title: string;
  url: string;
  thumbnail: string;
}

const SUBSCRIBE_URL = 'https://www.youtube.com/@DeenQissaBD?sub_confirmation=1';

// Fallback shown instantly (and if the API ever fails): the old-woman
// story. Cover lives in the repo at this path; until the binary is
// uploaded to GitHub the <img> falls back to the YouTube thumbnail.
const FALLBACK_VIDEO: LatestVideo = {
  videoId: 'gpfRNCLhPxg',
  title: 'প্রতিদিন কাঁটা দিতেন তবুও নবীজি গেলেন খোঁজ নিতে',
  url: 'https://youtu.be/gpfRNCLhPxg',
  thumbnail: '/images/thumbs/deen-qissa-youtube-channel.jpg',
};

const CACHE_KEY = 'deen-qissa-latest-v1';
const CACHE_TTL_MS = 30 * 60 * 1000; // matches the API's s-maxage=1800

function readCache(): LatestVideo | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const { at, video } = JSON.parse(raw);
    if (!video?.videoId || Date.now() - at > CACHE_TTL_MS) return null;
    return video;
  } catch {
    return null;
  }
}

// Homepage highlight banner for the owner's Deen Qissa YouTube channel
// (29 Dec 2026, mockup-approved): dark emerald card, gold border,
// thumbnail, red subscribe button + gold watch button. Thumbnail /
// title / link auto-update to the channel's latest long video via
// /api/deen-qissa-latest (server-side YouTube RSS, Shorts skipped).
export const DeenQissaBanner: React.FC<DeenQissaBannerProps> = ({ lang }) => {
  const bn = lang === 'bn';
  const [video, setVideo] = useState<LatestVideo>(FALLBACK_VIDEO);

  useEffect(() => {
    const cached = readCache();
    if (cached) {
      setVideo(cached);
      return;
    }
    let cancelled = false;
    fetch('/api/deen-qissa-latest')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data?.videoId || !data?.title || !data?.url) return;
        const latest: LatestVideo = {
          videoId: data.videoId,
          title: data.title,
          url: data.url,
          thumbnail: data.thumbnail || FALLBACK_VIDEO.thumbnail,
        };
        setVideo(latest);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), video: latest }));
        } catch {
          /* private mode etc. — banner still works without cache */
        }
      })
      .catch(() => {
        /* offline / API down — fallback video stays */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hqThumb = `https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
      <div className="overflow-hidden rounded-2xl border-2 border-[#d4af37] bg-[#083527] text-white shadow-xl">
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={bn ? 'Deen Qissa-এর ভিডিও দেখুন' : 'Watch the Deen Qissa video'}
          className="relative block"
        >
          <img
            key={video.thumbnail}
            src={video.thumbnail}
            alt={video.title}
            width={1600}
            height={900}
            loading="lazy"
            onError={(e) => {
              const img = e.currentTarget;
              // maxresdefault / local cover missing → hqdefault always exists
              if (!img.src.endsWith('/hqdefault.jpg')) img.src = hqThumb;
            }}
            className="w-full aspect-video max-h-72 object-cover"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#e62117]/95 shadow-lg">
              <Play className="ml-1 h-7 w-7 fill-white text-white" />
            </span>
          </span>
        </a>
        <div className="px-5 py-5 sm:px-8 sm:py-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#cc0000] px-3 py-1 text-[11px] font-bold tracking-wide text-white">
            <Youtube className="h-3.5 w-3.5" />
            Deen Qissa
          </span>
          <p className="mt-3 text-xs font-semibold tracking-wider text-[#f3d67b] font-bengali">
            {bn ? 'আজকের ইসলামিক গল্প' : 'Today’s Islamic Story'}
          </p>
          <h2 className="mt-1 text-xl font-bold leading-snug sm:text-2xl font-bengali">
            {video.title}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#b9dcc9] sm:text-sm font-bengali">
            {bn
              ? 'কুরআন-হাদিসের হৃদয়ছোঁয়া গল্প, প্রতিদিন নতুন ভিডিও'
              : 'Heart-touching stories from the Quran and Hadith, a new video every day'}
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <a
              href={SUBSCRIBE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#e62117] to-[#b3120d] px-5 py-3 text-sm font-bold text-white shadow-lg transition-opacity hover:opacity-90 font-bengali"
            >
              <Bell className="h-4 w-4" />
              {bn ? 'সাবস্ক্রাইব করুন' : 'Subscribe'}
            </a>
            <a
              href={video.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b8912a] px-5 py-3 text-sm font-bold text-[#231a02] shadow-lg transition-opacity hover:opacity-90 font-bengali"
            >
              <Play className="h-4 w-4 fill-current" />
              {bn ? 'ভিডিও দেখুন' : 'Watch Video'}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
