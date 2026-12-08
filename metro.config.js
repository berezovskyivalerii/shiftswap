const { getDefaultConfig } = require('expo/metro-config');
const { handleSqliteApiRequest } = require('./sqliteBackend');

const config = getDefaultConfig(__dirname);
const prevEnhanceMiddleware = config.server?.enhanceMiddleware;

config.server = {
  ...config.server,
  enhanceMiddleware: (metroMiddleware, metroServer) => {
    const baseMiddleware = prevEnhanceMiddleware
      ? prevEnhanceMiddleware(metroMiddleware, metroServer)
      : metroMiddleware;

    return (req, res, next) => {
      return handleSqliteApiRequest(req, res, () =>
        baseMiddleware(req, res, next)
      );
    };
  },
};

module.exports = config;
