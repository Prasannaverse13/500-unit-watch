// app.json holds the config. The web build that is hosted at kaval-lake.vercel.app/app
// sets KAVAL_WEB_BASE=/app while exporting; phone builds never set it.
module.exports = ({ config }) =>
  process.env.KAVAL_WEB_BASE ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.KAVAL_WEB_BASE } } : config;
