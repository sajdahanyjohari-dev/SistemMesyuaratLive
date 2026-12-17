/* ==========================================================================
   qrcode.js — Penjana Kod QR (ISO/IEC 18004, Mod Byte, Tahap Pembetulan M)
   Berfungsi 100% secara luar talian terus pada Canvas HTML5.
   ========================================================================== */

(function (global) {
  'use strict';

  // Jadual Versi 1-10 Tahap M: [totalDataBytes, ecBytesPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
  const VERSION_TABLE_M = {
    1:  [16,  10, 1, 16, 0, 0],
    2:  [28,  16, 1, 28, 0, 0],
    3:  [44,  26, 1, 44, 0, 0],
    4:  [64,  18, 2, 32, 0, 0],
    5:  [86,  24, 2, 43, 0, 0],
    6:  [108, 16, 4, 27, 0, 0],
    7:  [124, 18, 4, 31, 0, 0],
    8:  [154, 22, 2, 38, 2, 39],
    9:  [182, 22, 3, 36, 2, 37],
    10: [216, 26, 4, 43, 1, 44]
  };

  const ALIGN_POSITIONS = {
    1: [],
    2: [6, 18],
    3: [6, 22],
    4: [6, 26],
    5: [6, 30],
    6: [6, 34],
    7: [6, 22, 38],
    8: [6, 24, 42],
    9: [6, 26, 46],
    10: [6, 28, 50]
  };

  // Jadual GF(256) untuk polinomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  function encodeDataBits(bytes, version) {
    const [totalDataBytes] = VERSION_TABLE_M[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    };

    // Mod Byte: 0100
    pushBits(0b0100, 4);
    const countLen = version <= 9 ? 8 : 16;
    pushBits(bytes.length, countLen);
    for (let i = 0; i < bytes.length; i++) {
      pushBits(bytes[i], 8);
    }

    const maxBits = totalDataBytes * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const out = new Uint8Array(totalDataBytes);
    for (let i = 0; i < totalDataBytes; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) {
        b = (b << 1) | bits[i * 8 + j];
      }
      out[i] = b;
    }
    return out;
  }

  function buildCodewords(bytes, version) {
    const [, ecLen, g1Blocks, g1Data, g2Blocks, g2Data] = VERSION_TABLE_M[version];
    const data = encodeDataBits(bytes, version);
    const blocks = [];
    const ecBlocks = [];
    let offset = 0;

    for (let i = 0; i < g1Blocks; i++) {
      const slice = data.slice(offset, offset + g1Data);
      offset += g1Data;
      blocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecLen));
    }
    for (let i = 0; i < g2Blocks; i++) {
      const slice = data.slice(offset, offset + g2Data);
      offset += g2Data;
      blocks.push(slice);
      ecBlocks.push(rsEncode(slice, ecLen));
    }

    const result = [];
    const maxDataLen = Math.max(g1Data, g2Data);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) result.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecLen; i++) {
      for (let b = 0; b < ecBlocks.length; b++) {
        result.push(ecBlocks[b][i]);
      }
    }
    return result;
  }

  function createMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0 empty, 1 dark, -1 light
    const reserved = Array.from({ length: size }, () => new Uint8Array(size));

    function setMod(r, c, dark, isRes = true) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 1 : -1;
      if (isRes) reserved[r][c] = 1;
    }

    function placeFinder(top, left) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = top + r;
          const cc = left + c;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
          const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setMod(rr, cc, inBox && (isBorder || isCenter), true);
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Corak Penjajaran (Alignment)
    const pos = ALIGN_POSITIONS[version];
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const cr = pos[i];
        const cc = pos[j];
        if (reserved[cr][cc]) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const dark = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
            setMod(cr + r, cc + c, dark, true);
          }
        }
      }
    }

    // Corak Pemasaan (Timing)
    for (let i = 8; i < size - 8; i++) {
      if (!reserved[6][i]) setMod(6, i, i % 2 === 0, true);
      if (!reserved[i][6]) setMod(i, 6, i % 2 === 0, true);
    }

    // Modul Gelap Tetap
    setMod(4 * version + 9, 8, true, true);

    // Ruang Format & Versi ditempah
    for (let i = 0; i < 9; i++) {
      if (!reserved[8][i]) reserved[8][i] = 1;
      if (!reserved[i][8]) reserved[i][8] = 1;
    }
    for (let i = 0; i < 8; i++) {
      reserved[8][size - 1 - i] = 1;
      reserved[size - 1 - i][8] = 1;
    }
    if (version >= 7) {
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 3; c++) {
          reserved[r][size - 11 + c] = 1;
          reserved[size - 11 + c][r] = 1;
        }
      }
    }

    return { size, modules, reserved };
  }

  function placeData(matrix, codewords) {
    const { size, modules, reserved } = matrix;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let up = true;

    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const r = up ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const c = col - dc;
          if (reserved[r][c]) continue;
          let dark = false;
          if (bitIdx < totalBits) {
            const byteVal = codewords[bitIdx >> 3];
            dark = ((byteVal >> (7 - (bitIdx & 7))) & 1) === 1;
            bitIdx++;
          }
          modules[r][c] = dark ? 1 : -1;
        }
      }
      up = !up;
    }
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function bchFormatInfo(ecBits, mask) {
    const data = (ecBits << 3) | mask;
    let rem = data << 10;
    const gen = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= gen << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function bchVersionInfo(version) {
    let rem = version << 12;
    const gen = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= gen << (i - 12);
    }
    return (version << 12) | rem;
  }

  function applyFormatAndVersion(modules, reserved, size, version, mask) {
    // EC Level M = 00
    const fmt = bchFormatInfo(0b00, mask);
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = ((fmt >> (14 - i)) & 1) === 1;
      const [r1, c1] = coords1[i];
      modules[r1][c1] = bit ? 1 : -1;

      if (i < 8) {
        modules[size - 1 - i][8] = bit ? 1 : -1;
      } else {
        modules[8][size - 15 + i] = bit ? 1 : -1;
      }
    }

    if (version >= 7) {
      const ver = bchVersionInfo(version);
      for (let i = 0; i < 18; i++) {
        const bit = ((ver >> i) & 1) === 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        modules[r][c] = bit ? 1 : -1;
        modules[c][r] = bit ? 1 : -1;
      }
    }
  }

  function scoreMatrix(modules, size) {
    let penalty = 0;
    const isDark = (r, c) => modules[r][c] === 1;

    // Peraturan 1: 5+ berturutan
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (isDark(r, c) === isDark(r, c - 1)) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (isDark(r, c) === isDark(r - 1, c)) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }

    // Peraturan 2: blok 2x2
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const d = isDark(r, c);
        if (d === isDark(r, c + 1) && d === isDark(r + 1, c) && d === isDark(r + 1, c + 1)) {
          penalty += 3;
        }
      }
    }

    // Peraturan 4: nisbah gelap
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isDark(r, c)) darkCount++;
      }
    }
    const pct = (darkCount * 100) / (size * size);
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;

    return penalty;
  }

  function generateMatrix(text) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(text);

    let version = 1;
    while (version <= 10) {
      const cap = VERSION_TABLE_M[version][0];
      const headerBytes = version <= 9 ? 2 : 3;
      if (bytes.length + headerBytes <= cap) break;
      version++;
    }
    if (version > 10) {
      throw new Error('Pautan terlalu panjang untuk kod QR (maksimum ~210 aksara).');
    }

    const codewords = buildCodewords(bytes, version);
    const base = createMatrix(version);
    placeData(base, codewords);

    let bestModules = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const clone = base.modules.map((row) => new Int8Array(row));
      for (let r = 0; r < base.size; r++) {
        for (let c = 0; c < base.size; c++) {
          if (!base.reserved[r][c] && maskCondition(mask, r, c)) {
            clone[r][c] = clone[r][c] === 1 ? -1 : 1;
          }
        }
      }
      applyFormatAndVersion(clone, base.reserved, base.size, version, mask);
      const sc = scoreMatrix(clone, base.size);
      if (sc < bestScore) {
        bestScore = sc;
        bestModules = clone;
      }
    }

    return { size: base.size, modules: bestModules };
  }

  function renderToCanvas(canvas, text, options = {}) {
    const { sizePx = 240, darkColor = '#241A13', lightColor = '#FFFFFF', quietZone = 3 } = options;
    const { size, modules } = generateMatrix(text);
    const totalModules = size + quietZone * 2;
    const scale = Math.max(2, Math.floor(sizePx / totalModules));
    const finalPx = totalModules * scale;

    canvas.width = finalPx;
    canvas.height = finalPx;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, finalPx, finalPx);

    ctx.fillStyle = darkColor;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c] === 1) {
          ctx.fillRect((c + quietZone) * scale, (r + quietZone) * scale, scale, scale);
        }
      }
    }
    return canvas;
  }

  global.QRCodeGen = {
    generateMatrix,
    renderToCanvas
  };
})(window);
