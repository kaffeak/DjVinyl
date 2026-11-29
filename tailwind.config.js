/** @type {import('tailwindcss').Config} */

const { colors, fontSizes } = require("./src/theme/tokens.json");

module.exports = {
  // NOTE: Update this to include the paths to all of your component files.
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}", "./app/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        dj: {
          "background-top": colors.backgroundTop,
          "background-bottom": colors.backgroundBottom,
          "surface": colors.surface,
          "surface-raised": colors.surfaceRaised,
          "border": colors.border,
          "text": colors.text,
          "muted": colors.muted,
          "accent": colors.accent,
          "accent-selected": colors.accentSelected,
          "accent-bright": colors.accentBright,
          "accent-soft": colors.accentSoft,
          "danger": colors.danger,
        },
      },

      fontSize: {
        "dj-heading-lg": `${fontSizes.headingLg}px`,
        "dj-heading-md": `${fontSizes.headingMd}px`,
        "dj-body": `${fontSizes.body}px`,
        "dj-support": `${fontSizes.support}px`,
        "dj-caption": `${fontSizes.caption}px`,
      },
    },
  },
  plugins: [],
}
