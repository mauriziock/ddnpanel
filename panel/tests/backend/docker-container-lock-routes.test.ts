import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocked = vi.hoisted(() => ({
    auth: vi.fn(),
    dockerRequest: vi.fn(),
    getDockerConfig: vi.fn(),
}))

vi.mock('@/auth', () => ({ auth: mocked.auth }))
vi.mock('@/lib/docker', () => ({ dockerRequest: mocked.dockerRequest }))
vi.mock('@/lib/dockerConfig', () => ({ getDockerConfig: mocked.getDockerConfig }))

import { POST as startContainer } from '@/app/api/docker/containers/[id]/start/route'
import { POST as stopContainer } from '@/app/api/docker/containers/[id]/stop/route'

type ContainerAction = typeof startContainer

const actions: Array<[string, ContainerAction]> = [
    ['start', startContainer],
    ['stop', stopContainer],
]

describe.each(actions)('%s protected container route', (_action, post) => {
    beforeEach(() => {
        mocked.auth.mockResolvedValue({ user: { role: 'user' } })
        mocked.getDockerConfig.mockResolvedValue({ protectedContainers: [] })
        mocked.dockerRequest.mockReset()
    })

    it('denies a directly protected name without inspecting Docker', async () => {
        mocked.getDockerConfig.mockResolvedValue({ protectedContainers: ['protected-app'] })
        mocked.dockerRequest.mockRejectedValue(new Error('Docker inspect must not run'))

        const response = await post(
            new Request('http://localhost/docker-action', { method: 'POST' }),
            { params: Promise.resolve({ id: 'protected-app' }) },
        )

        expect(response.status).toBe(403)
        expect(await response.text()).toContain('container is protected')
        expect(mocked.dockerRequest).not.toHaveBeenCalled()
    })

    it('continues for an unprotected identifier when Docker inspect fails', async () => {
        mocked.getDockerConfig.mockResolvedValue({ protectedContainers: ['another-app'] })
        mocked.dockerRequest
            .mockRejectedValueOnce(new Error('Docker inspect unavailable'))
            .mockResolvedValueOnce({ status: 204, data: null })

        const response = await post(
            new Request('http://localhost/docker-action', { method: 'POST' }),
            { params: Promise.resolve({ id: 'unprotected-app' }) },
        )

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({ success: true })
        expect(mocked.dockerRequest).toHaveBeenCalledTimes(2)
    })

    it('denies a protected container resolved by inspect name', async () => {
        mocked.getDockerConfig.mockResolvedValue({ protectedContainers: ['protected-app'] })
        mocked.dockerRequest.mockResolvedValueOnce({
            status: 200,
            data: { Id: 'container-id', Name: '/protected-app' },
        })

        const response = await post(
            new Request('http://localhost/docker-action', { method: 'POST' }),
            { params: Promise.resolve({ id: 'container-id' }) },
        )

        expect(response.status).toBe(403)
        expect(mocked.dockerRequest).toHaveBeenCalledTimes(1)
    })
})
