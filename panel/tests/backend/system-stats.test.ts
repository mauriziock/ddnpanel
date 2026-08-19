import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocked = vi.hoisted(() => ({
    currentLoad: vi.fn(),
    mem: vi.fn(),
    fsSize: vi.fn(),
}))

vi.mock('systeminformation', () => ({
    default: {
        currentLoad: mocked.currentLoad,
        mem: mocked.mem,
        fsSize: mocked.fsSize,
    },
}))

import { GET } from '@/app/api/system/stats/route'

describe('system stats normalization', () => {
    beforeEach(() => {
        mocked.currentLoad.mockResolvedValue({ currentLoad: 25.4, cpus: [{}, {}] })
        mocked.mem.mockResolvedValue({ total: 100, available: 40 })
        mocked.fsSize.mockResolvedValue([{ size: 200, used: 50, available: 150, use: 25 }])
    })

    it('keeps the established finite response shape for valid readings', async () => {
        const response = await GET()

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({
            cpu: { usage: 25, cores: 2 },
            memory: { total: 100, used: 60, free: 40, usagePercent: 60 },
            disk: { total: 200, used: 50, free: 150, usagePercent: 25 },
        })
    })

    it('normalizes missing or non-finite readings to zero', async () => {
        mocked.currentLoad.mockResolvedValue({ currentLoad: Number.NaN, cpus: [] })
        mocked.mem.mockResolvedValue({ total: 0, available: 0 })
        mocked.fsSize.mockResolvedValue([])

        const response = await GET()

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({
            cpu: { usage: 0, cores: 0 },
            memory: { total: 0, used: 0, free: 0, usagePercent: 0 },
            disk: { total: 0, used: 0, free: 0, usagePercent: 0 },
        })
    })
})
