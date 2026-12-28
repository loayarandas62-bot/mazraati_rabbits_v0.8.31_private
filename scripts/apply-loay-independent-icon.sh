#!/usr/bin/env bash
set -euo pipefail
SVG="www/icons/loay-palestine-rabbit.svg"
RES="android/app/src/main/res"
if [[ ! -f "$SVG" || ! -d "$RES" ]]; then
  echo "Missing icon source or generated Android resources" >&2
  exit 1
fi
sudo apt-get update -qq
sudo apt-get install -y librsvg2-bin
declare -A sizes=([mdpi]=48 [hdpi]=72 [xhdpi]=96 [xxhdpi]=144 [xxxhdpi]=192)
for density in "${!sizes[@]}"; do
  dir="$RES/mipmap-$density"
  mkdir -p "$dir"
  size="${sizes[$density]}"
  rsvg-convert -w "$size" -h "$size" "$SVG" > "$dir/ic_launcher.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_round.png"
  cp "$dir/ic_launcher.png" "$dir/ic_launcher_foreground.png"
done
echo "Applied Loay Palestinian rabbit launcher icon to Android mipmap resources."
