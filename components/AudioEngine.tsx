
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Zone, Coordinates, PlayerState } from '../types';
import { calculateDistance } from '../constants';

interface AudioEngineProps {
  userLocation: Coordinates | null;
  zones: Zone[];
  isTracking: boolean;
  onStateChange: (state: PlayerState) => void;
  onZoneEnter?: (zone: Zone) => void;
  isPaused: boolean;
  onResetPause: () => void;
  volume: number;
  isUnlocked: boolean;
  enableFadeOut: boolean;
  fadeOutDuration: number;
  enableFadeIn: boolean;
  fadeInDuration: number;
  enableCrossfade: boolean;
  crossfadeDuration: number;
}

function isPointInPolygon(point: Coordinates, polygon: Coordinates[]) {
  let isInside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lat, yi = polygon[i].lng;
    const xj = polygon[j].lat, yj = polygon[j].lng;
    const intersect = ((yi > point.lng) !== (yj > point.lng))
        && (point.lat < (xj - xi) * (point.lng - yi) / (yj - yi) + xi);
    if (intersect) isInside = !isInside;
  }
  return isInside;
}

const AudioEngine: React.FC<AudioEngineProps> = React.memo(({ 
  userLocation, 
  zones, 
  isTracking, 
  onStateChange,
  onZoneEnter,
  isPaused,
  onResetPause,
  volume,
  isUnlocked,
  enableFadeOut,
  fadeOutDuration,
  enableFadeIn,
  fadeInDuration,
  enableCrossfade,
  crossfadeDuration
}) => {
  const [activeZoneId, setActiveZoneId] = useState<string | null>(null);

  const audio1Ref = useRef<HTMLAudioElement | null>(null);
  const audio2Ref = useRef<HTMLAudioElement | null>(null);
  const activeAudioIndex = useRef<1 | 2>(1);
  const fadeIntervalRef = useRef<number | null>(null);
  const crossfadeMonitorRef = useRef<number | null>(null);
  const isCrossfading = useRef(false);
  
  const currentMeta = useRef<{
    trackName?: string;
    zoneName?: string;
    coverUrl?: string;
  }>({});

  const getActiveAudio = useCallback(() => activeAudioIndex.current === 1 ? audio1Ref.current : audio2Ref.current, []);
  const getInactiveAudio = useCallback(() => activeAudioIndex.current === 1 ? audio2Ref.current : audio1Ref.current, []);
  
  useEffect(() => {
    audio1Ref.current = new Audio();
    audio1Ref.current.volume = 0;
    audio1Ref.current.loop = false;

    audio2Ref.current = new Audio();
    audio2Ref.current.volume = 0;
    audio2Ref.current.loop = false;

    return () => {
      audio1Ref.current?.pause();
      audio2Ref.current?.pause();
      clearFade();
      stopCrossfadeMonitor();
    };
  }, []);

  useEffect(() => {
    const primary = getActiveAudio();
    if (primary && !fadeIntervalRef.current && !isCrossfading.current) {
      primary.volume = volume;
    }
  }, [volume, getActiveAudio]);

  const clearFade = useCallback(() => {
    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }
  }, []);

  const stopCrossfadeMonitor = useCallback(() => {
    if (crossfadeMonitorRef.current) {
      clearInterval(crossfadeMonitorRef.current);
      crossfadeMonitorRef.current = null;
    }
  }, []);

  const performCrossfade = useCallback((nextSrc: string) => {
    const primary = getActiveAudio();
    const secondary = getInactiveAudio();
    if (!primary || !secondary) return;

    isCrossfading.current = true;
    secondary.src = nextSrc;
    secondary.currentTime = 0;
    secondary.volume = 0;
    secondary.play().catch(() => {});

    const steps = 30;
    const stepTime = (crossfadeDuration * 1000) / steps;
    const volumeStep = volume / steps;

    let currentStep = 0;
    const interval = window.setInterval(() => {
      currentStep++;
      if (primary) primary.volume = Math.max(0, primary.volume - volumeStep);
      if (secondary) secondary.volume = Math.min(volume, secondary.volume + volumeStep);

      if (currentStep >= steps) {
        clearInterval(interval);
        if (primary) {
          primary.pause();
          primary.volume = 0;
        }
        activeAudioIndex.current = activeAudioIndex.current === 1 ? 2 : 1;
        isCrossfading.current = false;
      }
    }, stepTime);
  }, [volume, crossfadeDuration, getActiveAudio, getInactiveAudio]);

  const startCrossfadeMonitor = useCallback(() => {
    stopCrossfadeMonitor();
    crossfadeMonitorRef.current = window.setInterval(() => {
      const primary = getActiveAudio();
      const secondary = getInactiveAudio();
      
      if (!primary || !secondary || !enableCrossfade || isPaused || isCrossfading.current) return;

      if (primary.duration && primary.currentTime > primary.duration - crossfadeDuration) {
        performCrossfade(primary.src);
      }
    }, 500);
  }, [enableCrossfade, isPaused, crossfadeDuration, getActiveAudio, getInactiveAudio, performCrossfade, stopCrossfadeMonitor]);

  const startWithFadeIn = useCallback((src: string) => {
    const audio = getActiveAudio();
    if (!audio) return;
    
    clearFade();
    audio.src = src;
    audio.currentTime = 0;
    
    if (!enableFadeIn || fadeInDuration <= 0) {
      audio.volume = volume;
      audio.play().catch(() => {});
      startCrossfadeMonitor();
      return;
    }

    audio.volume = 0;
    audio.play().catch(() => {});

    const steps = 30;
    const stepTime = (fadeInDuration * 1000) / steps;
    const volumeStep = volume / steps;

    fadeIntervalRef.current = window.setInterval(() => {
      if (audio) {
        const nextVolume = Math.min(volume, audio.volume + volumeStep);
        audio.volume = nextVolume;

        if (nextVolume >= volume) {
          audio.volume = volume;
          clearFade();
          startCrossfadeMonitor();
        }
      }
    }, stepTime);
  }, [volume, enableFadeIn, fadeInDuration, getActiveAudio, clearFade, startCrossfadeMonitor]);

  const stopWithFadeOut = useCallback(() => {
    const audio = getActiveAudio();
    if (!audio || audio.paused) return;

    clearFade();
    stopCrossfadeMonitor();

    if (!enableFadeOut || fadeOutDuration <= 0) {
      audio.pause();
      audio.src = "";
      return;
    }

    const startVolume = audio.volume;
    const steps = 30;
    const stepTime = (fadeOutDuration * 1000) / steps;
    const volumeStep = startVolume / steps;

    fadeIntervalRef.current = window.setInterval(() => {
      if (audio) {
        const nextVolume = Math.max(0, audio.volume - volumeStep);
        audio.volume = nextVolume;

        if (nextVolume <= 0) {
          audio.pause();
          audio.src = "";
          clearFade();
        }
      }
    }, stepTime);
  }, [enableFadeOut, fadeOutDuration, getActiveAudio, clearFade, stopCrossfadeMonitor]);

  const currentZone = useMemo(() => {
    if (!userLocation) return null;
    
    // Filter zones containing the user
    const zonesContainingUser = zones
      .map(zone => {
        let inside = false;
        let distance = 0;
        
        if (zone.points && zone.points.length > 2) {
          inside = isPointInPolygon(userLocation, zone.points);
          // For polygons, distance to center is less meaningful but we use it for sorting
          distance = calculateDistance(userLocation, zone.center); 
        } else {
          distance = calculateDistance(userLocation, zone.center);
          inside = distance <= zone.radius;
        }
        
        return { zone, inside, distance };
      })
      .filter(item => item.inside);

    if (zonesContainingUser.length === 0) return null;

    // Sort by specificity: polygons first (more specific), then smaller radius
    zonesContainingUser.sort((a, b) => {
      const aIsPoly = !!a.zone.points;
      const bIsPoly = !!b.zone.points;
      
      if (aIsPoly !== bIsPoly) {
        return aIsPoly ? -1 : 1;
      }
      
      if (!aIsPoly && !bIsPoly) {
        if (Math.abs(a.zone.radius - b.zone.radius) > 1) {
          return a.zone.radius - b.zone.radius;
        }
      }
      
      return a.distance - b.distance;
    });
    
    return zonesContainingUser[0].zone;
  }, [userLocation, zones]);

  useEffect(() => {
    const audio = getActiveAudio();
    if (!audio || !isUnlocked) return;

    if (!isTracking || !userLocation) {
      if (activeZoneId && !audio.paused) {
        stopWithFadeOut();
        onStateChange({ isPlaying: false, ...currentMeta.current });
      }
      return;
    }

    const activeZoneStillExists = activeZoneId ? zones.some(z => z.id === activeZoneId) : false;

    if (currentZone) {
      if (activeZoneId !== currentZone.id) {
        onResetPause();
        setActiveZoneId(currentZone.id);
        
        if (onZoneEnter) {
           onZoneEnter(currentZone);
        }
        
        if (currentZone.music) {
          currentMeta.current = {
             trackName: currentZone.music.name,
             zoneName: currentZone.name,
             coverUrl: currentZone.music.coverUrl
          };
          
          startWithFadeIn(currentZone.music.url);
          onStateChange({ isPlaying: true, ...currentMeta.current });
        }
      } else {
        if (isPaused) {
          if (!audio.paused) audio.pause();
          onStateChange({ isPlaying: false, ...currentMeta.current });
        } else {
          if (audio.paused && audio.src) {
            audio.play().catch(() => {});
          }
          onStateChange({ isPlaying: true, ...currentMeta.current });
        }
      }
    } else {
      if (activeZoneId !== null) {
        setActiveZoneId(null);
        stopWithFadeOut();
        currentMeta.current = {};
        onStateChange({ isPlaying: false });
      }
    }

    if (activeZoneId && !activeZoneStillExists) {
        stopWithFadeOut();
        currentMeta.current = {};
        onStateChange({ isPlaying: false });
        setActiveZoneId(null);
    }

  }, [userLocation, zones, isTracking, activeZoneId, isPaused, isUnlocked, currentZone, stopWithFadeOut, startWithFadeIn, onResetPause, onStateChange, onZoneEnter, getActiveAudio]);

  // MediaSession API Support
  useEffect(() => {
    if ('mediaSession' in navigator && currentMeta.current.trackName) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentMeta.current.trackName,
        artist: currentMeta.current.zoneName || 'MusicMaps',
        album: 'MusicMaps Zones',
        artwork: [
          { src: currentMeta.current.coverUrl || '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: currentMeta.current.coverUrl || '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' },
        ]
      });

      navigator.mediaSession.setActionHandler('play', () => {
        if (isPaused) onResetPause();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (!isPaused) onResetPause();
      });
    }

    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = isPaused ? 'paused' : 'playing';
    }
  }, [currentMeta.current.trackName, currentMeta.current.zoneName, currentMeta.current.coverUrl, isPaused, onResetPause]);

  return <div className="hidden" aria-hidden="true" />;
});

export default AudioEngine;
