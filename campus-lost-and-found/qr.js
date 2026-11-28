/**
 * CampusFind - Deterministic QR-Style Handover Pass Renderer
 */
(function (global) {
  'use strict';

  function hashCode(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function drawFinderPattern(ctx, gridX, gridY, cellSize) {
    const x = gridX * cellSize;
    const y = gridY * cellSize;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x, y, 7 * cellSize, 7 * cellSize);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + cellSize, y + cellSize, 5 * cellSize, 5 * cellSize);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 2 * cellSize, y + 2 * cellSize, 3 * cellSize, 3 * cellSize);
  }

  function isReserved(r, c, size) {
    if (r < 8 && c < 8) return true;
    if (r < 8 && c >= size - 8) return true;
    if (r >= size - 8 && c < 8) return true;
    if (r === 6 || c === 6) return true;
    if (r >= size - 9 && r <= size - 5 && c >= size - 9 && c <= size - 5) return true;
    return false;
  }

  function renderQRPass(canvas, codeText) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const size = 25;
    const quiet = 2;
    const totalModules = size + quiet * 2;
    const pxSize = canvas.width;
    const cell = pxSize / totalModules;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pxSize, pxSize);

    // Subtle border frame
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, pxSize - 2, pxSize - 2);

    // Timing strips
    ctx.fillStyle = '#0f172a';
    for (let i = 8; i < size - 8; i++) {
      if (i % 2 === 0) {
        ctx.fillRect((quiet + i) * cell, (quiet + 6) * cell, cell, cell);
        ctx.fillRect((quiet + 6) * cell, (quiet + i) * cell, cell, cell);
      }
    }

    // Finder patterns
    drawFinderPattern(ctx, quiet, quiet, cell);
    drawFinderPattern(ctx, quiet + size - 7, quiet, cell);
    drawFinderPattern(ctx, quiet, quiet + size - 7, cell);

    // Alignment pattern
    const ax = quiet + size - 9;
    const ay = quiet + size - 9;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ax * cell, ay * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((ax + 1) * cell, (ay + 1) * cell, 3 * cell, 3 * cell);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect((ax + 2) * cell, (ay + 2) * cell, cell, cell);

    // Deterministic data modules from codeText
    let seed = hashCode(codeText || 'CAMPUSFIND');
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (isReserved(r, c, size)) continue;
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        if ((seed & 0xff) > 122) {
          ctx.fillStyle = (r + c) % 11 === 0 ? '#4f46e5' : '#0f172a';
          ctx.fillRect((quiet + c) * cell, (quiet + r) * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  }

  global.CampusFindQR = {
    renderQRPass: renderQRPass
  };
})(window);
