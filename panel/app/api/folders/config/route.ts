import { NextResponse } from 'next/server'
import fs from 'fs/promises'
import path from 'path'
import { getErrorMessage, isRecord } from '@/lib/validation'

const CONFIG_FILE = path.join(process.cwd(), 'config', 'folders.json')

interface FolderConfig {
    path: string
    name?: string
    isDisk?: boolean
    icon?: string
    parentPath?: string
}

const isFolderConfig = (value: unknown): value is FolderConfig => (
    isRecord(value)
    && typeof value.path === 'string'
    && (value.name === undefined || typeof value.name === 'string')
    && (value.isDisk === undefined || typeof value.isDisk === 'boolean')
    && (value.icon === undefined || typeof value.icon === 'string')
    && (value.parentPath === undefined || typeof value.parentPath === 'string')
)

async function ensureConfigFile() {
    const configDir = path.dirname(CONFIG_FILE)

    try {
        await fs.access(configDir)
    } catch {
        await fs.mkdir(configDir, { recursive: true })
    }

    try {
        await fs.access(CONFIG_FILE)
    } catch {
        await fs.writeFile(CONFIG_FILE, JSON.stringify([], null, 2))
    }
}

export async function GET() {
    try {
        await ensureConfigFile()
        const data = await fs.readFile(CONFIG_FILE, 'utf-8')
        const parsed: unknown = JSON.parse(data)
        return NextResponse.json(Array.isArray(parsed) ? parsed.filter(isFolderConfig) : [])
    } catch (error: unknown) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 })
    }
}

export async function POST(req: Request) {
    try {
        await ensureConfigFile()
        const folders: unknown = await req.json()
        if (!Array.isArray(folders) || !folders.every(isFolderConfig)) {
            return NextResponse.json({ error: 'Invalid folder configuration' }, { status: 400 })
        }
        await fs.writeFile(CONFIG_FILE, JSON.stringify(folders, null, 2))
        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return NextResponse.json({ error: getErrorMessage(error) }, { status: 500 })
    }
}

export const dynamic = 'force-dynamic'
