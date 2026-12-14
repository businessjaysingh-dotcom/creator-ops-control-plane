import Image from "next/image";
import type { ComponentPropsWithRef } from "react";

type Props = ComponentPropsWithRef<"video"> & {
  failed: boolean;
  onFailure: () => void;
};

const poster = "/demo/sample.jpg";
const description = "Silent sample clip of a creator showing a skincare product";

export default function SampleVideo({ failed, onFailure, ...props }: Props) {
  if (failed) {
    return <Image src={poster} alt={description} width={720} height={1280} unoptimized />;
  }

  return (
    <video {...props} poster={poster} aria-label={description} muted playsInline
      onError={event => {
        // A failed WebM source can still fall through to the MP4.
        if (event.target === event.currentTarget) onFailure();
      }}>
      <source src="/demo/sample.webm" type="video/webm" />
      <source src="/demo/sample.mp4" type="video/mp4" onError={onFailure} />
    </video>
  );
}
