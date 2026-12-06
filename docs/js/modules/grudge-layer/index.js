import { registerModule } from '../registry.js';
import { DOORS, doorById, GRD_SAMPLE, SYSTEMS, openSystem, openFleetBoard, readGlbCompression } from '../../features/grudge-layer.js';

const layerPage = () => new URL('../../../grudge-layer/index.html', import.meta.url).href;

registerModule({
  id: 'grudge-layer',
  kind: 'service',
  setup(ctx) {
    const open = (id) => {
      const door = doorById(id);
      if (!door) return;
      if (door.url) window.open(door.url, '_blank', 'noopener');
      else location.assign(layerPage());
    };
    window.__zellous = window.__zellous || {};
    window.__zellous.helpers = Object.assign(window.__zellous.helpers || {}, {
      grudgeLayer: { doors: DOORS, open, systems: SYSTEMS, openSystem, openFleet: openFleetBoard, sample: GRD_SAMPLE, readGlbCompression },
    });
    return {
      snapshot: () => ({
        grudgeLayer: DOORS.map((d) => ({ id: d.id, group: d.group, label: d.label })),
      }),
      actions: {
        openGrudgeDoor: (id) => ctx.call(() => open(id)),
      },
    };
  },
});
