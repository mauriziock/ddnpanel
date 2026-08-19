export const isRecord = (value: unknown): value is Record<string, unknown> => (
    typeof value === 'object' && value !== null
)

export const getErrorMessage = (error: unknown) => (
    error instanceof Error ? error.message : 'Unknown error'
)
