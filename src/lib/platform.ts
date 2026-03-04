import { invoke } from "@tauri-apps/api/core";

let cachedPlatform = "linux";

export async function initPlatform(): Promise<void> {
  cachedPlatform = await invoke<string>("get_platform");
}

export function isMacOS(): boolean {
  return cachedPlatform === "macos";
}

export function getPlatform(): string {
  return cachedPlatform;
}
