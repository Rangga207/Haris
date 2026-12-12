const nextJest = require("next/jest");

const createJestConfig = nextJest({
  dir: "./",
});

const integrationJestConfig = {
  setupFilesAfterEnv: [],
  testEnvironment: "node",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/$1",
  },
  testMatch: ["**/tests/integration/**/*.test.ts"],
  testTimeout: 20000,
};

module.exports = createJestConfig(integrationJestConfig);
