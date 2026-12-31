import { create } from 'zustand'

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}
/** Chrome and Edge offer to install the site as an app. This keeps that offer until it's wanted. */
export const useInstall = create<{ offer: InstallEvent | null }>(() => ({ offer: null }))

export function watchForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    useInstall.setState({ offer: e as InstallEvent })
  })
  window.addEventListener('appinstalled', () => useInstall.setState({ offer: null }))
}
export async function install() {
  const { offer } = useInstall.getState()
  await offer?.prompt()
  // The browser lets each offer be used once.
  useInstall.setState({ offer: null })
}
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches
