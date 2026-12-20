import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter none
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawRaisCube(buf, canvasWidth, canvasHeight, iconSize) {
  const cx = canvasWidth / 2;
  const cy = canvasHeight / 2;
  const r = iconSize * 0.3;
  const gold = [229, 184, 66, 255]; // #E5B842
  const frost = [56, 189, 248, 255]; // #38BDF8
  const white = [255, 255, 255, 255];

  function setPixel(x, y, color) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || py < 0 || px >= canvasWidth || py >= canvasHeight) return;
    const idx = (py * canvasWidth + px) * 4;
    buf[idx] = color[0];
    buf[idx + 1] = color[1];
    buf[idx + 2] = color[2];
    buf[idx + 3] = color[3];
  }

  const startX = Math.max(0, Math.floor(cx - iconSize * 0.52));
  const endX = Math.min(canvasWidth - 1, Math.ceil(cx + iconSize * 0.52));
  const startY = Math.max(0, Math.floor(cy - iconSize * 0.52));
  const endY = Math.min(canvasHeight - 1, Math.ceil(cy + iconSize * 0.52));

  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const localX = dx + iconSize / 2;
      const localY = dy + iconSize / 2;

      const margin = iconSize * 0.07;
      const inner = iconSize - margin;
      if (
        (localX >= margin && localX <= inner && (Math.abs(localY - margin) < iconSize * 0.012 || Math.abs(localY - inner) < iconSize * 0.012)) ||
        (localY >= margin && localY <= inner && (Math.abs(localX - margin) < iconSize * 0.012 || Math.abs(localX - inner) < iconSize * 0.012))
      ) {
        setPixel(x, y, [229, 184, 66, 160]);
      }

      // Top diamond (Gold)
      if (Math.abs(dx) / (r * 0.92) + Math.abs(dy + r * 0.36) / (r * 0.48) <= 1) {
        setPixel(x, y, gold);
      }

      // Left face (White)
      if (
        dx >= -r * 0.92 &&
        dx <= -iconSize * 0.015 &&
        dy >= (dx + r * 0.92) * 0.52 - r * 0.34 &&
        dy <= (dx + r * 0.92) * 0.52 + r * 0.44
      ) {
        setPixel(x, y, white);
      }

      // Right face (Frost Blue)
      if (
        dx >= iconSize * 0.015 &&
        dx <= r * 0.92 &&
        dy >= (r * 0.92 - dx) * 0.52 - r * 0.34 &&
        dy <= (r * 0.92 - dx) * 0.52 + r * 0.44
      ) {
        setPixel(x, y, frost);
      }
    }
  }
}

function generateRaisPngIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    buf[idx] = 7;
    buf[idx + 1] = 10;
    buf[idx + 2] = 17;
    buf[idx + 3] = 255;
  }
  drawRaisCube(buf, size, size, size);
  return encodePng(size, size, buf);
}

function generateRaisSplashPng(width, height) {
  const buf = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4;
    buf[idx] = 7;
    buf[idx + 1] = 10;
    buf[idx + 2] = 17;
    buf[idx + 3] = 255;
  }
  const emblemSize = Math.round(Math.min(width, height) * 0.34);
  drawRaisCube(buf, width, height, emblemSize);
  return encodePng(width, height, buf);
}

const iconsDir = path.resolve("apps/web/public/icons");
fs.mkdirSync(iconsDir, { recursive: true });
fs.writeFileSync(path.join(iconsDir, "icon-192.png"), generateRaisPngIcon(192));
fs.writeFileSync(path.join(iconsDir, "icon-512.png"), generateRaisPngIcon(512));

const androidResDir = path.resolve("apps/web/android/app/src/main/res");
if (fs.existsSync(androidResDir)) {
  const splashTargets = [
    { dir: "drawable", w: 480, h: 320 },
    { dir: "drawable-land-mdpi", w: 480, h: 320 },
    { dir: "drawable-land-hdpi", w: 800, h: 480 },
    { dir: "drawable-land-xhdpi", w: 1280, h: 720 },
    { dir: "drawable-land-xxhdpi", w: 1600, h: 960 },
    { dir: "drawable-land-xxxhdpi", w: 1920, h: 1280 },
    { dir: "drawable-port-mdpi", w: 320, h: 480 },
    { dir: "drawable-port-hdpi", w: 480, h: 800 },
    { dir: "drawable-port-xhdpi", w: 720, h: 1280 },
    { dir: "drawable-port-xxhdpi", w: 960, h: 1600 },
    { dir: "drawable-port-xxxhdpi", w: 1280, h: 1920 },
  ];
  for (const t of splashTargets) {
    const outDir = path.join(androidResDir, t.dir);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, "splash.png"), generateRaisSplashPng(t.w, t.h));
  }
}

const placeholdersDir = path.resolve("apps/web/public/assets/placeholders");
fs.mkdirSync(placeholdersDir, { recursive: true });

const items = [
  {
    file: "packaging-pizza.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Pizza Boxes",
    accent: "#E5B842",
    bg: "#121826",
    glyph: `<polygon points="200,92 316,138 200,184 84,138" fill="#E5B842"/><polygon points="84,146 196,192 196,222 84,176" fill="#F8FAFC" opacity="0.9"/><polygon points="316,146 204,192 204,222 316,176" fill="#CBD5E1" opacity="0.85"/>`,
  },
  {
    file: "packaging-burger.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Burger & Snack Boxes",
    accent: "#E5B842",
    bg: "#121826",
    glyph: `<rect x="118" y="106" width="164" height="44" rx="14" fill="#E5B842"/><rect x="112" y="156" width="176" height="58" rx="12" fill="#F8FAFC" opacity="0.92"/><rect x="148" y="176" width="104" height="8" rx="4" fill="#070A11" opacity="0.25"/>`,
  },
  {
    file: "packaging-container.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Food Containers",
    accent: "#E5B842",
    bg: "#121826",
    glyph: `<ellipse cx="200" cy="122" rx="92" ry="26" fill="#E5B842"/><path d="M108,128 L126,214 C126,228 274,228 274,214 L292,128 Z" fill="#F8FAFC" opacity="0.92"/><ellipse cx="200" cy="128" rx="92" ry="22" fill="none" stroke="#070A11" stroke-width="4" opacity="0.25"/>`,
  },
  {
    file: "packaging-cups.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Paper Cups & Lids",
    accent: "#E5B842",
    bg: "#121826",
    glyph: `<rect x="140" y="92" width="120" height="22" rx="8" fill="#E5B842"/><polygon points="150,118 250,118 234,228 166,228" fill="#F8FAFC" opacity="0.94"/><rect x="155" y="154" width="90" height="32" rx="6" fill="#E5B842" opacity="0.85"/>`,
  },
  {
    file: "packaging-wrap.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Food Wrapping Materials",
    accent: "#E5B842",
    bg: "#121826",
    glyph: `<rect x="108" y="102" width="184" height="118" rx="14" fill="#F8FAFC" opacity="0.92"/><path d="M108,136 L292,136 M108,176 L292,176 M168,102 L168,220 M232,102 L232,220" stroke="#E5B842" stroke-width="3" opacity="0.7"/>`,
  },
  {
    file: "frozen-fries.svg",
    zone: "50 KM RAYACHOTY FROZEN",
    title: "French Fries & Potato",
    accent: "#38BDF8",
    bg: "#091829",
    glyph: `<rect x="144" y="88" width="20" height="92" rx="6" fill="#E5B842"/><rect x="174" y="76" width="20" height="104" rx="6" fill="#E5B842"/><rect x="204" y="82" width="20" height="98" rx="6" fill="#E5B842"/><rect x="234" y="94" width="20" height="86" rx="6" fill="#E5B842"/><path d="M128,150 L272,150 L254,230 L146,230 Z" fill="#38BDF8" opacity="0.9"/>`,
  },
  {
    file: "frozen-nuggets.svg",
    zone: "50 KM RAYACHOTY FROZEN",
    title: "Chicken Nuggets & Snacks",
    accent: "#38BDF8",
    bg: "#091829",
    glyph: `<rect x="116" y="112" width="76" height="52" rx="22" fill="#E5B842"/><rect x="204" y="102" width="80" height="54" rx="22" fill="#E5B842" opacity="0.9"/><rect x="156" y="166" width="88" height="54" rx="22" fill="#38BDF8" opacity="0.9"/>`,
  },
  {
    file: "frozen-momos.svg",
    zone: "50 KM RAYACHOTY FROZEN",
    title: "Momos & Dumplings",
    accent: "#38BDF8",
    bg: "#091829",
    glyph: `<path d="M120,192 C120,130 165,102 200,102 C235,102 280,130 280,192 C280,214 244,226 200,226 C156,226 120,214 120,192 Z" fill="#F8FAFC" opacity="0.95"/><path d="M168,108 L200,136 L232,108" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round"/>`,
  },
  {
    file: "frozen-veg.svg",
    zone: "50 KM RAYACHOTY FROZEN",
    title: "Frozen Vegetables",
    accent: "#38BDF8",
    bg: "#091829",
    glyph: `<circle cx="154" cy="148" r="28" fill="#38BDF8"/><circle cx="212" cy="134" r="32" fill="#E5B842"/><circle cx="248" cy="182" r="26" fill="#38BDF8" opacity="0.85"/><circle cx="174" cy="194" r="26" fill="#F8FAFC" opacity="0.9"/>`,
  },
  {
    file: "frozen-cheese.svg",
    zone: "50 KM RAYACHOTY FROZEN",
    title: "Cheese & Dairy",
    accent: "#38BDF8",
    bg: "#091829",
    glyph: `<polygon points="104,196 296,196 260,108 104,154" fill="#E5B842"/><circle cx="164" cy="170" r="11" fill="#091829" opacity="0.45"/><circle cx="218" cy="156" r="14" fill="#091829" opacity="0.45"/><circle cx="246" cy="182" r="8" fill="#38BDF8"/>`,
  },
];

function escapeXml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

for (const item of items) {
  const safeTitle = escapeXml(item.title);
  const safeZone = escapeXml(item.zone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img" aria-label="${safeTitle} sample placeholder">
  <rect width="400" height="300" fill="${item.bg}"/>
  <circle cx="340" cy="40" r="90" fill="${item.accent}" opacity="0.08"/>
  <rect x="20" y="18" width="196" height="26" rx="13" fill="${item.accent}" fill-opacity="0.16" stroke="${item.accent}" stroke-opacity="0.5"/>
  <text x="118" y="35" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.8" fill="${item.accent}">${safeZone}</text>
  ${item.glyph}
  <rect x="0" y="254" width="400" height="46" fill="#070A11" fill-opacity="0.88"/>
  <text x="200" y="274" text-anchor="middle" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">${safeTitle}</text>
  <text x="200" y="290" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9.5" font-weight="600" letter-spacing="0.7" fill="#E5B842">RAIS AGENCIES · RAYACHOTY</text>
</svg>`;
  fs.writeFileSync(path.join(placeholdersDir, item.file), svg);
}

const extraGalleryViews = [
  {
    file: "packaging-spec-view.svg",
    zone: "PAN-INDIA PACKAGING",
    title: "Food-Service Packaging",
    subtitle: "Weight-slab Pan-India courier dispatch",
    accent: "#E5B842",
    bg: "#0F172A",
  },
  {
    file: "frozen-coldchain-view.svg",
    zone: "-18°C COLD CHAIN",
    title: "Frozen Food Supply",
    subtitle: "50 km Rayachoty insulated local dispatch",
    accent: "#38BDF8",
    bg: "#081423",
  },
];

for (const view of extraGalleryViews) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" role="img" aria-label="${escapeXml(view.title)}">
  <rect width="400" height="300" fill="${view.bg}"/>
  <rect x="34" y="54" width="332" height="176" rx="16" fill="none" stroke="${view.accent}" stroke-opacity="0.4" stroke-dasharray="6 4" stroke-width="2"/>
  <rect x="20" y="18" width="210" height="26" rx="13" fill="${view.accent}" fill-opacity="0.16" stroke="${view.accent}" stroke-opacity="0.5"/>
  <text x="125" y="35" text-anchor="middle" font-family="system-ui, sans-serif" font-size="10.5" font-weight="700" letter-spacing="0.8" fill="${view.accent}">${escapeXml(view.zone)}</text>
  <text x="200" y="132" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="800" fill="#FFFFFF">${escapeXml(view.title)}</text>
  <text x="200" y="160" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="#CBD5E1">${escapeXml(view.subtitle)}</text>
  <rect x="0" y="254" width="400" height="46" fill="#070A11" fill-opacity="0.88"/>
  <text x="200" y="280" text-anchor="middle" font-family="system-ui, sans-serif" font-size="9.5" font-weight="700" letter-spacing="0.7" fill="#E5B842">RAIS AGENCIES · OFFICIAL CATALOG</text>
</svg>`;
  fs.writeFileSync(path.join(placeholdersDir, view.file), svg);
}

console.log("Generated PNG icons and 12 placeholder SVGs.");
