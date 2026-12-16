const VIDEO = /\.(mp4|webm|mov|m4v)(\?|#|$)/i;
const IMAGE = /\.(png|jpe?g|gif|webp|avif)(\?|#|$)/i;

export function Preview({ url }: { url: string }) {
  return (
    <div className="preview">
      {VIDEO.test(url) ? (
        <video src={url} controls playsInline preload="metadata" />
      ) : IMAGE.test(url) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Preview" />
      ) : null}
      <a href={url} target="_blank" rel="noopener noreferrer" className="preview-link">
        ▶ Watch preview
      </a>
    </div>
  );
}
