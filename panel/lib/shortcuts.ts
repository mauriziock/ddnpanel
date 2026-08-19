import { isRecord } from './validation'

export interface Shortcut {
    id: string
    name: string
    url: string
    icon: string
    iconType?: 'emoji' | 'svg'
    iconSlug?: string
    color: string
    openInWindow?: boolean
    dockerContainer?: string
}

export const isShortcut = (value: unknown): value is Shortcut => (
    isRecord(value)
    && typeof value.id === 'string'
    && typeof value.name === 'string'
    && typeof value.url === 'string'
    && typeof value.icon === 'string'
    && typeof value.color === 'string'
    && (value.iconType === undefined || value.iconType === 'emoji' || value.iconType === 'svg')
    && (value.iconSlug === undefined || typeof value.iconSlug === 'string')
    && (value.openInWindow === undefined || typeof value.openInWindow === 'boolean')
    && (value.dockerContainer === undefined || typeof value.dockerContainer === 'string')
)
