#!/bin/bash
# Zet Robins project vast: haalt project.json + bestanden van de pc, bouwt een exe die niet meer te bewerken is.
# Gebruik: ./vastzetten.sh [pc-ip]
set -euo pipefail
cd "$(dirname "$0")"
PC=${1:-192.168.2.10}
SRC='C:/Users/F4ir/AppData/Roaming/Nova'
rm -rf locked && mkdir -p locked/files
scp -q "f4ir@$PC:$SRC/project.json" locked/project.json
NAME=$(python3 -c "import json;print(json.load(open('locked/project.json'))['name'] or 'Nova')")
VER=$(python3 -c "import json;print(json.load(open('locked/project.json')).get('version') or '1.0')")
# alleen de bestanden die echt gebruikt worden
for id in $(python3 -c "
import json;p=json.load(open('locked/project.json'))
ids={s.get('file') for t in p['tabs'] for it in t.get('items') or [] for s in (it.get('steps') or [])+(it.get('off') or []) if s.get('file')}
print(' '.join(sorted(ids)))"); do
  scp -q "f4ir@$PC:$SRC/files/$id" "locked/files/$id"
done
EXE=$(python3 -c "import re,sys;n=re.sub(r'[^A-Za-z0-9 _-]','','$NAME').strip() or 'Nova';print(n.replace(' ',''))")
# icoon/naam in de exe
python3 - "$NAME" "$VER" <<'PY'
import json,sys
n,v=sys.argv[1],sys.argv[2]
w=json.load(open('winres/winres.json'))
w['RT_MANIFEST']['#1']['0409']['identity']['name']=n.replace(' ','')
w['RT_MANIFEST']['#1']['0409']['description']=n
i=w['RT_VERSION']['#1']['0000']['info']['0409']
i.update(FileDescription=n,ProductName=n,FileVersion=v,ProductVersion=v)
json.dump(w,open('winres/winres-vast.json','w'),indent=1)
PY
(cd winres && ~/go/bin/go-winres make --in winres-vast.json --arch amd64 --out ../rsrc && rm winres-vast.json)
GOOS=windows CGO_ENABLED=0 ~/.local/go/bin/go build -tags desktop,production -trimpath -ldflags "-s -w -H windowsgui" -o "build/$EXE.exe" .
# terug naar de bewerkbare stand voor de volgende build
rm -rf locked && mkdir locked && touch locked/.keep
(cd winres && ~/go/bin/go-winres make --in winres.json --arch amd64 --out ../rsrc)
echo "klaar: build/$EXE.exe"
