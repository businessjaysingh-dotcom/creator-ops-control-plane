import ClipLoop from "./ClipLoop";
import s from "./AmbientLayer.module.css";

export default function AmbientLayer({ scene }: { scene: "studio" | "edit" }) {
  return <div className={s.preview}><ClipLoop clip={scene} /></div>;
}
