import React, { useEffect, useRef, useState } from "react";

export interface PersistentVideoStageProps {
  videoSrc: string | null;
  posterSrc: string;
  captionsVttSrc: string | null;
  subtitlesEnabled: boolean;
  audioMuted: boolean;
  isActiveStage: boolean;
  fallbackNarrativeText: string;
  onEnded: () => void;
}

export const PersistentVideoStage: React.FC<PersistentVideoStageProps> = ({
  videoSrc,
  posterSrc,
  captionsVttSrc,
  subtitlesEnabled,
  audioMuted,
  isActiveStage,
  fallbackNarrativeText,
  onEnded,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [needsManualResume, setNeedsManualResume] = useState(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (!isActiveStage || !videoSrc) {
      el.pause();
      return;
    }

    if (el.getAttribute("data-loaded-src") !== videoSrc) {
      el.src = videoSrc;
      el.setAttribute("data-loaded-src", videoSrc);
      el.load();
    }

    const playPromise = el.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => setNeedsManualResume(false))
        .catch(() => setNeedsManualResume(true));
    }
  }, [videoSrc, isActiveStage]);

  useEffect(() => {
    const handleVisibility = () => {
      const el = videoRef.current;
      if (!el || !isActiveStage || !videoSrc) return;
      if (document.hidden) {
        el.pause();
      } else {
        el.play().catch(() => setNeedsManualResume(true));
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isActiveStage, videoSrc]);

  const handleManualContinue = () => {
    const el = videoRef.current;
    if (!el || !videoSrc) {
      onEnded();
      return;
    }
    el.play()
      .then(() => setNeedsManualResume(false))
      .catch(() => setNeedsManualResume(true));
  };

  return (
    <div
      style={{
        display: isActiveStage ? "block" : "none",
        position: "relative",
        borderRadius: 16,
        overflow: "hidden",
        background: "#111936",
        border: "1px solid #334155",
        padding: 16,
      }}
    >
      <video
        ref={videoRef}
        playsInline
        preload="auto"
        muted={audioMuted}
        poster={posterSrc}
        onEnded={onEnded}
        style={{
          width: "100%",
          maxHeight: 420,
          display: videoSrc ? "block" : "none",
          backgroundColor: "#0b132b",
          borderRadius: 12,
        }}
      >
        {captionsVttSrc && subtitlesEnabled && (
          <track kind="subtitles" srcLang="es" src={captionsVttSrc} default />
        )}
      </video>

      {!videoSrc && (
        <div style={{ padding: 24, textAlign: "center" }}>
          <p style={{ fontSize: 18, lineHeight: 1.5 }}>{fallbackNarrativeText}</p>
          <button
            type="button"
            onClick={onEnded}
            style={{
              minHeight: 56,
              padding: "12px 24px",
              fontSize: 17,
              fontWeight: 700,
              borderRadius: 12,
              border: "none",
              background: "#eab308",
              color: "#0f172a",
              cursor: "pointer",
            }}
          >
            Continuar hacia el Núcleo
          </button>
        </div>
      )}

      {videoSrc && needsManualResume && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(11, 19, 43, 0.78)",
          }}
        >
          <button
            type="button"
            onClick={handleManualContinue}
            style={{
              minHeight: 60,
              padding: "14px 28px",
              fontSize: 18,
              fontWeight: 700,
              borderRadius: 14,
              border: "2px solid #fde047",
              background: "#eab308",
              color: "#0f172a",
              cursor: "pointer",
            }}
          >
            Continuar aventura
          </button>
        </div>
      )}
    </div>
  );
};
