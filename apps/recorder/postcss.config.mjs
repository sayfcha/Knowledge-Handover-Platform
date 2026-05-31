// Tailwind CSS v4 is wired through its PostCSS plugin. v4 is CSS-first: theme and
// content detection live in src/index.css (@import "tailwindcss"), so no JS config is needed.
export default {
  plugins: {
    '@tailwindcss/postcss': {}
  }
}
