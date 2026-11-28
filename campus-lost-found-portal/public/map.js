// Interactive SVG Vector Campus Map + Pin-Dropper
window.CampusMap = (function () {
  function el(tag, attrs, text) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, attrs[k]);
      });
    }
    if (text !== undefined && text !== null) {
      node.textContent = text;
    }
    return node;
  }

  function renderMainMap(svg, zones, items, selectedZoneId, onSelectZone, onSelectItem) {
    if (!svg) return;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", "0 0 1000 620");

    // Background grid & green campus quad
    svg.appendChild(el("rect", { x: 0, y: 0, width: 1000, height: 620, fill: "#0c1527" }));
    svg.appendChild(el("ellipse", { cx: 520, cy: 325, rx: 145, ry: 72, fill: "rgba(16, 185, 129, 0.08)", stroke: "rgba(16, 185, 129, 0.28)", "stroke-dasharray": "6 4" }));
    svg.appendChild(el("text", { x: 520, y: 329, "text-anchor": "middle", fill: "#6ee7b7", "font-size": "12", "font-weight": "600", opacity: "0.7" }, "Central Campus Quad"));

    // Walkways connecting zones
    var zoneById = {};
    zones.forEach(function (z) { zoneById[z.id] = z; });
    var drawnEdges = {};
    zones.forEach(function (z) {
      (z.adjacentIds || []).forEach(function (adjId) {
        var key = [z.id, adjId].sort().join("--");
        if (drawnEdges[key] || !zoneById[adjId]) return;
        drawnEdges[key] = true;
        var z2 = zoneById[adjId];
        svg.appendChild(el("line", {
          x1: z.mapX + z.width / 2,
          y1: z.mapY + z.height / 2,
          x2: z2.mapX + z2.width / 2,
          y2: z2.mapY + z2.height / 2,
          stroke: "rgba(148, 163, 184, 0.22)",
          "stroke-width": "6",
          "stroke-linecap": "round"
        }));
      });
    });

    // Buildings
    zones.forEach(function (z) {
      var isSelected = z.id === selectedZoneId;
      var lostCount = 0;
      var foundCount = 0;
      items.forEach(function (it) {
        if (it.zoneId === z.id && it.status !== "returned") {
          if (it.type === "lost") lostCount++;
          else foundCount++;
        }
      });

      var g = el("g", { style: "cursor:pointer" });
      g.addEventListener("click", function () {
        if (onSelectZone) onSelectZone(z.id);
      });

      g.appendChild(el("rect", {
        x: z.mapX,
        y: z.mapY,
        width: z.width,
        height: z.height,
        rx: 14,
        fill: isSelected ? "rgba(99, 102, 241, 0.28)" : "rgba(30, 41, 59, 0.92)",
        stroke: isSelected ? "#818cf8" : z.color,
        "stroke-width": isSelected ? "3" : "1.8"
      }));

      g.appendChild(el("text", {
        x: z.mapX + 14,
        y: z.mapY + 26,
        fill: "#f8fafc",
        "font-size": "14",
        "font-weight": "700"
      }, z.name));

      g.appendChild(el("text", {
        x: z.mapX + 14,
        y: z.mapY + 45,
        fill: "#94a3b8",
        "font-size": "11"
      }, "Desk: " + z.deskName.slice(0, 26)));

      // Count pills
      g.appendChild(el("rect", { x: z.mapX + 14, y: z.mapY + z.height - 32, width: 66, height: 22, rx: 11, fill: "rgba(244, 63, 94, 0.2)", stroke: "rgba(244, 63, 94, 0.6)" }));
      g.appendChild(el("text", { x: z.mapX + 47, y: z.mapY + z.height - 17, "text-anchor": "middle", fill: "#fda4af", "font-size": "11", "font-weight": "700" }, lostCount + " Lost"));

      g.appendChild(el("rect", { x: z.mapX + 86, y: z.mapY + z.height - 32, width: 72, height: 22, rx: 11, fill: "rgba(16, 185, 129, 0.2)", stroke: "rgba(16, 185, 129, 0.6)" }));
      g.appendChild(el("text", { x: z.mapX + 122, y: z.mapY + z.height - 17, "text-anchor": "middle", fill: "#6ee7b7", "font-size": "11", "font-weight": "700" }, foundCount + " Found"));

      svg.appendChild(g);
    });

    // Item pins
    items.forEach(function (it) {
      if (it.status === "returned") return;
      var pinColor = it.type === "lost" ? "#f43f5e" : "#10b981";
      var pg = el("g", { style: "cursor:pointer" });
      pg.appendChild(el("circle", { cx: it.mapX, cy: it.mapY, r: 9, fill: pinColor, stroke: "#ffffff", "stroke-width": "2" }));
      pg.appendChild(el("title", {}, (it.type.toUpperCase()) + ": " + it.title + " (" + it.locationDetail + ")"));
      pg.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (onSelectItem) onSelectItem(it);
      });
      svg.appendChild(pg);
    });
  }

  function renderPinPicker(svg, zones, selectedZoneId, pinX, pinY, onPick) {
    if (!svg) return;
    svg.innerHTML = "";
    svg.setAttribute("viewBox", "0 0 1000 620");
    svg.appendChild(el("rect", { x: 0, y: 0, width: 1000, height: 620, fill: "#0c1527" }));

    zones.forEach(function (z) {
      var active = z.id === selectedZoneId;
      svg.appendChild(el("rect", {
        x: z.mapX,
        y: z.mapY,
        width: z.width,
        height: z.height,
        rx: 12,
        fill: active ? "rgba(99, 102, 241, 0.25)" : "rgba(30, 41, 59, 0.85)",
        stroke: active ? "#818cf8" : z.color,
        "stroke-width": active ? "3" : "1.5"
      }));
      svg.appendChild(el("text", {
        x: z.mapX + z.width / 2,
        y: z.mapY + z.height / 2 + 4,
        "text-anchor": "middle",
        fill: "#e2e8f0",
        "font-size": "13",
        "font-weight": "700"
      }, z.shortName));
    });

    if (pinX && pinY) {
      svg.appendChild(el("circle", { cx: pinX, cy: pinY, r: 16, fill: "rgba(244, 63, 94, 0.25)" }));
      svg.appendChild(el("circle", { cx: pinX, cy: pinY, r: 9, fill: "#f43f5e", stroke: "#fff", "stroke-width": "2.5" }));
    }

    svg.onclick = function (ev) {
      var rect = svg.getBoundingClientRect();
      var x = Math.round(((ev.clientX - rect.left) / rect.width) * 1000);
      var y = Math.round(((ev.clientY - rect.top) / rect.height) * 620);

      // Find nearest or containing zone
      var matchedZone = selectedZoneId;
      zones.forEach(function (z) {
        if (x >= z.mapX && x <= z.mapX + z.width && y >= z.mapY && y <= z.mapY + z.height) {
          matchedZone = z.id;
        }
      });
      if (onPick) onPick(x, y, matchedZone);
    };
  }

  return {
    renderMainMap: renderMainMap,
    renderPinPicker: renderPinPicker
  };
})();
