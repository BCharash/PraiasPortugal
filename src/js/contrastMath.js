/* Color math for normalized sRGB channels. No DOM or rendering policy. */
const contrastMath = (() => {
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const linearize = channel => channel <= .04045
        ? channel / 12.92
        : ((channel + .055) / 1.055) ** 2.4;
    const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
    const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);

    // Machado et al. (2009), complete protanopia in linear sRGB.
    const protanopiaMatrix = [
        [.152286, 1.052583, -.204868],
        [.114503, .786281, .099216],
        [-.003882, -.048116, 1.051998]
    ];

    function protanopiaLinear([r, g, b]) {
        return protanopiaMatrix.map(([red, green, blue]) => clampUnit(red * r + green * g + blue * b));
    }

    // Bound a segment interpolated in encoded sRGB. Signed matrix terms may
    // reverse an input channel's minimum and maximum contribution.
    function luminanceBounds(first, last) {
        const lower = first.map((channel, i) => linearize(Math.min(channel, last[i])));
        const upper = first.map((channel, i) => linearize(Math.max(channel, last[i])));
        const projected = (positive, negative) => protanopiaMatrix.map(row => clampUnit(
            row.reduce((total, coefficient, i) => total + coefficient * (coefficient >= 0 ? positive[i] : negative[i]), 0)));
        return {
            standard: [luminance(lower), luminance(upper)],
            protanopia: [luminance(projected(lower, upper)), luminance(projected(upper, lower))]
        };
    }

    function luminances(srgb) {
        const linearRgb = srgb.map(linearize);
        return {
            standard: luminance(linearRgb),
            protanopia: luminance(protanopiaLinear(linearRgb))
        };
    }

    function ratios(foreground, background) {
        return {
            standard: ratio(foreground.standard, background.standard),
            protanopia: ratio(foreground.protanopia, background.protanopia)
        };
    }

    // Source-over in encoded sRGB. The backdrop must already be opaque.
    function compositeOverOpaque(source, alpha, backdrop) {
        return backdrop.map((channel, index) => channel * (1 - alpha) + source[index] * alpha);
    }

    return Object.freeze({clampUnit, linearize, protanopiaLinear, luminances, luminanceBounds, ratios, compositeOverOpaque});
})();
