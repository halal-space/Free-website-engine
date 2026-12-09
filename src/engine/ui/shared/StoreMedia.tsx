'use client';

import { useEffect, useState } from 'react';
import type { ImageProps } from 'next/image';
import { StoreImage } from '../StoreImage';

export function shouldAutoplayVideo(params: {
  videoUrl?: string;
  motion?: 'full' | 'subtle' | 'none';
  prefersNoReducedMotion: boolean;
  saveData: boolean;
}): boolean {
  return Boolean(params.videoUrl) && params.motion !== 'none' && params.prefersNoReducedMotion && !params.saveData;
}

export interface StoreMediaProps {
  image: string;
  alt: string;
  videoUrl?: string;
  motion?: 'full' | 'subtle' | 'none';
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  width?: number;
  height?: number;
  className?: string;
  style?: ImageProps['style'];
}

export function StoreMedia({
  image,
  alt,
  videoUrl,
  motion = 'subtle',
  fill,
  sizes,
  priority,
  width,
  height,
  className,
  style,
}: StoreMediaProps) {
  const [canPlayVideo, setCanPlayVideo] = useState(false);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setVideoError(false);
    if (!videoUrl || motion === 'none' || typeof window === 'undefined') {
      setCanPlayVideo(false);
      return;
    }
    const prefersNoReducedMotion = window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches ?? false;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    const saveData = nav.connection?.saveData === true;
    setCanPlayVideo(shouldAutoplayVideo({ videoUrl, motion, prefersNoReducedMotion, saveData }));
  }, [videoUrl, motion]);

  if (canPlayVideo && videoUrl && !videoError) {
    const videoStyle: React.CSSProperties = fill
      ? { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', ...style }
      : { width: width ?? '100%', height: height ?? 'auto', objectFit: 'cover', ...style };

    return (
      <video
        src={videoUrl}
        poster={image}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={alt}
        className={className}
        style={videoStyle}
        onError={() => setVideoError(true)}
      />
    );
  }

  return (
    <StoreImage
      src={image}
      alt={alt}
      fill={fill}
      sizes={sizes}
      priority={priority}
      width={width}
      height={height}
      className={className}
      style={style}
    />
  );
}
