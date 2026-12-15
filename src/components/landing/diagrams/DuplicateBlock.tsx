import { hook, renamed } from "../samplePayouts";
import { FileVideo, LockKeyhole } from "lucide-react";
import { hookHash } from "../clipHashes";
import s from "../Features.module.css";

export default function DuplicateBlock() {
  return (
    <div className={s.files}>
      <div className={s.file}>
        <LockKeyhole size={16} />
        <div>{hook.file}<small>Private upload</small></div>
      </div>
      <div className={s.file}>
        <FileVideo size={16} />
        <div>{renamed}<small className={s.hash}>{hookHash.match(/.{4}/g)?.map((part, i) => <span key={i}>{part}</span>)}</small></div>
        <span className={s.blocked}>Duplicate blocked</span>
      </div>
    </div>
  );
}
