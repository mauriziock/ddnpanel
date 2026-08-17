import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const projectRoot = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
    resolve: {
        alias: {
            '@': projectRoot,
        },
    },
    test: {
        environment: 'node',
        include: ['tests/e2e/**/*.e2e.ts'],
        pool: 'forks',
        fileParallelism: false,
        maxWorkers: 1,
        testTimeout: 30_000,
        hookTimeout: 30_000,
        clearMocks: true,
        restoreMocks: true,
    },
})
