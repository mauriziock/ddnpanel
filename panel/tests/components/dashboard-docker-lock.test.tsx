import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const navigation = vi.hoisted(() => ({
    push: vi.fn(),
}))

vi.mock('@/components/Dashboard/Grid', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    AppIcon: ({ name, badge }: { name: string; badge?: React.ReactNode }) => (
        <div>
            <span>{name}</span>
            {badge}
        </div>
    ),
}))

vi.mock('@/components/WindowContext', () => ({
    useWindows: () => ({ openWindow: vi.fn() }),
}))

vi.mock('@/components/SettingsContext', () => ({
    useSettings: () => ({ t: (key: string) => key }),
}))

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: navigation.push }),
}))

vi.mock('@/components/FileManager', () => ({ default: () => <div>File manager</div> }))
vi.mock('@/app/settings/SettingsClient', () => ({ default: () => <div>Settings</div> }))
vi.mock('@/components/SystemWidgets', () => ({ default: () => <div>System widgets</div> }))
vi.mock('@/components/IframeViewer', () => ({ default: () => <div>Iframe</div> }))
vi.mock('@/lib/appIcons', () => ({
    popularApps: [],
    searchIcons: () => [],
    getIconBySlug: () => undefined,
}))

vi.mock('@dnd-kit/core', () => ({
    DndContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    closestCenter: vi.fn(),
    KeyboardSensor: class KeyboardSensor {},
    PointerSensor: class PointerSensor {},
    useSensor: vi.fn(() => ({})),
    useSensors: vi.fn(() => []),
}))

vi.mock('@dnd-kit/sortable', () => ({
    SortableContext: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    arrayMove: (items: unknown[]) => items,
    sortableKeyboardCoordinates: vi.fn(),
    rectSortingStrategy: vi.fn(),
    useSortable: () => ({
        attributes: {},
        listeners: {},
        setNodeRef: vi.fn(),
        transform: null,
        transition: undefined,
    }),
}))

vi.mock('@dnd-kit/utilities', () => ({
    CSS: { Transform: { toString: () => undefined } },
}))

import DashboardClient from '@/app/DashboardClient'

const shortcut = {
    id: 'shortcut-id',
    name: 'Protected App',
    url: 'http://protected-app.local',
    icon: '📦',
    color: 'bg-gray-700',
    dockerContainer: 'protected-app',
}

const dockerContainer = (isProtected: boolean) => ({
    id: 'container-id',
    shortId: 'container-sh',
    name: 'protected-app',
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

async function renderDashboard(role: 'admin' | 'user', isProtected: boolean) {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockImplementation(async (input, init) => {
        const url = String(input)
        if (url === '/api/shortcuts') return response([shortcut])
        if (url === '/api/docker/containers') return response([dockerContainer(isProtected)])
        if (url.includes('/api/docker/containers/protected-app/') && init?.method === 'POST') {
            return response('Forbidden: container is protected', 403)
        }
        throw new Error(`Unexpected request: ${url}`)
    })

    render(
        <DashboardClient
            user={{ id: `${role}-id`, username: role, name: role, role, wallpaper: '' }}
        />,
    )

    await screen.findByText('Protected App')
    await waitFor(() => {
        expect(fetchMock.mock.calls.some(([input]) => String(input) === '/api/docker/containers')).toBe(true)
    })
    return fetchMock
}

describe('Dashboard protected Docker badge', () => {
    beforeEach(() => {
        navigation.push.mockReset()
        vi.stubGlobal('fetch', vi.fn())
        vi.stubGlobal('alert', vi.fn())
        vi.stubGlobal('open', vi.fn())
    })

    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('redirects an unauthenticated visitor without loading private dashboard data', async () => {
        const fetchMock = vi.mocked(fetch)
        fetchMock.mockResolvedValue(response([]))

        render(<DashboardClient user={null} />)

        await waitFor(() => expect(navigation.push).toHaveBeenCalledWith('/login'))
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('keeps a protected badge visible but disabled for a non-admin user', async () => {
        const fetchMock = await renderDashboard('user', true)

        const badge = await screen.findByTitle('Protected — only admins can control this container')
        expect((badge as HTMLButtonElement).disabled).toBe(true)
        expect(badge.className).toContain('cursor-not-allowed')
        expect(badge.querySelector('.lucide-lock')).toBeTruthy()

        fireEvent.click(badge)
        expect(fetchMock.mock.calls.some(([input, init]) => (
            String(input).includes('/api/docker/containers/protected-app/') && init?.method === 'POST'
        ))).toBe(false)
    })

    it('shows the lock while keeping a protected badge interactive for an admin', async () => {
        await renderDashboard('admin', true)

        const badge = await screen.findByTitle('Protected — running; click to stop')
        expect((badge as HTMLButtonElement).disabled).toBe(false)
        expect(badge.className).toContain('bg-emerald-500')
        expect(badge.querySelector('.lucide-lock')).toBeTruthy()
    })

    it('keeps an unprotected badge interactive with the standard status dot', async () => {
        await renderDashboard('user', false)

        const badge = await screen.findByTitle('Running — click to stop')
        expect((badge as HTMLButtonElement).disabled).toBe(false)
        expect(badge.className).toContain('bg-emerald-500')
        expect(badge.querySelector('.lucide-lock')).toBeFalsy()
    })
})
