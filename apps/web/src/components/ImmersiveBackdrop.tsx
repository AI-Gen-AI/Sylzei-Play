import React from "react";

interface ImmersiveBackdropProps {
  src: string;
  variant?: "hero" | "panel";
  priority?: boolean;
}

export const ImmersiveBackdrop: React.FC<ImmersiveBackdropProps> = ({ src, variant = "panel", priority = false }) => (
  <div className={`immersive-backdrop immersive-backdrop--${variant}`} aria-hidden="true">
    <img
      src={src}
      alt=""
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
    />
  </div>
);
