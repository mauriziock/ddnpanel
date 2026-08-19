import { auth } from "@/auth"
import { redirect } from "next/navigation"
import SettingsClient from "./SettingsClient"
import { getUserById } from "@/lib/users"

export default async function SettingsPage() {
    const session = await auth()
    if (!session) redirect("/login")

    // Get fresh user data from database (includes latest wallpaper)
    const freshUser = await getUserById(session.user.id)

    if (!freshUser) {
        redirect("/login")
    }

    const safeUser = {
        id: freshUser.id,
        username: freshUser.username,
        role: freshUser.role,
        folders: freshUser.folders,
        wallpaper: freshUser.wallpaper,
    }

    return <SettingsClient user={safeUser} />
}
