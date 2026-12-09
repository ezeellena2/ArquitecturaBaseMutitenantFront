export const liveNoticePaths: readonly string[] = ["/api/live-notices", "/api/platform/live-notices"];

export function isLiveNoticeRead(method: string, pathname: string): boolean {
  return method === "GET" && liveNoticePaths.includes(pathname);
}
