/* =============================================================================
   Smoke test for bank-accounts.sqlserver.sql.

   Run it against a scratch database straight after the DDL. Every line it
   prints ends in "(expected)". Anything else is a rule that is not doing its
   job, and the message says which.

       sqlcmd -S "(localdb)\MSSQLLocalDB" -E -Q "CREATE DATABASE scratch"
       sqlcmd -S "(localdb)\MSSQLLocalDB" -E -d scratch -b -i api/bank-accounts.sqlserver.sql
       sqlcmd -S "(localdb)\MSSQLLocalDB" -E -d scratch    -i api/bank-accounts.sqlserver.smoke.sql

   Note the missing -b on the last line: these statements are *meant* to
   raise, so stopping on the first error would defeat the test.

   It writes rows, so point it at a throwaway database, never a real one.
   ============================================================================= */

SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
GO

-- A. The baseline three accounts, one of them primary.
DECLARE @owner BIGINT = 1;

INSERT INTO dbo.bank_accounts
    (owner_id, bank_code, bank_name, account_number, account_holder, account_type, balance, is_primary)
VALUES
    (@owner, 'TCB',  N'Techcombank',  '19036854214291', N'HOANG QUOC THINH', 'payment',  18420000, 1),
    (@owner, 'VCB',  N'Vietcombank',  '0071000477735',  N'HOANG QUOC THINH', 'payment',   6150000, 0),
    (@owner, 'MB',   N'MB Bank',      '096123400812',   N'HOANG QUOC THINH', 'savings',  95000000, 0);
PRINT 'A seed inserted (expected OK)';
GO

DECLARE @owner BIGINT = 1;
BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@owner, 'TCB', N'Techcombank', '19036854214291', 'payment', 1);
    PRINT 'B duplicate number: NOT BLOCKED  <-- rule 1 broken';
END TRY BEGIN CATCH PRINT 'B duplicate number blocked (expected)'; END CATCH;

BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance, is_primary)
    VALUES (@owner, 'ACB', N'ACB', '268135790', 'payment', 1, 1);
    PRINT 'C second primary: NOT BLOCKED  <-- rule 2 broken';
END TRY BEGIN CATCH PRINT 'C second primary blocked (expected)'; END CATCH;

BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@owner, 'ACB', N'ACB', '12ab', 'payment', 1);
    PRINT 'D letters in number: NOT BLOCKED  <-- check broken';
END TRY BEGIN CATCH PRINT 'D letters in number blocked (expected)'; END CATCH;

BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@owner, 'ACB', N'ACB', '268135790', 'wallet', 1);
    PRINT 'E bad account_type: NOT BLOCKED  <-- check broken';
END TRY BEGIN CATCH PRINT 'E bad account_type blocked (expected)'; END CATCH;

BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@owner, 'ACB', N'ACB', '268135790', 'payment', -1);
    PRINT 'F negative balance: NOT BLOCKED  <-- check broken';
END TRY BEGIN CATCH PRINT 'F negative balance blocked (expected)'; END CATCH;

-- 3 tỷ: the value that overflows INT. Must be accepted.
BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@owner, 'ACB', N'ACB', '268135790', 'savings', 3000000000);
    PRINT 'G 3 ty dong accepted (expected)';
END TRY BEGIN CATCH PRINT 'G 3 ty dong REJECTED  <-- BIGINT not in effect'; END CATCH;
GO

DECLARE @owner BIGINT = 1;
DECLARE @before DATETIMEOFFSET(3) =
    (SELECT balance_updated_at FROM dbo.bank_accounts WHERE owner_id = @owner AND bank_code = 'TCB');

WAITFOR DELAY '00:00:00.020';
UPDATE dbo.bank_accounts SET balance = 17900000 WHERE owner_id = @owner AND bank_code = 'TCB';
IF (SELECT balance_updated_at FROM dbo.bank_accounts WHERE owner_id = @owner AND bank_code = 'TCB') > @before
    PRINT 'H balance change moved balance_updated_at (expected)';
ELSE
    PRINT 'H balance change did NOT move balance_updated_at  <-- trigger broken';

DECLARE @after DATETIMEOFFSET(3) =
    (SELECT balance_updated_at FROM dbo.bank_accounts WHERE owner_id = @owner AND bank_code = 'TCB');
WAITFOR DELAY '00:00:00.020';
UPDATE dbo.bank_accounts SET bank_name = N'Techcombank (TCB)' WHERE owner_id = @owner AND bank_code = 'TCB';
IF (SELECT balance_updated_at FROM dbo.bank_accounts WHERE owner_id = @owner AND bank_code = 'TCB') = @after
    PRINT 'I rename left balance_updated_at alone (expected)';
ELSE
    PRINT 'I rename moved balance_updated_at  <-- trigger too eager';
IF (SELECT updated_at FROM dbo.bank_accounts WHERE owner_id = @owner AND bank_code = 'TCB') > @after
    PRINT 'J rename still moved updated_at (expected)';
ELSE
    PRINT 'J rename did not move updated_at  <-- trigger broken';
GO

-- Swapping the primary inside one transaction, the multi-row UPDATE case.
DECLARE @owner BIGINT = 1;
BEGIN TRY
    BEGIN TRAN;
        UPDATE dbo.bank_accounts SET is_primary = 0 WHERE owner_id = @owner AND is_primary = 1;
        UPDATE dbo.bank_accounts SET is_primary = 1 WHERE owner_id = @owner AND bank_code = 'VCB';
    COMMIT;
    PRINT 'K primary swap in one transaction succeeded (expected)';
END TRY BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    PRINT 'K primary swap FAILED  <-- ' + ERROR_MESSAGE();
END CATCH;

SELECT bank_code, balance, is_primary,
       CONVERT(varchar(40), balance_updated_at, 127) AS balance_updated_at
FROM dbo.bank_accounts WHERE owner_id = 1 ORDER BY bank_code;

-- Soft delete then re-add the same number: rule 1's filter must allow it.
DECLARE @o BIGINT = 1;
UPDATE dbo.bank_accounts SET status = 'closed' WHERE owner_id = @o AND bank_code = 'MB';
BEGIN TRY
    INSERT INTO dbo.bank_accounts (owner_id, bank_code, bank_name, account_number, account_type, balance)
    VALUES (@o, 'MB', N'MB Bank', '096123400812', 'savings', 1000);
    PRINT 'L re-adding a closed number allowed (expected)';
END TRY BEGIN CATCH PRINT 'L re-adding a closed number BLOCKED  <-- filter missing'; END CATCH;
GO
