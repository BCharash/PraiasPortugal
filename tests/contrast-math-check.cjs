const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/js/contrastMath.js"), "utf8");
const {linearize, protanopiaLinear, luminances, ratios, compositeOverOpaque} =
    vm.runInNewContext(source + "\ncontrastMath");

function close(actual, expected, tolerance = 1e-10) {
    assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} differs from ${expected}`);
}

function closeChannels(actual, expected, tolerance) {
    expected.forEach((value, index) => close(actual[index], value, tolerance));
}

close(linearize(0), 0);
close(linearize(.04045), .0031308049535603713);
close(linearize(11 / 255), .003346535763899161);
close(linearize(.5), .21404114048223255);
close(linearize(1), 1);

// The primary colors isolate the published matrix columns. The
// transformed green and blue also exercise clipping at both endpoints.
closeChannels(protanopiaLinear([1, 0, 0]), [.152286, .114503, 0]);
closeChannels(protanopiaLinear([0, 1, 0]), [1, .786281, 0]);
closeChannels(protanopiaLinear([0, 0, 1]), [0, .099216, 1]);
closeChannels(protanopiaLinear([.5, .5, .5]), [.5, .5, .5], 5e-7);

const black = luminances([0, 0, 0]);
const white = luminances([1, 1, 1]);
const gray = luminances(Array(3).fill(119 / 255));
const blue = luminances([0, 0, 1]);

close(ratios(white, black).standard, 21);
close(ratios(white, black).protanopia, 21, 2e-5);
close(ratios(gray, gray).standard, 1);
close(ratios(gray, gray).protanopia, 1);
close(ratios(white, gray).standard, 4.478089453577214);
assert.ok(ratios(white, gray).standard < 4.5);
const blueOnWhite = ratios(blue, white);
close(blueOnWhite.standard, 8.592471358428805);
assert.ok(blueOnWhite.protanopia < 7 && blueOnWhite.standard >= 7);
close(ratios(white, blue).protanopia, blueOnWhite.protanopia);

closeChannels(compositeOverOpaque([1, 0, 0], 0, [0, 0, 1]), [0, 0, 1]);
closeChannels(compositeOverOpaque([1, 0, 0], 1, [0, 0, 1]), [1, 0, 0]);
const lowerLayer = compositeOverOpaque([1, 0, 0], .25, [0, 0, 1]);
closeChannels(lowerLayer, [.25, 0, .75]);
closeChannels(compositeOverOpaque([0, 1, 0], .5, lowerLayer), [.125, .5, .375]);

console.log("PASS: sRGB luminance, complete protanopia, separate contrast ratios and layered compositing");

const liveSky = fs.readFileSync(path.join(__dirname, "../src/js/liveSky.js"), "utf8");
const {skyGradientStops, skyTextAppearance} = vm.runInNewContext(
    source + "\n" + liveSky + "\n({skyGradientStops, skyTextAppearance})"
);
const gradient = css => skyGradientStops(`linear-gradient(180deg, ${css})`);
const dark = gradient("#10192d 0%, #10192d 100%");
const bright = gradient("#ffffff 0%, #ffffff 100%");
const crossing = gradient("#000000 0%, #ffffff 100%");
const checkAppearance = (appearance, ink, backing) => {
    assert.equal(appearance.ink, ink);
    assert.equal(appearance.backing, backing);
};

checkAppearance(skyTextAppearance(dark, 0, 1, []), "#ffffff", null);
checkAppearance(skyTextAppearance(bright, 0, 1, []), "#071b33", null);
checkAppearance(skyTextAppearance(crossing, 0, 1, []), "#ffffff", "#071b33");
checkAppearance(skyTextAppearance(crossing, 0, 1, null), "#ffffff", "#071b33");
checkAppearance(skyTextAppearance(gradient("#ffffff 0%, #000000 50%, #ffffff 100%"), 0, 1, []),
    "#ffffff", "#071b33");
checkAppearance(skyTextAppearance(bright, 0, 1, [{color: [0, 0, 0], alpha: .8}]), "#ffffff", null);
assert.equal(skyGradientStops("radial-gradient(#000000 0%, #ffffff 100%)").length, 0);

const middle = luminances([.46, .46, .46]);
for (const background of [white, black]) {
    const {standard, protanopia} = ratios(middle, background);
    assert.ok(standard >= 4.5 && protanopia >= 4.5);
}
const bounds = vm.runInNewContext(source + "\ncontrastMath").luminanceBounds([0, 0, 0], [1, 1, 1]);
for (const profile of ["standard", "protanopia"]) {
    assert.ok(bounds[profile][0] < middle[profile] && middle[profile] < bounds[profile][1]);
    close(ratios(middle, middle)[profile], 1);
}
console.log("PASS: known and unknown sky backgrounds, interior stops, layered tint and luminance crossings");

const {skyForegroundSegments, selectSkyForeground} = vm.runInNewContext(
    source + "\n" + liveSky + "\n({skyForegroundSegments, selectSkyForeground})"
);
const slate = gradient("#5c6b7a 0%, #a4b3c2 100%");
const deck = {tier:"low", opacity:.96, color:"#e2e8f0", textureOpacity:.22};
const daylightGauge = {
    family:"uv", gaugeValue:true, original:["#2f80ed"], alpha:1, minimum:4.5,
    segments:skyForegroundSegments(slate, .1, .2, [], {alpha:1, fill:[0,0,0], decks:[deck, deck]})
};
assert.equal(selectSkyForeground([daylightGauge]), "#020c1d");
assert.equal(selectSkyForeground([daylightGauge], "#071b33"), "#071b33");
const darkGauge = {...daylightGauge, segments:skyForegroundSegments(dark, 0, 1, [])};
assert.equal(selectSkyForeground([darkGauge]), null);
assert.equal(selectSkyForeground([darkGauge], "#020c1d"), null);
const unknownGauge = {...daylightGauge, segments:null};
assert.equal(selectSkyForeground([unknownGauge], "#071b33"), "#071b33");
console.log("PASS: persistent deck foreground, retained passing choice, and restoration on dark sky");
