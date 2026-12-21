// Minimal WOFF2 cmap reader for the font coverage test. The project has no
// font-parsing dependency, and only the untransformed cmap table is needed to
// know which characters the subset actually contains.
import fs from 'node:fs';
import zlib from 'node:zlib';

const KNOWN_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm',
  'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern',
  'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC',
  'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar',
  'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty',
  'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat',
  'Gloc', 'Feat', 'Sill',
];

function readBase128(buf, offset) {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = buf[offset++];
    if (i === 0 && byte === 0x80) throw new Error('leading zero in UIntBase128');
    value = (value << 7) | (byte & 0x7f);
    if ((byte & 0x80) === 0) return { value, offset };
  }
  throw new Error('UIntBase128 too long');
}

function readFormat4(buf, offset, codepoints) {
  const segCount = buf.readUInt16BE(offset + 6) / 2;
  const endCodes = offset + 14;
  const startCodes = endCodes + segCount * 2 + 2;
  const idDeltas = startCodes + segCount * 2;
  const idRangeOffsets = idDeltas + segCount * 2;
  for (let s = 0; s < segCount; s++) {
    const end = buf.readUInt16BE(endCodes + s * 2);
    const start = buf.readUInt16BE(startCodes + s * 2);
    const delta = buf.readInt16BE(idDeltas + s * 2);
    const rangeOffset = buf.readUInt16BE(idRangeOffsets + s * 2);
    for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
      let glyph;
      if (rangeOffset === 0) {
        glyph = (cp + delta) & 0xffff;
      } else {
        const glyphOffset = idRangeOffsets + s * 2 + rangeOffset + (cp - start) * 2;
        glyph = buf.readUInt16BE(glyphOffset);
        if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
      }
      if (glyph !== 0) codepoints.add(cp);
    }
  }
}

function readFormat12(buf, offset, codepoints) {
  const numGroups = buf.readUInt32BE(offset + 12);
  for (let g = 0; g < numGroups; g++) {
    const groupOffset = offset + 16 + g * 12;
    const start = buf.readUInt32BE(groupOffset);
    const end = buf.readUInt32BE(groupOffset + 4);
    const startGlyph = buf.readUInt32BE(groupOffset + 8);
    for (let cp = start; cp <= end; cp++) {
      if (startGlyph + (cp - start) !== 0) codepoints.add(cp);
    }
  }
}

/** Code points mapped to a glyph in a WOFF2 font's cmap table. */
export function woff2Codepoints(file) {
  const buf = fs.readFileSync(file);
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  const numTables = buf.readUInt16BE(12);
  const totalCompressedSize = buf.readUInt32BE(20);
  let offset = 48;
  const tables = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[offset++];
    const tagIndex = flags & 0x3f;
    const transformVersion = (flags >> 6) & 0x03;
    let tag;
    if (tagIndex === 63) {
      tag = buf.toString('latin1', offset, offset + 4);
      offset += 4;
    } else {
      tag = KNOWN_TAGS[tagIndex];
    }
    let origLength;
    ({ value: origLength, offset } = readBase128(buf, offset));
    let transformed = false;
    if ((tag === 'glyf' || tag === 'loca') && transformVersion === 0) transformed = true;
    if (tag === 'hmtx' && transformVersion === 1) transformed = true;
    let transformLength = null;
    if (transformed) {
      ({ value: transformLength, offset } = readBase128(buf, offset));
    }
    tables.push({ tag, length: transformLength ?? origLength });
  }
  const data = zlib.brotliDecompressSync(
    buf.subarray(offset, offset + totalCompressedSize),
  );
  let tableOffset = 0;
  let cmap = null;
  for (const table of tables) {
    if (table.tag === 'cmap') cmap = data.subarray(tableOffset, tableOffset + table.length);
    tableOffset += table.length;
  }
  if (!cmap) throw new Error('WOFF2 has no cmap table');

  const codepoints = new Set();
  const numSubtables = cmap.readUInt16BE(2);
  const seenOffsets = new Set();
  for (let i = 0; i < numSubtables; i++) {
    const subtableOffset = cmap.readUInt32BE(4 + i * 8 + 4);
    if (seenOffsets.has(subtableOffset)) continue;
    seenOffsets.add(subtableOffset);
    const format = cmap.readUInt16BE(subtableOffset);
    if (format === 4) readFormat4(cmap, subtableOffset, codepoints);
    if (format === 12) readFormat12(cmap, subtableOffset, codepoints);
  }
  return codepoints;
}
