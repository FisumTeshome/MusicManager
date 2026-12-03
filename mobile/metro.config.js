const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "..");

const config = getDefaultConfig(projectRoot);
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// Always resolve React 19.1 & React Native 0.81 from the mobile workspace context
// while preserving package.json "exports" subpath resolution (e.g. react-native/setup-env).
const mobileOrigin = path.join(projectRoot, "index.ts");
const originalResolveRequest = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isMobilePinned =
    moduleName === "react" ||
    moduleName.startsWith("react/") ||
    moduleName === "react-native" ||
    moduleName.startsWith("react-native/");

  const nextContext = isMobilePinned
    ? { ...context, originModulePath: mobileOrigin }
    : context;

  if (originalResolveRequest) {
    return originalResolveRequest(nextContext, moduleName, platform);
  }
  return nextContext.resolveRequest(nextContext, moduleName, platform);
};

module.exports = config;
