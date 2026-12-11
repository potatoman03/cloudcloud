set -eu
mkdir -p tide
cd tide
git init -q
echo 'export const smooth = false' > chart.mjs
git add chart.mjs
echo 'export const smooth = true' > chart.mjs
cat > build.mjs <<'JS'
import {smooth} from './chart.mjs'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const levels=[2,12,39,74,91,73,45,13,5,19,53,81,88,68,30,8,5,28,65,87,75,45,16,4,17]
const points=levels.map((v,i)=>[i*20,120-v])
const path=points.reduce((d,[x,y],i)=>i?d+(smooth?' C'+(x-10)+' '+points[i-1][1]+' '+(x-10)+' '+y+' ': ' L')+x+' '+y:'M0 '+y,'')
assert.equal(points.length,25)
assert.equal((path.match(/C/g)||[]).length,24)
assert.ok(points.every(([x,y])=>x>=0&&x<=480&&y>=0&&y<=120))
writeFileSync('path.txt',path)
JS
node build.mjs
git diff -- chart.mjs > patch.txt
echo '25 hourly readings • 24 curves • All points in bounds' > tests.txt
