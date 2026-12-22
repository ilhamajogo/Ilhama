#!/usr/bin/env bash
set -euo pipefail
# Separate compatibility experiment, NOT the user's RAR.
readonly UPSTREAM='https://github.com/nekiro/TFS-1.5-Downgrades.git'
readonly REV='fc9157b919405ecde6f30e471255be4e2746884e'
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git init -q "$work/source"
git -C "$work/source" remote add origin "$UPSTREAM"
git -C "$work/source" fetch --depth=1 origin "$REV"
git -C "$work/source" checkout --detach FETCH_HEAD
test "$(git -C "$work/source" rev-parse HEAD)" = "$REV"
test -f "$work/source/LICENSE"
# Keep warnings visible, avoid warning-as-error incompatibility on new compilers.
sed -i 's/-Werror //g' "$work/source/CMakeLists.txt"
# Avoid LTO in CI to reduce peak memory during compatibility experiments.
sed -i 's/INTERPROCEDURAL_OPTIMIZATION True/INTERPROCEDURAL_OPTIMIZATION False/' "$work/source/CMakeLists.txt"
cmake -S "$work/source" -B "$work/build" -DCMAKE_BUILD_TYPE=Release -DUSE_LUAJIT=ON -DSKIP_GIT=ON
cmake --build "$work/build" --target tfs --parallel 2
test -x "$work/build/tfs"
file "$work/build/tfs"
ldd "$work/build/tfs" | tee "$work/ldd.txt"
if grep -q 'not found' "$work/ldd.txt"; then exit 1; fi
echo "Reference TFS Linux binary built (not started)"
