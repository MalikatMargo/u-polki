'use client';

import { useEffect, useRef } from 'react';

export function HomeVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const updatePlayback = () => {
      if (motion.matches) {
        video.pause();
        video.currentTime = 0;
      } else if (video.clientWidth > 0) {
        void video.play().catch(() => {});
      }
    };
    updatePlayback();
    motion.addEventListener('change', updatePlayback);
    return () => motion.removeEventListener('change', updatePlayback);
  }, []);

  return (
    <div className="home-visual" aria-hidden="true">
      <video ref={videoRef} muted playsInline loop preload="auto" poster="/home-hero-poster.webp">
        <source src="/home-hero.mp4" type="video/mp4" />
      </video>
    </div>
  );
}
