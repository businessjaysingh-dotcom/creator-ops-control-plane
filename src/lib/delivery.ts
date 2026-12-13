export function retryMetadata(parent: {
  id: string;
  event_type: string;
  attempt_count: number;
}) {
  return {
    eventType: parent.event_type.replace(/(\.retry)+$/, ""),
    attempt: parent.attempt_count + 1,
    retriedFromId: parent.id,
  };
}

export function airtableHint(status: number) {
  if (status === 401)
    return "Airtable rejected authentication. Check for an expired or revoked personal access token.";
  if (status === 403)
    return "Check data.records:write scope, token access to the base, table ID and editor permissions.";
  return "";
}
