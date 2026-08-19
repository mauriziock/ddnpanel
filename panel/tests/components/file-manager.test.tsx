import React from 'react'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('react-dropzone', () => ({
    useDropzone: () => ({
        getRootProps: () => ({}),
        getInputProps: () => ({}),
        isDragActive: false,
    }),
}))

vi.mock('@/components/WindowContext', () => ({
    useWindows: () => ({ openWindow: vi.fn() }),
}))

vi.mock('@/components/FileManagerSidebar', () => ({
    default: () => <aside>Locations</aside>,
}))

vi.mock('@/components/FileIcon', () => ({
    default: ({ name }: { name: string }) => <span aria-label={`${name} icon`} />,
}))

vi.mock('@/components/DetailsSidebar', () => ({ default: () => <aside>Details</aside> }))
vi.mock('@/components/FileEditor', () => ({ default: () => <div>Editor</div> }))
vi.mock('@/components/ImageViewer', () => ({ default: () => <div>Image</div> }))
vi.mock('@/components/MediaPlayer', () => ({ default: () => <div>Media</div> }))

import FileManager from '@/components/FileManager'

const files = [
    { id: '/srv/site/alpha.txt', name: 'alpha.txt', isDir: false, size: 10, ext: '.txt' },
    { id: '/srv/site/beta.txt', name: 'beta.txt', isDir: false, size: 20, ext: '.txt' },
]

const response = (data: unknown, status = 200): Response => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => typeof data === 'string' ? data : JSON.stringify(data),
} as Response)

function installFetchMock() {
    const fetchMock = vi.mocked(fetch)
    fetchMock.mockImplementation(async (input, init) => {
        const url = String(input)
        if (url === '/api/folders') return response([{ path: '/srv/site' }])
        if (url.startsWith('/api/files?path=') && init?.method === 'DELETE') return response({ ok: true })
        if (url.startsWith('/api/files?path=')) return response(files)
        if (url === '/api/files' && init?.method === 'POST') return response({ ok: true })
        throw new Error(`Unexpected request: ${url}`)
    })
    return fetchMock
}

async function renderLoadedManager() {
    const fetchMock = installFetchMock()
    render(<FileManager siteId={1} />)
    await screen.findByText('alpha.txt')
    return fetchMock
}

describe('FileManager behavior', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn())
        vi.stubGlobal('alert', vi.fn())
    })

    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('loads files only after resolving the first authorized folder', async () => {
        const fetchMock = await renderLoadedManager()

        const fileLoads = fetchMock.mock.calls
            .map(([input]) => String(input))
            .filter(url => url.startsWith('/api/files?path='))

        expect(fileLoads).toEqual(['/api/files?path=%2Fsrv%2Fsite'])
    })

    it('supports keyboard selection, copy, and bulk paste', async () => {
        const fetchMock = await renderLoadedManager()

        fireEvent.keyDown(window, { key: 'a', ctrlKey: true })
        fireEvent.keyDown(window, { key: 'c', ctrlKey: true })
        fireEvent.keyDown(window, { key: 'v', ctrlKey: true })

        await waitFor(() => {
            const copyBodies = fetchMock.mock.calls
                .filter(([input, init]) => String(input) === '/api/files' && init?.method === 'POST')
                .map(([, init]) => JSON.parse(String(init?.body)))

            expect(copyBodies).toEqual([
                { action: 'copy', path: '/srv/site/alpha.txt', destination: '/srv/site/alpha.txt' },
                { action: 'copy', path: '/srv/site/beta.txt', destination: '/srv/site/beta.txt' },
            ])
        })
    })

    it('deletes the complete keyboard selection after confirmation', async () => {
        const fetchMock = await renderLoadedManager()

        fireEvent.keyDown(window, { key: 'a', ctrlKey: true })
        fireEvent.keyDown(window, { key: 'Delete' })

        expect(await screen.findByText('Delete Items')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'OK' }))

        await waitFor(() => {
            const deletes = fetchMock.mock.calls.filter(([, init]) => init?.method === 'DELETE')
            expect(deletes).toHaveLength(2)
        })
    })

    it('tracks simultaneous operations independently even when random values collide', async () => {
        await renderLoadedManager()
        vi.spyOn(Math, 'random').mockReturnValue(0.123456)

        for (const name of ['first', 'second']) {
            fireEvent.click(screen.getByRole('button', { name: 'New Folder' }))
            fireEvent.change(screen.getByPlaceholderText('Folder name'), { target: { value: name } })
            fireEvent.click(screen.getByRole('button', { name: 'Create' }))
            await screen.findByTitle(name)
        }

        const operations = screen.getAllByText(/Create_folder:/).map(node => node.parentElement?.parentElement)
        expect(operations).toHaveLength(2)
        fireEvent.click(within(operations[0] as HTMLElement).getByRole('button'))

        expect(screen.getAllByText(/Create_folder:/)).toHaveLength(1)
    })
})
