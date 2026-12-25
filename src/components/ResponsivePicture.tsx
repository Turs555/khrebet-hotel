import type { JSX } from 'preact';

export interface ResponsivePictureProps {
  desktopAvif: string;
  desktopWebp: string;
  fallbackSrc?: string;
  mobileAvif?: string;
  mobileWebp?: string;
  mobileBreakpoint?: string;
  alt: string;
  width: number;
  height: number;
  priority?: boolean;
  sizes?: string;
  className?: string;
  pictureClassName?: string;
  style?: JSX.CSSProperties;
}

export function ResponsivePicture({
  desktopAvif,
  desktopWebp,
  fallbackSrc,
  mobileAvif,
  mobileWebp,
  mobileBreakpoint = '(max-width: 767px)',
  alt,
  width,
  height,
  priority = false,
  sizes,
  className,
  pictureClassName,
  style,
}: ResponsivePictureProps) {
  const priorityAttrs = priority
    ? ({ fetchpriority: 'high', loading: 'eager', decoding: 'sync' } as Record<string, string>)
    : ({ loading: 'lazy', decoding: 'async' } as Record<string, string>);

  return (
    <picture className={pictureClassName}>
      {mobileAvif && (
        <source
          media={mobileBreakpoint}
          srcSet={mobileAvif}
          type="image/avif"
          sizes={sizes}
        />
      )}
      {mobileWebp && (
        <source
          media={mobileBreakpoint}
          srcSet={mobileWebp}
          type="image/webp"
          sizes={sizes}
        />
      )}
      <source srcSet={desktopAvif} type="image/avif" sizes={sizes} />
      <source srcSet={desktopWebp} type="image/webp" sizes={sizes} />
      <img
        src={fallbackSrc ?? desktopWebp}
        alt={alt}
        width={width}
        height={height}
        className={className}
        style={style}
        {...priorityAttrs}
      />
    </picture>
  );
}
