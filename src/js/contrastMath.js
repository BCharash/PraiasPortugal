/* Color math for normalized sRGB channels. No DOM or rendering policy. */
const contrastMath = (() => {
    const clampUnit = value => Math.max(0, Math.min(1, value));
    const linearize = channel => channel <= .04045
        ? channel / 12.92
        : ((channel + .055) / 1.055) ** 2.4;
    const luminance = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
    const ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);

    function protanopiaLinear([r, g, b]) {
        // Machado et al. (2009), full severity. Clip to the displayable linear sRGB gamut.
        return [
            .152286 * r + 1.052583 * g - .204868 * b,
            .114503 * r + .786281 * g + .099216 * b,
            -.003882 * r - .048116 * g + 1.051998 * b
        ].map(clampUnit);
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

    return Object.freeze({clampUnit, linearize, protanopiaLinear, luminances, ratios, compositeOverOpaque});
})();
