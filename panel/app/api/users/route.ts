import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { getUsers, createUser, updateUser, toSafeUser, type FolderAccess, type User } from "@/lib/users"
import { getErrorMessage, isRecord } from '@/lib/validation'

const isFolderAccess = (value: unknown): value is FolderAccess => (
    isRecord(value)
    && typeof value.path === 'string'
    && (value.name === undefined || typeof value.name === 'string')
    && (value.isDisk === undefined || typeof value.isDisk === 'boolean')
    && (value.icon === undefined || typeof value.icon === 'string')
)

export async function GET() {
    const session = await auth()
    if (!session || session.user.role !== 'admin') {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    try {
        const users = await getUsers()
        // Don't send passwords
        const safeUsers = users.map(toSafeUser)
        return NextResponse.json(safeUsers)
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function POST(req: Request) {
    const session = await auth()
    if (!session || session.user.role !== 'admin') {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    try {
        const body: unknown = await req.json()

        if (!isRecord(body)
            || typeof body.username !== 'string'
            || !body.username.trim()
            || typeof body.password !== 'string'
            || !body.password
            || (body.role !== undefined && body.role !== 'admin' && body.role !== 'user')
            || (body.folders !== undefined && (!Array.isArray(body.folders) || !body.folders.every(isFolderAccess)))) {
            return new NextResponse("Invalid user payload", { status: 400 })
        }

        const newUser = await createUser({
            username: body.username,
            password: body.password,
            role: body.role || 'user',
            folders: body.folders || []
        })

        return NextResponse.json(toSafeUser(newUser))
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function PATCH(req: Request) {
    const session = await auth()
    if (!session) {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    try {
        const body: unknown = await req.json()

        if (!isRecord(body) || typeof body.id !== 'string' || !body.id) {
            return new NextResponse("Missing user ID", { status: 400 })
        }
        const id = body.id

        // Users can only update their own wallpaper, admins can update anyone
        if (session.user.id !== id && session.user.role !== 'admin') {
            return new NextResponse("Forbidden", { status: 403 })
        }

        const updates: Partial<Omit<User, 'id'>> = {}
        if (body.wallpaper !== undefined) {
            if (typeof body.wallpaper !== 'string') return new NextResponse('Invalid wallpaper', { status: 400 })
            updates.wallpaper = body.wallpaper
        }

        // Only admins can update all fields
        // Users can update their own password and wallpaper
        if (session.user.role === 'admin') {
            if (body.username !== undefined) {
                if (typeof body.username !== 'string') return new NextResponse('Invalid username', { status: 400 })
                updates.username = body.username
            }
            if (body.password !== undefined) {
                if (typeof body.password !== 'string') return new NextResponse('Invalid password', { status: 400 })
                updates.password = body.password
            }
            if (body.role !== undefined) {
                if (body.role !== 'admin' && body.role !== 'user') return new NextResponse('Invalid role', { status: 400 })
                updates.role = body.role
            }
            if (body.folders !== undefined) {
                if (!Array.isArray(body.folders) || !body.folders.every(isFolderAccess)) {
                    return new NextResponse('Invalid folders', { status: 400 })
                }
                updates.folders = body.folders
            }
        } else if (session.user.id === id) {
            // Self-update: allow password change
            if (body.password !== undefined) {
                if (typeof body.password !== 'string') return new NextResponse('Invalid password', { status: 400 })
                updates.password = body.password
            }
        }

        const updatedUser = await updateUser(id, updates)

        if (!updatedUser) {
            return new NextResponse("User not found", { status: 404 })
        }

        return NextResponse.json(toSafeUser(updatedUser))
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}
