export function shouldApplyNewsletterRefresh(params: {
  requestGeneration: number;
  currentGeneration: number;
  requestedUserId: string;
  activeUserId: string | null | undefined;
}): boolean {
  const { requestGeneration, currentGeneration, requestedUserId, activeUserId } = params;
  return (
    requestGeneration === currentGeneration &&
    activeUserId === requestedUserId &&
    typeof activeUserId === "string" &&
    activeUserId.length > 0
  );
}