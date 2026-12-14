/** @type {import('jest').Config} */
module.exports = {
  displayName: 'studroom-backend',
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['<rootDir>/src/**/*.test.ts'],
  setupFiles: ['<rootDir>/src/__tests__/setup-env.ts'],
  clearMocks: true,
};
