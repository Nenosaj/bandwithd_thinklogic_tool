# Bandwidth Report Web App

A small local web server that turns pasted pfSense bandwidthD data into
the styled Word report — accessible from any browser on your network,
no per-computer installs needed.

There are two ways to run this: **Docker** (recommended — starts itself
automatically, no terminal window to keep open) or **plain Node** (the
original method).

---

## Option A — Docker (auto-starts, no manual "npm start")

### One-time setup

1. Install **Docker Desktop for Windows**: https://www.docker.com/products/docker-desktop/
   - Run the installer, accept defaults, restart your PC if it asks.
2. Open Docker Desktop once, go to **Settings → General**, and enable:
   - "Start Docker Desktop when you log in"
3. Open Command Prompt in this folder:
       cd path\to\bandwidth-webapp
4. On a fresh checkout, initialize the local roster:
       copy roster.example.json roster.json
   Keep an existing roster and store production rosters outside source control.
5. Build and start the container:
       docker compose up -d --build

That's it. Docker will now:
- Keep the container running in the background (`restart: unless-stopped`)
- Automatically restart the container whenever Docker Desktop starts —
  which happens automatically on Windows login (from step 2)

So after this one-time setup, **every time you turn on/log into the PC,
the report server just comes back up on its own** — nothing to click,
no terminal to leave open.

### Using it
Same as before — open a browser to:
- On this PC: http://localhost:3000
- From other devices on the LAN: http://<this-PC's-IP>:3000
  (find the PC's IP with `ipconfig` in Command Prompt, look for "IPv4 Address")

### Useful commands
       docker compose up -d --build     # (Re)build and start
       docker compose down              # Stop and remove the container
       docker compose logs -f           # View live server logs
       docker compose restart           # Restart the container

### Updating the app later
If I send you updated files, drop them into this folder (overwrite) and run:
       docker compose up -d --build

---

## Option B — Plain Node (manual start each time)

1. Make sure Node.js is installed.
2. Open Command Prompt (not PowerShell, to avoid the execution-policy issue) in this folder:
       cd path\to\bandwidth-webapp
3. Install dependencies:
       npm install
4. Run:
       npm start

You'll see something like:

    ✅ Bandwidth Report server running!
       Local:   http://localhost:3000
       Network: http://192.168.1.50:3000   <-- share this with others on your LAN

Leave the Command Prompt window open while people are using it — closing it
stops the server.

## Using it

1. Go to the homepage, paste the raw pfSense bandwidthD table(s) into the box
   (you can paste ALL subnet blocks together — it finds every matching row).
2. Click "Preview" to check the table first, or "Generate & Download .docx"
   to get the Word file directly.

## Managing the roster

Go to http://<server-address>:3000/roster to add or remove agents (name + IP).
Changes save immediately to roster.json and apply to the next report generated.

## Notes / limitations

- This is a simple local-network tool, not secured with a login — anyone on
  your LAN who has the address can access it. Fine for an internal office
  network; don't expose this port to the internet.
- If Windows Firewall prompts "Allow this app to communicate on network X"
  the first time you run it, click Allow (Private networks) so other
  computers on your LAN can reach it.
