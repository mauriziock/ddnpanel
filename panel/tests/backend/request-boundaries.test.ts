import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocked = vi.hoisted(() => {
    const exec = vi.fn()
    Object.defineProperty(exec, Symbol.for('nodejs.util.promisify.custom'), { value: exec, configurable: true })
    return {
        auth: vi.fn(),
        createUser: vi.fn(),
        updateUser: vi.fn(),
        getUsers: vi.fn(),
        getUserById: vi.fn(),
        deleteUser: vi.fn(),
        exec,
        access: vi.fn(),
        mkdir: vi.fn(),
        readFile: vi.fn(),
        writeFile: vi.fn(),
        unlink: vi.fn(),
        stat: vi.fn(),
    }
})

vi.mock('@/auth', () => ({ auth: mocked.auth }))
vi.mock('@/lib/users', () => ({
    createUser: mocked.createUser,
    updateUser: mocked.updateUser,
    getUsers: mocked.getUsers,
    getUserById: mocked.getUserById,
    deleteUser: mocked.deleteUser,
    toSafeUser: (user: typeof persistedUser) => ({
        id: user.id,
        username: user.username,
        role: user.role,
        folders: user.folders,
    }),
}))
vi.mock('child_process', () => ({ default: { exec: mocked.exec }, exec: mocked.exec }))
vi.mock('fs', () => {
    const promises = {
        access: mocked.access,
        mkdir: mocked.mkdir,
        readFile: mocked.readFile,
        writeFile: mocked.writeFile,
        unlink: mocked.unlink,
        stat: mocked.stat,
    }
    return { default: { promises }, promises }
})
vi.mock('fs/promises', () => ({
    default: {
        access: mocked.access,
        mkdir: mocked.mkdir,
        readFile: mocked.readFile,
        writeFile: mocked.writeFile,
        unlink: mocked.unlink,
        stat: mocked.stat,
    },
    writeFile: mocked.writeFile,
}))

import { POST as createUser } from '@/app/api/users/route'
import { POST as changePassword } from '@/app/api/users/[id]/password/route'
import { GET as getDrives } from '@/app/api/drives/route'
import { DELETE as deleteWallpaper } from '@/app/api/wallpapers/route'
import { POST as createShortcut } from '@/app/api/shortcuts/route'
import { POST as saveFolderConfig } from '@/app/api/folders/config/route'

const jsonRequest = (url: string, body: unknown, method = 'POST') => new Request(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
})

const persistedUser = {
    id: 'user-2',
    username: 'alice',
    password: 'hash',
    role: 'user' as const,
    folders: [],
}

describe('request and external-payload boundaries', () => {
    beforeEach(() => {
        mocked.auth.mockResolvedValue({ user: { id: 'admin-1', role: 'admin' } })
        mocked.createUser.mockResolvedValue(persistedUser)
        mocked.updateUser.mockResolvedValue(persistedUser)
        mocked.access.mockResolvedValue(undefined)
        mocked.mkdir.mockResolvedValue(undefined)
        mocked.writeFile.mockResolvedValue(undefined)
        mocked.unlink.mockResolvedValue(undefined)
        mocked.readFile.mockResolvedValue('[]')
    })

    it('rejects an unsupported user role', async () => {
        const response = await createUser(jsonRequest('http://localhost/api/users', {
            username: 'alice',
            password: 'secret',
            role: 'owner',
            folders: [],
        }))

        expect(response.status).toBe(400)
        expect(mocked.createUser).not.toHaveBeenCalled()
    })

    it('keeps the valid user response free of password data', async () => {
        const response = await createUser(jsonRequest('http://localhost/api/users', {
            username: 'alice',
            password: 'secret',
            role: 'user',
            folders: [],
        }))

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({
            id: 'user-2', username: 'alice', role: 'user', folders: [],
        })
    })

    it('rejects a non-string password before updating the user', async () => {
        const response = await changePassword(
            jsonRequest('http://localhost/api/users/user-2/password', { password: 12345 }),
            { params: Promise.resolve({ id: 'admin-1' }) },
        )

        expect(response.status).toBe(400)
        expect(mocked.updateUser).not.toHaveBeenCalled()
    })

    it('accepts a valid password payload for the current user', async () => {
        const response = await changePassword(
            jsonRequest('http://localhost/api/users/admin-1/password', { password: 'valid-password' }),
            { params: Promise.resolve({ id: 'admin-1' }) },
        )

        expect(response.status).toBe(200)
        expect(mocked.updateUser).toHaveBeenCalledWith('admin-1', { password: 'valid-password' })
    })

    it('normalizes malformed lsblk output to an empty drive list', async () => {
        mocked.exec.mockResolvedValue({ stdout: JSON.stringify({ blockdevices: 'invalid' }) })

        const response = await getDrives()

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual([])
    })

    it('maps a valid mounted partition to the public drive shape', async () => {
        mocked.exec.mockResolvedValue({
            stdout: JSON.stringify({
                blockdevices: [{
                    name: 'sda',
                    children: [{
                        name: 'sda1', label: 'USB', size: '1G', type: 'part',
                        mountpoint: '/media/usb', fstype: 'ext4',
                    }],
                }],
            }),
        })

        const response = await getDrives()

        await expect(response.json()).resolves.toEqual([{
            name: 'USB', path: '/media/usb', size: '1G', type: 'ext4', isRemovable: true,
        }])
    })

    it('rejects a wallpaper delete without a string id', async () => {
        mocked.readFile.mockResolvedValue(JSON.stringify({ wallpapers: [] }))

        const response = await deleteWallpaper(jsonRequest('http://localhost/api/wallpapers', {}, 'DELETE'))

        expect(response.status).toBe(400)
    })

    it('rejects an incomplete shortcut before persisting it', async () => {
        const response = await createShortcut(jsonRequest('http://localhost/api/shortcuts', { name: 'Missing URL' }))

        expect(response.status).toBe(400)
        expect(mocked.writeFile).not.toHaveBeenCalled()
    })

    it('accepts the existing complete shortcut shape', async () => {
        const shortcut = {
            id: 'shortcut-1', name: 'Docs', url: 'https://example.test', icon: 'book', color: '#fff',
        }
        const response = await createShortcut(jsonRequest('http://localhost/api/shortcuts', shortcut))

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual(shortcut)
    })

    it('rejects a non-array folder configuration', async () => {
        const response = await saveFolderConfig(jsonRequest('http://localhost/api/folders/config', { path: '/public' }))

        expect(response.status).toBe(400)
        expect(mocked.writeFile).not.toHaveBeenCalled()
    })

    it('accepts a valid folder configuration', async () => {
        const folders = [{ path: '/public', name: 'Public', isDisk: false }]
        const response = await saveFolderConfig(jsonRequest('http://localhost/api/folders/config', folders))

        expect(response.status).toBe(200)
        await expect(response.json()).resolves.toEqual({ success: true })
    })
})
