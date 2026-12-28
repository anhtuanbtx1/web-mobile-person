/* =============================================================================
   bank_accounts — SQL Server DDL to go with api/bank-accounts.upstream.yaml

   A suggestion, not a mandate: the YAML is the contract, this is one correct
   way to back it. Rename things to match house style freely — the API field
   each column feeds is named in the comment beside it, and that mapping is
   the only part that must survive.

   Written for SQL Server 2016+ (filtered indexes and DATETIMEOFFSET are
   older than that; STRING_SPLIT-era syntax is not used).

   NOT EXECUTED. No SQL Server was available here, so this is reviewed, not
   run. Please run it against a scratch database before trusting it.
   ============================================================================= */

/* Both filtered indexes below are rejected outright unless these are ON —
   sqlcmd in particular defaults QUOTED_IDENTIFIER to OFF, which is how this
   script failed the first time it was run. It matters past deployment too:
   a connection that writes to this table with QUOTED_IDENTIFIER OFF gets
   "UPDATE failed because the following SET options have incorrect settings".
   Most drivers (SqlClient, JDBC, node-mssql) set it ON already; the ones
   that bite are sqlcmd, BCP, and old ODBC/DB-Library code. */
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

IF OBJECT_ID('dbo.bank_accounts', 'U') IS NOT NULL
    DROP TABLE dbo.bank_accounts;
GO

CREATE TABLE dbo.bank_accounts
(
    /* ---- identity ------------------------------------------------------- */

    -- → JSON `id`. The API treats this as an opaque string, so serialize it
    -- lowercase without braces. NEWSEQUENTIALID rather than NEWID because
    -- this is the clustered key: random GUIDs scatter inserts across the
    -- B-tree and fragment it. If you would rather cluster on a BIGINT
    -- IDENTITY and keep this as a nonclustered external id, that is the
    -- stronger pattern and nothing in the API notices.
    id                  UNIQUEIDENTIFIER    NOT NULL
        CONSTRAINT DF_bank_accounts_id DEFAULT NEWSEQUENTIALID()
        CONSTRAINT PK_bank_accounts PRIMARY KEY CLUSTERED,

    -- Absent from the YAML on purpose: the client has no auth yet, so it
    -- cannot send an owner. The database needs one anyway — match the type
    -- to your users table's key. Every uniqueness rule below is scoped to it,
    -- because "one primary account" means one per person, not one per table.
    owner_id            BIGINT              NOT NULL,

    /* ---- the bank ------------------------------------------------------- */

    -- → `bankCode`. ASCII, so VARCHAR. The client hangs its bank icon off
    -- this, so it must stay stable when bank_name is re-spelled.
    bank_code           VARCHAR(12)         NOT NULL,

    -- → `bankName`. NVARCHAR: "Ngân hàng Bản Việt" loses its diacritics in a
    -- non-Unicode column, and the client renders this string as-is.
    bank_name           NVARCHAR(64)        NOT NULL,

    -- → `accountNumber`. Digits only, so VARCHAR — half the index width of
    -- NVARCHAR for no loss. Stored as text because leading zeros are
    -- significant: 0071000477735 is not the number 71000477735.
    account_number      VARCHAR(20)         NOT NULL,

    -- → `accountHolder`. Usually unaccented upper-case, but not guaranteed,
    -- and it is a person's name — NVARCHAR.
    account_holder      NVARCHAR(64)            NULL,

    /* ---- the money ------------------------------------------------------ */

    -- → `accountType`.
    account_type        VARCHAR(10)         NOT NULL,

    -- → `balance`. BIGINT, and this one matters: INT tops out at
    -- 2,147,483,647, which is about 2,1 tỷ đồng. A savings account of 3 tỷ
    -- overflows it. The bug never shows in testing with tens of millions.
    -- Whole đồng, so an integer type and not DECIMAL — VND has an ISO 4217
    -- exponent of 0 and there are no minor units to hold.
    balance             BIGINT              NOT NULL,

    -- → `currency`. Present so the client never has to assume.
    currency            CHAR(3)             NOT NULL
        CONSTRAINT DF_bank_accounts_currency DEFAULT 'VND',

    /* ---- state ---------------------------------------------------------- */

    -- → `isPrimary`. At most one per owner; enforced by UX_..._primary below.
    is_primary          BIT                 NOT NULL
        CONSTRAINT DF_bank_accounts_is_primary DEFAULT 0,

    -- → `status`. A soft delete: DELETE /bank-accounts/{id} sets this to
    -- 'closed' and the row stops appearing in the list.
    status              VARCHAR(10)         NOT NULL
        CONSTRAINT DF_bank_accounts_status DEFAULT 'active',

    /* ---- timestamps ----------------------------------------------------- */

    -- DATETIMEOFFSET, not DATETIME2. The contract is RFC 3339 *with* an
    -- offset; DATETIME2 stores no zone, so 2026-12-27T09:12:00 arrives
    -- without saying whether it is Hanoi or UTC and the client cannot tell.
    -- The offset does not have to be +07:00 — a UTC server writing +00:00 is
    -- equally correct, because the value is unambiguous either way.

    -- → `balanceUpdatedAt`. Set here, never from a request body: it is what
    -- lets the client say "cập nhật 3 ngày trước", which is worthless if the
    -- client can backdate it.
    balance_updated_at  DATETIMEOFFSET(3)   NOT NULL
        CONSTRAINT DF_bank_accounts_balance_updated_at DEFAULT SYSDATETIMEOFFSET(),

    created_at          DATETIMEOFFSET(3)   NOT NULL
        CONSTRAINT DF_bank_accounts_created_at DEFAULT SYSDATETIMEOFFSET(),

    updated_at          DATETIMEOFFSET(3)   NOT NULL
        CONSTRAINT DF_bank_accounts_updated_at DEFAULT SYSDATETIMEOFFSET(),

    /* ---- what the column types cannot say ------------------------------- */

    -- The API rejects these too, but the API is not the only thing that will
    -- ever write to this table.
    CONSTRAINT CK_bank_accounts_type
        CHECK (account_type IN ('payment', 'savings', 'credit')),

    CONSTRAINT CK_bank_accounts_status
        CHECK (status IN ('active', 'closed')),

    CONSTRAINT CK_bank_accounts_currency
        CHECK (currency = 'VND'),

    -- Positive, including for a credit card: the amount owed is stored as a
    -- positive number and the client renders the sign.
    CONSTRAINT CK_bank_accounts_balance
        CHECK (balance >= 0),

    -- Digits only, 6–20 of them. The double-negative LIKE is how SQL Server
    -- spells "contains no non-digit"; it has no regex.
    CONSTRAINT CK_bank_accounts_number
        CHECK (account_number NOT LIKE '%[^0-9]%'
               AND LEN(account_number) BETWEEN 6 AND 20)
);
GO

/* -----------------------------------------------------------------------------
   Rule 1 — an account number is unique within its bank, per owner.

   Filtered to active rows so closing an account and re-adding it later is
   not blocked by the closed row. Without the filter, a soft delete would
   permanently burn that number.
   ----------------------------------------------------------------------------- */
CREATE UNIQUE INDEX UX_bank_accounts_number
    ON dbo.bank_accounts (owner_id, bank_code, account_number)
    WHERE status = 'active';
GO

/* -----------------------------------------------------------------------------
   Rule 2 — at most one primary account per owner.

   A filtered unique index is the whole implementation. No trigger, no
   application check, and crucially no race: two devices saving "make this
   primary" at the same instant cannot both win, which is exactly the case
   application-level enforcement gets wrong.

   The API's job is then only to clear the old flag in the same transaction
   as it sets the new one, or the second UPDATE hits this index and fails.
   ----------------------------------------------------------------------------- */
CREATE UNIQUE INDEX UX_bank_accounts_primary
    ON dbo.bank_accounts (owner_id)
    WHERE is_primary = 1 AND status = 'active';
GO

/* The list endpoint's only query: every active account for one owner. */
CREATE INDEX IX_bank_accounts_owner
    ON dbo.bank_accounts (owner_id, status)
    INCLUDE (bank_code, bank_name, account_number, account_type, balance,
             is_primary, balance_updated_at);
GO

/* -----------------------------------------------------------------------------
   Rule 3 — the server owns the timestamps.

   SQL Server has no ON UPDATE CURRENT_TIMESTAMP, so this is a trigger. It
   moves balance_updated_at only when the balance actually changed: renaming
   a bank must not make a four-month-old figure look fresh.

   Set-based on purpose — a row-at-a-time trigger silently corrupts any
   multi-row UPDATE, and "demote the other primaries" is exactly that.

   It does not recurse: RECURSIVE_TRIGGERS is OFF by default, so this
   UPDATE on the same table does not re-fire it. If your database has it ON,
   this needs a guard.
   ----------------------------------------------------------------------------- */
CREATE OR ALTER TRIGGER dbo.trg_bank_accounts_touch
    ON dbo.bank_accounts
    AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE a
       SET updated_at = SYSDATETIMEOFFSET(),
           balance_updated_at =
               CASE WHEN i.balance <> d.balance
                    THEN SYSDATETIMEOFFSET()
                    ELSE a.balance_updated_at
               END
      FROM dbo.bank_accounts AS a
      JOIN inserted AS i ON i.id = a.id
      JOIN deleted  AS d ON d.id = a.id;
END;
GO

/* -----------------------------------------------------------------------------
   Twelve checks that every rule above actually fires — including the two
   that are easy to get subtly wrong (the trigger must move
   balance_updated_at on a balance change but NOT on a rename, and rule 1's
   filter must still let a closed number be re-added) — live in
   bank-accounts.sqlserver.smoke.sql. Run it right after this file, against
   the same scratch database.
   ----------------------------------------------------------------------------- */
