const { getDefaultConfig } = require('expo/metro-config')
const path = require('node:path')

const projectRoot = __dirname
const monorepoRoot = path.resolve(projectRoot, '..')

const config = getDefaultConfig(projectRoot)

// src/common is a symlink to ../common — Metro needs symlink support and to watch outside the app.
config.resolver.unstable_enableSymlinks = true
config.watchFolders = [monorepoRoot]
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules'), path.resolve(monorepoRoot, 'node_modules')]

module.exports = config
