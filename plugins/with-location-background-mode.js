const { withInfoPlist } = require('expo/config-plugins');

// expo-task-manager also declares background fetch. The app only uses the location mode, and Apple
// rejects apps that declare background modes they do not use.
module.exports = function withLocationBackgroundMode(config) {
  return withInfoPlist(config, (config) => {
    config.modResults.UIBackgroundModes = (config.modResults.UIBackgroundModes ?? []).filter((mode) => mode !== 'fetch');
    return config;
  });
};
