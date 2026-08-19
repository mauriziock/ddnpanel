import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { updateUser } from "@/lib/users"
import { getErrorMessage, isRecord } from '@/lib/validation'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    const session = await auth()
    if (!session) {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    const { id } = await params

    // Users can only change their own password
    if (session.user.id !== id) {
        return new NextResponse("Forbidden", { status: 403 })
    }

    try {
        const body: unknown = await req.json()

        if (!isRecord(body) || typeof body.password !== 'string' || body.password.length < 4) {
            return new NextResponse("Password must be at least 4 characters", { status: 400 })
        }

        const updatedUser = await updateUser(id, { password: body.password })
        if (!updatedUser) {
            return new NextResponse("User not found", { status: 404 })
        }

        return NextResponse.json({ success: true })
    } catch (error: unknown) {
        return new NextResponse(`Internal Server Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}
