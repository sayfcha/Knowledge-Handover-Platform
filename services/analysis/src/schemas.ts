/**
 * Single re-export point for the shared data contract. Keeping the cross-package relative
 * path in one file means the rest of the service imports from './schemas' and stays clean.
 * (No monorepo tooling yet — a relative import is the least-magic way to share the package.)
 */
export * from '../../../packages/schemas/src/index'
