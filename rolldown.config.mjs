const watch = Boolean(process.env.ROLLDOWN_WATCH);

export default {
  input: "src/main.ts",
  platform: "browser",
  tsconfig: "./tsconfig.json",
  transform: { target: "es2017" },
  output: {
    file: "dist/auto-entities.js",
    format: "esm",
    minify: !watch,
  },
};
