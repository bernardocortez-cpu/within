const { withInfoPlist } = require('expo/config-plugins');

// expo-dev-client declares the local network, to find the development server. Its own step that takes the two keys out of a
// release does not always do it, and the app on the App Store must not ask for a network it never uses.
module.exports = function withNoDevNetwork(config) {
  return withInfoPlist(config, (config) => {
    delete config.modResults.NSBonjourServices;
    delete config.modResults.NSLocalNetworkUsageDescription;
    return config;
  });
};
