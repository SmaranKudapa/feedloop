/** A character portrait (still image drawn by the worker). */
export function CastImage({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="cast-img">
      <img src={src} alt={alt} loading="lazy" />
    </div>
  );
}
