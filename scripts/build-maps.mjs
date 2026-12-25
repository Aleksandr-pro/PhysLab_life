// Генератор картографических данных GeoPhys.
// Запуск: node scripts/build-maps.mjs  (нужен интернет; результат уже лежит в public/maps)
// Источники: Natural Earth (public domain), Terrain Tiles (AWS Open Data).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { geoArea, geoConicEqualArea, geoNaturalEarth1, geoPath, geoGraticule } from "d3-geo";
import sharp from "sharp";

const NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const CACHE = "/tmp/geophys-maps";
const OUT = "public/maps";

async function download(url, file) {
  const path = `${CACHE}/${file}`;
  if (existsSync(path)) return readFile(path);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(path, buf);
  return buf;
}

const ne = async (name) => JSON.parse(await download(`${NE}${name}.geojson`, `${name}.json`));

/* d3 ожидает внешние кольца по часовой стрелке — исправляем при необходимости */
function rewind(feature) {
  const g = feature.geometry;
  if (!g) return feature;
  const polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
  for (const rings of polys) {
    if (geoArea({ type: "Polygon", coordinates: [rings[0]] }) > 2 * Math.PI) {
      for (const r of rings) r.reverse();
    }
  }
  return feature;
}

/* SVG-путь с прореживанием вершин */
function pathMaker(projection, tolerance) {
  return (geo) => {
    let d = "";
    let lx = 0;
    let ly = 0;
    let pending = null;
    const f = (v) => Math.round(v * 10) / 10;
    const flush = () => {
      if (pending) d += `L${f(pending[0])},${f(pending[1])}`;
      pending = null;
    };
    const context = {
      moveTo(x, y) {
        flush();
        d += `M${f(x)},${f(y)}`;
        lx = x;
        ly = y;
      },
      lineTo(x, y) {
        if (Math.hypot(x - lx, y - ly) < tolerance) {
          pending = [x, y];
          return;
        }
        pending = null;
        d += `L${f(x)},${f(y)}`;
        lx = x;
        ly = y;
      },
      closePath() {
        pending = null;
        d += "Z";
      },
      arc() {},
    };
    geoPath(projection, context)(geo);
    flush();
    return d;
  };
}

const tileCache = new Map();
async function tile(z, x, y) {
  const key = `${z}-${x}-${y}`;
  if (!tileCache.has(key)) {
    tileCache.set(
      key,
      (async () => {
        const buf = await download(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`, `t-${key}.png`);
        return (await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true })).data;
      })(),
    );
  }
  return tileCache.get(key);
}

async function elevationGrid(projection, width, height, scale, z) {
  const W = Math.round(width * scale);
  const H = Math.round(height * scale);
  const n = 2 ** z;
  const coords = new Float64Array(W * H * 2);
  const valid = new Uint8Array(W * H);
  const needed = new Set();
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const p = [(i + 0.5) / scale, (j + 0.5) / scale];
      const ll = projection.invert(p);
      if (!ll || !isFinite(ll[0]) || Math.abs(ll[0]) > 180 || Math.abs(ll[1]) > 90) continue;
      const back = projection(ll);
      if (!back || Math.hypot(back[0] - p[0], back[1] - p[1]) > 0.5) continue;
      const lat = Math.max(-85, Math.min(85, ll[1]));
      const rad = (lat * Math.PI) / 180;
      const tx = Math.min(n * 256 - 1.001, ((ll[0] + 180) / 360) * n * 256);
      const ty = Math.min(n * 256 - 1.001, ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n * 256);
      const k = j * W + i;
      coords[k * 2] = tx;
      coords[k * 2 + 1] = ty;
      valid[k] = 1;
      needed.add(`${Math.floor(tx / 256)},${Math.floor(ty / 256)}`);
    }
  }
  const list = [...needed];
  const tiles = new Map();
  for (let i = 0; i < list.length; i += 16) {
    await Promise.all(
      list.slice(i, i + 16).map(async (key) => {
        const [x, y] = key.split(",").map(Number);
        tiles.set(key, await tile(z, x, y));
      }),
    );
  }
  const elev = new Float32Array(W * H);
  for (let k = 0; k < W * H; k++) {
    if (!valid[k]) continue;
    const tx = coords[k * 2];
    const ty = coords[k * 2 + 1];
    const data = tiles.get(`${Math.floor(tx / 256)},${Math.floor(ty / 256)}`);
    const o = ((Math.floor(ty) % 256) * 256 + (Math.floor(tx) % 256)) * 3;
    elev[k] = data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768;
  }
  return { elev, valid, W, H };
}

const LAND = [
  [-200, [134, 170, 124]],
  [0, [165, 196, 145]],
  [200, [197, 214, 160]],
  [500, [233, 224, 170]],
  [1000, [222, 192, 138]],
  [2000, [196, 156, 112]],
  [3500, [166, 122, 92]],
  [5000, [150, 112, 96]],
  [6500, [238, 236, 232]],
];
const SEA = [
  [-7000, [140, 175, 201]],
  [-4000, [164, 196, 217]],
  [-2000, [183, 211, 227]],
  [-200, [202, 224, 235]],
  [0, [217, 234, 241]],
];

function ramp(stops, v) {
  if (v <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (v <= stops[i][0]) {
      const [a, ca] = stops[i - 1];
      const [b, cb] = stops[i];
      const t = (v - a) / (b - a);
      return ca.map((c, k) => c + (cb[k] - c) * t);
    }
  }
  return stops[stops.length - 1][1];
}

async function relief({ projection, width, height, scale, zoom, landPath, lakePath, shade, file }) {
  const { elev, valid, W, H } = await elevationGrid(projection, width, height, scale, zoom);
  const maskSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="black"/><path d="${landPath}" fill="white"/><path d="${lakePath}" fill="black"/></svg>`;
  const mask = await sharp(Buffer.from(maskSvg), { unlimited: true }).resize(W, H).extractChannel(0).raw().toBuffer();
  const out = Buffer.alloc(W * H * 3, 255);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (!valid[k]) continue;
      const land = mask[k] > 127;
      let color = land ? ramp(LAND, Math.max(elev[k], -150)) : ramp(SEA, Math.min(elev[k], 0));
      if (land && i > 0 && j > 0 && valid[k - W - 1]) {
        const slope = elev[k] - elev[k - W - 1];
        const s = Math.max(-0.22, Math.min(0.14, slope * shade));
        color = color.map((c) => c * (1 + s));
      }
      for (let c = 0; c < 3; c++) out[k * 3 + c] = Math.max(0, Math.min(255, Math.round(color[c])));
    }
  }
  await sharp(out, { raw: { width: W, height: H, channels: 3 } })
    .jpeg({ quality: 80, mozjpeg: true })
    .toFile(`${OUT}/${file}`);
}

const fc = (features) => ({ type: "FeatureCollection", features });

async function build(region) {
  const world = region === "world";
  let projection;
  let width;
  let height;
  if (world) {
    width = 2000;
    projection = geoNaturalEarth1().fitWidth(width, { type: "Sphere" });
    const b = geoPath(projection).bounds({ type: "Sphere" });
    height = Math.ceil(b[1][1]);
  } else {
    width = 2000;
    height = 1200;
    projection = geoConicEqualArea()
      .parallels([43, 52])
      .rotate([-67, 0])
      .fitExtent(
        [
          [110, 110],
          [width - 110, height - 110],
        ],
        { type: "MultiPoint", coordinates: [[46.4, 49], [87.4, 49], [67, 55.5], [67, 40.5], [52, 41.5], [83, 45]] },
      );
    projection.clipExtent([
      [0, 0],
      [width, height],
    ]);
  }
  const make = pathMaker(projection, world ? 0.7 : 0.8);

  const countries = (await ne("ne_10m_admin_0_countries_iso")).features.map(rewind);
  const lakes = (await ne(world ? "ne_50m_lakes" : "ne_10m_lakes")).features.map(rewind);
  const rivers = (await ne(world ? "ne_50m_rivers_lake_centerlines" : "ne_10m_rivers_lake_centerlines")).features;

  const isKz = (p) => p.ADM0_A3 === "KAZ" || p.ADM0_A3 === "KAB" || p.SOV_A3 === "KAZ";

  const countryOut = [];
  for (const f of countries) {
    const d = make(f);
    if (!d) continue;
    const p = f.properties;
    const label = projection([p.LABEL_X, p.LABEL_Y]);
    const visible = label && label[0] > 20 && label[0] < width - 20 && label[1] > 20 && label[1] < height - 20;
    countryOut.push({
      d,
      name: p.NAME_RU || p.NAME,
      label: visible && p.ADM0_A3 !== "KAB" ? label.map((v) => Math.round(v)) : null,
      rank: p.LABELRANK ?? 5,
      color: isKz(p) && !world ? -1 : (p.MAPCOLOR7 ?? 1) % 7,
    });
  }

  const lakeOut = lakes
    .filter((f) => f.geometry && (!world || (f.properties.scalerank ?? 0) <= 4))
    .map((f) => make(f))
    .filter(Boolean);
  const riverOut = rivers
    .filter((f) => f.geometry && (world ? (f.properties.scalerank ?? 9) <= 6 : (f.properties.scalerank ?? 12) <= 9))
    .map((f) => ({ d: make(f), rank: f.properties.scalerank ?? 9 }))
    .filter((r) => r.d);

  const step = world ? 30 : 5;
  const gratLines = geoGraticule().step([step, step]).extent([[-180, -80], [180, 80.01]]);
  const graticule = make(gratLines());
  const sphere = world ? make({ type: "Sphere" }) : "";

  const gratLabels = [];
  if (world) {
    for (let lat = -60; lat <= 60; lat += 30) {
      const p = projection([-180, lat]);
      gratLabels.push({ x: p[0] + 4, y: p[1] - 4, text: lat === 0 ? "0°" : `${Math.abs(lat)}° ${lat > 0 ? "с.ш." : "ю.ш."}` });
    }
    for (let lon = -150; lon <= 150; lon += 30) {
      const p = projection([lon, 0]);
      gratLabels.push({ x: p[0] + 3, y: p[1] - 4, text: lon === 0 ? "0°" : `${Math.abs(lon)}° ${lon > 0 ? "в.д." : "з.д."}` });
    }
  } else {
    for (let lon = 40; lon <= 95; lon += 5) {
      for (let lat = 65; lat > 30; lat -= 0.05) {
        const p = projection([lon, lat]);
        if (p[1] >= height - 14) {
          if (p[0] > 40 && p[0] < width - 70) gratLabels.push({ x: p[0] + 5, y: height - 14, text: `${lon}° в.д.` });
          break;
        }
      }
    }
    for (let lat = 40; lat <= 55; lat += 5) {
      for (let lon = 30; lon < 67; lon += 0.05) {
        const p = projection([lon, lat]);
        if (p[0] >= 12) {
          gratLabels.push({ x: 12, y: p[1] - 6, text: `${lat}° с.ш.` });
          break;
        }
      }
    }
  }

  const special = world
    ? [
        [0, "Экватор"],
        [23.44, "Северный тропик"],
        [-23.44, "Южный тропик"],
        [66.56, "Северный полярный круг"],
        [-66.56, "Южный полярный круг"],
      ].map(([lat, name]) => {
        const coords = [];
        for (let lon = -180; lon <= 180; lon += 2) coords.push([lon, lat]);
        const p = projection([-165, lat]);
        return { name, d: make({ type: "LineString", coordinates: coords }), x: p[0] + 8, y: p[1] - 5 };
      })
    : [];

  const landPath = countryOut.map((c) => c.d).join("");
  await relief({
    projection,
    width,
    height,
    scale: world ? 1.6 : 1.3,
    zoom: world ? 4 : 6,
    landPath,
    lakePath: lakeOut.join(""),
    shade: world ? 0.00012 : 0.00045,
    file: `${region}.jpg`,
  });

  const json = {
    region,
    width,
    height,
    projection: {
      scale: projection.scale(),
      translate: projection.translate(),
      rotate: projection.rotate(),
      parallels: world ? null : projection.parallels(),
    },
    sphere,
    countries: countryOut,
    lakes: lakeOut.join(""),
    rivers: riverOut,
    graticule,
    gratLabels: gratLabels.map((g) => ({ ...g, x: Math.round(g.x), y: Math.round(g.y) })),
    special,
  };
  await writeFile(`${OUT}/${region}.json`, JSON.stringify(json));
  console.log(region, width, height, countryOut.length, riverOut.length);
}

await mkdir(CACHE, { recursive: true });
await mkdir(OUT, { recursive: true });
await build("kz");
await build("world");
