/**
 * The fingerprint decides whether a change can go out as an update or needs a new APK, and there
 * are only 15 builds a month. On top of the "balanced" preset (setting `sourceSkips` replaces the
 * skips of the preset, so they are repeated here), this leaves out what can't change the app:
 * npm scripts, .gitignore, and the generated android folder, which only exists on a PC that has
 * run `verify:native`. With that folder, the PC and GitHub Actions would never agree.
 *
 * Changing this file changes every fingerprint, so it costs a build.
 *
 * @type {import('expo/fingerprint').Config}
 */
module.exports = {
  preset: 'balanced',
  sourceSkips: [
    'ExpoConfigVersions',
    'ExpoConfigRuntimeVersionIfString',
    'EasJson',
    'Easignore',
    'AutolinkingConfigPaths',
    'PackageJsonScriptsAll',
    'GitIgnore',
  ],
  ignorePaths: ['android', 'android/**/*', 'ios', 'ios/**/*'],
};
