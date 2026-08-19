import { auth } from "@/auth"
import { NextResponse } from "next/server"
import { exec } from "child_process"
import util from "util"
import { getErrorMessage, isRecord } from '@/lib/validation'

const execAsync = util.promisify(exec)

interface BlockDevice {
    name: string
    label?: string | null
    size?: string
    mountpoint?: string | null
    fstype?: string | null
    children?: BlockDevice[]
}

const isBlockDevice = (value: unknown): value is BlockDevice => (
    isRecord(value)
    && typeof value.name === 'string'
    && (value.label === undefined || value.label === null || typeof value.label === 'string')
    && (value.size === undefined || typeof value.size === 'string')
    && (value.mountpoint === undefined || value.mountpoint === null || typeof value.mountpoint === 'string')
    && (value.fstype === undefined || value.fstype === null || typeof value.fstype === 'string')
)

const parseBlockDevices = (value: unknown): BlockDevice[] => {
    if (!isRecord(value) || !Array.isArray(value.blockdevices)) return []
    return value.blockdevices.filter(isBlockDevice).map(device => ({
        ...device,
        children: Array.isArray(device.children) ? device.children.filter(isBlockDevice) : undefined,
    }))
}

export async function GET() {
    const session = await auth()
    if (!session) {
        return new NextResponse("Unauthorized", { status: 401 })
    }

    try {
        // Use lsblk to get block devices in JSON format
        // -J: JSON output
        // -o: Output columns (Name, Label, Size, Type, MountPoint)
        // -f: Output filesystems
        const { stdout } = await execAsync('lsblk -J -o NAME,LABEL,SIZE,TYPE,MOUNTPOINT,FSTYPE')

        const data: unknown = JSON.parse(stdout)
        const blockDevices = parseBlockDevices(data)

        // Filter for devices that have a mountpoint and are potentially removable or interesting
        // We typically want 'part' (partitions) or 'disk' (disks) that are mounted
        const drives = blockDevices
            .flatMap(device => {
                // If the device has children (partitions), map them
                if (device.children) return device.children
                return device
            })
            .filter(device => {
                // Must have a mountpoint
                if (!device.mountpoint) return false
                return true
            })
            .map(device => ({
                name: device.label || device.name,
                path: device.mountpoint as string,
                size: device.size || '',
                type: device.fstype || '',
                isRemovable: device.mountpoint?.includes('/media') || device.mountpoint?.includes('/run/media') || false
            }))

        return NextResponse.json(drives)

    } catch (error: unknown) {
        console.error(`Failed to detect drives: ${getErrorMessage(error)}`)
        return new NextResponse("Failed to scan drives", { status: 500 })
    }
}
