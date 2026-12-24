import Image, { getImageProps } from "next/image";

import { NOT_PHONE_MEDIA, PHONE_MEDIA, phoneSrcSet } from "@/lib/phoneCrop";

/**
 * A hero's full-frame picture (`next/image` with `fill`), drawn exactly as before.
 *
 * `first`: the picture the page opens on. It is fetched ahead of everything else (preload, high priority);
 * the others wait their turn (`loading`, "lazy" unless told otherwise).
 *
 * `x`: where the picture is held when a phone crops its sides (0 to 100, see focusX in src/lib/phoneCrop.js).
 * When a phone slice exists for this picture at this x, a phone downloads only the part it shows, at the
 * same scale and sharpness; every other screen, and any picture with no slice, gets the picture as it was.
 */
export default function HeroImage({ x, first = false, loading = "lazy", alt, ...image }) {
  const wide = image.unoptimized ? null : getImageProps({ ...image, alt: "", fill: true }).props.srcSet;
  const phone = phoneSrcSet(image.src, x, wide);
  const img = { ...image, fill: true, fetchPriority: first ? "high" : undefined };

  if (!phone) return <Image {...img} alt={alt} preload={first} loading={first ? undefined : loading} />;

  return (
    <>
      {first ? (
        <>
          <link rel="preload" as="image" media={PHONE_MEDIA} imageSrcSet={phone} imageSizes={image.sizes} fetchPriority="high" />
          <link rel="preload" as="image" media={NOT_PHONE_MEDIA} imageSrcSet={wide} imageSizes={image.sizes} fetchPriority="high" />
        </>
      ) : null}
      <picture style={{ display: "contents" }}>
        <source media={PHONE_MEDIA} srcSet={phone} sizes={image.sizes} />
        <Image {...img} alt={alt} loading={first ? "eager" : loading} />
      </picture>
    </>
  );
}
