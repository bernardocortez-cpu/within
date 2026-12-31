const { withDangerousMod } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Puts the mascot of the Within Intelligence tab button in the iOS asset catalog. An image loaded from JavaScript arrives
 * after the tab bar has measured its titles, and iOS 26 then leaves them cut off.
 */
module.exports = function withTabMascot(config) {
  return withDangerousMod(config, ['ios', (mod) => {
    const set = path.join(mod.modRequest.platformProjectRoot, mod.modRequest.projectName, 'Images.xcassets', 'mascot-tab.imageset');
    fs.mkdirSync(set, { recursive: true });
    const images = ['', '@2x', '@3x'].map((suffix, i) => {
      const filename = `mascot-tab${suffix}.png`;
      fs.copyFileSync(path.join(mod.modRequest.projectRoot, 'assets', 'images', filename), path.join(set, filename));
      return { idiom: 'universal', scale: `${i + 1}x`, filename };
    });
    fs.writeFileSync(path.join(set, 'Contents.json'), JSON.stringify({ images, info: { author: 'expo', version: 1 }, properties: { 'template-rendering-intent': 'template' } }, null, 2));
    return mod;
  }]);
};
