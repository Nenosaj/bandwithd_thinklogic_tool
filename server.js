const express = require("express");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { parseAndFilter, buildDocx } = require("./report-lib");

const app = express();
const PORT = process.env.PORT || 3000;
const ROSTER_FILE = path.join(__dirname, "roster.json");

app.use(express.urlencoded({ extended: true, limit: "5mb" }));
app.use(express.json());

function loadRoster() {
  return JSON.parse(fs.readFileSync(ROSTER_FILE, "utf8"));
}
function saveRoster(roster) {
  fs.writeFileSync(ROSTER_FILE, JSON.stringify(roster, null, 2));
}

function todayLabel() {
  return new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function layout(body) {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Bandwidth Report Generator</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; max-width: 900px; margin: 30px auto; padding: 0 20px; color: #222; }
  h1 { font-size: 22px; }
  h2 { font-size: 17px; margin-top: 30px; }
  textarea { width: 100%; height: 260px; font-family: Consolas, monospace; font-size: 12px; box-sizing: border-box; }
  input[type=text] { padding: 6px; font-size: 14px; width: 260px; }
  button { padding: 8px 16px; font-size: 14px; cursor: pointer; margin-top: 10px; }
  table { border-collapse: collapse; width: 100%; margin-top: 10px; }
  th, td { border: 1px solid #bfbfbf; padding: 6px 8px; font-size: 13px; text-align: left; }
  th { background: #f2f2f2; }
  .warn { background: #fff8e1; border: 1px solid #ffe08a; padding: 10px; border-radius: 4px; margin-top: 10px; font-size: 13px; }
  .nav a { margin-right: 15px; text-decoration: none; color: #2563eb; font-size: 14px; }
  .roster-row { display: flex; gap: 8px; margin-bottom: 6px; align-items: center; }
  .small { color: #666; font-size: 12px; }
</style>
</head>
<body>
<div class="nav"><a href="/">Generate Report</a><a href="/roster">Manage Roster</a></div>
${body}
</body>
</html>`;
}

app.get("/", (req, res) => {
  const roster = loadRoster();
  const rosterCount = Object.keys(roster).length;
  res.send(layout(`
    <h1>Bandwidth Usage Report Generator</h1>
    <p class="small">Roster currently has ${rosterCount} agent(s). <a href="/roster">Edit roster</a></p>
    <form method="POST" action="/generate">
      <label><strong>Report Date</strong></label><br/>
      <input type="text" name="date" value="${todayLabel()}" /><br/><br/>
      <label><strong>Paste pfSense bandwidthD data below</strong> (all subnet blocks can go in together)</label><br/>
      <textarea name="data" placeholder="Paste the raw table(s) copied from pfSense here..."></textarea><br/>
      <button type="submit" formaction="/preview">Preview</button>
      <button type="submit" formaction="/download">Generate & Download .docx</button>
    </form>
  `));
});

function generateRows(req) {
  const roster = loadRoster();
  const { rows, missingFromData, unknownIps } = parseAndFilter(req.body.data || "", roster);
  return { rows, missingFromData, unknownIps, date: req.body.date || todayLabel() };
}

app.post("/preview", (req, res) => {
  const { rows, missingFromData, unknownIps, date } = generateRows(req);

  if (!rows.length) {
    return res.send(layout(`<h1>No matches found</h1><p>No roster agents were found in the pasted data. Check the data or your roster.</p><p><a href="/">Back</a></p>`));
  }

  const tableRows = rows.map(r => `<tr>
    <td>${r.name}</td><td>${r.ip}</td>
    <td>${require("./report-lib").fromBytes(r.tcpBytes)}</td>
    <td>${require("./report-lib").fromBytes(r.udpBytes)}</td>
    <td>${require("./report-lib").fromBytes(r.totalBytes)}</td>
    <td>Active Dialer</td>
  </tr>`).join("");

  let warnings = "";
  if (missingFromData.length) {
    warnings += `<div class="warn"><strong>Missing from today's data:</strong> ${missingFromData.map(a => `${a.name} (${a.ip})`).join(", ")}</div>`;
  }
  if (unknownIps.length) {
    warnings += `<div class="warn"><strong>Ignored ${unknownIps.length} IP(s) not on roster:</strong> ${unknownIps.join(", ")}</div>`;
  }

  res.send(layout(`
    <h1>Preview – ${date}</h1>
    ${warnings}
    <table>
      <tr><th>Agent / Device Name</th><th>IP Address</th><th>HTTP + TCP (DATA)</th><th>UDP (VOICE)</th><th>TOTAL USAGE</th><th>Activity Category</th></tr>
      ${tableRows}
    </table>
    <form method="POST" action="/download">
      <input type="hidden" name="date" value="${date}" />
      <textarea name="data" style="display:none">${(req.body.data || "").replace(/</g, "&lt;")}</textarea>
      <button type="submit">Generate & Download .docx</button>
    </form>
    <p><a href="/">Back</a></p>
  `));
});

app.post("/download", async (req, res) => {
  const { rows, date } = generateRows(req);
  if (!rows.length) {
    return res.send(layout(`<h1>No matches found</h1><p>No roster agents were found in the pasted data.</p><p><a href="/">Back</a></p>`));
  }
  const buf = await buildDocx(date, rows);
  const safeDate = date.replace(/[^\w]+/g, "_");
  res.set({
    "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "Content-Disposition": `attachment; filename="Bandwidth_Report_${safeDate}.docx"`
  });
  res.send(buf);
});

app.get("/roster", (req, res) => {
  const roster = loadRoster();
  const rows = Object.entries(roster).map(([ip, name]) => `
    <div class="roster-row">
      <span style="width:160px">${name}</span>
      <span style="width:160px">${ip}</span>
      <form method="POST" action="/roster/delete" style="margin:0">
        <input type="hidden" name="ip" value="${ip}" />
        <button type="submit">Remove</button>
      </form>
    </div>`).join("");

  res.send(layout(`
    <h1>Manage Roster</h1>
    <div>${rows}</div>
    <h2>Add Agent</h2>
    <form method="POST" action="/roster/add">
      <input type="text" name="name" placeholder="Agent Name" required /><br/><br/>
      <input type="text" name="ip" placeholder="IP Address e.g. 192.168.10.32" required /><br/><br/>
      <button type="submit">Add to Roster</button>
    </form>
  `));
});

app.post("/roster/add", (req, res) => {
  const roster = loadRoster();
  const { name, ip } = req.body;
  if (name && ip) {
    roster[ip.trim()] = name.trim();
    saveRoster(roster);
  }
  res.redirect("/roster");
});

app.post("/roster/delete", (req, res) => {
  const roster = loadRoster();
  delete roster[req.body.ip];
  saveRoster(roster);
  res.redirect("/roster");
});

app.listen(PORT, "0.0.0.0", () => {
  const nets = os.networkInterfaces();
  console.log(`\n✅ Bandwidth Report server running!`);
  console.log(`   Local:   http://localhost:${PORT}`);
  Object.values(nets).flat().forEach(net => {
    if (net.family === "IPv4" && !net.internal) {
      console.log(`   Network: http://${net.address}:${PORT}   <-- share this with others on your LAN`);
    }
  });
  console.log("");
});
