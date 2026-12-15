#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

ffmpeg=/opt/homebrew/bin/ffmpeg
out=public/demo/clips
raw=$(mktemp -d /tmp/cadence-clips.XXXXXX)
trap 'rm -rf "$raw"' EXIT
mkdir -p "$out"
for id in 41290 34487 42137; do
  curl -fsSL --retry 3 "https://assets.mixkit.co/videos/$id/$id-720.mp4" -o "$raw/$id-720.mp4"
done

encode() {
  local name=$1 source="$raw/$2-720.mp4" start=$3 duration=$4 poster=$5
  local args=(-v error -y -ss "$start" -i "$source" -t "$duration" -an
    -vf 'fps=24,scale=360:640:force_original_aspect_ratio=increase,crop=360:640,setsar=1'
    -pix_fmt yuv420p)
  "$ffmpeg" "${args[@]}" -c:v libx264 -profile:v main -crf 28 -movflags +faststart "$out/$name.mp4"
  "$ffmpeg" "${args[@]}" -c:v libvpx-vp9 -crf 37 -b:v 0 "$out/$name.webm"
  "$ffmpeg" -v error -y -ss "$poster" -i "$out/$name.mp4" -frames:v 1 -q:v 3 "$out/$name.jpg"
  for file in "$out/$name".{mp4,webm}; do
    if (( $(wc -c < "$file") >= 307200 )); then
      echo "$file exceeds the clip budget" >&2
      exit 1
    fi
  done
}

# Stop before the focus moves to the microphone. The poster is an eyes-open frame.
encode hook 41290 0 6 3.45
encode phoneshoot 34487 0 4 1.5
encode packing 42137 0 4 2
for ext in mp4 webm jpg; do
  cp "$out/hook.$ext" "$out/renamed.$ext"
  cp "$out/hook.$ext" "public/demo/sample.$ext"
done
node scripts/write-clip-hashes.mjs
