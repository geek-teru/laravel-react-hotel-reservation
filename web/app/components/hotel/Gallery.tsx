import { useState } from "react";

import { cn } from "~/components/ui/cn";

export interface GalleryImage {
  url: string;
  caption: string | null;
}

export interface GalleryProps {
  images: GalleryImage[];
  /** 代替テキストに使う宿名 */
  hotelName: string;
}

/** 大きな1枚と、選ぶとそれに切り替わるサムネイルの列 */
export function Gallery({ images, hotelName }: GalleryProps) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? images[0];

  if (!current) {
    return (
      <div className="flex aspect-[16/9] items-center justify-center rounded-sm bg-ink-100 text-sm text-muted">
        画像なし
      </div>
    );
  }

  return (
    <div>
      <figure className="overflow-hidden rounded-sm bg-ink-100">
        <img
          src={current.url}
          alt={current.caption ?? `${hotelName}の写真`}
          className="aspect-[16/9] w-full object-cover"
        />
        {current.caption && (
          <figcaption className="bg-ink-900 px-4 py-2 text-xs tracking-wider text-ivory-100">
            {current.caption}
          </figcaption>
        )}
      </figure>
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
          {images.map((image, i) => (
            <li key={image.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`${i + 1}枚目の写真を表示`}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "block w-full overflow-hidden rounded-sm outline-offset-2 transition-opacity",
                  i === index
                    ? "ring-2 ring-gold-500"
                    : "opacity-70 hover:opacity-100",
                )}
              >
                <img
                  src={image.url}
                  alt=""
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
