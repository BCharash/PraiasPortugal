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
