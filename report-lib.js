const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, ShadingType
} = require("docx");

function toBytes(str) {
  if (!str) return 0;
  str = str.trim();
  if (str === "0" || str === "") return 0;
  const m = str.match(/^([\d.]+)\s*([GMK]?)$/i);
  if (!m) return 0;
  const num = parseFloat(m[1]);
  const unit = m[2].toUpperCase();
  const mult = unit === "G" ? 1024 ** 3 : unit === "M" ? 1024 ** 2 : unit === "K" ? 1024 : 1;
  return num * mult;
}

function fromBytes(bytes) {
  if (bytes >= 1024 ** 3) return (bytes / 1024 ** 3).toFixed(2).replace(/\.00$/, "") + " GB";
  if (bytes >= 1024 ** 2) return (bytes / 1024 ** 2).toFixed(1) + " MB";
  if (bytes >= 1024) return (bytes / 1024).toFixed(1) + " KB";
  return bytes.toFixed(0) + " B";
}

const rowRegex = /^(\d{1,3}(?:\.\d{1,3}){3})\s+([\d.]+[GMK]?)\s+([\d.]+[GMK]?)\s+([\d.]+[GMK]?)\s+(\S+)\s+([\d.]+[GMK]?)\s+(\S+)\s+([\d.]+[GMK]?)\s+([\d.]+[GMK]?)\s+([\d.]+[GMK]?)/gm;

// Parses raw pfSense bandwidthD paste text, filters to roster, returns sorted rows + warnings
function parseAndFilter(rawText, roster) {
  const foundByIp = {};
  let match;
  const regex = new RegExp(rowRegex);
  while ((match = regex.exec(rawText)) !== null) {
    const [, ip, total, , , , , , tcp, udp] = match;
    foundByIp[ip] = {
      ip,
      totalBytes: toBytes(total),
      tcpBytes: toBytes(tcp),
      udpBytes: toBytes(udp)
    };
  }

  const rows = [];
  const missingFromData = [];
  for (const [ip, name] of Object.entries(roster)) {
    if (foundByIp[ip]) {
      rows.push({ name, ip, ...foundByIp[ip] });
    } else {
      missingFromData.push({ name, ip });
    }
  }
  rows.sort((a, b) => b.totalBytes - a.totalBytes);

  const unknownIps = Object.keys(foundByIp).filter(ip => !roster[ip]);

  return { rows, missingFromData, unknownIps };
}

function borders() {
  const b = { style: BorderStyle.SINGLE, size: 4, color: "BFBFBF" };
  return { top: b, bottom: b, left: b, right: b };
}

function headerCell(text, width) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: borders(),
    shading: { type: ShadingType.CLEAR, color: "auto", fill: "FFFFFF" },
    margins: { top: 100, bottom: 100, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: true, size: 21, font: "Calibri" })] })]
  });
}

function bodyCell(text, width, opts = {}) {
  return new TableCell({
    width: { size: width, type: WidthType.DXA },
    borders: borders(),
    margins: { top: 100, bottom: 100, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: !!opts.bold, size: 21, font: "Calibri" })] })]
  });
}

// Builds the .docx Buffer for the given date label + parsed rows
async function buildDocx(dateLabel, rows) {
  const colWidths = [1900, 1900, 1900, 1600, 1600, 1900];
  const headers = ["Agent / Device Name", "IP Address", "HTTP + TCP (DATA)", "UDP (VOICE)", "TOTAL USAGE", "Activity Category"];

  const tableRows = [
    new TableRow({ tableHeader: true, children: headers.map((h, i) => headerCell(h, colWidths[i])) }),
    ...rows.map(r => new TableRow({
      children: [
        bodyCell(r.name, colWidths[0], { bold: true }),
        bodyCell(r.ip, colWidths[1]),
        bodyCell(fromBytes(r.tcpBytes), colWidths[2]),
        bodyCell(fromBytes(r.udpBytes), colWidths[3]),
        bodyCell(fromBytes(r.totalBytes), colWidths[4]),
        bodyCell("Active Dialer", colWidths[5])
      ]
    }))
  ];

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 12240, height: 15840 },
          margin: { top: 720, bottom: 720, left: 720, right: 720 }
        }
      },
      children: [
        new Paragraph({
          children: [new TextRun({ text: `Bandwidth Usage Report – ${dateLabel}`, bold: true, size: 28, font: "Calibri" })],
          spacing: { after: 60 }
        }),
        new Paragraph({
          children: [new TextRun({ text: "Sorted by Total Usage (Highest to Lowest)", italics: true, size: 22, font: "Calibri" })],
          spacing: { after: 200 }
        }),
        new Table({ width: { size: 10800, type: WidthType.DXA }, columnWidths: colWidths, rows: tableRows })
      ]
    }]
  });

  return Packer.toBuffer(doc);
}

module.exports = { parseAndFilter, buildDocx, fromBytes };
