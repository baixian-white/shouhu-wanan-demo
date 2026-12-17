export function statusQuery(
  verifiedMember: string | null,
  filingId: string,
) {
  if (!verifiedMember?.trim()) return null
  return {
    text: `SELECT status FROM filings
           WHERE filing_id = $1
             AND member_id = $2`,
    values: [filingId, verifiedMember],
  }
}
