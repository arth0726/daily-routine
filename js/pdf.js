/* Minimal dependency-free PDF writer (A4, built-in Helvetica fonts). y is measured from the TOP of the page. */
const PDF = (() => {
  const W = 595.28, H = 841.89;
  const HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const clean = s => String(s ?? "").replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00b7/g, "-").replace(/[^\x20-\x7e]/g, "").replace(/\s+/g, " ").trim();
  const esc = s => s.replace(/[\\()]/g, m => "\\" + m);
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(" "); };
  const width = (s, size, bold) => [...clean(s)].reduce((a, c) => a + (HW[c.charCodeAt(0) - 32] || 556), 0) * size / 1000 * (bold ? 1.06 : 1);

  return class {
    constructor() { this.W = W; this.H = H; this.pages = []; this.addPage(); }
    addPage() { this.ops = []; this.pages.push(this.ops); return this; }
    rect(x, y, w, h, fill, stroke) { this.ops.push(`${fill ? rgb(fill) + " rg " : ""}${stroke ? rgb(stroke) + " RG " : ""}${x.toFixed(2)} ${(H - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${fill && stroke ? "B" : fill ? "f" : "S"}`); return this; }
    line(x1, y1, x2, y2, color = "#e5e9f0", lw = 0.8) { this.ops.push(`${rgb(color)} RG ${lw} w ${x1.toFixed(2)} ${(H - y1).toFixed(2)} m ${x2.toFixed(2)} ${(H - y2).toFixed(2)} l S`); return this; }
    width(s, size = 10, bold = false) { return width(s, size, bold); }
    fit(s, maxW, size, bold) { s = clean(s); if (width(s, size, bold) <= maxW) return s; while (s.length > 1 && width(s + "...", size, bold) > maxW) s = s.slice(0, -1); return s + "..."; }
    text(s, x, y, o = {}) {
      const size = o.size || 10, bold = !!o.bold; s = clean(s); if (o.maxW) s = this.fit(s, o.maxW, size, bold);
      const w = width(s, size, bold); if (o.align === "right") x -= w; else if (o.align === "center") x -= w / 2;
      this.ops.push(`BT ${rgb(o.color || "#0f172a")} rg /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(2)} ${(H - y - size * 0.8).toFixed(2)} Td (${esc(s).replace(/[^\x20-\x7e]/g, "")}) Tj ET`); return this;
    }
    blob(footer) {
      const n = this.pages.length; if (footer) this.pages.forEach((ops, i) => { this.ops = ops; this.line(40, H - 38, W - 40, H - 38); this.text(footer, 40, H - 30, { size: 8, color: "#64748b" }); this.text(`Page ${i + 1} of ${n}`, W - 40, H - 30, { size: 8, color: "#64748b", align: "right" }); });
      const objs = ["<< /Type /Catalog /Pages 2 0 R >>", `<< /Type /Pages /Kids [${this.pages.map((_, i) => `${5 + i * 2} 0 R`).join(" ")}] /Count ${n} >>`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
      this.pages.forEach((ops, i) => { const c = ops.join("\n"); objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`); });
      let out = "%PDF-1.4\n", off = [];
      objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
      const x = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
      return new Blob([Uint8Array.from(out, c => c.charCodeAt(0))], { type: "application/pdf" });
    }
  };
})();
