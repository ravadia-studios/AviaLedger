# Security Policy

## Reporting a Vulnerability

If you discover a security issue in AviaLedger, please report it responsibly before disclosing it publicly:

- Open a private report via GitHub's **Private Vulnerability Reporting** (Security tab of this repository), or
- Email `privacy@ravadiastudios.com` (also listed on https://avialedger.vercel.app/privacy).

Please include a clear description, reproduction steps, and the affected endpoint or component so we can investigate promptly. For general non-security bugs, you may open a standard GitHub Issue.

## Scope & Data Handling

AviaLedger does not create user accounts with passwords, does not collect or store payment information, and does not store raw IP addresses (rate limiting uses hashed IP identifiers). Security reviews should focus on https://avialedger.vercel.app and this repository without disrupting live polling or sending unsolicited email traffic.
