import { FileVideo, LockKeyhole } from "lucide-react";
import s from "../Features.module.css";

export default function DuplicateBlock() {
  return (
    <div className={s.files}>
      <div className={s.file}>
        <LockKeyhole size={16} />
        <div>Serum.mp4<small>Private upload</small></div>
      </div>
      <div className={s.file}>
        <FileVideo size={16} />
        <div>Renamed.mp4<small className={s.hash}>{["a3f9 ", "1c07 ", "20bd ", "f728"].map(part => <span key={part}>{part}</span>)}</small></div>
        <span className={s.blocked}>Duplicate blocked</span>
      </div>
    </div>
  );
}
