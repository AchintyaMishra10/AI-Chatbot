// The public site needs no private credentials. Keep Expo's server output
// for self-hosted deployments that provide a server-side API key.
module.exports = ({ config }) => ({
  ...config,
  web: { ...config.web, output: process.env.STATIC_WEB === '1' ? 'static' : 'server' },
});
