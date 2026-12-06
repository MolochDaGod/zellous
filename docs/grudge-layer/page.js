import { DOORS, GRD_SAMPLE, readGlbCompression } from '../js/features/grudge-layer.js';

const GROUPS = [
  ['social', 'Grudge Social'],
  ['assets', 'Assets'],
  ['ale', 'ALE'],
  ['grd', 'GRD compression'],
];

const root = document.querySelector('#layer');
const note = document.querySelector('#probe');

for (const [id, title] of GROUPS) {
  const section = document.createElement('section');
  section.id = id;
  const h = document.createElement('h2');
  h.textContent = title;
  section.appendChild(h);
  for (const door of DOORS.filter((d) => d.group === id)) {
    const row = document.createElement('p');
    if (door.url) {
      const a = document.createElement('a');
      a.href = door.url;
      a.rel = 'noopener';
      a.target = '_blank';
      a.textContent = door.label;
      row.appendChild(a);
    } else {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = door.label;
      b.addEventListener('click', () => probe());
      row.appendChild(b);
    }
    section.appendChild(row);
  }
  root.appendChild(section);
}

async function probe() {
  note.textContent = 'Reading ' + GRD_SAMPLE;
  const res = await fetch(GRD_SAMPLE);
  if (!res.ok) {
    note.textContent = 'HEAD/GET ' + res.status + ' for the sample GLB';
    return;
  }
  const info = readGlbCompression(new Uint8Array(await res.arrayBuffer()));
  const codec = info.draco ? 'Draco' : info.meshopt ? 'Meshopt' : 'neither Draco nor Meshopt';
  note.textContent = info.bytes + ' bytes, glTF ' + info.version + ', ' + info.meshes + ' mesh(es), ' + codec + (info.extensionsUsed.length ? ' (' + info.extensionsUsed.join(', ') + ')' : '');
}

if (location.hash === '#grd') probe();
