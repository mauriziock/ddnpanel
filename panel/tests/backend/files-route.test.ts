import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocked = vi.hoisted(() => ({
    auth: vi.fn(),
    getUserById: vi.fn(),
    mkdir: vi.fn(),
    stat: vi.fn(),
    readdir: vi.fn(),
    readFile: vi.fn(),
    writeFile: vi.fn(),
    rename: vi.fn(),
    cp: vi.fn(),
    rm: vi.fn(),
    createReadStream: vi.fn(),
}))

vi.mock('@/auth', () => ({ auth: mocked.auth }))
vi.mock('@/lib/users', () => ({ getUserById: mocked.getUserById }))
vi.mock('fs/promises', () => ({
    default: {
        mkdir: mocked.mkdir,
        stat: mocked.stat,
        readdir: mocked.readdir,
        readFile: mocked.readFile,
        writeFile: mocked.writeFile,
        rename: mocked.rename,
        cp: mocked.cp,
        rm: mocked.rm,
    },
    writeFile: mocked.writeFile,
}))
vi.mock('fs', () => ({
    default: { createReadStream: mocked.createReadStream, createWriteStream: vi.fn() },
    createReadStream: mocked.createReadStream,
    createWriteStream: vi.fn(),
}))

import { GET, POST } from '@/app/api/files/route'

const jsonRequest = (body: unknown) => new Request('http://localhost/api/files', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
})

const stats = (kind: 'file' | 'directory', size = 0) => ({
    isFile: () => kind === 'file',
    isDirectory: () => kind === 'directory',
    size,
    mtime: new Date('2026-01-02T03:04:05.000Z'),
})

describe('files route contract', () => {
    beforeEach(() => {
        mocked.auth.mockResolvedValue({ user: { id: 'admin-id' } })
        mocked.getUserById.mockResolvedValue({ id: 'admin-id', role: 'admin', folders: [] })
        mocked.mkdir.mockResolvedValue(undefined)
        mocked.stat.mockReset()
        mocked.readdir.mockReset()
        mocked.readFile.mockReset()
    })

    it('returns 400 for malformed JSON instead of exposing an internal error', async () => {
        const response = await POST(new Request('http://localhost/api/files', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: '{',
        }))

        expect(response.status).toBe(400)
        expect(await response.text()).toContain('Invalid request')
    })

    it('returns 400 when a create-folder request is missing its name', async () => {
        const response = await POST(jsonRequest({ action: 'create_folder', path: '/public' }))

        expect(response.status).toBe(400)
        expect(mocked.mkdir).toHaveBeenCalledTimes(4)
    })

    it('maps a denied filesystem stat to 403 rather than 404', async () => {
        mocked.stat.mockRejectedValue(Object.assign(new Error('denied'), { code: 'EACCES' }))

        const response = await GET(new Request('http://localhost/api/files?path=/public'))

        expect(response.status).toBe(403)
    })

    it('returns the stable file-list response shape for a directory', async () => {
        mocked.stat
            .mockResolvedValueOnce(stats('directory'))
            .mockResolvedValueOnce(stats('file', 42))
        mocked.readdir.mockResolvedValue(['readme.txt'])

        const response = await GET(new Request('http://localhost/api/files?path=/public'))

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual([{
            id: '/public/readme.txt',
            name: 'readme.txt',
            isDir: false,
            size: 42,
            modDate: '2026-01-02T03:04:05.000Z',
            ext: '.txt',
        }])
    })

    it('returns file content under the existing content key', async () => {
        mocked.readFile.mockResolvedValue('hello')

        const response = await POST(jsonRequest({ action: 'read_file', path: '/public/readme.txt' }))

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({ content: 'hello' })
    })
})
