import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import { isShortcut } from '@/lib/shortcuts'
import { getErrorMessage } from '@/lib/validation'

const SHORTCUTS_FILE = path.join(process.cwd(), 'config', 'shortcuts.json')

export async function POST(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })

    try {
        const newOrder: unknown = await req.json()
        if (!Array.isArray(newOrder) || !newOrder.every(isShortcut)) {
            return new NextResponse('Invalid shortcut order', { status: 400 })
        }
        await fs.writeFile(SHORTCUTS_FILE, JSON.stringify(newOrder, null, 2))
        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return new NextResponse(`Error reordering shortcuts: ${getErrorMessage(error)}`, { status: 500 })
    }
}
