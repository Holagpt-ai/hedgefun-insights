export function shouldApplyProfileRefresh(params: {
  requestGeneration: number;
  currentGeneration: number;
  requestedUserId: string;
  activeUserId: string | null;
}): boolean {
  const { requestGeneration, currentGeneration, requestedUserId, activeUserId } = params;
  return (
    requestGeneration === currentGeneration &&
    activeUserId === requestedUserId &&
    activeUserId.length > 0
  );
}