import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"
import type { Wallpaper } from '@/lib/wallpapers'
import { getErrorMessage, isRecord } from '@/lib/validation'

export const dynamic = 'force-dynamic'

const WALLPAPERS_DIR = path.join(process.cwd(), 'files-storage', 'wallpapers')
const CONFIG_DIR = path.join(process.cwd(), 'config')
const WALLPAPERS_CONFIG = path.join(CONFIG_DIR, 'wallpapers.json')

const ALLOWED_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'svg'])

interface WallpaperConfig {
    wallpapers: Wallpaper[]
}

const isWallpaper = (value: unknown): value is Wallpaper => (
    isRecord(value)
    && typeof value.id === 'string'
    && typeof value.url === 'string'
    && typeof value.name === 'string'
    && typeof value.uploadedAt === 'string'
    && (value.userId === undefined || typeof value.userId === 'string')
)

const parseWallpaperConfig = (value: string): WallpaperConfig => {
    const parsed: unknown = JSON.parse(value)
    if (!isRecord(parsed) || !Array.isArray(parsed.wallpapers)) return { wallpapers: [] }
    return { wallpapers: parsed.wallpapers.filter(isWallpaper) }
}

async function ensureDirectories() {
    await fs.mkdir(WALLPAPERS_DIR, { recursive: true })
    await fs.mkdir(CONFIG_DIR, { recursive: true })

    try {
        await fs.access(WALLPAPERS_CONFIG)
    } catch {
        await fs.writeFile(WALLPAPERS_CONFIG, JSON.stringify({ wallpapers: [] }))
    }
}

// GET - List wallpapers for the current user
export async function GET() {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })
    const userId = session.user?.id

    try {
        await ensureDirectories()
        const data = await fs.readFile(WALLPAPERS_CONFIG, 'utf-8')
        const config = parseWallpaperConfig(data)
        const userWallpapers = config.wallpapers.filter(wallpaper => wallpaper.userId === userId)
        return NextResponse.json(userWallpapers)
    } catch (error: unknown) {
        return new NextResponse(`Error reading wallpapers: ${getErrorMessage(error)}`, { status: 500 })
    }
}

// POST - Upload wallpaper for the current user
export async function POST(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })
    const userId = session.user?.id

    try {
        await ensureDirectories()

        const formData = await req.formData()
        const file = formData.get('file')

        if (!(file instanceof File)) return new NextResponse("No file provided", { status: 400 })

        const extension = (file.name.split('.').pop() || '').toLowerCase()
        const isMimeOk = file.type.startsWith('image/')
        const isExtOk = ALLOWED_EXTENSIONS.has(extension)
        if (!isMimeOk && !isExtOk) {
            return new NextResponse("File must be an image", { status: 400 })
        }

        const timestamp = Date.now()
        const safeExt = isExtOk ? extension : 'jpg'
        const filename = `wallpaper_${timestamp}.${safeExt}`
        const filepath = path.join(WALLPAPERS_DIR, filename)

        const bytes = await file.arrayBuffer()
        await fs.writeFile(filepath, new Uint8Array(bytes))

        const data = await fs.readFile(WALLPAPERS_CONFIG, 'utf-8')
        const config = parseWallpaperConfig(data)

        const newWallpaper: Wallpaper = {
            id: timestamp.toString(),
            userId,
            url: `/api/wallpapers/file/${filename}`,
            name: file.name,
            uploadedAt: new Date().toISOString()
        }

        config.wallpapers.push(newWallpaper)
        await fs.writeFile(WALLPAPERS_CONFIG, JSON.stringify(config, null, 2))

        return NextResponse.json(newWallpaper)
    } catch (error: unknown) {
        return new NextResponse(`Error uploading wallpaper: ${getErrorMessage(error)}`, { status: 500 })
    }
}

// DELETE - Remove a wallpaper (only owner can delete)
export async function DELETE(req: Request) {
    const session = await auth()
    if (!session) return new NextResponse("Unauthorized", { status: 401 })
    const userId = session.user?.id

    try {
        const body: unknown = await req.json()
        if (!isRecord(body) || typeof body.id !== 'string' || !body.id) {
            return new NextResponse('Invalid wallpaper ID', { status: 400 })
        }
        const id = body.id
        await ensureDirectories()
        const data = await fs.readFile(WALLPAPERS_CONFIG, 'utf-8')
        const config = parseWallpaperConfig(data)

        const wallpaper = config.wallpapers.find(candidate => candidate.id === id)
        if (!wallpaper) return new NextResponse("Wallpaper not found", { status: 404 })
        if (wallpaper.userId !== userId) return new NextResponse("Forbidden", { status: 403 })

        const filename = wallpaper.url.split('/').pop() || ''
        const filepath = path.join(WALLPAPERS_DIR, filename)

        try {
            await fs.unlink(filepath)
        } catch (error) {
            console.error('Error deleting file:', error)
        }

        config.wallpapers = config.wallpapers.filter(candidate => candidate.id !== id)
        await fs.writeFile(WALLPAPERS_CONFIG, JSON.stringify(config, null, 2))

        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return new NextResponse(`Error deleting wallpaper: ${getErrorMessage(error)}`, { status: 500 })
    }
}
