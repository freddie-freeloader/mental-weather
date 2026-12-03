export type NavKey = "ArrowRight" | "ArrowLeft" | "ArrowDown" | "ArrowUp" | "Home" | "End"

const navKeys: readonly NavKey[] = ["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"]

export function isNavKey(key: string): key is NavKey {
  for (const item of navKeys) {
    if (item === key) return true
  }
  return false
}

export function nextTabOffset(key: NavKey, index: number, length: number): number {
  if (length <= 0) return 0
  if (key === "Home") return 0
  if (key === "End") return length - 1
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % length
  return (index - 1 + length) % length
}
