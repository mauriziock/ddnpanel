import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { isShortcut, type Shortcut } from '@/lib/shortcuts'
import { getErrorMessage, isRecord } from '@/lib/validation'

const SHORTCUTS_FILE = path.join(process.cwd(), 'config', 'shortcuts.json')

// Ensure shortcuts file exists
async function ensureShortcutsFile() {
    try {
        await fs.access(SHORTCUTS_FILE)
    } catch {
        await fs.writeFile(SHORTCUTS_FILE, JSON.stringify([]))
    }
}

export async function GET() {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })

    try {
        await ensureShortcutsFile()
        const data = await fs.readFile(SHORTCUTS_FILE, 'utf-8')
        const parsed: unknown = JSON.parse(data)
        const shortcuts = Array.isArray(parsed) ? parsed.filter(isShortcut) : []
        return NextResponse.json(shortcuts)
    } catch (error: unknown) {
        return new NextResponse(`Error reading shortcuts: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function POST(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })

    try {
        const body: unknown = await req.json()
        if (!isRecord(body)) return new NextResponse('Invalid shortcut', { status: 400 })

        const candidate = { ...body, id: typeof body.id === 'string' && body.id ? body.id : Date.now().toString() }
        if (!isShortcut(candidate)) return new NextResponse('Invalid shortcut', { status: 400 })
        const newShortcut: Shortcut = candidate

        await ensureShortcutsFile()
        const data = await fs.readFile(SHORTCUTS_FILE, 'utf-8')
        const parsed: unknown = JSON.parse(data)
        const shortcuts = Array.isArray(parsed) ? parsed.filter(isShortcut) : []

        shortcuts.push(newShortcut)
        await fs.writeFile(SHORTCUTS_FILE, JSON.stringify(shortcuts, null, 2))

        return NextResponse.json(newShortcut)
    } catch (error: unknown) {
        return new NextResponse(`Error creating shortcut: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function DELETE(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })

    try {
        const body: unknown = await req.json()
        if (!isRecord(body) || typeof body.id !== 'string' || !body.id) {
            return new NextResponse('Invalid shortcut ID', { status: 400 })
        }
        const id = body.id

        await ensureShortcutsFile()
        const data = await fs.readFile(SHORTCUTS_FILE, 'utf-8')
        const parsed: unknown = JSON.parse(data)
        const shortcuts = Array.isArray(parsed) ? parsed.filter(isShortcut) : []

        const filtered = shortcuts.filter((s: Shortcut) => s.id !== id)
        await fs.writeFile(SHORTCUTS_FILE, JSON.stringify(filtered, null, 2))

        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return new NextResponse(`Error deleting shortcut: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function PATCH(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })

    try {
        const updated: unknown = await req.json()
        if (!isShortcut(updated)) return new NextResponse('Invalid shortcut', { status: 400 })

        await ensureShortcutsFile()
        const data = await fs.readFile(SHORTCUTS_FILE, 'utf-8')
        const parsed: unknown = JSON.parse(data)
        const shortcuts = Array.isArray(parsed) ? parsed.filter(isShortcut) : []

        const index = shortcuts.findIndex((s: Shortcut) => s.id === updated.id)
        if (index === -1) {
            return new NextResponse("Shortcut not found", { status: 404 })
        }

        shortcuts[index] = updated
        await fs.writeFile(SHORTCUTS_FILE, JSON.stringify(shortcuts, null, 2))

        return NextResponse.json(updated)
    } catch (error: unknown) {
        return new NextResponse(`Error updating shortcut: ${getErrorMessage(error)}`, { status: 500 })
    }
}
