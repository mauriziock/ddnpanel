import React from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@monaco-editor/react', () => ({
    default: ({ value }: { value: string }) => (
        <textarea aria-label="File content" readOnly value={value} />
    ),
}))

import ContextMenu from '@/components/ContextMenu'
import FileEditor from '@/components/FileEditor'
import { SettingsProvider, useSettings } from '@/components/SettingsContext'

const response = (data: unknown, status = 200): Response => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
} as Response)

function SettingsProbe() {
    const { language, theme } = useSettings()
    return <div>{language}:{theme}</div>
}

describe('supporting component state synchronization', () => {
    beforeEach(() => {
        vi.stubGlobal('fetch', vi.fn())
        vi.stubGlobal('alert', vi.fn())
        localStorage.clear()
    })

    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('does not let a stale FileEditor response replace the newly selected file', async () => {
        let resolveFirst: ((value: Response) => void) | undefined
        vi.mocked(fetch).mockImplementation(async (_input, init) => {
            const body = JSON.parse(String(init?.body)) as { path: string }
            if (body.path === '/first.txt') {
                return new Promise<Response>(resolve => {
                    resolveFirst = resolve
                })
            }
            return response({ content: 'second file' })
        })

        const { rerender } = render(
            <FileEditor file={{ name: 'first.txt', path: '/first.txt' }} siteId={1} />,
        )
        await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1))

        rerender(<FileEditor file={{ name: 'second.txt', path: '/second.txt' }} siteId={1} />)
        expect(await screen.findByDisplayValue('second file')).toBeTruthy()

        await act(async () => {
            resolveFirst?.(response({ content: 'first file' }))
        })

        expect(screen.getByDisplayValue('second file')).toBeTruthy()
    })

    it('uses new ContextMenu coordinates immediately when its anchor changes', async () => {
        const { rerender } = render(
            <ContextMenu x={10} y={20} onClose={vi.fn()} options={[{ label: 'Open', action: vi.fn() }]} />,
        )
        const menu = (await screen.findByRole('button', { name: 'Open' })).closest('.fixed') as HTMLElement
        expect(menu.style.left).toBe('10px')
        expect(menu.style.top).toBe('20px')

        rerender(
            <ContextMenu x={100} y={120} onClose={vi.fn()} options={[{ label: 'Open', action: vi.fn() }]} />,
        )

        expect(menu.style.left).toBe('100px')
        expect(menu.style.top).toBe('120px')
    })

    it('restores valid settings from local storage', async () => {
        localStorage.setItem('language', 'es')
        localStorage.setItem('theme', 'ocean')

        render(<SettingsProvider><SettingsProbe /></SettingsProvider>)

        expect(await screen.findByText('es:ocean')).toBeTruthy()
    })

    it('ignores unsupported persisted settings', async () => {
        localStorage.setItem('language', 'fr')
        localStorage.setItem('theme', 'neon')

        render(<SettingsProvider><SettingsProbe /></SettingsProvider>)

        await waitFor(() => expect(screen.getByText('en:default')).toBeTruthy())
        expect(screen.queryByText('fr:neon')).toBeNull()
    })
})
