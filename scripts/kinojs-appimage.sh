#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-or-later
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
[[ $(uname -sm) == 'Linux x86_64' ]] || { echo "Linux x86_64 required"; exit 1; }
work=${KINO_BUILD_DIR:-"$root/.kino-build"}
mkdir -p "$work" dist
for key in ffmpeg-linux64 appimagetool-x86_64 appimage-runtime-x86_64; do
    scripts/ci/fetch.sh "$key" "$work/$key"
done
export FFMPEG_DIR="$work/ffmpeg"
mkdir -p "$FFMPEG_DIR"
tar xf "$work/ffmpeg-linux64" -C "$FFMPEG_DIR" --strip-components=1
if [[ -z ${ORT_LIB_LOCATION:-} ]]; then
    (cd "$work" && "$root/scripts/ci/onnxruntime.sh" linux-x64)
    export ORT_LIB_LOCATION="$work/onnxruntime-linux-x64-1.28.0/lib"
    ln -sf libonnxruntime.so.1.28.0 "$ORT_LIB_LOCATION/libonnxruntime.so"
fi
export ORT_PREFER_DYNAMIC_LINK=1
export LD_LIBRARY_PATH="$FFMPEG_DIR/lib:$ORT_LIB_LOCATION${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export RUSTFLAGS='-C link-arg=-Wl,-rpath,$ORIGIN/lib -C link-arg=-Wl,--disable-new-dtags'
profile=${KINO_PROFILE:-quick}
(cd src && cargo build --locked --profile "$profile" -p concat)
appdir=$(mktemp -d "$work/Kinojs.XXXXXXXX")
trap 'rm -rf "$appdir"' EXIT
bin="$appdir/usr/bin"
mkdir -p "$bin/lib" "$appdir/usr/share/doc/kinojs" "$appdir/usr/share/applications"
install -m755 "src/target/$profile/concat" "$bin/kinojs"
strip --strip-debug "$bin/kinojs"
cp -a "$FFMPEG_DIR"/lib/*.so* "$ORT_LIB_LOCATION"/libonnxruntime.so* "$bin/lib/"
cp LICENSE THIRD_PARTY_NOTICES.md README.md "$appdir/usr/share/doc/kinojs/"
cp "$FFMPEG_DIR/LICENSE.txt" "$appdir/usr/share/doc/kinojs/FFmpeg-LICENSE.txt"
cp assets/icons/kinojs.png "$appdir/kinojs.png"
ln -s kinojs.png "$appdir/.DirIcon"
ln -s usr/bin/kinojs "$appdir/AppRun"
cat > "$appdir/kinojs.desktop" <<'DESKTOP'
[Desktop Entry]
Type=Application
Name=Kinojs
Comment=Edit documentary films and shorts
Exec=kinojs
Icon=kinojs
Terminal=false
Categories=AudioVideo;Video;AudioVideoEditing;
DESKTOP
cp "$appdir/kinojs.desktop" "$appdir/usr/share/applications/"
chmod +x "$work/appimagetool-x86_64"
out="$root/dist/Kinojs-x86_64.AppImage"
ARCH=x86_64 "$work/appimagetool-x86_64" --appimage-extract-and-run --runtime-file "$work/appimage-runtime-x86_64" "$appdir" "$out"
chmod +x "$out"
env -u LD_LIBRARY_PATH "$out" --appimage-extract-and-run --version
(cd dist && sha256sum Kinojs-x86_64.AppImage > SHA256SUMS)
