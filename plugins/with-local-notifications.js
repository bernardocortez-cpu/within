const { withEntitlementsPlist } = require('expo/config-plugins');

// This app schedules local reminders only. Do not declare the APNs entitlement,
// which would require enabling Push Notifications on the Apple App ID/profile.
module.exports = function withLocalNotifications(config) {
  return withEntitlementsPlist(config, (config) => {
    delete config.modResults['aps-environment'];
    return config;
  });
};
