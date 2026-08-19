import { auth } from '@/auth'
import { NextResponse } from 'next/server'
import { dockerRequest } from '@/lib/docker'
import { getDockerConfig } from '@/lib/dockerConfig'
import { getErrorMessage, isRecord } from '@/lib/validation'

export const dynamic = 'force-dynamic'

async function isProtected(id: string): Promise<boolean> {
    const config = await getDockerConfig()
    if (config.protectedContainers.length === 0) return false
    if (config.protectedContainers.includes(id)) return true

    try {
        const { data } = await dockerRequest(`/containers/${id}/json`)
        if (!data) return config.protectedContainers.includes(id)

        const name = isRecord(data) && typeof data.Name === 'string' ? data.Name.replace(/^\//, '') : ''
        return name ? config.protectedContainers.includes(name) : false
    } catch {
        return config.protectedContainers.includes(id)
    }
}

export async function POST(
    _req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await auth()
    if (!session) return new NextResponse('Unauthorized', { status: 401 })

    const { id } = await params

    if (session.user.role !== 'admin') {
        if (await isProtected(id)) {
            return new NextResponse('Forbidden: container is protected', { status: 403 })
        }
    }

    try {
        const { status } = await dockerRequest(`/containers/${id}/start`, 'POST')
        if (status === 204 || status === 304) {
            return NextResponse.json({ success: true })
        }
        return new NextResponse('Failed to start container', { status: 502 })
    } catch (error: unknown) {
        return new NextResponse(`Error: ${getErrorMessage(error)}`, { status: 500 })
    }
}
