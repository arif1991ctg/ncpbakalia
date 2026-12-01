"use client";

import React from "react";
import Image from "next/image";

interface SmartImageProps {
  src: string;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

function isOptimizedHost(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const parsed = new URL(src);
    return (
      parsed.hostname.endsWith(".supabase.co") ||
      parsed.hostname.endsWith(".supabase.in")
    );
  } catch {
    return false;
  }
}

export function SmartImage({
  src,
  alt,
  fill,
  width,
  height,
  className,
  priority,
  sizes,
}: SmartImageProps) {
  const unoptimized = !isOptimizedHost(src);

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes ?? "(max-width: 768px) 100vw, 50vw"}
        className={className}
        priority={priority}
        unoptimized={unoptimized}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width ?? 800}
      height={height ?? 500}
      className={className}
      priority={priority}
      unoptimized={unoptimized}
    />
  );
}
