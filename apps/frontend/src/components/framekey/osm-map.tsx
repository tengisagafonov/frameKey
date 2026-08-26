import { cn } from "@/lib/utils";

/**
 * A dependency-free OpenStreetMap view: raw tiles positioned around the
 * exact coordinates, with a pin in the middle. Enough for "where is this
 * property" — panning and zooming belong to a real map library later.
 */
const TILE = 256;
const ZOOM = 15;

export function OsmMap({
  lat,
  lon,
  className,
}: {
  lat: number;
  lon: number;
  className?: string;
}) {
  const n = 2 ** ZOOM;
  const xt = ((lon + 180) / 360) * n;
  const rad = (lat * Math.PI) / 180;
  const yt =
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n;
  const cx = Math.floor(xt);
  const cy = Math.floor(yt);

  const tiles: Array<{ tx: number; ty: number }> = [];
  for (let dx = -2; dx <= 2; dx++) {
    for (let dy = -2; dy <= 2; dy++) {
      tiles.push({ tx: cx + dx, ty: cy + dy });
    }
  }

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-md border border-hairline bg-sunken",
        className,
      )}
    >
      {tiles.map(({ tx, ty }) => (
        <img
          key={`${tx}-${ty}`}
          src={`https://tile.openstreetmap.org/${ZOOM}/${tx}/${ty}.png`}
          alt=""
          draggable={false}
          className="absolute size-[256px] max-w-none"
          style={{
            left: `calc(50% + ${(tx - xt) * TILE}px)`,
            top: `calc(50% + ${(ty - yt) * TILE}px)`,
          }}
        />
      ))}
      <span
        aria-hidden
        className="absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-[#e5484d] shadow-[0_1px_4px_rgba(0,0,0,0.4)]"
      />
      <span className="absolute right-1 bottom-0.5 rounded-sm bg-white/75 px-1 text-[7px] text-neutral-700">
        © OpenStreetMap contributors
      </span>
    </div>
  );
}
