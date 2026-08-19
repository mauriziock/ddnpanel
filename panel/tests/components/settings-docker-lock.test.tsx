import React from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/components/SettingsContext', () => ({
    useSettings: () => ({
        t: (key: string) => key,
        language: 'en',
        setLanguage: vi.fn(),
        theme: 'light',
        setTheme: vi.fn(),
    }),
}))

vi.mock('@/components/UserProfile', () => ({ default: () => <div>User profile</div> }))

import SettingsClient from '@/app/settings/SettingsClient'

interface DockerContainerFixture {
    id: string
    shortId: string
    name: string
    image: string
    state: string
    status: string
    protected: boolean
}

const adminUser = {
    id: 'admin-id',
    username: 'admin',
    role: 'admin' as const,
    folders: [],
    wallpaper: '/wallpapers/default1.jpg',
}

const regularUser = {
    ...adminUser,
    id: 'user-id',
    username: 'user',
    role: 'user' as const,
}

const container = (name: string, isProtected = false): DockerContainerFixture => ({
    id: `${name}-id`,
    shortId: `${name}-short`,
    name,
    image: 'example/image:stable',
    state: 'running',
    status: 'Up 1 hour',
    protected: isProtected,
})

const response = (data: unknown, status = 200): Response => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => typeof data === 'string' ? data : JSON.stringify(data),
} as Response)

async function openDockerTab() {
    render(<SettingsClient user={adminUser} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Docker' }))
    await screen.findByText('Docker Containers')
}

describe('Settings Docker protection', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn())
    })

    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('does not load admin-only users, folders, or Docker data for a regular user', async () => {
        const fetchMock = vi.mocked(fetch)
        fetchMock.mockImplementation(async (input) => {
            const url = String(input)
            if (url === '/api/users') return response([])
            if (url === '/api/folders/config') return response([])
            if (url === '/api/wallpapers') return response([])
            if (url === '/api/docker/containers') return response([])
            throw new Error(`Unexpected request: ${url}`)
        })

        render(<SettingsClient user={regularUser} />)

        await waitFor(() => {
            expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/wallpapers')).toBe(true)
        })
        expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/users')).toBe(false)
        expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/folders/config')).toBe(false)
        expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/docker/containers')).toBe(false)
    })

    it('reverts the optimistic toggle and shows an inline error for a failed save', async () => {
        const fetchMock = vi.mocked(fetch)
        fetchMock.mockImplementation(async (input, init) => {
            const url = String(input)
            if (url === '/api/users') return response([])
            if (url === '/api/folders/config') return response([])
            if (url === '/api/wallpapers') return response([])
            if (url === '/api/docker/containers') return response([container('protected-app')])
            if (url === '/api/docker/config' && init?.method === 'POST') {
                return response('save rejected', 500)
            }
            throw new Error(`Unexpected request: ${url}`)
        })

        await openDockerTab()
        fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

        expect(await screen.findByText(/failed to save docker protection/i)).toBeTruthy()
        expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy()
    })

    it('re-fetches the authoritative container state after a successful save', async () => {
        const fetchMock = vi.mocked(fetch)
        let containerReads = 0
        fetchMock.mockImplementation(async (input, init) => {
            const url = String(input)
            if (url === '/api/users') return response([])
            if (url === '/api/folders/config') return response([])
            if (url === '/api/wallpapers') return response([])
            if (url === '/api/docker/containers') {
                containerReads += 1
                return response([container('protected-app', false)])
            }
            if (url === '/api/docker/config' && init?.method === 'POST') return response({ success: true })
            throw new Error(`Unexpected request: ${url}`)
        })

        await openDockerTab()
        fireEvent.click(await screen.findByRole('button', { name: 'Open' }))

        await waitFor(() => expect(containerReads).toBe(2))
        expect(screen.getByRole('button', { name: 'Open' })).toBeTruthy()
    })

    it('disables every lock toggle while a save is in progress', async () => {
        const fetchMock = vi.mocked(fetch)
        let finishSave: ((value: Response) => void) | undefined
        const pendingSave = new Promise<Response>((resolve) => {
            finishSave = resolve
        })

        fetchMock.mockImplementation(async (input, init) => {
            const url = String(input)
            if (url === '/api/users') return response([])
            if (url === '/api/folders/config') return response([])
            if (url === '/api/wallpapers') return response([])
            if (url === '/api/docker/containers') {
                return response([container('first-app'), container('second-app')])
            }
            if (url === '/api/docker/config' && init?.method === 'POST') return pendingSave
            throw new Error(`Unexpected request: ${url}`)
        })

        await openDockerTab()
        const toggles = await screen.findAllByRole('button', { name: 'Open' })
        fireEvent.click(toggles[0])

        await waitFor(() => {
            for (const toggle of screen.getAllByRole('button', { name: /Open|Locked/ })) {
                expect((toggle as HTMLButtonElement).disabled).toBe(true)
            }
        })

        await act(async () => {
            finishSave?.(response({ success: true }))
            await pendingSave
        })
    })
})
