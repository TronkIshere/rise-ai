// Public editorial assets are keyed by both IDs, independent of names and display order.
export function milestoneArtwork(
  files: Readonly<Record<string, string>>,
  campaignId?: string,
  milestoneId?: string,
): string | undefined {
  if (!campaignId || !milestoneId || /[/\\]/.test(campaignId + milestoneId)) return;
  const path = '../assets/milestones/' + campaignId + '/' + milestoneId;
  return (
    files[path + '.webp'] ?? files[path + '.jpg'] ?? files[path + '.jpeg'] ?? files[path + '.png']
  );
}
