import { auth } from '@/auth'
import { NextResponse } from 'next/server'
import { dockerRequest } from '@/lib/docker'
import { getDockerConfig } from '@/lib/dockerConfig'
import { getErrorMessage, isRecord } from '@/lib/validation'

export const dynamic = 'force-dynamic'

interface DockerContainerSummary {
    Id: string
    Names?: string[]
    Image: string
    State: string
    Status: string
}

const isDockerContainerSummary = (value: unknown): value is DockerContainerSummary => (
    isRecord(value)
    && typeof value.Id === 'string'
    && (value.Names === undefined || (Array.isArray(value.Names) && value.Names.every(name => typeof name === 'string')))
    && typeof value.Image === 'string'
    && typeof value.State === 'string'
    && typeof value.Status === 'string'
)

export async function GET() {
    const session = await auth()
    if (!session) return new NextResponse('Unauthorized', { status: 401 })

    try {
        const { status, data } = await dockerRequest('/containers/json?all=1')
        if (status !== 200) {
            return new NextResponse('Docker daemon error', { status: 502 })
        }
        if (!Array.isArray(data) || !data.every(isDockerContainerSummary)) {
            return new NextResponse('Docker daemon error: invalid response', { status: 502 })
        }

        const config = await getDockerConfig()
        const protectedSet = new Set(config.protectedContainers)

        const containers = data.map(container => {
            const name = container.Names?.[0]?.replace(/^\//, '') ?? container.Id.substring(0, 12)
            return {
                id: container.Id,
                shortId: container.Id.substring(0, 12),
                name,
                image: container.Image,
                state: container.State,
                status: container.Status,
                protected: protectedSet.has(name) || protectedSet.has(container.Id),
            }
        })

        return NextResponse.json(containers)
    } catch (error: unknown) {
        return new NextResponse(`Cannot connect to Docker: ${getErrorMessage(error)}`, { status: 500 })
    }
}
