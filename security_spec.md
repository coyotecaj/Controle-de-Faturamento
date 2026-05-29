# Security Specification: Firestore Rules Audit (Zero-Trust Configuration)

This specification defines the strict security invariants, threat validation schema, and the security integration blueprint for our transport management database, guaranteeing compliance with high-stakes Zero-Trust requirements before final rule deployment.

---

## 1. Core Data Invariants

1. **Authentication Boundary**: No user can read or write any document in any collection unless they are fully authenticated with an email-verified claim (`request.auth.token.email_verified == true`).
2. **Entity Validation Integrity**: Every created or modified document must go through strict schematic parsing (using explicit helper functions e.g. `isValidViagem()`, `isValidCliente()`, etc.).
3. **Id Length and Format Enforcement**: Document IDs MUST match `isValidId()` pattern (alphanumeric and dashes, under 128 characters) to mitigate ID poisoning and denial-of-wallet structural nesting exploits.
4. **Immutability of Historical Audits**: Entries in audit logs (`viagem_historico` and `historico_status`) and canceled/removed records (`viagens_excluidas`) are write-once/read-only. Once written, they cannot be updated or deleted, preserving absolute audit trail truth.
5. **String Field Cap Rules**: All text-based parameters (e.g. `motorista_nome`, `cliente_nome`, `observacoes`) must have strict maximum character length limits to prevent document size abuse (e.g. 1MB string spam).

---

## 2. The "Dirty Dozen" Threat Payloads (Test Suite Definitions)

We will test against the following 12 common application vulnerability payloads to verify that standard client attempts to exploit boundaries are rejected with `PERMISSION_DENIED`:

### P1: Unauthorized Client Write (No Auth)
An anonymous / unauthenticated guest agent attempts to insert directly inside `collections/produtos`.
* **Payload**: `{ "nome": "Malicious Spammed Item" }`
* **Expected**: `PERMISSION_DENIED`

### P2: Fake Verified Email Claim Override
An attacker with `email_verified: false` attempts to write records to `viagens`.
* **Action**: Create or Update.
* **Expected**: `PERMISSION_DENIED`

### P3: ID Poisoning Attack on Product Collection
An attacker tries to write to `/produtos` using a custom document ID comprising of 1.5KB of garbage characters / URL-encoded scripts.
* **Target Path**: `/produtos/%3Cscript%3Ealert(1)%3C/script%3E%20and%20recursive%20depth...`
* **Expected**: `PERMISSION_DENIED` (Strictly rejected by `isValidId(id)` validation in rules)

### P4: Shadow Fields Update (Ghost Values)
A compromised or malicious client attempts to write a valid client payload but appends a shadow field `isAdmin: true` or `isSystemApproved: true` into their profile/travel documents.
* **Payload**: `{ "data_nf": "2026-05-11", "nota_fiscal": "004523", "status": "PENDENTE", "cliente_id": "cli_123", "frete": 1500.00, "total": 1500.00, "isSystemApproved": true }`
* **Expected**: `PERMISSION_DENIED` (Rejected by structural key size checking).

### P5: Bypassing Immutable Creation Timestamp (`created_at` Spoofing)
A user tries to set the `created_at` field of a `viagem` to a historical date in the past instead of current server time `request.time`.
* **Payload**: `{ "data_nf": "2026-05-11", "nota_fiscal": "004523", "status": "PENDENTE", "cliente_id": "cli_123", "frete": 1500.00, "total": 1500.00, "created_at": "2000-01-01T00:00:00Z" }`
* **Expected**: `PERMISSION_DENIED` (Rejected by mandatory `incoming().created_at == request.time` constraint).

### P6: Status Overwriting on "PAGO" Invoices (Terminal State Lock Bypass)
An invoice/travel slip that has been marked as `"PAGO"` is updated back to `"PENDENTE"` or had its total modified by an unauthorized handler.
* **State transition**: Active status is `"PAGO"`. Malicious payload updates value to `"PENDENTE"`.
* **Expected**: `PERMISSION_DENIED` (Protected by status lock logic which freezes finalized payments).

### P7: Value type spoofing (Denial of Wallet payload)
An attacker injects an array/map of extreme bounds or 5MB string data into a decimal/numeric field (e.g., `frete` set as string `"[10,000,000...]"`).
* **Payload**: `{ "frete": "TEN_THOUSAND_PESOS_OR_SPAM_PADDING_..." }`
* **Expected**: `PERMISSION_DENIED` (Type safety helper validates `is number` for total and money entries).

### P8: Altering Read-Only Audit History Logs
An actor attempts to delete or alter a record under `viagem_historico` to cover their tracks.
* **Action**: Delete or Update document `/viagem_historico/audit_log_999`.
* **Expected**: `PERMISSION_DENIED` (Rules ONLY allow `get`, `list`, and `create` on history).

### P9: Self-Assigned Client ID Registration Hijack
An attempt to register an inactive client with custom keys or missing critical validation schemas.
* **Payload**: `{ "razao_social": "", "tipo_vencimento": "DIAS", "ativo": true }`
* **Expected**: `PERMISSION_DENIED` (Fails empty string and title validation schema tests).

### P10: PII Blanket Read Exposure (Client Query Delegation Attempt)
Client attempts to perform a raw collection-wide query on user private details without filtering the lookup by ownership scope.
* **Query**: `db.collection('clientes').get()` without specific security boundaries enforced.
* **Expected**: The query enforcer evaluates boundaries, rejecting un-narrowed scraping attempts.

### P11: Orphaned Foreign Records Injection
A client writes a sub-item referring to a parent entity that does not exist in the database (e.g. `contato_cliente` targeting a non-existent `cliente_id` "non_existent_id").
* **Operation**: Create.
* **Expected**: Rules enforce `exists(/databases/$(database)/documents/clientes/$(incoming().cliente_id))` preventing orphan entries.

### P12: Shadow Value Tampering on Audit Records
Malicious actor attempts to edit the `usuario` field in status change history.
* **Action**: Edit an existing `/historico_status/log_id` update.
* **Expected**: `PERMISSION_DENIED` due to update blocking rules on logging collections.

---

## 3. Test & Verification Plan

Verification of the rules is driven by standard automated checks.
We will compose the hardened firestore security rule script directly to `/firestore.rules` under strict Zero-Trust specifications, validating it using ESLint rules as per the skill mandate.
