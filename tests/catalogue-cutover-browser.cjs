// Exercise the generated cutover and rollback shells at the same local origin.
const assert = require("node:assert/strict");
const {spawn} = require("node:child_process");
const fs = require("node:fs/promises");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const [, , candidateDir, browserPath] = process.argv;
const types = {".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css"};

function installProviderFixture() {
    const fetchResource = window.fetch;
    window.marineRequests = [];
    window.holdMarine = false;
    window.fetch = (input, options) => {
        const url = new URL(input, location.href);
        if (url.origin === location.origin) return fetchResource(input, options);
        if (url.hostname !== "marine-api.open-meteo.com") return Promise.resolve(new Response(null, {status: 503}));
        const request = {latitude: Number(url.searchParams.get("latitude")), longitude: Number(url.searchParams.get("longitude")),
            seaCell: url.searchParams.get("cell_selection"), aborted: false};
        window.marineRequests.push(request);
        const marine = {latitude: request.latitude, longitude: request.longitude, timezone: "Europe/Lisbon", utc_offset_seconds: 0,
            current: {sea_surface_temperature: 19, wave_height: 1, sea_level_height_msl: 0.1},
            hourly: {time: [], sea_surface_temperature: [], wave_height: [], sea_level_height_msl: []}, daily: {time: []}};
        const respond = () => new Response(JSON.stringify(marine));
        if (!window.holdMarine) return Promise.resolve(respond());
        return new Promise(resolve => {
            window.finishMarine = () => resolve(respond());
            options.signal.addEventListener("abort", () => { request.aborted = true; }, {once: true});
        });
    };
}

async function main() {
    assert(candidateDir && browserPath, "Usage: node tests/catalogue-cutover-browser.cjs <candidate-dir> <chromium-executable>");
    const root = path.resolve(candidateDir);
    const shell = await fs.readFile(path.join(root, "index.html"), "utf8");
    const release = shell.match(/data-catalogue-release="([a-f0-9]{64})"/)[1];
    const releasePath = "/data/releases/" + release + "/";
    const assetManifest = JSON.parse(await fs.readFile(path.join(root, releasePath.slice(1), "manifest.json")));
    const requests = new Map();
    const faults = new Map();
    let rollback = false;
    const server = http.createServer(async (req, res) => {
        const url = new URL(req.url, "http://localhost");
        const requested = url.pathname;
        if (requested === "/__fixture") {
            res.writeHead(200, {"Content-Type": "text/html"});
            res.end("<!doctype html><title>Storage fixture</title>");
            return;
        }
        requests.set(requested, (requests.get(requested) ?? 0) + 1);
        const name = requested === "/" || requested === "/index.html"
            ? rollback ? "/rollback.html" : "/index.html" : requested;
        try {
            const fault = faults.get(requested);
            if (fault === "missing") { res.writeHead(503, {"Cache-Control": "no-store"}); res.end(); return; }
            let bytes = await fs.readFile(path.join(root, name));
            // Same schema/version, different bytes. This represents a stale cached response.
            if (fault === "stale") bytes = Buffer.concat([bytes, Buffer.from(" ")]);
            const cache = requested.startsWith(releasePath) || url.searchParams.has("release") ? "public, max-age=600" : "no-store";
            res.writeHead(200, {"Content-Type": types[path.extname(name)] ?? "application/octet-stream", "Cache-Control": cache});
            res.end(bytes);
        } catch { res.writeHead(404); res.end(); }
    });
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const origin = "http://127.0.0.1:" + server.address().port;
    const profile = await fs.mkdtemp(path.join(os.tmpdir(), "praias-cutover-browser-"));
    const env = {...process.env};
    delete env.ELECTRON_RUN_AS_NODE;
    const browser = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run",
        "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank"], {env, stdio: "ignore", windowsHide: true});
    let socket;
    try {
        let port;
        for (let i = 0; i < 80 && !port; i++) {
            await wait(100);
            try { port = (await fs.readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split(/\s/)[0]; } catch {}
        }
        assert.ok(port, "Chromium debugging endpoint unavailable");
        const targets = await (await fetch("http://127.0.0.1:" + port + "/json/list")).json();
        socket = new WebSocket(targets.find(target => target.type === "page").webSocketDebuggerUrl);
        await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
        const pending = new Map();
        let sequence = 0;
        socket.onmessage = event => {
            const result = JSON.parse(event.data);
            if (result.id) pending.get(result.id)?.(result);
        };
        function send(method, params = {}) {
            return new Promise((resolve, reject) => {
                const id = ++sequence;
                const timer = setTimeout(() => { pending.delete(id); reject(new Error("Timed out: " + method)); }, 15000);
                pending.set(id, response => {
                    clearTimeout(timer);
                    pending.delete(id);
                    if (response.error) reject(new Error(JSON.stringify(response.error)));
                    else resolve(response.result);
                });
                socket.send(JSON.stringify({id, method, params}));
            });
        }
        async function evaluate(expression) {
            const result = await send("Runtime.evaluate", {expression, awaitPromise: true, returnByValue: true});
            if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
            return result.result.value;
        }
        async function poll(expression) {
            for (let i = 0; i < 100; i++) {
                let value;
                try { value = await evaluate(expression); } catch {}
                if (value) return value;
                await wait(75);
            }
            throw new Error("Page condition timed out: " + expression);
        }
        async function navigate(route, check) {
            await send("Page.navigate", {url: origin + route});
            await poll("location.href === " + JSON.stringify(origin + route) + " && document.readyState === 'complete'");
            if (check) await poll(check);
        }
        const ready = count => `typeof beaches !== 'undefined' && beaches.length === ${count} && document.querySelector('#regionSelect').options.length > 1`;
        const key = name => "praiasDePortugal" + name;
        const id = {
            parent: "1258e47a-f334-4599-970e-a13a88a6e5a3",
            west: "c4efd814-9b0a-5a0f-b6f1-139846dab91d",
            east: "5490dad6-20e3-5811-afe7-4d10fa1ea0ad"
        };
        await send("Network.enable");
        await send("Page.enable");
        await send("Page.addScriptToEvaluateOnNewDocument", {source: "(" + installProviderFixture.toString() + ")();"});
        const inspectStored = () => evaluate("Object.fromEntries(Object.entries(localStorage))");
        const store = entries => evaluate("Object.entries(" + JSON.stringify(entries) + ").forEach(([key,value]) => localStorage.setItem(key,value)); true");
        const seeded = {
            [key("SelectedBeach")]: "praia-de-carcavelos",
            [key("Favorites")]: JSON.stringify(["praia-de-carcavelos", id.east]),
            [key("RecentBeaches")]: JSON.stringify([id.east, "praia-de-carcavelos"]),
            [key("Settings")]: JSON.stringify({startupBeach: id.east, language: "en"}),
            [key("BeachProfiles")]: JSON.stringify([{name: "Cutover fixture", filters: {modes: {beachFilterToilets: "include"}}}])
        };
        await navigate("/__fixture");
        await store(seeded);

        faults.set(releasePath + "discovery.json", "missing");
        await navigate("/", "!document.querySelector('#catalogueStartupError').hidden");
        assert.deepEqual(await inspectStored(), seeded);
        assert.equal(await evaluate("marineRequests.length"), 0);
        faults.delete(releasePath + "discovery.json");

        await send("Network.clearBrowserCache");
        faults.set(releasePath + "manifest.json", "stale");
        await navigate("/__fixture");
        await navigate("/", "!document.querySelector('#catalogueStartupError').hidden");
        assert.deepEqual(await inspectStored(), seeded);
        faults.delete(releasePath + "manifest.json");
        await evaluate("document.querySelector('#catalogueRetry').click(); true");
        await poll(ready(963));
        assert.equal(await evaluate("appState.selectedBeachId"), id.east);
        assert.equal(await evaluate("loadBeachProfiles()[0].name"), "Cutover fixture");
        assert.equal(await evaluate("document.querySelector('#beachRelationships')"), null);
        assert.deepEqual(await evaluate(`getBeaches('cascais').slice(-3).map(b => b.id)`), [id.west, id.parent, id.east]);
        assert.equal(await evaluate(`findBeach("${id.parent}").sectionBeachIds.includes("${id.east}") &&
            findBeach("${id.east}").parentBeachId === "${id.parent}"`), true);

        const loadAssets = `Promise.all([loadWaterQualityHistory(), ...["mainland","mainland-inland","azores","madeira"]
            .flatMap(scope => [loadNationalEvidence(scope), loadNearbyListings(scope), loadFoodExtension(scope)])]).then(parts => parts.length)`;
        assert.equal(await evaluate(loadAssets), 13);
        assert.ok(Object.keys(assetManifest.assets).every(file => requests.has(releasePath + file)));
        const assetHits = new Map(requests);
        await navigate("/__fixture");
        await navigate("/", ready(963));
        assert.equal(await evaluate(loadAssets), 13);
        assert.ok(Object.keys(assetManifest.assets).every(file => requests.get(releasePath + file) === assetHits.get(releasePath + file)));
        console.log("Verified all 14 release assets and reused each from the browser HTTP cache.");

        for (const [file, loader] of [
            ["water-quality.json", "loadWaterQualityHistory()"],
            ["details/azores.json", 'loadNationalEvidence("azores")'],
            ["listings/azores.json", 'loadNearbyListings("azores")'],
            ["food-extension/azores.json", 'loadFoodExtension("azores")']
        ]) {
            await send("Network.clearBrowserCache");
            const url = releasePath + file;
            faults.set(url, "stale");
            await navigate("/__fixture");
            await navigate("/", ready(963));
            assert.equal(await evaluate(`${loader}.then(() => false, () => true)`), true, file);
            faults.delete(url);
            // The bad response can remain in the HTTP cache. A verified network retry recovers it.
            assert.equal(await evaluate(`${loader}.then(() => true)`), true, file);
        }
        console.log("Rejected wrong bytes for each lazy payload type and recovered on retry.");

        await evaluate(`holdMarine=true; window.oldMarine=selectBeach("${id.west}"); true`);
        await poll("window.finishMarine && marineRequests.at(-1)?.seaCell === 'sea'");
        assert.equal(await evaluate(`marineRequests.at(-1).longitude`), -9.340556);
        await evaluate("window.finishOldMarine=window.finishMarine; holdMarine=false; true");
        const beforeInland = await evaluate("marineRequests.length");
        await evaluate('selectBeach(beaches.find(b => b.scope === "mainland-inland").id)');
        assert.equal(await evaluate("marineRequests.length"), beforeInland);
        assert.equal(await evaluate("marineRequests.at(-1).aborted"), true);
        await evaluate("finishOldMarine(); oldMarine");
        assert.equal(await evaluate("document.querySelector('#dashboardSeaSection').hidden && currentDashboardData.marine === null"), true);

        await evaluate(`selectBeach("${id.east}")`);
        assert.equal(await evaluate("currentDashboardData.marine.sea.temperature"), 19);
        const beforeRollback = await inspectStored();
        rollback = true;
        await navigate("/__fixture");
        await navigate("/", ready(173));
        assert.deepEqual(await inspectStored(), beforeRollback);
        assert.equal(await evaluate("marineRequests.length"), 0);
        assert.equal(await evaluate("startupBeachSelect.value"), id.east);
        assert.equal(await evaluate(`appState.favorites.includes("${id.east}") && !loadRecentBeachIds().includes("${id.east}")`), true);

        await evaluate(`holdMarine=true; window.oldMarine=selectBeach("${id.parent}"); true`);
        await poll("window.finishMarine");
        assert.equal(await evaluate("marineRequests.at(-1).seaCell"), null);
        await evaluate("window.finishOldMarine=window.finishMarine; holdMarine=false; true");
        await evaluate(`selectBeach(beaches.find(b => b.id !== "${id.parent}").id)`);
        const fallbackMarine = await evaluate("currentDashboardData.beach.id");
        await evaluate("finishOldMarine(); oldMarine");
        assert.equal(await evaluate("marineRequests.at(-2).aborted"), true);
        assert.equal(await evaluate("currentDashboardData.beach.id"), fallbackMarine);
        assert.equal(await evaluate("currentDashboardData.marine.sea.temperature"), 19);
        assert.ok(JSON.parse((await inspectStored())[key("RecentBeaches")]).includes(id.east));

        rollback = false;
        await navigate("/__fixture");
        await navigate("/", ready(963));
        assert.equal(await evaluate("appState.selectedBeachId"), id.east);
        assert.equal(await evaluate(`appState.favorites.includes("${id.east}") && loadRecentBeachIds().includes("${id.east}")`), true);
        assert.equal(await evaluate("loadBeachProfiles()[0].name"), "Cutover fixture");
        await navigate("/?catalogue=mainland", ready(173));
        await navigate("/?catalogue=national", ready(963));
        assert.match(await evaluate("FAVORITES_STORAGE_KEY"), /NationalPreview/);
        console.log("Failed startup retained all seeded keys. Cutover, rollback and restoration preserved saved state and marine request isolation.");
    } finally {
        socket?.close();
        browser.kill();
        server.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
