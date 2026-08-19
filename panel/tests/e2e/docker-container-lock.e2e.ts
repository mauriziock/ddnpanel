import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { isRecord } from '@/lib/validation'

const authState = vi.hoisted(() => ({
    role: 'user' as 'admin' | 'user',
}))

vi.mock('@/auth', () => ({
    auth: vi.fn(async () => ({
        user: {
            id: 'docker-lock-e2e',
            role: authState.role,
        },
    })),
}))

type DockerRequest = typeof import('@/lib/docker').dockerRequest
type SaveDockerConfig = typeof import('@/lib/dockerConfig').saveDockerConfig
type ContainerAction = (
    request: Request,
    context: { params: Promise<{ id: string }> },
) => Promise<Response>

const containerName = `ddnpanel-lock-e2e-${process.pid}`
const image = process.env.DDNPANEL_E2E_IMAGE ?? 'memcached:alpine'

let originalCwd = ''
let temporaryDirectory = ''
let containerId = ''
let dockerRequest: DockerRequest
let saveDockerConfig: SaveDockerConfig
let startContainer: ContainerAction
let stopContainer: ContainerAction

async function requireDockerStatus(
    response: Awaited<ReturnType<DockerRequest>>,
    expectedStatus: number | number[],
    operation: string,
) {
    const expectedStatuses = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus]
    if (!expectedStatuses.includes(response.status ?? -1)) {
        throw new Error(
            `${operation} returned Docker status ${response.status}: ${JSON.stringify(response.data)}`,
        )
    }
}

async function containerState() {
    const response = await dockerRequest(`/containers/${containerId}/json`)
    await requireDockerStatus(response, 200, 'container inspect')
    if (!isRecord(response.data) || !isRecord(response.data.State)) {
        throw new Error('container inspect returned an invalid state payload')
    }
    return {
        running: Boolean(response.data.State.Running),
        status: String(response.data.State.Status),
    }
}

async function callAction(action: ContainerAction, id: string) {
    return action(
        new Request(`http://localhost/api/docker/containers/${id}`, { method: 'POST' }),
        { params: Promise.resolve({ id }) },
    )
}

describe.sequential('Docker container lock acceptance', () => {
    beforeAll(async () => {
        originalCwd = process.cwd()
        temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'ddnpanel-lock-e2e-'))
        process.chdir(temporaryDirectory)

        ;({ dockerRequest } = await import('@/lib/docker'))
        ;({ saveDockerConfig } = await import('@/lib/dockerConfig'))
        ;({ POST: startContainer } = await import('@/app/api/docker/containers/[id]/start/route'))
        ;({ POST: stopContainer } = await import('@/app/api/docker/containers/[id]/stop/route'))

        await saveDockerConfig({ protectedContainers: [containerName] })

        const created = await dockerRequest(
            `/containers/create?name=${encodeURIComponent(containerName)}`,
            'POST',
            {
                Image: image,
                Labels: {
                    'com.ddnpanel.test': 'fix-docker-container-lock',
                    'com.ddnpanel.disposable': 'true',
                },
                HostConfig: {
                    NetworkMode: 'none',
                },
            },
        )
        await requireDockerStatus(created, 201, `container create using local image ${image}`)
        if (!isRecord(created.data) || typeof created.data.Id !== 'string') {
            throw new Error('container create returned an invalid payload')
        }
        containerId = String(created.data.Id)

        const started = await dockerRequest(`/containers/${containerId}/start`, 'POST')
        await requireDockerStatus(started, 204, 'container start')
    })

    afterAll(async () => {
        try {
            if (containerId && dockerRequest) {
                const removed = await dockerRequest(
                    `/containers/${containerId}?force=true&v=true`,
                    'DELETE',
                )
                await requireDockerStatus(removed, [204, 404], 'container cleanup')
            }
        } finally {
            if (originalCwd) process.chdir(originalCwd)
            if (temporaryDirectory) {
                await fs.rm(temporaryDirectory, { recursive: true, force: true })
            }
        }
    })

    it('keeps a protected running container running when a non-admin stops it by ID', async () => {
        authState.role = 'user'

        const response = await callAction(stopContainer, containerId)

        expect(response.status).toBe(403)
        await expect(response.text()).resolves.toContain('container is protected')
        await expect(containerState()).resolves.toEqual({ running: true, status: 'running' })
    })

    it('keeps a protected stopped container stopped when a non-admin starts it by name', async () => {
        const stopped = await dockerRequest(`/containers/${containerId}/stop`, 'POST')
        await requireDockerStatus(stopped, [204, 304], 'test setup stop')
        authState.role = 'user'

        const response = await callAction(startContainer, containerName)

        expect(response.status).toBe(403)
        await expect(response.text()).resolves.toContain('container is protected')
        await expect(containerState()).resolves.toEqual({ running: false, status: 'exited' })
    })

    it('allows an admin to start and stop the same protected container', async () => {
        authState.role = 'admin'

        const started = await callAction(startContainer, containerName)
        expect(started.status).toBe(200)
        await expect(containerState()).resolves.toEqual({ running: true, status: 'running' })

        const stopped = await callAction(stopContainer, containerName)
        expect(stopped.status).toBe(200)
        await expect(containerState()).resolves.toEqual({ running: false, status: 'exited' })
    })
})
