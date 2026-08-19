import { NextResponse } from 'next/server'
import si from 'systeminformation'

const finiteNumber = (value: number) => Number.isFinite(value) ? value : 0
const roundedFinite = (value: number) => Math.round(finiteNumber(value))

export async function GET() {
    try {
        const [cpu, mem, disk] = await Promise.all([
            si.currentLoad(),
            si.mem(),
            si.fsSize()
        ])

        const memoryTotal = finiteNumber(mem.total)
        const memoryAvailable = finiteNumber(mem.available)
        const memoryUsed = finiteNumber(memoryTotal - memoryAvailable)
        const primaryDisk = disk[0]

        const stats = {
            cpu: {
                usage: roundedFinite(cpu.currentLoad),
                cores: cpu.cpus.length
            },
            memory: {
                total: memoryTotal,
                used: memoryUsed,
                free: memoryAvailable,
                usagePercent: memoryTotal > 0 ? roundedFinite((memoryUsed / memoryTotal) * 100) : 0
            },
            disk: {
                total: finiteNumber(primaryDisk?.size || 0),
                used: finiteNumber(primaryDisk?.used || 0),
                free: finiteNumber(primaryDisk?.available || 0),
                usagePercent: roundedFinite(primaryDisk?.use || 0)
            }
        }

        return NextResponse.json(stats)
    } catch (error: unknown) {
        console.error('Error fetching system stats:', error)
        return NextResponse.json(
            { error: 'Failed to fetch system stats' },
            { status: 500 }
        )
    }
}

export const dynamic = 'force-dynamic'
