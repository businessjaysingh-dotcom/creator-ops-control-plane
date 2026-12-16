import Image from "next/image";
import { Ban, FileVideo } from "lucide-react";
import { hook, renamed } from "../samplePayouts";
import s from "../Features.module.css";

export default function DuplicateBlock() {
  return (
    <div className={s.files}>
      {[hook.file, renamed].map((file, i) => (
        <figure key={file}>
          <Image src={hook.poster} width={90} height={160} unoptimized alt="" />
          <figcaption>
            {file}
            {i === 0 ? <span><FileVideo size={15} aria-hidden />Original</span>
              : <span><Ban size={15} aria-hidden />Blocked</span>}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
