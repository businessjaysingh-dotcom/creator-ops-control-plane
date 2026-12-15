import { FileVideo, LockKeyhole } from "lucide-react";
import { hookHash } from "../clipHashes";
import s from "../Features.module.css";

export default function DuplicateBlock() {
  return (
    <div className={s.files}>
      <div className={s.file}>
        <LockKeyhole size={16} />
        <div>Hook.mp4<small>Private upload</small></div>
      </div>
      <div className={s.file}>
        <FileVideo size={16} />
        <div>Renamed.mp4<small className={s.hash}>{hookHash.match(/.{4}/g)?.map((part, i) => <span key={i}>{part}</span>)}</small></div>
        <span className={s.blocked}>Duplicate blocked</span>
      </div>
    </div>
  );
}
