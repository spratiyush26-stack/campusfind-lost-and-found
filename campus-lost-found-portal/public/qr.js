// Local deterministic 2D QR-style verification pass renderer + PNG exporter (zero dependencies)
window.CampusQR = (function () {
  function hashCode(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h;
  }

  function drawFinder(ctx, gx, gy, cell) {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(gx * cell, gy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect((gx + 1) * cell, (gy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect((gx + 2) * cell, (gy + 2) * cell, 3 * cell, 3 * cell);
  }

  function renderQR(canvas, payloadText) {
    if (!canvas) return;
    var size = 21;
    var cell = 8;
    var pad = 16;
    canvas.width = size * cell + pad * 2;
    canvas.height = size * cell + pad * 2;
    var ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(pad, pad);

    drawFinder(ctx, 0, 0, cell);
    drawFinder(ctx, size - 7, 0, cell);
    drawFinder(ctx, 0, size - 7, cell);

    var seed = hashCode(payloadText || "CAMPUSTRACE");
    for (var r = 0; r < size; r++) {
      for (var c = 0; c < size; c++) {
        var inTopLeft = r < 8 && c < 8;
        var inTopRight = r < 8 && c >= size - 8;
        var inBotLeft = r >= size - 8 && c < 8;
        if (inTopLeft || inTopRight || inBotLeft) continue;

        if (r === 6 || c === 6) {
          if ((r + c) % 2 === 0) {
            ctx.fillStyle = "#0f172a";
            ctx.fillRect(c * cell, r * cell, cell, cell);
          }
          continue;
        }

        seed = (seed * 1664525 + 1013904223) >>> 0;
        var charVal = payloadText.charCodeAt((r * size + c) % Math.max(1, payloadText.length)) || 7;
        if (((seed >>> 16) ^ charVal) % 2 === 0) {
          ctx.fillStyle = "#0f172a";
          ctx.fillRect(c * cell, r * cell, cell, cell);
        }
      }
    }
    ctx.restore();
  }

  function downloadPassPNG(claim) {
    var exportCanvas = document.createElement("canvas");
    exportCanvas.width = 460;
    exportCanvas.height = 560;
    var ctx = exportCanvas.getContext("2d");

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 460, 560);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(24, 24, 412, 512);

    ctx.fillStyle = "#4f46e5";
    ctx.fillRect(24, 24, 412, 74);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px Segoe UI, sans-serif";
    ctx.fillText("CampusTrace Pickup Pass", 44, 62);
    ctx.font = "13px Segoe UI, sans-serif";
    ctx.fillText("Official Campus Security Verified Handover", 44, 83);

    var qrCanvas = document.createElement("canvas");
    renderQR(qrCanvas, "CAMPUSTRACE|" + claim.id + "|" + claim.pickupCode + "|" + claim.itemId + "|" + claim.claimantStudentId);
    ctx.drawImage(qrCanvas, 130, 118, 200, 200);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 26px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CODE: " + (claim.pickupCode || "PU-VERIFIED"), 230, 355);

    ctx.textAlign = "left";
    ctx.font = "bold 14px Segoe UI, sans-serif";
    ctx.fillText("Item: " + (claim.itemTitle || "").slice(0, 42), 44, 396);
    ctx.font = "13px Segoe UI, sans-serif";
    ctx.fillStyle = "#334155";
    ctx.fillText("Claimant: " + claim.claimantName + " (" + claim.claimantStudentId + ")", 44, 422);
    ctx.fillText("Pickup Desk: " + (claim.pickupDesk || "Central Security"), 44, 446);
    ctx.fillText("Hours: " + (claim.pickupHours || "24/7"), 44, 470);
    ctx.fillText("Claim Ref: " + claim.id + "  |  Item Ref: " + claim.itemId, 44, 494);

    var link = document.createElement("a");
    link.download = "CampusTrace-Pass-" + (claim.pickupCode || claim.id) + ".png";
    link.href = exportCanvas.toDataURL("image/png");
    link.click();
  }

  return {
    renderQR: renderQR,
    downloadPassPNG: downloadPassPNG
  };
})();
