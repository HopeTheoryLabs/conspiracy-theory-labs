#!/bin/bash
# Rebuild the font files in public/fonts. Run by hand, not during the build.
# Needs fonttools with brotli: python3 -m venv .venv && .venv/bin/pip install fonttools brotli
# Then: PATH="$PWD/.venv/bin:$PATH" bash scripts/fonts.sh
#
# The Arabic file is copied exactly as Google serves it: no glyph is removed.
# The Latin file is cut to the characters the site draws. If new copy adds a
# character outside this list, add it here and run this script again.
set -euo pipefail
cd "$(dirname "$0")/.."

CHARS=$(printf '%s' ' !"#$%&'"'"'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\]^_`abcdefghijklmnopqrstuvwxyz{|}~‘’“”–—…‹›')

mkdir -p public/fonts /tmp/ctl-fonts
B=https://fonts.gstatic.com/s

curl -s -o /tmp/ctl-fonts/corm-300.woff2 \
  "$B/cormorantgaramond/v21/co3umX5slCNuHLi8bLeY9MK7whWMhyjypVO7abI26QOD_qE6KnTOitk7Ifo.woff2"
curl -s -o /tmp/ctl-fonts/corm-300i.woff2 \
  "$B/cormorantgaramond/v21/co3smX5slCNuHLi8bLeY9MK7whWMhyjYrGFEsdtdc62E6zd5rDD-iNM8A_ipUA.woff2"
# The Arabic file is copied exactly as Google serves it: no glyph is removed.
# The Latin file is cut to its space glyph only; moving the space into the
# Arabic face changes the Arabic line, so it stays a separate face.
curl -s -o public/fonts/amiri-quran-arabic.woff2 \
  "$B/amiriquran/v19/_Xmo-Hk0rD6DbUL4_vH8Zp5v5i2-sf-3O38.woff2"
curl -s -o /tmp/ctl-fonts/amiri-la.woff2 \
  "$B/amiriquran/v19/_Xmo-Hk0rD6DbUL4_vH8Zp5q5i2-sf-3.woff2"
# The Arabic subset has no space; the space comes from Amiri's Latin file. Keep
# only that space. The CSS range for this face must stay U+0000-00FF, or Chrome
# will not use it for a space.
printf ' ' > /tmp/ctl-fonts/space.txt
pyftsubset /tmp/ctl-fonts/amiri-la.woff2 --text-file=/tmp/ctl-fonts/space.txt \
  --flavor=woff2 --output-file=public/fonts/amiri-quran-latin.woff2

printf '%s' "$CHARS" > /tmp/ctl-fonts/chars.txt

pyftsubset /tmp/ctl-fonts/corm-300.woff2 --text-file=/tmp/ctl-fonts/chars.txt \
  --flavor=woff2 --output-file=public/fonts/cormorant-300.woff2 --no-subset-tables+=HVAR
pyftsubset /tmp/ctl-fonts/corm-300i.woff2 --text-file=/tmp/ctl-fonts/chars.txt \
  --flavor=woff2 --output-file=public/fonts/cormorant-300-italic.woff2 --no-subset-tables+=HVAR
ls -l public/fonts
