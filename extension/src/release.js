// Used by the bridge only: a single file cannot be loaded into two worlds at once.
(function (root) {
  const releaseOf = (pathname) => (/\/game\/releases\/([0-9a-z]+)\//i.exec(pathname) || [])[1] || '';

  const isActive = (config, release) => !!(config.enabled && release && config.verifiedRelease === release);

  const api = { releaseOf, isActive };
  root.RSSkinRelease = api;
  if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
