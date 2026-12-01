// EXIF 轻量解析与抹除（纯 JS，无依赖），供 pkg-img/pages/exif-tool 使用。
// 解析：定位 JPEG 的 APP1(Exif) 段，读取内嵌 TIFF，抽取 IFD0 / Exif 子IFD / GPS 常用标签。
// 抹除：只重建 JPEG 分段结构、丢弃携带元数据的 APP1(APP2 ICC/XMP 视需要)，像素与画质完全无损，
//       因此比重绘画布再导出更保真。输出仍是标准 JPEG。

const IFD0_TAGS = {
  0x010E: '图像描述', 0x010F: '制造商', 0x0110: '设备型号', 0x0112: '方向',
  0x011A: 'X 分辨率', 0x011B: 'Y 分辨率', 0x0128: '分辨率单位',
  0x0131: '软件', 0x0132: '修改时间'
};
const EXIF_TAGS = {
  0x829A: '曝光时间', 0x829D: '光圈值', 0x8822: '曝光程序', 0x8827: 'ISO',
  0x9003: '数字化时间', 0x9004: '原始时间', 0x9201: '快门速度', 0x9202: '光圈',
  0x9204: '曝光补偿', 0x9209: '闪光灯', 0x920A: '焦距', 0x927A: '拍摄距离',
  0xA405: '镜头型号', 0xA402: '曝光模式', 0xA403: '白平衡', 0xA40C: '影像距离'
};
const GPS_TAGS = {
  0x0000: 'GPS纬度参考', 0x0001: 'GPS纬度', 0x0002: 'GPS经度参考', 0x0003: 'GPS经度',
  0x0005: 'GPS海拔参考', 0x0006: 'GPS海拔', 0x0007: 'GPS时间'
};
const ORIENT = { 1: '正常', 3: '旋转180°', 6: '顺时针90°', 8: '逆时针90°' };

function readUint16(dv, o, le) { return dv.getUint16(o, le); }
function readUint32(dv, o, le) { return dv.getUint32(o, le); }

// 解析一个 IFD，返回收集到的 {字段列表, ExifIFD指针, GPSIFD指针}
function readIFD(dv, tiffStart, ifdOffset, le, tagMap) {
  const fields = [];
  let exifPtr = 0, gpsPtr = 0;
  const count = readUint16(dv, tiffStart + ifdOffset, le);
  for (let i = 0; i < count; i++) {
    const entry = tiffStart + ifdOffset + 2 + i * 12;
    const tag = readUint16(dv, entry, le);
    const type = readUint16(dv, entry + 2, le);
    const num = readUint32(dv, entry + 4, le);
    if (tag === 0x8769) { exifPtr = readUint32(dv, entry + 8, le); continue; }
    if (tag === 0x8825) { gpsPtr = readUint32(dv, entry + 8, le); continue; }
    const val = readValue(dv, tiffStart, entry + 8, type, num, le);
    const label = tagMap[tag];
    if (label && val != null && val !== '') fields.push({ label: label, value: formatVal(tag, val) });
  }
  return { fields, exifPtr, gpsPtr };
}
function sizeOfType(type) { return [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][type] || 1; }
function readValue(dv, tiffStart, valField, type, num, le) {
  const total = num * sizeOfType(type);
  const off = total <= 4 ? valField : tiffStart + readUint32(dv, valField, le);
  if (type === 2) { // ASCII
    let s = '';
    for (let i = 0; i < num - 1 && off + i < dv.byteLength; i++) s += String.fromCharCode(dv.getUint8(off + i));
    return s.trim();
  }
  if (type === 5 || type === 10) { // RATIONAL / SRATIONAL
    const n = num > 3 ? 3 : num; const parts = [];
    for (let i = 0; i < n; i++) {
      const den = readUint32(dv, off + i * 8 + 4, le);
      const nn = type === 10 ? dv.getInt32(off + i * 8, le) : readUint32(dv, off + i * 8, le);
      parts.push(den ? nn / den : 0);
    }
    return { rational: parts };
  }
  if (type === 3) return readUint16(dv, off, le);
  if (type === 4) return readUint32(dv, off, le);
  if (type === 9) return dv.getInt32(off, le);
  if (type === 1 || type === 7) return dv.getUint8(off);
  return null;
}
function formatVal(tag, v) {
  if (v && v.rational) {
    const p = v.rational;
    if (tag === 0x0001 || tag === 0x0003) return dms(p); // GPS 度分秒
    if (p.length === 1) return round(p[0]);
    return p.map(round).join(', ');
  }
  if (tag === 0x0112) return ORIENT[v] || v;
  if (typeof v === 'number') return round(v);
  return String(v);
}
function round(n) { return Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : String(Math.round(n * 1000) / 1000); }
function dms(p) { const d = p[0] || 0, m = p[1] || 0, s = p[2] || 0; return d + '°' + m + "'" + round(s) + '"'; }

// bytes: Uint8Array → { hasExif, fields:[{label,value}] }
function parseExif(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) return { hasExif: false, fields: [] };
  let i = 2;
  const len = bytes.length;
  while (i + 4 < len) {
    if (bytes[i] !== 0xFF) break;
    const marker = bytes[i + 1];
    if (marker === 0xDA || marker === 0xD9) break; // 进入压缩数据
    const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
    // APP1 + 'Exif\0\0'
    if (marker === 0xE1 && bytes[i + 4] === 0x45 && bytes[i + 5] === 0x78 && bytes[i + 6] === 0x69 && bytes[i + 7] === 0x66) {
      const tiffStart = i + 10;
      const b0 = bytes[tiffStart], b1 = bytes[tiffStart + 1];
      const le = (b0 === 0x49 && b1 === 0x2D); // "II" 小端；"MM" 大端
      if (readUint16(dv, tiffStart + 6, le) !== 0x2A) return { hasExif: true, fields: [] };
      const ifd0Off = readUint32(dv, tiffStart + 4, le);
      const r0 = readIFD(dv, tiffStart, ifd0Off, le, IFD0_TAGS);
      let fields = r0.fields.slice();
      if (r0.exifPtr) { fields = fields.concat(readIFD(dv, tiffStart, r0.exifPtr, le, EXIF_TAGS).fields); }
      if (r0.gpsPtr) { fields = fields.concat(readIFD(dv, tiffStart, r0.gpsPtr, le, GPS_TAGS).fields); }
      return { hasExif: true, fields };
    }
    i += 2 + segLen;
  }
  return { hasExif: false, fields: [] };
}

// 抹除：保留 SOI 与 APP0(JFIF 缩略预览用)、压缩数据，丢弃 APP1~APP15 元数据段；返回去掉后的 Uint8Array
function stripExif(bytes) {
  const out = [];
  out.push(bytes[0], bytes[1]); // SOI
  let i = 2;
  const len = bytes.length;
  while (i + 4 < len) {
    if (bytes[i] !== 0xFF) { // 结构异常：把剩余原样拷回
      for (; i < len; i++) out.push(bytes[i]);
      break;
    }
    const marker = bytes[i + 1];
    if (marker === 0xDA || marker === 0xD9) { for (; i < len; i++) out.push(bytes[i]); break; } // 压缩数据/EOI：整段保留
    const segLen = (bytes[i + 2] << 8) | bytes[i + 3];
    const isMeta = (marker >= 0xE1 && marker <= 0xEF); // APP1~APP15：EXIF/XMP/ICC 等
    if (!isMeta) { for (let k = 0; k < 2 + segLen && i + k < len; k++) out.push(bytes[i + k]); }
    i += 2 + segLen;
  }
  return Uint8Array.from(out);
}

module.exports = { parseExif: parseExif, stripExif: stripExif };
