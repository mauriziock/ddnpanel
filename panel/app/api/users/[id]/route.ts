import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { getUserById, updateUser, deleteUser, toSafeUser, type FolderAccess, type User } from "@/lib/users"
import { getErrorMessage, isRecord } from '@/lib/validation'

const isFolderAccess = (value: unknown): value is FolderAccess => (
    isRecord(value) && typeof value.path === 'string'
)

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await auth()
    if (!session) {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    const { id } = await params

    // Users can only see their own data, admins can see anyone
    if (session.user.role !== 'admin' && session.user.id !== id) {
        return new NextResponse("Forbidden", { status: 403 })
    }

    try {
        const user = await getUserById(id)
        if (!user) {
            return new NextResponse("User not found", { status: 404 })
        }

        return NextResponse.json(toSafeUser(user))
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await auth()
    if (!session) {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    const { id } = await params

    // Users can only update their own data, admins can update anyone
    if (session.user.role !== 'admin' && session.user.id !== id) {
        return new NextResponse("Forbidden", { status: 403 })
    }

    try {
        const body: unknown = await req.json()
        if (!isRecord(body)) return new NextResponse('Invalid user payload', { status: 400 })
        const updates: Partial<Omit<User, 'id'>> = {}

        if (body.username !== undefined) {
            if (typeof body.username !== 'string') return new NextResponse('Invalid username', { status: 400 })
            updates.username = body.username
        }
        if (body.password !== undefined) {
            if (typeof body.password !== 'string') return new NextResponse('Invalid password', { status: 400 })
            updates.password = body.password
        }
        if (body.wallpaper !== undefined) {
            if (typeof body.wallpaper !== 'string') return new NextResponse('Invalid wallpaper', { status: 400 })
            updates.wallpaper = body.wallpaper
        }

        // Non-admins can't change role or folders
        if (session.user.role === 'admin') {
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

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await auth()
    if (!session || session.user.role !== 'admin') {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    const { id } = await params

    try {
        const success = await deleteUser(id)
        if (!success) {
            return new NextResponse("User not found", { status: 404 })
        }

        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}
