import { auth } from "@/auth"
import { redirect } from "next/navigation"
import DashboardClient from "./DashboardClient"
import { getUserById } from "@/lib/users"

export const dynamic = 'force-dynamic'

export default async function Dashboard() {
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
    wallpaper: freshUser.wallpaper,
  }

  return <DashboardClient user={safeUser} />
}
